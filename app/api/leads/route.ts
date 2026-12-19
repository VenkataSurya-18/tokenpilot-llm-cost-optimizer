import { NextRequest, NextResponse } from "next/server";
import {
  getPublicReportById,
  saveLeadSubmission,
  updateLeadEmailStatus,
} from "@/lib/database/store";
import { sendReportEmail } from "@/lib/email/resend";
import { checkIpRateLimit } from "@/lib/security/rate-limit";
import { extractClientIp, hashClientIp, redactForLog } from "@/lib/security/sanitize";
import { leadCaptureRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 8_192) {
      return NextResponse.json(
        { ok: false, message: "Request body too large." },
        { status: 413 }
      );
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = leadCaptureRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Please check your form entries.",
      },
      { status: 400 }
    );
  }

  const clientIpHash = hashClientIp(extractClientIp(request.headers));
  const rate = await checkIpRateLimit(`leads:${clientIpHash}`, 10, 15 * 60);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Too many submissions from this network. Please wait a few minutes and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": "900",
        },
      }
    );
  }

  let report;
  try {
    report = await getPublicReportById(parsed.data.reportId);
  } catch (err) {
    console.error(
      "Report lookup error during lead submission",
      redactForLog({ error: err instanceof Error ? err.message : "unknown" })
    );
    return NextResponse.json(
      {
        ok: false,
        message:
          "Unable to verify your saved report due to a temporary database issue. Please try again shortly.",
      },
      { status: 503 }
    );
  }

  if (!report) {
    return NextResponse.json(
      {
        ok: false,
        message: "Referenced report was not found. Please save the report first.",
      },
      { status: 404 }
    );
  }

  const appUrl =
    process.env.APP_URL?.replace(/\/$/, "") || request.nextUrl.origin;
  const publicReportUrl = `${appUrl}/report/${report.id}`;

  const watchedModels = Array.from(
    new Set(
      report.workloads.map((w) => w.modelId).concat(
        report.portfolio.workloads.map((w) => w.recommendedModel.id)
      )
    )
  );

  let leadResult: { leadId: string; duplicate: boolean };
  try {
    leadResult = await saveLeadSubmission(
      {
        reportId: report.id,
        email: parsed.data.email,
        companyName: parsed.data.companyName || undefined,
        role: parsed.data.role || undefined,
        monthlySpendBand: parsed.data.monthlySpendBand || undefined,
        ctaIntent: parsed.data.ctaIntent,
        priceAlertOptIn: parsed.data.priceAlertOptIn,
        marketingConsent: parsed.data.marketingConsent,
      },
      watchedModels
    );
  } catch (err) {
    console.error(
      "Lead database error",
      redactForLog({ error: err instanceof Error ? err.message : "unknown" })
    );
    return NextResponse.json(
      {
        ok: false,
        reportUrl: publicReportUrl,
        message:
          "We could not record your request due to a database error, though your public report URL remains accessible.",
      },
      { status: 503 }
    );
  }

  if (leadResult.duplicate) {
    return NextResponse.json({
      ok: true,
      duplicate: true,
      reportUrl: publicReportUrl,
      emailStatus: "skipped",
      message:
        "This email has already been submitted for this report. Your public report link is ready below.",
    });
  }

  const emailResult = await sendReportEmail({
    toEmail: parsed.data.email,
    reportUrl: publicReportUrl,
    monthlySavings: report.portfolio.totalMonthlySavings,
    annualSavings: report.portfolio.totalAnnualSavings,
    savingsPct: report.portfolio.totalSavingsPct,
    ctaIntent: parsed.data.ctaIntent,
  });

  try {
    await updateLeadEmailStatus(
      leadResult.leadId,
      emailResult.status,
      emailResult.errorDetail
    );
  } catch (err) {
    console.warn(
      "Lead email status update error",
      redactForLog({ error: err instanceof Error ? err.message : "unknown" })
    );
  }

  return NextResponse.json({
    ok: true,
    duplicate: false,
    reportUrl: publicReportUrl,
    emailStatus: emailResult.status,
    message: emailResult.message,
  });
}
