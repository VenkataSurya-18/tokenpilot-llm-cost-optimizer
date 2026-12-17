import type { PortfolioOptimizationResult } from "@/types/workload";

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value > 0 && value < 10 ? 2 : 0,
    maximumFractionDigits: value > 0 && value < 10 ? 2 : 0,
  }).format(value);
}

export function buildMarkdownAuditReport(
  portfolio: PortfolioOptimizationResult,
  publicReportUrl?: string | null
): string {
  const lines: string[] = [
    "# TokenPilot LLM Cost Optimization Report",
    "",
    `- **Pricing snapshot date:** ${portfolio.catalogDate}`,
    `- **Current monthly spend:** ${formatUsd(portfolio.totalCurrentMonthlyCost)}/mo`,
    `- **Optimized monthly spend (incl. Meterline 20% assumption):** ${formatUsd(portfolio.totalOptimizedMonthlyCost)}/mo`,
    `- **Provider-only optimized spend:** ${formatUsd(portfolio.totalProviderOptimizedMonthlyCost)}/mo`,
    `- **Estimated monthly savings:** ${formatUsd(portfolio.totalMonthlySavings)}/mo (${Math.round(portfolio.totalSavingsPct)}%)`,
    `- **Estimated annual savings:** ${formatUsd(portfolio.totalAnnualSavings)}/yr`,
  ];

  if (publicReportUrl) {
    lines.push(`- **Public snapshot URL:** ${publicReportUrl}`);
  }

  lines.push(
    "",
    "## Sequential Optimization Waterfall",
    "",
    "| Lever | Monthly Savings |",
    "| :--- | ---: |",
    `| Quality-safe model downgrade | ${formatUsd(portfolio.leverTotals.downgrade)}/mo |`,
    `| Easy-request routing (${portfolio.routingEasySplitPct}%) | ${formatUsd(portfolio.leverTotals.routing)}/mo |`,
    `| Prompt caching | ${formatUsd(portfolio.leverTotals.caching)}/mo |`,
    `| 24h Batch API | ${formatUsd(portfolio.leverTotals.batch)}/mo |`,
    `| Meterline committed capacity (${portfolio.committedDiscountPct}% assignment assumption) | ${formatUsd(portfolio.leverTotals.committed)}/mo |`,
    "",
    "## Per-Workload Breakdown"
  );

  for (const w of portfolio.workloads) {
    const targetName =
      w.allocationStrategy === "routing"
        ? `70% ${w.currentModel.displayName} + 30% ${w.recommendedModel.displayName}`
        : w.recommendedModel.displayName;

    lines.push(
      "",
      `### ${w.workloadName}`,
      `- **Current:** ${w.currentModel.displayName} (${formatUsd(w.currentMonthlyCost)}/mo)`,
      `- **Recommended:** ${targetName} (${formatUsd(w.optimizedMonthlyCost)}/mo)`,
      `- **Savings:** ${formatUsd(w.monthlySavings)}/mo (${Math.round(w.savingsPct)}%)`,
      `- **Rationale:** ${w.recommendationReason}`
    );

    if (w.topAlternatives.length > 0) {
      lines.push("", "**Top Eligible Alternatives:**", "");
      lines.push("| Model | List Price / 1M | Tier | Projected / mo | Savings vs Current | Source |");
      lines.push("| :--- | :--- | :--- | ---: | ---: | :--- |");
      for (const alt of w.topAlternatives) {
        lines.push(
          `| ${alt.displayName} (${alt.providerName}) | $${alt.inputPer1M.toFixed(2)} in / $${alt.outputPer1M.toFixed(2)} out | ${alt.qualityTier} | ${formatUsd(alt.projectedMonthlyCost)}/mo | ${formatUsd(alt.monthlySavingsVsCurrent)}/mo | ${alt.pricingUrl} |`
        );
      }
    } else if (w.fewerThanThreeReason) {
      lines.push("", `_${w.fewerThanThreeReason}_`);
    }

    if (w.warnings.length > 0) {
      lines.push("", "**Caveats:**");
      for (const warn of w.warnings) {
        lines.push(`- ${warn}`);
      }
    }
  }

  lines.push(
    "",
    "---",
    "_Generated deterministically by TokenPilot (Meterline fictional assignment project). Validate alternative models on representative production prompts before switching._"
  );

  return lines.join("\n");
}
