import Link from "next/link";

export function Footer() {
  return (
    <footer className="below-fold border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="text-sm font-semibold text-navy-950">
              TokenPilot — Spend less. Build more.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Deterministic LLM API cost optimizer built for the Credex Web
              Development Internship Round 1 Assignment. Meterline is a
              fictional company created for this assignment; committed-capacity
              discounts are modeled assumptions rather than live commercial
              offers.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Product
            </p>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              <li>
                <Link href="/calculator" prefetch={false} className="hover:text-navy-950 hover:underline">
                  Cost Calculator &amp; AI Intake
                </Link>
              </li>
              <li>
                <Link
                  href="/calculator?preset=support-stack"
                  prefetch={false}
                  className="hover:text-navy-950 hover:underline"
                >
                  Interactive Support Stack Example
                </Link>
              </li>
              <li>
                <Link href="/#methodology" prefetch={false} className="hover:text-navy-950 hover:underline">
                  Sequential Waterfall Math
                </Link>
              </li>
              <li>
                <Link href="/#faq" prefetch={false} className="hover:text-navy-950 hover:underline">
                  Privacy &amp; Accuracy FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Verified Official Pricing Sources
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-slate-700">
              <li>
                <a
                  href="https://openai.com/api/pricing/"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-950 hover:underline"
                >
                  OpenAI Pricing
                </a>
              </li>
              <li>
                <a
                  href="https://www.anthropic.com/pricing"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-950 hover:underline"
                >
                  Anthropic Pricing
                </a>
              </li>
              <li>
                <a
                  href="https://ai.google.dev/gemini-api/docs/pricing"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-950 hover:underline"
                >
                  Google Gemini
                </a>
              </li>
              <li>
                <a
                  href="https://mistral.ai/pricing"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-950 hover:underline"
                >
                  Mistral AI
                </a>
              </li>
              <li>
                <a
                  href="https://api-docs.deepseek.com/quick_start/pricing"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-950 hover:underline"
                >
                  DeepSeek API
                </a>
              </li>
              <li>
                <a
                  href="https://groq.com/pricing"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-950 hover:underline"
                >
                  Groq Cloud
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>TokenPilot (Meterline fictional assignment project) — 2026</p>
          <p>No login required. Cost calculations run deterministically.</p>
        </div>
      </div>
    </footer>
  );
}
