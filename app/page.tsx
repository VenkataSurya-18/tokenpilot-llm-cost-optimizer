import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import {
  InteractiveSamplePreview,
  type PreviewScenarioData,
} from "@/components/landing/InteractiveSamplePreview";
import { optimizePortfolio } from "@/lib/cost-engine/engine";
import { WORKLOAD_PRESETS } from "@/lib/presets/workloads";

const PROVIDERS = [
  {
    name: "OpenAI",
    models: "GPT-6.3 Astra, GPT-6.2 Sol, GPT-6 Luna",
    url: "https://openai.com/api/pricing/",
  },
  {
    name: "Anthropic",
    models: "Claude Opus 5.5, Sonnet 5.5, Haiku 5.5",
    url: "https://www.anthropic.com/pricing",
  },
  {
    name: "Google Gemini",
    models: "Gemini 4 Carbon, Gemini 3.8 Flash, Flash-Lite",
    url: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    name: "Mistral AI",
    models: "Mistral Large 4, Mistral Small 4, Ministral 3 (3B)",
    url: "https://mistral.ai/pricing",
  },
  {
    name: "DeepSeek",
    models: "DeepSeek V4 Pro, DeepSeek Flash",
    url: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    name: "Groq (Open-Weight)",
    models: "Llama 3.3 70B Versatile, Llama 4 Maverick 17B, Llama 3.1 8B Instant",
    url: "https://groq.com/pricing",
  },
];

const FAQS = [
  {
    q: "Is my data stored?",
    a: "Your workload form stays in your browser's localStorage so refreshes never wipe your work. Plain-English descriptions sent to the intake parser are processed once on the server and are not saved. A workload snapshot is stored in PostgreSQL only when you click to save or share a report—and public links strip email addresses, company names, and raw descriptions.",
  },
  {
    q: "How accurate is this?",
    a: "Every per-token, cache, and batch rate comes directly from official provider pricing pages checked during submission week, and all calculations run in deterministic TypeScript with zero LLM math. Actual savings still depend on your real cache hit rate and prompt complexity, so you should validate recommended models on representative production prompts before switching.",
  },
  {
    q: "How do you prevent double-counting savings?",
    a: "Model downgrade and easy-request routing are evaluated as mutually exclusive allocation strategies, never stacked on the same tokens. Prompt caching and 24-hour batch discounts are applied sequentially only to the selected model and only when that provider explicitly supports combining them.",
  },
  {
    q: "Do I need an account or email address to view my results?",
    a: "No. You can build multi-workload estimates, test plain-English intake, and inspect every recommendation, alternative model, and pricing link without signing up. Email capture appears only after your complete report is visible.",
  },
  {
    q: "What is Meterline and the 20% committed capacity discount?",
    a: "Meterline is a fictional company created for this internship assignment that offers committed-use LLM API capacity and quality-aware routing. The flat 20% committed-capacity reduction is clearly labeled as an assignment assumption layered onto eligible remaining spend, separate from verified public provider discounts.",
  },
];

export default function HomePage() {
  const previewScenarios: PreviewScenarioData[] = WORKLOAD_PRESETS.slice(0, 2).map(
    (preset) => {
      const result = optimizePortfolio(preset.workloads);
      return {
        slug: preset.slug,
        label: preset.label,
        description: preset.description,
        catalogDate: result.catalogDate,
        totalCurrentMonthlyCost: result.totalCurrentMonthlyCost,
        totalOptimizedMonthlyCost: result.totalOptimizedMonthlyCost,
        totalAnnualSavings: result.totalAnnualSavings,
        totalSavingsPct: result.totalSavingsPct,
        stackSummary: result.workloads
          .map(
            (w) =>
              `${w.currentModel.displayName} → ${w.recommendedModel.displayName}`
          )
          .join(" · "),
        leverRows: [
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
        ].filter((row) => row.value > 0 || row.label.includes("Batch")),
      };
    }
  );

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-slate-50/80 to-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
              Deterministic LLM Cost Optimizer · No login required
            </p>

            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-navy-950 sm:text-5xl sm:leading-[1.1]">
              Cut Your LLM Bill Without Guesswork.
            </h1>

            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              Compare AI models, uncover hidden savings, and optimize your API
              costs with transparent, evidence-backed recommendations.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/calculator"
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-lg bg-navy-950 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-navy-800"
              >
                Calculate My Savings
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/calculator?preset=support-stack"
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-navy-950 transition-colors hover:bg-slate-50"
              >
                Try an Example
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                17 verified models across 6 providers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Sequential waterfall (zero double-counting)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Official pricing citations
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Interactive Preview */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              The Problem
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy-950">
              Launch-day model choices silently compound every month.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Most product teams wire up one flagship model to ship fast, then
              send classification, tagging, and high-prefix RAG traffic through
              the exact same endpoint. Prompt caching goes unconfigured, nightly
              jobs pay real-time rates, and nobody has time to audit 17 models
              across six providers.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              TokenPilot turns your workload—or a plain-English description of
              it—into an itemized cost waterfall grounded in published API
              rates and task-specific quality tiers.
            </p>
          </div>

          <div className="lg:col-span-8">
            <InteractiveSamplePreview scenarios={previewScenarios} />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="below-fold border-y border-slate-200 bg-slate-50/70"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              How TokenPilot Works
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
              Three steps from messy API bills to defensible savings
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-navy-950">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Step 1
              </p>
              <h3 className="mt-1 text-base font-semibold text-navy-950">
                Describe or enter workloads
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Paste a plain-English description of your bots and batch jobs, or
                fill the structured form directly. Every AI-inferred number is
                clearly flagged for your review before any math runs.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-navy-950">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Step 2
              </p>
              <h3 className="mt-1 text-base font-semibold text-navy-950">
                Deterministic waterfall analysis
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Pure TypeScript evaluates quality-matched model downgrades vs.
                30% easy-request routing, applies real provider cache and 24h
                batch rules without double-counting, and compares alternatives.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-navy-950">
                <TrendingDown className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Step 3
              </p>
              <h3 className="mt-1 text-base font-semibold text-navy-950">
                Inspect &amp; share your report
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Review the per-workload breakdown, top three alternatives with
                trade-offs, and official pricing URLs. Optionally save a
                redacted snapshot URL to share with your team.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Providers */}
      <section className="below-fold mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Pricing Catalog
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy-950">
              Six provider ecosystems, flagship to ultra-light
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Each provider includes flagship, mid-tier, and smallest models with verified pricing URLs.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROVIDERS.map((provider) => (
            <div
              key={provider.name}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <h3 className="text-base font-semibold text-navy-950">
                  {provider.name}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">{provider.models}</p>
              </div>
              <a
                href={provider.url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-navy-950 hover:underline"
              >
                Official pricing page
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Methodology & Privacy */}
      <section
        id="methodology"
        className="below-fold border-y border-slate-200 bg-slate-50/70"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 text-navy-950">
                <Database className="h-5 w-5 text-teal-700" aria-hidden="true" />
                <h2 className="text-lg font-semibold">
                  Transparent calculation methodology
                </h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600">
                <li>
                  <strong className="font-medium text-navy-950">
                    1. Allocation first:
                  </strong>{" "}
                  We compare full model downgrade (within your quality tier) vs.
                  a documented 30% easy-request routing split and pick the lower
                  defensible cost—never both.
                </li>
                <li>
                  <strong className="font-medium text-navy-950">
                    2. Caching second:
                  </strong>{" "}
                  Applied to the selected model&apos;s repeated input prefix,
                  accounting for minimum token thresholds and cache write/read
                  rates.
                </li>
                <li>
                  <strong className="font-medium text-navy-950">
                    3. Batch third:
                  </strong>{" "}
                  Applied only to traffic that can wait up to 24 hours, and
                  stacked with caching only where the provider allows it.
                </li>
                <li>
                  <strong className="font-medium text-navy-950">
                    4. Committed capacity last:
                  </strong>{" "}
                  Meterline&apos;s flat 20% discount is modeled separately as an
                  assignment assumption on eligible remaining cost.
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 text-navy-950">
                <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
                <h2 className="text-lg font-semibold">
                  Privacy &amp; AI safety by design
                </h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600">
                <li className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>
                    Zero login gate: calculate, compare alternatives, and read
                    source links without entering an email.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>
                    Public report links (<code className="font-mono text-xs">/report/[id]</code>)
                    use unguessable IDs and strip email addresses, company names,
                    and raw natural-language prompts.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>
                    The AI intake endpoint is strictly schema-validated,
                    rate-limited per IP, capped at $5/day in PostgreSQL, and
                    falls back cleanly to manual input if unavailable.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="below-fold mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-16">
        <h2 className="text-2xl font-semibold tracking-tight text-navy-950">
          Frequently asked questions
        </h2>
        <dl className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((item) => (
            <div key={item.q} className="py-5">
              <dt className="text-base font-semibold text-navy-950">{item.q}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.a}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-base font-semibold text-navy-950">
              Ready to audit your actual LLM workloads?
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Takes under two minutes—start from plain English or structured inputs.
            </p>
          </div>
          <Link
            href="/calculator"
            prefetch={false}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800"
          >
            Calculate My Savings
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
