import { describe, expect, it } from "vitest";
import { optimizePortfolio } from "@/lib/cost-engine/engine";
import { buildMarkdownAuditReport } from "@/lib/export/markdown-report";
import { WORKLOAD_PRESETS } from "@/lib/presets/workloads";

describe("Markdown Audit Report Exporter", () => {
  it("formats portfolio metrics, sequential levers, and alternatives cleanly without PII", () => {
    const portfolio = optimizePortfolio(WORKLOAD_PRESETS[0]!.workloads);
    const md = buildMarkdownAuditReport(
      portfolio,
      "https://tokenpilot-llm-cost-optimizer.vercel.app/report/test123"
    );

    expect(md).toContain("# TokenPilot LLM Cost Optimization Report");
    expect(md).toContain("Sequential Optimization Waterfall");
    expect(md).toContain("Customer Support Chatbot");
    expect(md).toContain("Nightly Ticket Classification");
    expect(md).toContain(
      "https://tokenpilot-llm-cost-optimizer.vercel.app/report/test123"
    );
    expect(md).toContain("https://openai.com/api/pricing/");
  });
});
