# Development Log — TokenPilot

## 2026-12-15 — Day 1 Implementation Progress

### Completed Today
- **Assignment analysis & planning:** Read all 8 pages of `Web Dev Assignment 2026 Credex.pdf` and mapped all six mandatory MVPs, security requirements, and 14 Markdown deliverables.
- **Project setup (Next.js 16.5.1 + TypeScript strict + Tailwind CSS v4):** Scaffolded App Router structure, ESLint 10 flat config, Vitest 5.1.2, and Playwright 1.66.0.
- **Verified Pricing & Quality Tiers:** Researched December 2026 pricing across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq (17 models total) in `lib/pricing/catalog.ts`, `PRICING_SOURCES.md`, and `MODEL_TIERS.md`.
- **Deterministic Cost Engine:** Built `lib/cost-engine/engine.ts` implementing baseline cost, quality-tier filtering, mutually exclusive full downgrade vs. 30% easy-request routing, prompt caching (with minimum token floors and Anthropic write/read amortization), 24h batch pricing (respecting non-stackable provider rules), and Meterline's 20% committed-capacity assumption.
- **Plain-English AI Intake & Security:** Built `lib/ai/intake.ts` and `app/api/intake/route.ts` with XML untrusted-input boundaries, Zod schema validation against `MODEL_CATALOG`, inferred-field flagging, 12s timeout + 1 retry, IP rate limiting, and atomic $5/day budget reservation/reconciliation (`supabase/migrations/20261215_init.sql`).
- **UI, Results, Lead Capture & Public Reports:** Built the landing page (`/`), multi-workload calculator with `localStorage` persistence (`/calculator`), Recharts waterfall + accessible table (`ResultsDashboard`), conditional lead capture (`/api/leads` + Resend email), and redacted shareable report pages (`/report/[id]` + `/api/og`).
- **Automated Tests & CI:** Wrote 28 Vitest unit/integration tests (`cost-engine.test.ts`, `ai-intake.test.ts`, `security-and-reports.test.ts`), Playwright E2E tests (`tests/e2e/tokenpilot.spec.ts`), and `.github/workflows/ci.yml`.

### Technical Challenges & Fixes Resolved
1. **TypeScript peer conflict with `eslint-config-next@16.5.1`:** `npm view` showed `eslint-config-next` requires `typescript < 6.1.0`, while latest npm `typescript` is `7.0.2`. Pinned `typescript@^5.9.3` to avoid peer conflicts.
2. **Offline build failure from `next/font/google`:** `next build` initially failed when fetching Inter and JetBrains Mono over the network in an offline sandbox. Switched to deterministic system sans/mono font stacks in `app/layout.tsx` and `app/globals.css`, eliminating external font fetch latency and making offline/CI builds reliable.
3. **React 19 Compiler & Hooks ESLint rules:** `eslint-plugin-react-hooks@7.1.0` flagged synchronous `setState` inside `useEffect` in `CalculatorClient.tsx` and manual `useMemo` dependency mismatches in `InteractiveSamplePreview.tsx`. Precomputed landing preview results at module scope and deferred `localStorage` restoration via `queueMicrotask`.

### Known Limitations & Remaining Requirements
- **Live Cloud Integrations Verified:** Pushed public repo to https://github.com/VenkataSurya-18/tokenpilot-llm-cost-optimizer and deployed to https://tokenpilot-llm-cost-optimizer.vercel.app with Supabase PostgreSQL (`sb_publishable_` / `sb_secret_`), Groq AI intake (`openai/gpt-oss-120b` strict `json_schema`), and Resend transactional email all verified end-to-end.
- **Resend Free-Tier Sender Scope:** Using `onboarding@resend.dev` without a verified custom domain delivers real emails only to the Resend account owner's email (`suryamajjuri18@gmail.com`); external recipients fall back cleanly with `emailStatus: "failed"` while keeping the persisted Supabase `/report/[id]` link accessible.
- **Customer interviews & 6-day cadence:** `CUSTOMER_CONVERSATIONS.md` awaits 3 real user interviews; `BUILD_LOG.md` and `git log` require genuine activity across 5+ distinct calendar days within the 6-day assignment window; `RETRO.md` and `README.md` demo video link will be finalized after live user testing.

## 2026-12-16 — Day 2 Implementation Progress

### Completed Today
- **Bonus #1 — Validated CSV Usage Import (`lib/import/csv-usage.ts`):** Added browser-local OpenAI & Anthropic CSV parsing with 1 MB / 10,000-row bounds, RFC-4180 quote handling, header aliasing (`n_context_tokens_total` vs `uncached_input_tokens`), non-LLM model skipping (`whisper-1`, embeddings), legacy console model mapping, and 30-day extrapolation flagging.
- **Calculator UX & Intake Improvements:** Added live baseline monthly cost badges inside each workload card, integrated the CSV upload + sample OpenAI CSV loader into `CalculatorClient.tsx`, and updated `INTAKE_SYSTEM_PROMPT` to populate realistic non-zero default token counts when omitted.
- **Expanded Automated Tests:** Added 5 unit tests in `tests/csv-import.test.ts`, 2 cost-engine edge-case tests in `tests/cost-engine.test.ts`, 1 export test in `tests/markdown-report.test.ts`, and 1 Playwright CSV E2E test in `tests/e2e/tokenpilot.spec.ts` (36 Vitest + 5 Playwright E2E passing).
- **Bonus #2 — Downloadable Audit Report (`lib/export/markdown-report.ts`):** Added one-click `.md` audit export and print-ready PDF styling (`print:hidden`) in `ResultsDashboard.tsx`.
- **Retrospective Drafted:** Completed all five 150–400 word sections in `RETRO.md` based on genuine bugs, reversals, and AI-assisted development workflow observed across Days 1–2.
- **Documentation & Live Screenshot Audit:** Updated `ARCHITECTURE.md`, `PROMPTS.md`, `TESTS.md`, `README.md`, and `BUILD_LOG.md`; verified all 17 models across `PRICING_SOURCES.md` and `MODEL_TIERS.md`; captured 5 screenshots directly from the deployed Vercel site; and isolated `playwright.config.ts` `webServer.env` so local E2E runs stay deterministic even when `.env.local` has live Supabase credentials.

## 2026-12-17 — Day 3 Implementation Progress

### Completed Today
- **Pricing Catalog Cross-Verification:** Audited all 17 models' `contextWindow`, `inputPer1M`, `outputPer1M`, prompt caching write/read rates, `minTokens`, and batch discount rates in `lib/pricing/catalog.ts` against `PRICING_SOURCES.md`.
- **Context-Window Feasibility & Routing Fixes (`lib/cost-engine/engine.ts`):**
  - Fixed a bug where long-context prompts (`avgInputTokens + avgOutputTokens` > `131k` or `256k`) could be recommended for downgrade or 30% routing onto smaller-context models (`llama-3.1-8b-instant`, `mistral-small-4`). Excluded under-sized models, explained exclusions in `fewerThanThreeReason`, and added overflow and Haiku `>100k` tiered-pricing warnings.
  - Upgraded 30% easy-request router candidate selection to rank feasible models by post-caching/batch slice cost (`evaluateSingleModelLevers`) instead of naive raw list rates alone.
  - Added a low-volume (`<1,000 req/mo`) ephemeral cache TTL caveat so low-burst teams receive honest cache assumptions.
- **Results UI & Markdown Export Clarity (`ResultsDashboard.tsx`, `lib/export/markdown-report.ts`):** Added the `Projected / mo` column alongside `Savings vs Current` in the alternatives comparison table and Markdown audit export.
- **Automated Tests:** Added 3 cost-engine tests in `tests/cost-engine.test.ts` (context-window guard, post-lever routing choice, low-volume TTL warning + 17-model catalog invariant check), bringing total tests to **39 Vitest + 5 Playwright E2E**.
- **Demo Video & Production Verification:** Recorded and uploaded the TokenPilot walkthrough video, linked it in `README.md`, and verified live production end-to-end across Groq intake, Supabase persistence, Resend delivery, `/report/[id]` privacy, and mobile responsiveness.
- **Mobile Performance Optimization:** Converted `app/calculator/page.tsx` from dynamic `searchParams` SSR to static (`○ /calculator`) edge prerendering; stripped initial hydration imports of `ResultsDashboard`, `csv-usage`, `zod`, `engine.ts`, and the 1,434-line `catalog.ts` in `CalculatorClient.tsx` in favor of compact server-passed props + dynamic imports on demand; deferred `/api/intake` availability checking to `requestIdleCallback`; removed header `backdrop-blur-sm`; and added `.below-fold` `content-visibility: auto` on offscreen sections (`app/page.tsx`, `CalculatorClient.tsx`). Re-measured live mobile Lighthouse on Vercel `dpl_4ckGsVRx7PmxpXF9jyW6ffDwVXYq`: `/` (`100` Perf / `100` A11y / `96` Best Practices, `0` CLS) and `/calculator` (`100` Perf / `100` A11y / `96` Best Practices, `0.014` CLS).

## 2026-12-18 — Day 4 Implementation Progress

### Completed Today
- **Cross-Timezone Hydration Fix (`components/results/ResultsDashboard.tsx`):** Fixed React hydration error `#418` on `/report/[id]` caused by UTC vs. local timezone differences in `toLocaleDateString()` by enforcing `timeZone: "UTC"` with explicit `UTC` suffix.
- **Landing Page Prefetch & Copy Alignment (`Navbar.tsx`, `Footer.tsx`, `InteractiveSamplePreview.tsx`, `app/page.tsx`):** Added `prefetch={false}` across secondary navigation/CTA links and `.below-fold` on `Footer.tsx` to eliminate concurrent mobile prefetch work during initial paint, and aligned landing provider/model names (`17 models`, Mistral/DeepSeek/Groq lists) with `lib/pricing/catalog.ts`.
- **Verification & Deployment (`dpl_5GPjz4fgFv77zX5AAv3DummxPTAH`):** Re-ran `npm run lint`, `npm run typecheck`, `npm run test` (`39/39`), `npm run build` (`○ /` and `○ /calculator` static), `npm run test:e2e` (`5/5`), and `audit-production.mjs` (`0` console/page/HTTP errors across all 6 MVPs). Mobile Lighthouse on `/` scored `100` Performance / `100` Accessibility / `96` Best Practices (`40 ms` TBT, `0` CLS); `/calculator` scored `100` A11y / `96` BP across runs (`71–81` Performance under `bench ~580–613` local CPU throttling vs. `99–100` on unthrottled runs).

## 2026-12-19 — Day 5 Implementation Progress

### Completed Today
- **Input Validation & Sanitization (`lib/validation/schemas.ts`, `lib/security/sanitize.ts`):** Added ASCII control-character stripping across workload/lead fields, whitespace-collapsing length validation on plain-English intake, `z.partialRecord(z.enum(WORKLOAD_FIELD_KEYS), z.boolean())` for `inferredFields` (after catching Zod v4's required-key behavior on `z.record(z.enum(...))`), and expanded `redactForLog` to mask case-insensitive secret keys and embedded `gsk_`/`re_`/`sb_secret_`/`sk-`/`Bearer` substrings.
- **Route Resilience & Error Handling (`/api/intake`, `/api/reports`, `/api/leads`, `/api/og`, `lib/security/rate-limit.ts`):** Enforced true UTF-8 byte body limits, added `try/catch` fallbacks around `check_rate_limit` RPCs, `reconcileDailyAiBudget`, `getPublicReportById`, `updateLeadEmailStatus`, and OG image generation so transient DB errors never leak stack traces or fail with unhandled 500s, and added consistent `Retry-After: 900` headers on `429` responses.
- **Expanded Automated Tests (`tests/security-and-reports.test.ts`):** Added 5 tests covering `413`/`400` payload guards, `429` rate limits + headers, `503` DB resilience + secret-redacted logging, `redactForLog` pattern masking, and control-character/cross-provider validation (totaling **44 Vitest + 5 Playwright E2E**).
- **Security, Docs & Demo Link Audit:** Verified Google Drive demo video URL returns HTTP `200` (`TokenPilot_Demo.mp4 - Google Drive`) without private access gates, scanned `.next/static` and git history for zero exposed credentials, and updated `TESTS.md`, `README.md`, `DEVLOG.md`, and `BUILD_LOG.md`.

## 2026-12-20 — Day 6 Final Submission Audit

### Completed Today
- **Deliverables & Copy Audit:** Finalized `RETRO.md` (`156–179` words across all 5 answers), confirmed all 14 root Markdown deliverables exist, verified word-count targets (`GTM.md` 553, `UNIT_ECONOMICS.md` 655, `METRICS.md` 351), and confirmed the Google Drive demo link in `README.md` resolves with HTTP `200` (`TokenPilot_Demo.mp4 - Google Drive`).
- **Full Verification & Security Audit:** Re-ran `npm run lint` (`0` errors), `npm run typecheck` (`0` errors), `npm run test` (`44/44`), `npm run build` (`○ /` and `○ /calculator` static), `npm run test:e2e` (`5/5`), and secret scans across 24 `.next/static` files and full `git log --all -p` (`0` leaks; only `.env.example` tracked).
- **Live Production Check:** Re-verified `https://tokenpilot-llm-cost-optimizer.vercel.app` end-to-end (`audit-production.mjs`, `0` console/page/HTTP errors across Groq intake, Supabase persistence, Resend delivery, `/report/[id]` privacy, `/api/og`, and mobile `375px` layouts) and measured Day 6 mobile Lighthouse (`100` A11y / `96` BP; `83` Perf on `/` and `75` Perf on `/calculator` under `bench 586–599` host CPU throttling vs. `99–100` under unthrottled host CPU runs).
