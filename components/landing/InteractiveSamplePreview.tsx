"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { WORKLOAD_PRESETS } from "@/lib/presets/workloads";
import { optimizePortfolio } from "@/lib/cost-engine/engine";

const PREVIEW_PRESETS = WORKLOAD_PRESETS.slice(0, 2).map((preset) => ({
  preset,
  result: optimizePortfolio(preset.workloads),
}));

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value < 10 ? 2 : 0,
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

export function InteractiveSamplePreview() {
  const [selectedSlug, setSelectedSlug] = useState<string>(
    PREVIEW_PRESETS[0]!.preset.slug
  );

  const selectedEntry =
    PREVIEW_PRESETS.find((p) => p.preset.slug === selectedSlug) ??
    PREVIEW_PRESETS[0]!;
  const activePreset = selectedEntry.preset;
  const result = selectedEntry.result;

  const stackSummary = result.workloads
    .map((w) => `${w.currentModel.displayName} → ${w.recommendedModel.displayName}`)
    .join(" · ");

  const leverRows = [
    {
      label: "Quality-safe model downgrade",
      value: result.leverTotals.downgrade,
      note: "Cheaper models whose task quality tier meets your requirement.",
    },
    {
      label: `Easy-request routing (${result.routingEasySplitPct}%)`,
      value: result.leverTotals.routing,
      note: "Mutually exclusive with full downgrade—never double-counted.",
    },
    {
      label: "Prompt caching",
      value: result.leverTotals.caching,
      note: "Uses each selected model's actual cache write/read rates and min tokens.",
    },
    {
      label: "24h Batch API",
      value: result.leverTotals.batch,
      note: "Applied only to deferrable traffic on models supporting batch pricing.",
    },
    {
      label: `Meterline committed capacity (${result.committedDiscountPct}% assumption)`,
      value: result.leverTotals.committed,
      note: "Modeled assignment assumption on remaining eligible spend.",
    },
  ].filter((row) => row.value > 0 || row.label.includes("Batch"));

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-xl border-b border-slate-200 bg-slate-50 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Illustrative example
          </span>
          <span className="text-xs text-slate-600">
            Live output from TokenPilot&apos;s deterministic engine
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Illustrative workload scenarios"
          className="flex flex-wrap gap-1.5"
        >
          {PREVIEW_PRESETS.map(({ preset: item }) => {
            const active = item.slug === activePreset.slug;
            return (
              <button
                key={item.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedSlug(item.slug)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-navy-950 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <p className="text-sm text-slate-700">{activePreset.description}</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs font-medium text-slate-500">Current Spend</p>
            <p className="mt-1 font-mono text-xl font-semibold text-navy-950 tabular-nums">
              {formatUsd(result.totalCurrentMonthlyCost)}
              <span className="text-xs font-normal text-slate-500">/mo</span>
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
            <p className="text-xs font-medium text-emerald-800">
              Optimized Spend
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-emerald-800 tabular-nums">
              {formatUsd(result.totalOptimizedMonthlyCost)}
              <span className="text-xs font-normal text-emerald-700">/mo</span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <p className="text-xs font-medium text-slate-500">Annual Savings</p>
            <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
              {formatUsd(result.totalAnnualSavings)}
              <span className="text-xs font-normal text-slate-500">/yr</span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <p className="text-xs font-medium text-slate-500">Reduction</p>
            <p className="mt-1 font-mono text-xl font-semibold text-navy-950 tabular-nums">
              {Math.round(result.totalSavingsPct)}%
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-slate-200">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600">
            Sequential waterfall ({stackSummary})
          </div>
          <ul className="divide-y divide-slate-100">
            {leverRows.map((lever) => (
              <li
                key={lever.label}
                className="flex flex-col justify-between gap-1 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-navy-950">
                    {lever.label}
                  </p>
                  <p className="text-xs text-slate-600">{lever.note}</p>
                </div>
                <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                  {lever.value > 0 ? `-${formatUsd(lever.value)}/mo` : "$0/mo"}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Calculated live from catalog snapshot dated {result.catalogDate}.
          </p>
          <Link
            href={`/calculator?preset=${activePreset.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-navy-950 hover:underline"
          >
            Open this preset in the calculator
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
