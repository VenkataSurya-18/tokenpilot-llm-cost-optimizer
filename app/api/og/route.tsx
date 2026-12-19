import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getPublicReportById } from "@/lib/database/store";

export const runtime = "nodejs";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount < 10 ? 2 : 0,
  }).format(amount);
}

export async function GET(request: NextRequest) {
  const reportId = request.nextUrl.searchParams.get("id");
  let report = null;
  if (reportId && /^[A-Za-z0-9_-]{12,40}$/.test(reportId)) {
    try {
      report = await getPublicReportById(reportId);
    } catch {
      report = null;
    }
  }

  const monthlySavings = report
    ? formatUsd(report.portfolio.totalMonthlySavings)
    : "$2,358";
  const annualSavings = report
    ? formatUsd(report.portfolio.totalAnnualSavings)
    : "$28,296";
  const currentMonthly = report
    ? formatUsd(report.portfolio.totalCurrentMonthlyCost)
    : "$2,800";
  const savingsPct = report
    ? `${Math.round(report.portfolio.totalSavingsPct)}%`
    : "84%";
  const workloadCount = report ? report.portfolio.workloads.length : 2;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b1220",
          color: "#ffffff",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#047857",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              T
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "28px", fontWeight: 700 }}>
                TokenPilot
              </span>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                Spend less. Build more. · Meterline
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#064e3b",
              border: "1px solid #10b981",
              color: "#6ee7b7",
              padding: "10px 20px",
              borderRadius: "999px",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            {report ? "Public Cost Optimization Snapshot" : "LLM Cost Optimizer"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span style={{ fontSize: "24px", color: "#94a3b8" }}>
            Estimated Monthly LLM API Savings
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "24px" }}>
            <span
              style={{
                fontSize: "92px",
                fontWeight: 800,
                color: "#34d399",
                lineHeight: 1,
              }}
            >
              {monthlySavings}/mo
            </span>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 600,
                color: "#e2e8f0",
              }}
            >
              ({savingsPct} reduction)
            </span>
          </div>
          <span style={{ fontSize: "26px", color: "#cbd5e1" }}>
            {annualSavings}/yr projected savings from {currentMonthly}/mo baseline across {workloadCount}{" "}
            {workloadCount === 1 ? "workload" : "workloads"}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #1e293b",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#94a3b8",
          }}
        >
          <span>Deterministic sequential waterfall · No double-counting</span>
          <span>
            {report ? `Catalog ${report.catalogDate}` : "tokenpilot"}
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
