import { NextRequest, NextResponse } from "next/server";
import { optimizePortfolio } from "@/lib/cost-engine/engine";
import { savePublicReport } from "@/lib/database/store";
import { checkIpRateLimit } from "@/lib/security/rate-limit";
import { extractClientIp, hashClientIp, redactForLog } from "@/lib/security/sanitize";
import { createReportRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 32_768) {
      return NextResponse.json(
        { ok: false, message: "Request payload too large." },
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

  const parsed = createReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Invalid workload data.",
      },
      { status: 400 }
    );
  }

  const clientIpHash = hashClientIp(extractClientIp(request.headers));
  const rate = await checkIpRateLimit(`reports:${clientIpHash}`, 25, 15 * 60);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: "Rate limit exceeded while saving reports. Try again shortly.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": "900",
        },
      }
    );
  }

  try {
    // Always recompute deterministically on the server
    const portfolio = optimizePortfolio(parsed.data.workloads);
    const { report, storageMode } = await savePublicReport(
      portfolio,
      parsed.data.workloads
    );

    const appUrl =
      process.env.APP_URL?.replace(/\/$/, "") ||
      request.nextUrl.origin;

    return NextResponse.json({
      ok: true,
      reportId: report.id,
      reportUrl: `${appUrl}/report/${report.id}`,
      relativeUrl: `/report/${report.id}`,
      storageMode,
      portfolio,
    });
  } catch (err) {
    console.error(
      "Failed to save report",
      redactForLog({ error: err instanceof Error ? err.message : "unknown" })
    );
    return NextResponse.json(
      {
        ok: false,
        message:
          "Unable to save your report to the database right now. Your calculation remains visible here.",
      },
      { status: 503 }
    );
  }
}
