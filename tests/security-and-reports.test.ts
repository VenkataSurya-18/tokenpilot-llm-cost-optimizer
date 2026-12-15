import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { optimizePortfolio } from "@/lib/cost-engine/engine";
import { WORKLOAD_PRESETS } from "@/lib/presets/workloads";
import { getPublicReportById, savePublicReport } from "@/lib/database/store";
import {
  MAX_HARD_DAILY_BUDGET_USD,
  getDailyBudgetCapUsd,
  reconcileDailyAiBudget,
  reserveDailyAiBudget,
  resetMemoryBudgetForTest,
} from "@/lib/security/budget";
import {
  checkIpRateLimit,
  resetMemoryRateLimitsForTest,
} from "@/lib/security/rate-limit";
import { leadCaptureRequestSchema } from "@/lib/validation/schemas";
import { POST as intakePost } from "@/app/api/intake/route";
import { POST as leadsPost } from "@/app/api/leads/route";

describe("Security, Budget, Privacy & Route Handlers", () => {
  beforeEach(() => {
    resetMemoryBudgetForTest();
    resetMemoryRateLimitsForTest();
    vi.restoreAllMocks();
  });

  it("enforces IP rate limiting across requests", async () => {
    const r1 = await checkIpRateLimit("test-bucket", 2, 60);
    const r2 = await checkIpRateLimit("test-bucket", 2, 60);
    const r3 = await checkIpRateLimit("test-bucket", 2, 60);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it("enforces concurrent daily AI budget cap and reconciles actual spend", async () => {
    // Cap is $0.05; each reservation asks for $0.02 -> only 2 out of 10 concurrent calls may pass
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        reserveDailyAiBudget(0.02, 0.05, "2026-12-15")
      )
    );
    const grantedCount = results.filter((r) => r.granted).length;
    expect(grantedCount).toBe(2);

    // Reconcile first reservation from $0.02 down to $0.005 -> frees $0.015 for one more $0.02? ($0.02 + $0.005 + $0.02 = $0.045 <= $0.05)
    await reconcileDailyAiBudget("2026-12-15", 0.02, 0.005);
    const afterReconcile = await reserveDailyAiBudget(0.02, 0.05, "2026-12-15");
    expect(afterReconcile.granted).toBe(true);

    // Hard cap never exceeds $5.00 even if env var is set higher
    process.env.LLM_DAILY_BUDGET_USD = "500";
    expect(getDailyBudgetCapUsd()).toBe(MAX_HARD_DAILY_BUDGET_USD);
    delete process.env.LLM_DAILY_BUDGET_USD;
  });

  it("persists public reports without exposing private contact data or raw text", async () => {
    const workloads = WORKLOAD_PRESETS[0]!.workloads.map((w) => ({
      ...w,
      inferredFields: { modelId: true },
    }));
    const portfolio = optimizePortfolio(workloads);
    const { report } = await savePublicReport(portfolio, workloads);
    expect(report.id.length).toBeGreaterThanOrEqual(16);

    const fetched = await getPublicReportById(report.id);
    expect(fetched).not.toBeNull();
    const serialized = JSON.stringify(fetched);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("companyName");
    expect(serialized).not.toContain("inferredFields");
  });

  it("validates lead emails and rejects malformed addresses", () => {
    const invalid = leadCaptureRequestSchema.safeParse({
      reportId: "validReportId12345",
      email: "not-an-email",
      ctaIntent: "save_report",
    });
    expect(invalid.success).toBe(false);

    const valid = leadCaptureRequestSchema.safeParse({
      reportId: "validReportId12345",
      email: "Founder@Example.com",
      companyName: "Acme",
      ctaIntent: "meterline_call",
      priceAlertOptIn: true,
      marketingConsent: false,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("founder@example.com");
    }
  });

  it("returns fallbackToManual when /api/intake runs without an LLM API key", async () => {
    delete process.env.LLM_API_KEY;
    delete process.env.GROQ_API_KEY;
    const req = new NextRequest("http://localhost:3000/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
      body: JSON.stringify({
        description: "We run 40k support chats a month on GPT-4-class models.",
      }),
    });

    const res = await intakePost(req);
    expect(res.status).toBe(503);
    const json = (await res.json()) as { ok: boolean; fallbackToManual: boolean };
    expect(json.ok).toBe(false);
    expect(json.fallbackToManual).toBe(true);
  });

  it("keeps saved report accessible with honest email status when Resend is unconfigured or fails", async () => {
    delete process.env.RESEND_API_KEY;
    const workloads = WORKLOAD_PRESETS[0]!.workloads;
    const portfolio = optimizePortfolio(workloads);
    const { report } = await savePublicReport(portfolio, workloads);

    const req = new NextRequest("http://localhost:3000/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "5.6.7.8" },
      body: JSON.stringify({
        reportId: report.id,
        email: "engineer@example.com",
        companyName: "Secret Corp",
        ctaIntent: "save_report",
        priceAlertOptIn: false,
        marketingConsent: false,
      }),
    });

    const res = await leadsPost(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      emailStatus: string;
      reportUrl: string;
    };
    expect(json.ok).toBe(true);
    expect(json.emailStatus).toBe("skipped");
    expect(json.reportUrl).toContain(`/report/${report.id}`);
  });
});
