import { Resend } from "resend";

export interface ReportEmailParams {
  toEmail: string;
  reportUrl: string;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  ctaIntent: "save_report" | "meterline_call" | "price_alert";
}

export interface EmailSendResult {
  status: "sent" | "failed" | "skipped";
  message: string;
  errorDetail: string | null;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount < 10 ? 2 : 0,
  }).format(amount);
}

export async function sendReportEmail(
  params: ReportEmailParams
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || "TokenPilot <onboarding@resend.dev>";

  if (!apiKey || apiKey === "your-resend-api-key") {
    return {
      status: "skipped",
      message:
        "Report saved! Transactional email is not configured on this environment, so please copy your report link directly below.",
      errorDetail: "RESEND_API_KEY is not configured",
    };
  }

  const resend = new Resend(apiKey);
  const monthlyStr = formatUsd(params.monthlySavings);
  const annualStr = formatUsd(params.annualSavings);
  const pctStr = `${Math.round(params.savingsPct)}%`;

  const intentHeadline =
    params.ctaIntent === "meterline_call"
      ? "Your TokenPilot Savings Report & Meterline Consultation Request"
      : params.ctaIntent === "price_alert"
        ? "Your TokenPilot Report & Price-Drop Alert Confirmation"
        : "Your TokenPilot LLM Cost Optimization Report";

  const meterlineNote =
    params.ctaIntent === "meterline_call"
      ? "<p style=\"color:#475569;font-size:13px;\"><strong>Note:</strong> Meterline is a fictional company created for the Credex assignment. Your consultation request has been recorded in the project database, and no real calendar booking was scheduled.</p>"
      : "";

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0b1220;">
      <p style="font-size:12px;font-weight:600;color:#0f766e;text-transform:uppercase;letter-spacing:0.06em;">TokenPilot · Spend less. Build more.</p>
      <h1 style="font-size:22px;margin:8px 0 12px;">${intentHeadline}</h1>
      <p style="font-size:15px;line-height:1.5;color:#334155;">
        Here is your saved LLM cost optimization snapshot:
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
        <p style="margin:0;font-size:13px;color:#64748b;">Estimated Monthly Savings</p>
        <p style="margin:4px 0 8px;font-size:24px;font-weight:700;color:#047857;">${monthlyStr}/mo (${pctStr} reduction)</p>
        <p style="margin:0;font-size:13px;color:#334155;">Annualized potential savings: <strong>${annualStr}/yr</strong></p>
      </div>
      ${meterlineNote}
      <p style="margin:20px 0;">
        <a href="${params.reportUrl}" style="display:inline-block;background:#0b1220;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;font-size:14px;">
          View Full Report
        </a>
      </p>
      <p style="font-size:12px;color:#64748b;line-height:1.5;">
        Public report link: <a href="${params.reportUrl}" style="color:#0f766e;">${params.reportUrl}</a><br/>
        Public links omit your email address and company details.
      </p>
    </div>
  `;

  const text = `${intentHeadline}\n\nEstimated Monthly Savings: ${monthlyStr}/mo (${pctStr} reduction)\nAnnualized Savings: ${annualStr}/yr\n\nView your report: ${params.reportUrl}\n\nPublic report links omit your email address and company details.`;

  try {
    const response = await resend.emails.send({
      from: fromAddress,
      to: params.toEmail,
      subject: `${intentHeadline} (${monthlyStr}/mo savings)`,
      html,
      text,
    });

    if (response.error) {
      return {
        status: "failed",
        message:
          "Your report was saved, but the email provider could not deliver the message. Copy your public report link below.",
        errorDetail: response.error.message,
      };
    }

    return {
      status: "sent",
      message: `Report saved and emailed to ${params.toEmail}.`,
      errorDetail: null,
    };
  } catch (err) {
    return {
      status: "failed",
      message:
        "Your report was saved, but email delivery encountered a network error. Copy your public report link below.",
      errorDetail: err instanceof Error ? err.message : "Unknown email error",
    };
  }
}
