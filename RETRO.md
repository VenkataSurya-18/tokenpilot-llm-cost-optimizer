# Retrospective — TokenPilot

> **Note:** Finalized from verified Days 1–6 project evidence on `2026-12-20`. Please review and adjust any personal self-ratings in Section 5 before final submission.

## 1. The hardest bug you hit, and how you found it

The trickiest real bug surfaced during our first live integration test of the plain-English intake endpoint (`/api/intake`) against Groq (`openai/gpt-oss-120b`). Unit tests with mocked JSON payloads had all passed, so I expected the live route to work immediately. Instead, `POST /api/intake` returned HTTP `422` with `SCHEMA_VALIDATION_FAILED`: the Zod validator rejected `explicitFields` and `inferredFields` because the model emitted non-enum field labels and exceeded our 400-character summary limit when running in unconstrained `json_object` mode.

I isolated the root cause by writing a standalone diagnostic script (`debug-groq-raw.mjs`) that printed the raw assistant JSON and `usage` object from Groq. Reading the raw response revealed two compounding issues: first, without token-level schema constraints, the model invented plausible-sounding field names outside our ten `WORKLOAD_FIELD_KEYS`; second, `openai/gpt-oss-120b` consumed `666` internal reasoning tokens out of a `1,200`-token output cap, leaving barely enough room for multi-workload JSON. Switching Groq to `response_format: { type: "json_schema", strict: true }` with explicit enums for `modelId`, `taskType`, `qualityRequirement`, and the ten field keys—and raising `max_tokens` to `1,800`—resolved both issues immediately on the live endpoint.

## 2. A decision you reversed during the week, and what changed your mind

Initially, I configured `next/font/google` in `app/layout.tsx` to load Inter and JetBrains Mono for the dashboard's typography and tabular figures. When running `npm run build` in an offline verification sandbox, Turbopack failed the build entirely because `next/font/google` attempts to download font stylesheets from `fonts.googleapis.com` at build time. I also initially computed the landing page's interactive sample previews inside the client component (`InteractiveSamplePreview.tsx`), which pulled `MODEL_CATALOG` and the full cost engine into the homepage JavaScript bundle.

Rather than adding fragile font proxies or vendor files just to keep third-party fonts, I reversed both choices: I switched `app/layout.tsx` and `app/globals.css` to a native system UI sans-serif and monospace stack (`tabular-nums` enabled), and moved sample preset calculation into the Server Component (`app/page.tsx`) while lazy-loading Recharts via `next/dynamic`. Those reversals eliminated client-side catalog bloat, made `next build` 100% deterministic in offline CI runners, and delivered mobile Lighthouse scores of `99–100` Performance with `0` Cumulative Layout Shift on the deployed Vercel site.

## 3. How your intake prompt evolved

The intake prompt went through four concrete iterations driven by failures on the assignment's compound test input: *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."*

In v1, the prompt merged both jobs into a single 240,000-request workload, which broke caching and batch calculations because real-time support chats and nightly batch tagging need separate optimization levers. Adding an explicit multi-workload splitting instruction in v2 fixed job separation, but the model still emitted legacy IDs like `"gpt-4o"` that failed our catalog validator. In v3, injecting all 17 `providerId:modelId` entries from `MODEL_CATALOG` directly into `INTAKE_SYSTEM_PROMPT` and instructing legacy-to-current mapping solved catalog mismatches. Finally, in v4—after live Groq testing showed field-key enum drift and `0` default token outputs—moving to strict `json_schema` constrained decoding (`strict: true`, `max_tokens: 1800`) and specifying realistic non-zero defaults (`1000` input / `250` output tokens) in `unknownFields` produced reliable, reviewable multi-workload extractions.

## 4. How you used AI coding tools

I used Antigravity (powered by Gemini) throughout the build as a coding, architecture, and QA pair programmer for Next.js App Router scaffolding, TypeScript type definitions, Tailwind UI components, Vitest/Playwright test suites, and documentation drafts. I did not rely on the AI assistant blindly for pricing data, dependency compatibility, security boundaries, or build verification: I researched December 2026 provider pricing and caching/batch stacking rules from official documentation, enforced strict Zod validation and deterministic TypeScript math outside the LLM, and verified every milestone directly with `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e`, and live Vercel smoke scripts.

Two real issues caught during verification illustrate why human oversight mattered: first, `npm view` peer checks caught that `eslint-config-next@16.5.1` requires `typescript < 6.1.0` after initially seeing `typescript@7.0.2` on npm; second, while reviewing CSV usage import math, I caught that OpenAI's `n_context_tokens_total` already includes `cached_tokens` whereas Anthropic's `uncached_input_tokens` does not. Later on Day 5, running `vitest` immediately after tightening `schemas.ts` caught that Zod v4 treats `z.record(z.enum(...))` as requiring all keys, which would have broken partial `inferredFields` until switched to `z.partialRecord()`.

## 5. Self-Ratings (1–10) — *[Review and adjust before final submission]*

- **Discipline:** **8/10** — Shipped structured milestones across all six assignment days (`2026-12-15` through `2026-12-20`), automated tests, CI, live deployment, and a demo walkthrough with zero skipped checks, though customer discovery lagged with only one initial non-API-payer conversation completed.
- **Code quality:** **9/10** — Kept the deterministic cost engine, CSV parser, validation schemas, security controls, and UI cleanly separated with strict TypeScript, zero ESLint errors, and `44` Vitest + `5` Playwright tests.
- **Design sense:** **9/10** — Built a calm, Stripe/Linear-inspired light interface with tabular numbers, accessible charts paired with HTML tables, `100` mobile Lighthouse Accessibility, and up to `99–100` mobile Performance.
- **Problem-solving:** **9/10** — Diagnosed and resolved real live bugs including Groq `json_schema` reasoning token limits, OpenAI vs. Anthropic CSV caching semantics, context-window feasibility filtering, cross-midnight UTC React `#418` hydration mismatch, and Zod v4 `partialRecord()` semantics.
- **Product thinking:** **8/10** — Separated verified provider discounts from Meterline's 20% assumption, refused to stack incompatible levers, and tailored post-report CTAs honestly to high, medium, and `<$50/mo` savings tiers.
