"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Printer,
  Share2,
} from "lucide-react";
import { QUALITY_TIER_LABELS } from "@/lib/model-tiers/tiers";
import { buildMarkdownAuditReport } from "@/lib/export/markdown-report";
import { LeadCaptureCard } from "@/components/results/LeadCaptureCard";
import type { PortfolioOptimizationResult, WorkloadInput } from "@/types/workload";

const SavingsChart = dynamic(
  () => import("@/components/results/SavingsChart").then((m) => m.SavingsChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 rounded-xl border border-slate-200 bg-slate-50 p-6 text-xs text-slate-500">
        Loading savings waterfall chart...
      </div>
    ),
  }
);

interface ResultsDashboardProps {
  portfolio: PortfolioOptimizationResult;
  workloads: WorkloadInput[];
  publicMode?: boolean;
  publicReportId?: string;
  publicCreatedAt?: string;
  onEditInputs?: () => void;
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value > 0 && value < 10 ? 2 : 0,
    maximumFractionDigits: value > 0 && value < 10 ? 2 : 0,
  }).format(value);
}

export function ResultsDashboard({
  portfolio,
  workloads,
  publicMode = false,
  publicReportId,
  publicCreatedAt,
  onEditInputs,
}: ResultsDashboardProps) {
  const [savedReportId, setSavedReportId] = useState<string | null>(
    publicReportId ?? null
  );
  const [savedReportUrl, setSavedReportUrl] = useState<string | null>(
    publicReportId ? `/report/${publicReportId}` : null
  );
  const [savingLink, setSavingLink] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function ensureReportSaved(): Promise<string | null> {
    if (savedReportId) return savedReportId;
    setSavingLink(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reportId?: string;
        reportUrl?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.reportId) {
        setSaveError(data.message || "Unable to save public snapshot.");
        return null;
      }
      setSavedReportId(data.reportId);
      setSavedReportUrl(data.reportUrl ?? `/report/${data.reportId}`);
      return data.reportId;
    } catch {
      setSaveError("Network error while creating shareable link.");
      return null;
    } finally {
      setSavingLink(false);
    }
  }

  async function handleCopyShareLink() {
    setSaveError(null);
    let urlToCopy = savedReportUrl;
    if (!urlToCopy) {
      const id = await ensureReportSaved();
      if (!id) return;
      urlToCopy = `${window.location.origin}/report/${id}`;
    } else if (urlToCopy.startsWith("/")) {
      urlToCopy = `${window.location.origin}${urlToCopy}`;
    }

    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setSaveError(`Report link ready: ${urlToCopy}`);
    }
  }

  function handleDownloadMarkdown() {
    const shareUrl = savedReportUrl
      ? savedReportUrl.startsWith("/")
        ? `${window.location.origin}${savedReportUrl}`
        : savedReportUrl
      : null;
    const md = buildMarkdownAuditReport(portfolio, shareUrl);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tokenpilot-audit-${portfolio.catalogDate}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {publicMode ? "Public Cost Optimization Snapshot" : "Optimization Results"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950">
            {publicMode
              ? "Shared LLM Cost Audit"
              : "Your Deterministic Savings Report"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Pricing snapshot date: {portfolio.catalogDate}
            {publicCreatedAt
              ? ` · Generated ${new Date(publicCreatedAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })} UTC`
              : ""}
            {publicMode ? " · Contact details stripped for privacy" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          {!publicMode && onEditInputs && (
            <button
              type="button"
              onClick={onEditInputs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-950 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Workloads
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-950 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Audit (.md)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-950 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            disabled={savingLink}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Link Copied
              </>
            ) : savingLink ? (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Generating Link...
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Public Report Link
              </>
            )}
          </button>
          {savedReportId && !publicMode && (
            <Link
              href={`/report/${savedReportId}`}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              Open Public Page
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {saveError && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          {saveError}
        </p>
      )}

      {/* Headline Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Current Monthly Spend</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-950 tabular-nums">
            {formatUsd(portfolio.totalCurrentMonthlyCost)}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-medium text-emerald-900">Optimized Monthly</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-800 tabular-nums">
            {formatUsd(portfolio.totalOptimizedMonthlyCost)}
          </p>
          <p className="mt-1 text-[11px] text-emerald-800">
            Provider-only: {formatUsd(portfolio.totalProviderOptimizedMonthlyCost)}/mo
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Monthly Savings</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatUsd(portfolio.totalMonthlySavings)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Annual Savings</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatUsd(portfolio.totalAnnualSavings)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Reduction</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-950 tabular-nums">
            {Math.round(portfolio.totalSavingsPct)}%
          </p>
        </div>
      </div>

      {/* Savings Waterfall Chart */}
      <SavingsChart portfolio={portfolio} />

      {/* Per-Workload Breakdown & Alternatives */}
      <div className="space-y-6">
        <h3 className="text-lg font-semibold text-navy-950">
          Per-workload recommendations ({portfolio.workloads.length})
        </h3>

        {portfolio.workloads.map((w) => (
          <article
            key={w.workloadId}
            className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <h4 className="text-base font-semibold text-navy-950">
                  {w.workloadName}
                </h4>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
                  <span className="font-medium">{w.currentModel.displayName}</span>
                  <span className="font-mono text-xs text-slate-500">
                    ({formatUsd(w.currentMonthlyCost)}/mo)
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span className="font-semibold text-emerald-800">
                    {w.allocationStrategy === "routing"
                      ? `70% ${w.currentModel.displayName} + 30% ${w.recommendedModel.displayName}`
                      : w.recommendedModel.displayName}
                  </span>
                  <span className="font-mono text-xs text-emerald-700">
                    ({formatUsd(w.optimizedMonthlyCost)}/mo)
                  </span>
                </p>
              </div>

              <div className="shrink-0 text-left sm:text-right">
                <p className="text-xs text-slate-500">Workload Savings</p>
                <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                  {formatUsd(w.monthlySavings)}/mo ({Math.round(w.savingsPct)}%)
                </p>
              </div>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {w.recommendationReason}
            </p>

            {/* Sequential Lever Chips */}
            <div className="mt-4 grid gap-2 sm:grid-cols-5">
              {w.levers.map((lever) => (
                <div
                  key={lever.lever}
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    lever.applied
                      ? lever.isAssumption
                        ? "border-slate-300 bg-slate-50"
                        : "border-emerald-200 bg-emerald-50/50"
                      : "border-slate-100 bg-slate-50/50 text-slate-500"
                  }`}
                >
                  <p className="font-medium text-navy-950">{lever.label}</p>
                  <p className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
                    -{formatUsd(lever.monthlySavings)}/mo
                  </p>
                </div>
              ))}
            </div>

            {/* Top 3 Eligible Alternatives */}
            <div className="mt-5">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Top Eligible Model Alternatives
              </h5>

              {w.topAlternatives.length > 0 ? (
                <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">Model</th>
                        <th className="px-3 py-2 font-medium">List Price / 1M</th>
                        <th className="px-3 py-2 font-medium">Quality Tier</th>
                        <th className="px-3 py-2 font-medium">Projected / mo</th>
                        <th className="px-3 py-2 font-medium">Savings vs Current</th>
                        <th className="px-3 py-2 font-medium">Trade-off</th>
                        <th className="px-3 py-2 font-medium">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {w.topAlternatives.map((alt) => (
                        <tr key={alt.modelId}>
                          <td className="px-3 py-2.5 font-medium text-navy-950">
                            {alt.displayName}
                            <span className="block text-[11px] font-normal text-slate-500">
                              {alt.providerName}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700 tabular-nums">
                            ${alt.inputPer1M.toFixed(2)} in / ${alt.outputPer1M.toFixed(2)} out
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-800">
                              {QUALITY_TIER_LABELS[alt.qualityTier]}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-navy-950 tabular-nums">
                            {formatUsd(alt.projectedMonthlyCost)}/mo
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-emerald-700 tabular-nums">
                            {formatUsd(alt.monthlySavingsVsCurrent)}/mo
                          </td>
                          <td className="max-w-xs px-3 py-2.5 text-slate-600">
                            {alt.tradeOff}
                          </td>
                          <td className="px-3 py-2.5">
                            <a
                              href={alt.pricingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                            >
                              Pricing
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {w.fewerThanThreeReason && (
                <p className="mt-2 text-xs text-slate-600">
                  {w.fewerThanThreeReason}
                </p>
              )}
            </div>

            {/* Assumptions & Warnings */}
            <div className="mt-4 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600 sm:grid-cols-2">
              <div>
                <p className="font-semibold text-navy-950">Assumptions applied</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {w.assumptions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="flex items-center gap-1 font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  Validation &amp; caveats
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {w.warnings.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Lead capture / conditional CTA shown ONLY after results in interactive mode */}
      {!publicMode && (
        <LeadCaptureCard
          portfolio={portfolio}
          workloads={workloads}
          savedReportId={savedReportId}
          onEnsureReportSaved={ensureReportSaved}
        />
      )}

      {publicMode && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div>
            <p className="text-sm font-semibold text-navy-950">
              Want to model your own LLM workloads?
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Adjust token counts, task types, or test plain-English intake without signing up.
            </p>
          </div>
          <Link
            href="/calculator"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-950 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Open Calculator
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
