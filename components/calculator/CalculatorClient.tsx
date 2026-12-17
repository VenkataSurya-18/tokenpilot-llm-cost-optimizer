"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  Calculator,
  Copy,
  FileSpreadsheet,
  Info,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { WORKLOAD_PRESETS, getPresetBySlug } from "@/lib/presets/workloads";
import type {
  ModelTier,
  PortfolioOptimizationResult,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadFieldKey,
  WorkloadInput,
} from "@/types/workload";

const ResultsDashboard = dynamic(
  () =>
    import("@/components/results/ResultsDashboard").then(
      (m) => m.ResultsDashboard
    ),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
        Loading savings report...
      </div>
    ),
  }
);

export interface CalculatorModelOption {
  id: string;
  providerId: ProviderId;
  displayName: string;
  tier: ModelTier;
  inputPer1M: number;
  outputPer1M: number;
}

const STORAGE_KEY = "tokenpilot.workloads.v1";

interface WorkloadDraft {
  id: string;
  name: string;
  providerId: ProviderId;
  modelId: string;
  monthlyRequests: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPct: string;
  batchEligiblePct: string;
  inferredFields?: Partial<Record<WorkloadFieldKey, boolean>>;
}

function toDraft(w: WorkloadInput): WorkloadDraft {
  return {
    id: w.id,
    name: w.name,
    providerId: w.providerId,
    modelId: w.modelId,
    monthlyRequests: String(w.monthlyRequests),
    avgInputTokens: String(w.avgInputTokens),
    avgOutputTokens: String(w.avgOutputTokens),
    taskType: w.taskType,
    qualityRequirement: w.qualityRequirement,
    repeatedPrefixPct: String(w.repeatedPrefixPct),
    batchEligiblePct: String(w.batchEligiblePct),
    inferredFields: w.inferredFields,
  };
}

function createEmptyDraft(index: number): WorkloadDraft {
  return {
    id: `wl-${Date.now()}-${index}`,
    name: `Workload ${index}`,
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: "40000",
    avgInputTokens: "2000",
    avgOutputTokens: "400",
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: "50",
    batchEligiblePct: "0",
  };
}

function parseStrictNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

const EXAMPLE_PLAIN_ENGLISH =
  "We run a support chatbot on GPT-4-class models with around 40,000 monthly conversations, a long repeated system prompt, and a nightly job that classifies 200,000 support tickets.";

function InferredBadge({
  draft,
  field,
}: {
  draft: WorkloadDraft;
  field: WorkloadFieldKey;
}) {
  if (!draft.inferredFields?.[field]) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
      Inferred
    </span>
  );
}

export function CalculatorClient({
  models,
  providers,
  taskTypeLabels,
  qualityRequirementLabels,
}: {
  models: CalculatorModelOption[];
  providers: Array<{ id: ProviderId; name: string }>;
  taskTypeLabels: Record<TaskType, string>;
  qualityRequirementLabels: Record<QualityRequirement, string>;
}) {
  const modelsById = useMemo(
    () => new Map(models.map((m) => [m.id, m])),
    [models]
  );

  const [drafts, setDrafts] = useState<WorkloadDraft[]>(() =>
    WORKLOAD_PRESETS[0]!.workloads.map(toDraft)
  );

  const hasHydratedRef = useRef(false);

  // Plain-English AI Intake state
  const [plainText, setPlainText] = useState("");
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReviewNote, setAiReviewNote] = useState<string | null>(null);

  // CSV Usage Import state
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvNotice, setCsvNotice] = useState<{
    message: string;
    warnings: string[];
  } | null>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

  // Validation & calculation output state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [calculating, setCalculating] = useState(false);
  const [validatedWorkloads, setValidatedWorkloads] = useState<
    WorkloadInput[] | null
  >(null);
  const [portfolioResult, setPortfolioResult] =
    useState<PortfolioOptimizationResult | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);

  // Restore ?preset= query param or saved localStorage workloads on mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const presetSlug = new URLSearchParams(window.location.search).get(
        "preset"
      );
      const urlPreset = getPresetBySlug(presetSlug);
      if (urlPreset) {
        setDrafts(urlPreset.workloads.map(toDraft));
        hasHydratedRef.current = true;
        return;
      }

      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as WorkloadDraft[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrafts(parsed);
          }
        }
      } catch {
        // Ignore corrupt localStorage gracefully
      }
      hasHydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Check AI intake availability cleanly on idle without blocking initial hydration
  useEffect(() => {
    let active = true;
    const checkAvailability = () => {
      fetch("/api/intake")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { available?: boolean } | null) => {
          if (active && data) {
            setAiAvailable(Boolean(data.available));
          }
        })
        .catch(() => {
          if (active) setAiAvailable(false);
        });
    };

    if ("requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(checkAvailability, { timeout: 600 });
      return () => {
        active = false;
        window.cancelIdleCallback(idleId);
      };
    }

    const timer = setTimeout(checkAvailability, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  // Persist form state across page reloads
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [drafts]);

  function clearInferredFlag(index: number, field: WorkloadFieldKey) {
    setDrafts((prev) =>
      prev.map((d, i) => {
        if (i !== index || !d.inferredFields?.[field]) return d;
        const nextFlags = { ...d.inferredFields };
        delete nextFlags[field];
        return { ...d, inferredFields: nextFlags };
      })
    );
  }

  function updateDraftField<K extends keyof WorkloadDraft>(
    index: number,
    field: K,
    value: WorkloadDraft[K]
  ) {
    setDrafts((prev) =>
      prev.map((d, i) => {
        if (i !== index) return d;
        const next = { ...d, [field]: value };
        if (field === "providerId") {
          const providerModels = models.filter((m) => m.providerId === value);
          if (providerModels[0]) {
            next.modelId = providerModels[0].id;
          }
        }
        return next;
      })
    );
    if (field !== "id" && field !== "inferredFields") {
      clearInferredFlag(index, field as WorkloadFieldKey);
    }
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy[`${index}.${String(field)}`];
      delete copy._form;
      return copy;
    });
  }

  function addWorkload() {
    setDrafts((prev) => {
      if (prev.length >= 12) return prev;
      return [...prev, createEmptyDraft(prev.length + 1)];
    });
  }

  function duplicateWorkload(index: number) {
    setDrafts((prev) => {
      if (prev.length >= 12) return prev;
      const source = prev[index];
      if (!source) return prev;
      const copy: WorkloadDraft = {
        ...source,
        id: `wl-${Date.now()}-${prev.length + 1}`,
        name: `${source.name} (Copy)`.slice(0, 80),
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  }

  function removeWorkload(index: number) {
    setDrafts((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
    setFieldErrors({});
  }

  function loadPreset(slug: string) {
    const preset = getPresetBySlug(slug);
    if (!preset) return;
    setDrafts(preset.workloads.map(toDraft));
    setFieldErrors({});
    setAiReviewNote(null);
    setAiError(null);
    setPortfolioResult(null);
  }

  function resetAll() {
    setDrafts([createEmptyDraft(1)]);
    setPlainText("");
    setFieldErrors({});
    setAiError(null);
    setAiReviewNote(null);
    setCsvError(null);
    setCsvNotice(null);
    setPortfolioResult(null);
    setValidatedWorkloads(null);
    if (csvFileInputRef.current) {
      csvFileInputRef.current.value = "";
    }
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  async function applyCsvText(rawCsv: string, sourceLabel: string) {
    setCsvError(null);
    setCsvNotice(null);

    const { parseUsageCsv } = await import("@/lib/import/csv-usage");
    const parsed = parseUsageCsv(rawCsv);
    if (!parsed.ok) {
      setCsvError(parsed.error);
      return;
    }

    setDrafts(parsed.workloads.map(toDraft));
    setFieldErrors({});
    setAiError(null);
    setAiReviewNote(null);
    setPortfolioResult(null);
    setValidatedWorkloads(null);
    setCsvNotice({
      message: `Imported ${parsed.workloads.length} workload${parsed.workloads.length === 1 ? "" : "s"} from ${sourceLabel} (${parsed.summary.rowsProcessed} rows processed). Review task types and quality bars below before calculating.`,
      warnings: parsed.summary.warnings,
    });
  }

  async function handleLoadSampleCsv() {
    const { SAMPLE_OPENAI_USAGE_CSV } = await import("@/lib/import/csv-usage");
    await applyCsvText(SAMPLE_OPENAI_USAGE_CSV, "sample OpenAI usage CSV");
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_048_576) {
      setCsvError("Selected CSV file exceeds the 1 MB size limit.");
      return;
    }
    try {
      const text = await file.text();
      await applyCsvText(text, file.name);
    } catch {
      setCsvError("Unable to read the selected CSV file.");
    }
  }

  async function handleAiParse(e: React.FormEvent) {
    e.preventDefault();
    setAiError(null);
    setAiReviewNote(null);

    const trimmed = plainText.trim();
    if (trimmed.length < 10) {
      setAiError(
        "Please describe your workload in at least 10 characters, or enter your lines manually below."
      );
      return;
    }

    setAiLoading(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        workloads?: WorkloadInput[];
        assumptionsNote?: string;
        message?: string;
      };

      if (!res.ok || !data.ok || !data.workloads?.length) {
        setAiError(
          data.message ||
            "AI intake could not parse your description. Please use the manual form below."
        );
        return;
      }

      // Populate form for mandatory user review—NEVER calculate automatically!
      setDrafts(data.workloads.map(toDraft));
      setFieldErrors({});
      setPortfolioResult(null);
      setValidatedWorkloads(null);
      setAiReviewNote(
        data.assumptionsNote ||
          "Fields marked 'Inferred' were estimated from your text. Review and adjust them before calculating."
      );
    } catch {
      setAiError(
        "Network error reaching AI intake. You can still configure every workload manually below."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const candidateWorkloads = drafts.map((d, idx) => {
      const monthlyRequests = parseStrictNumber(d.monthlyRequests);
      const avgInputTokens = parseStrictNumber(d.avgInputTokens);
      const avgOutputTokens = parseStrictNumber(d.avgOutputTokens);
      const repeatedPrefixPct = parseStrictNumber(d.repeatedPrefixPct);
      const batchEligiblePct = parseStrictNumber(d.batchEligiblePct);

      if (Number.isNaN(monthlyRequests)) {
        nextErrors[`${idx}.monthlyRequests`] = "Enter a valid number (0 or higher)";
      }
      if (Number.isNaN(avgInputTokens)) {
        nextErrors[`${idx}.avgInputTokens`] = "Enter a valid number (0 or higher)";
      }
      if (Number.isNaN(avgOutputTokens)) {
        nextErrors[`${idx}.avgOutputTokens`] = "Enter a valid number (0 or higher)";
      }
      if (Number.isNaN(repeatedPrefixPct)) {
        nextErrors[`${idx}.repeatedPrefixPct`] = "Enter a percentage from 0 to 100";
      }
      if (Number.isNaN(batchEligiblePct)) {
        nextErrors[`${idx}.batchEligiblePct`] = "Enter a percentage from 0 to 100";
      }

      return {
        id: d.id,
        name: d.name.trim(),
        providerId: d.providerId,
        modelId: d.modelId,
        monthlyRequests,
        avgInputTokens,
        avgOutputTokens,
        taskType: d.taskType,
        qualityRequirement: d.qualityRequirement,
        repeatedPrefixPct,
        batchEligiblePct,
      };
    });

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setCalculating(true);
    try {
      const [{ workloadArraySchema }, { optimizePortfolio }] = await Promise.all([
        import("@/lib/validation/schemas"),
        import("@/lib/cost-engine/engine"),
      ]);

      const parsed = workloadArraySchema.safeParse(candidateWorkloads);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const pathKey = issue.path.join(".");
          nextErrors[pathKey || "_form"] = issue.message;
        }
        setFieldErrors(nextErrors);
        return;
      }

      setFieldErrors({});
      const computed = optimizePortfolio(parsed.data);
      setValidatedWorkloads(parsed.data);
      setPortfolioResult(computed);

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    } finally {
      setCalculating(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          TokenPilot Calculator
        </p>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-navy-950">
          Model your LLM workloads &amp; uncover savings
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Start with plain English or fill the structured workload builder
          directly. Your inputs persist locally in your browser—no login or
          email required.
        </p>
      </div>

      {/* Plain-English AI Intake Card */}
      <section
        aria-label="Plain-English AI Workload Intake"
        className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-navy-950">
              Describe your workload in plain English (optional)
            </h2>
            {aiAvailable === true && (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200">
                AI parser ready
              </span>
            )}
            {aiAvailable === false && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                AI key unconfigured · Manual form active
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {plainText.length > 0 && (
              <button
                type="button"
                onClick={() => setPlainText("")}
                className="text-xs font-medium text-slate-500 hover:text-navy-950 hover:underline"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setPlainText(EXAMPLE_PLAIN_ENGLISH)}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Insert example description
            </button>
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Our server-side AI parser extracts structured fields and marks
          anything it had to estimate. Cost math always runs deterministically in
          code after you review.
        </p>

        <form onSubmit={handleAiParse} className="mt-3.5 space-y-3">
          <label htmlFor="plain-english-input" className="sr-only">
            Plain-English workload description
          </label>
          <textarea
            id="plain-english-input"
            rows={3}
            maxLength={2500}
            value={plainText}
            onChange={(e) => setPlainText(e.target.value)}
            placeholder={EXAMPLE_PLAIN_ENGLISH}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-950 placeholder:text-slate-400"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 tabular-nums">
              {plainText.length} / 2,500 characters
            </span>
            <button
              type="submit"
              disabled={aiLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-950 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {aiLoading ? "Extracting fields..." : "Extract Workload Fields"}
            </button>
          </div>
        </form>

        {aiError && (
          <div
            role="alert"
            data-testid="ai-fallback-alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{aiError}</span>
          </div>
        )}

        {aiReviewNote && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-950"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Review extracted values below before calculating
              </p>
              <p className="mt-0.5 text-teal-900">{aiReviewNote}</p>
            </div>
          </div>
        )}
      </section>

      {/* CSV Usage Import Card */}
      <section
        aria-label="Import OpenAI or Anthropic Usage CSV"
        className="mt-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-navy-950">
              Or import an OpenAI / Anthropic usage CSV export
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleLoadSampleCsv}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-navy-950 hover:bg-slate-100"
            >
              Load sample OpenAI CSV
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload CSV</span>
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="sr-only"
                aria-label="Upload OpenAI or Anthropic usage CSV file"
              />
            </label>
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Parsed 100% locally in your browser (max 1 MB). Supports columns like{" "}
          <code className="font-mono text-[11px]">model</code>,{" "}
          <code className="font-mono text-[11px]">n_requests</code>,{" "}
          <code className="font-mono text-[11px]">input_tokens</code>,{" "}
          <code className="font-mono text-[11px]">output_tokens</code>, and{" "}
          <code className="font-mono text-[11px]">cached_tokens</code>.
        </p>

        {csvError && (
          <div
            role="alert"
            data-testid="csv-import-error"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{csvError}</span>
          </div>
        )}

        {csvNotice && (
          <div
            role="status"
            data-testid="csv-import-notice"
            className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-950"
          >
            <p className="font-semibold">{csvNotice.message}</p>
            {csvNotice.warnings.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-teal-900">
                {csvNotice.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Preset & Utility Toolbar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Presets:</span>
          {WORKLOAD_PRESETS.map((preset) => (
            <button
              key={preset.slug}
              type="button"
              onClick={() => loadPreset(preset.slug)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-navy-950"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={resetAll}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-navy-950"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset form
        </button>
      </div>

      {/* Multi-Workload Manual Form */}
      <form onSubmit={handleCalculate} className="mt-4 space-y-5" noValidate>
        {drafts.map((draft, index) => {
          const providerModels = models.filter(
            (m) => m.providerId === draft.providerId
          );
          const selectedModel = modelsById.get(draft.modelId);
          const reqVal = parseStrictNumber(draft.monthlyRequests);
          const inVal = parseStrictNumber(draft.avgInputTokens);
          const outVal = parseStrictNumber(draft.avgOutputTokens);
          const hasValidPreview =
            selectedModel &&
            !Number.isNaN(reqVal) &&
            reqVal >= 0 &&
            !Number.isNaN(inVal) &&
            inVal >= 0 &&
            !Number.isNaN(outVal) &&
            outVal >= 0;
          const liveBaselineUsd = hasValidPreview
            ? ((reqVal * inVal) / 1_000_000) * selectedModel.inputPer1M +
              ((reqVal * outVal) / 1_000_000) * selectedModel.outputPer1M
            : null;

          return (
            <fieldset
              key={draft.id}
              className={`${index > 0 ? "below-fold " : ""}rounded-xl border border-slate-200 bg-white p-5 sm:p-6`}
            >
              <legend className="sr-only">
                Workload {index + 1}: {draft.name}
              </legend>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 font-mono text-xs font-semibold text-navy-950">
                    {index + 1}
                  </span>
                  <span className="text-sm font-semibold text-navy-950">
                    {draft.name.trim() || `Workload ${index + 1}`}
                  </span>
                  {selectedModel && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                      ${selectedModel.inputPer1M.toFixed(2)} in / $
                      {selectedModel.outputPer1M.toFixed(2)} out per 1M
                    </span>
                  )}
                  {liveBaselineUsd !== null && (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800 tabular-nums">
                      Est. baseline: $
                      {liveBaselineUsd.toLocaleString("en-US", {
                        minimumFractionDigits: liveBaselineUsd > 0 && liveBaselineUsd < 10 ? 2 : 0,
                        maximumFractionDigits: liveBaselineUsd > 0 && liveBaselineUsd < 10 ? 2 : 0,
                      })}
                      /mo
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => duplicateWorkload(index)}
                    disabled={drafts.length >= 12}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Duplicate
                  </button>
                  {drafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeWorkload(index)}
                      aria-label={`Remove workload ${draft.name || index + 1}`}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Workload Name */}
                <div>
                  <label
                    htmlFor={`wl-name-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Workload name
                    <InferredBadge draft={draft} field="name" />
                  </label>
                  <input
                    id={`wl-name-${draft.id}`}
                    type="text"
                    value={draft.name}
                    onChange={(e) => updateDraftField(index, "name", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-950"
                  />
                  {fieldErrors[`${index}.name`] && (
                    <p className="mt-1 text-xs text-rose-700">
                      {fieldErrors[`${index}.name`]}
                    </p>
                  )}
                </div>

                {/* Provider */}
                <div>
                  <label
                    htmlFor={`wl-provider-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Current provider
                    <InferredBadge draft={draft} field="providerId" />
                  </label>
                  <select
                    id={`wl-provider-${draft.id}`}
                    value={draft.providerId}
                    onChange={(e) =>
                      updateDraftField(
                        index,
                        "providerId",
                        e.target.value as ProviderId
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Model */}
                <div>
                  <label
                    htmlFor={`wl-model-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Current model
                    <InferredBadge draft={draft} field="modelId" />
                  </label>
                  <select
                    id={`wl-model-${draft.id}`}
                    value={draft.modelId}
                    onChange={(e) =>
                      updateDraftField(index, "modelId", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950"
                  >
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} ({m.tier})
                      </option>
                    ))}
                  </select>
                  {fieldErrors[`${index}.modelId`] && (
                    <p className="mt-1 text-xs text-rose-700">
                      {fieldErrors[`${index}.modelId`]}
                    </p>
                  )}
                </div>

                {/* Monthly Requests */}
                <div>
                  <label
                    htmlFor={`wl-requests-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Monthly requests
                    <InferredBadge draft={draft} field="monthlyRequests" />
                  </label>
                  <input
                    id={`wl-requests-${draft.id}`}
                    type="text"
                    inputMode="numeric"
                    value={draft.monthlyRequests}
                    onChange={(e) =>
                      updateDraftField(index, "monthlyRequests", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-navy-950 tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Total API calls per month (0 or higher).
                  </p>
                  {fieldErrors[`${index}.monthlyRequests`] && (
                    <p className="mt-0.5 text-xs text-rose-700">
                      {fieldErrors[`${index}.monthlyRequests`]}
                    </p>
                  )}
                </div>

                {/* Avg Input Tokens */}
                <div>
                  <label
                    htmlFor={`wl-input-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Avg input tokens / request
                    <InferredBadge draft={draft} field="avgInputTokens" />
                  </label>
                  <input
                    id={`wl-input-${draft.id}`}
                    type="text"
                    inputMode="numeric"
                    value={draft.avgInputTokens}
                    onChange={(e) =>
                      updateDraftField(index, "avgInputTokens", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-navy-950 tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    ~750 words ≈ 1,000 tokens (system prompt + context + user).
                  </p>
                  {fieldErrors[`${index}.avgInputTokens`] && (
                    <p className="mt-0.5 text-xs text-rose-700">
                      {fieldErrors[`${index}.avgInputTokens`]}
                    </p>
                  )}
                </div>

                {/* Avg Output Tokens */}
                <div>
                  <label
                    htmlFor={`wl-output-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Avg output tokens / request
                    <InferredBadge draft={draft} field="avgOutputTokens" />
                  </label>
                  <input
                    id={`wl-output-${draft.id}`}
                    type="text"
                    inputMode="numeric"
                    value={draft.avgOutputTokens}
                    onChange={(e) =>
                      updateDraftField(index, "avgOutputTokens", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-navy-950 tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Short JSON tags ≈ 50–100; chat replies ≈ 300–600.
                  </p>
                  {fieldErrors[`${index}.avgOutputTokens`] && (
                    <p className="mt-0.5 text-xs text-rose-700">
                      {fieldErrors[`${index}.avgOutputTokens`]}
                    </p>
                  )}
                </div>

                {/* Task Type */}
                <div>
                  <label
                    htmlFor={`wl-task-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Task type
                    <InferredBadge draft={draft} field="taskType" />
                  </label>
                  <select
                    id={`wl-task-${draft.id}`}
                    value={draft.taskType}
                    onChange={(e) =>
                      updateDraftField(
                        index,
                        "taskType",
                        e.target.value as TaskType
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950"
                  >
                    {(Object.entries(taskTypeLabels) as Array<[TaskType, string]>).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>

                {/* Quality Requirement */}
                <div>
                  <label
                    htmlFor={`wl-quality-${draft.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Quality requirement
                    <InferredBadge draft={draft} field="qualityRequirement" />
                  </label>
                  <select
                    id={`wl-quality-${draft.id}`}
                    value={draft.qualityRequirement}
                    onChange={(e) =>
                      updateDraftField(
                        index,
                        "qualityRequirement",
                        e.target.value as QualityRequirement
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950"
                  >
                    {(
                      Object.entries(qualityRequirementLabels) as Array<
                        [QualityRequirement, string]
                      >
                    ).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Repeated Prefix % & Batch % side by side */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`wl-prefix-${draft.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Repeated prefix %
                      <InferredBadge draft={draft} field="repeatedPrefixPct" />
                    </label>
                    <input
                      id={`wl-prefix-${draft.id}`}
                      type="text"
                      inputMode="numeric"
                      value={draft.repeatedPrefixPct}
                      onChange={(e) =>
                        updateDraftField(
                          index,
                          "repeatedPrefixPct",
                          e.target.value
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-navy-950 tabular-nums"
                    />
                    {fieldErrors[`${index}.repeatedPrefixPct`] && (
                      <p className="mt-0.5 text-xs text-rose-700">
                        {fieldErrors[`${index}.repeatedPrefixPct`]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`wl-batch-${draft.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Wait up to 24h %
                      <InferredBadge draft={draft} field="batchEligiblePct" />
                    </label>
                    <input
                      id={`wl-batch-${draft.id}`}
                      type="text"
                      inputMode="numeric"
                      value={draft.batchEligiblePct}
                      onChange={(e) =>
                        updateDraftField(
                          index,
                          "batchEligiblePct",
                          e.target.value
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-navy-950 tabular-nums"
                    />
                    {fieldErrors[`${index}.batchEligiblePct`] && (
                      <p className="mt-0.5 text-xs text-rose-700">
                        {fieldErrors[`${index}.batchEligiblePct`]}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </fieldset>
          );
        })}

        {fieldErrors._form && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {fieldErrors._form}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <button
            type="button"
            onClick={addWorkload}
            disabled={drafts.length >= 12}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-navy-950 hover:bg-slate-50 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Workload Line
          </button>

          <button
            type="submit"
            disabled={calculating}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600 disabled:opacity-60"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {calculating ? "Calculating..." : "Calculate Savings"}
          </button>
        </div>
      </form>

      {/* Deterministic Results Dashboard */}
      {portfolioResult && validatedWorkloads && (
        <div
          ref={resultsRef}
          className="mt-12 border-t border-slate-200 pt-10"
        >
          <ResultsDashboard
            portfolio={portfolioResult}
            workloads={validatedWorkloads}
            onEditInputs={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      )}
    </div>
  );
}
