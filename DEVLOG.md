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
- **GitHub & Vercel Live:** Pushed public repo to https://github.com/VenkataSurya-18/tokenpilot-llm-cost-optimizer (GitHub Actions CI passing) and deployed to https://tokenpilot-llm-cost-optimizer.vercel.app (mobile Lighthouse: `/` 99 Perf / 100 A11y / 96 Best Practices; `/calculator` 100 Perf / 100 A11y / 96 Best Practices).
- **External service provisioning still needed:** Live Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), LLM provider key (`LLM_API_KEY` + `LLM_PROVIDER`), and Resend credentials (`RESEND_API_KEY`, `EMAIL_FROM`) still need to be created and added to `.env.local` and Vercel environment variables, followed by applying `supabase/migrations/20261215_init.sql`.
- **Customer interviews & 6-day cadence:** `CUSTOMER_CONVERSATIONS.md` awaits 3 real user interviews; `BUILD_LOG.md` and `git log` require genuine activity across 5+ distinct calendar days within the 6-day assignment window; `RETRO.md` and `README.md` demo video link will be finalized after live DB/AI/email verification and user testing.
