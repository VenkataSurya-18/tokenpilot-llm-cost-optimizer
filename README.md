# TokenPilot — Spend less. Build more.

**TokenPilot** is a deterministic LLM API cost optimizer built for startup founders, engineering leads, and AI product teams who pick a flagship model at launch and want to uncover realistic savings without sacrificing output quality. Built as the **Meterline** *(fictional company)* product for the Credex Web Development Internship Round 1 Assignment, it combines optional plain-English AI intake with auditable sequential-waterfall cost math and shareable public reports.

- **Live Deployed URL:** https://tokenpilot-llm-cost-optimizer.vercel.app
- **Demo Video Link:** https://drive.google.com/file/d/1q41ubT0441Su3yRU4JZSpei4yPZXJzIe/view?usp=sharing
- **Public GitHub Repository:** https://github.com/VenkataSurya-18/tokenpilot-llm-cost-optimizer

---

## Core Features

1. **Multi-Workload Cost Calculator & CSV Usage Import (`/calculator`):** Model up to 12 workload lines across 17 verified models from 6 providers (**OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, and Groq Open-Weight Llama**), import OpenAI/Anthropic usage CSV exports directly in the browser, duplicate/remove lines, and persist state in `localStorage`.
2. **Plain-English AI Workload Intake (`/api/intake`):** Convert natural-language descriptions into structured workload rows via server-side JSON-validated LLM calls, flagging every inferred/unknown field for mandatory user review before any cost calculation runs—with automatic fallback to the manual form on errors, timeouts, or budget caps.
3. **Deterministic Sequential Cost Engine (`lib/cost-engine/engine.ts`):** Evaluates baseline spend, task-specific quality downgrades, mutually exclusive 30% easy-request routing, provider-accurate prompt caching (including minimum token thresholds and Anthropic write/read amortization), 24-hour batch pricing, and Meterline's hypothetical 20% committed-capacity assumption with zero double-counting.
4. **Evidence-Backed Results, Exports & Conditional CTAs:** Displays monthly/annual headline savings, an accessible Recharts waterfall + HTML table, top-3 alternatives with trade-offs and official pricing links, one-click `.md` / print-to-PDF audit export, and tailored CTAs (`>$1,000/mo` Meterline consultation, `<$50/mo` honest efficiency + price-drop alert, intermediate report saving).
5. **PostgreSQL Persistence & Transactional Email (`/api/reports`, `/api/leads`):** Saves workload snapshots in Supabase PostgreSQL with Row Level Security, atomic IP rate limiting, an atomic `$5.00/day` hard AI spend cap, and Resend transactional emails.
6. **Shareable Public Reports & Dynamic OG Cards (`/report/[id]`, `/api/og`):** Generates unguessable public report links stripped of email addresses, company names, and raw descriptions, paired with dynamic 1200×630 Open Graph preview images.

## Technology Stack

- **Framework & Language:** Next.js 16.5 (App Router), React 19, TypeScript (strict mode)
- **Styling & Charts:** Tailwind CSS v4, Lucide icons, Recharts (with accessible tabular equivalent)
- **Validation & Security:** Zod v4, server-side IP-hashed rate limiting, atomic PostgreSQL daily spend cap
- **Backend & Email:** Supabase PostgreSQL, Resend
- **Testing & CI:** Vitest (39 unit/integration tests), Playwright (5 E2E tests across desktop + mobile), ESLint, GitHub Actions

## Screenshots

### 1. Landing Page & Live Illustrative Preview
![TokenPilot Landing Page](public/screenshots/landing.png)

### 2. Multi-Workload Calculator & Plain-English AI Intake
![TokenPilot Calculator and AI Intake](public/screenshots/calculator-intake.png)

### 3. Deterministic Results Dashboard & Waterfall Chart
![TokenPilot Results Dashboard](public/screenshots/results-dashboard.png)

### 4. Shareable Redacted Public Report (`/report/[id]`)
![TokenPilot Public Report](public/screenshots/public-report.png)

### 5. Mobile Responsive Layout (`375px`)
![TokenPilot Mobile Landing](public/screenshots/mobile-landing.png)

---

## Local Installation & Quick Start

### 1. Clone and install dependencies

```bash
git clone https://github.com/VenkataSurya-18/tokenpilot-llm-cost-optimizer.git
cd tokenpilot-llm-cost-optimizer
npm ci
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `APP_URL` | Yes | Base URL (`http://localhost:3000` locally, production Vercel URL in prod) |
| `NEXT_PUBLIC_SUPABASE_URL` | Prod | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Prod | Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod | Server-only Supabase admin key (never exposed client-side) |
| `LLM_PROVIDER` | Optional | `groq` or `openai` for `/api/intake` |
| `LLM_MODEL` | Optional | Model ID for intake parser (e.g., `openai/gpt-oss-120b` or `gpt-4o-mini`) |
| `LLM_API_KEY` | Optional | Server-side Groq/OpenAI key (`GROQ_API_KEY` also accepted); manual calculator works 100% without it |
| `LLM_DAILY_BUDGET_USD` | Optional | Daily spend cap (`<= 5.00` enforced in code) |
| `RESEND_API_KEY` | Optional | Resend API key for transactional report emails |
| `EMAIL_FROM` | Optional | Verified sender address (e.g., `TokenPilot <reports@yourdomain.com>`) |
| `RATE_LIMIT_SALT` | Optional | Random salt for SHA-256 IP hashing |

### 3. Apply Supabase migration

Run `supabase/migrations/20261215_init.sql` in the Supabase SQL Editor (or via `supabase db push`) to create all tables, RLS policies, and atomic RPC functions (`check_rate_limit`, `reserve_ai_budget`, `reconcile_ai_budget`).

### 4. Run locally

```bash
npm run dev
```

Open `http://localhost:3000`.

### 5. Run verification commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

## Production Deployment (Vercel)

1. Push the repository to GitHub with `main` as the primary branch.
2. Import the project in Vercel and add all production environment variables from the table above.
3. Set `APP_URL` to the production Vercel domain so public report links and Open Graph metadata resolve correctly.
4. Deploy and verify `/`, `/calculator`, `/api/reports`, `/api/leads`, `/report/[id]`, and `/api/og`.

---

## Decisions (5 Key Engineering Trade-offs)

1. **Mutually exclusive downgrade vs. 30% routing instead of stacking both:** Stacking a full model downgrade with 30% routing to a small model on the same workload creates phantom savings. TokenPilot evaluates full quality-filtered downgrade and 30% easy-request routing as separate allocation strategies and picks whichever produces the lower post-provider cost.
2. **Conservative non-stacking for OpenAI/Groq Batch + Caching:** Anthropic and Google Gemini explicitly support stacking prompt caching with 50% Batch discounts, whereas Groq explicitly prohibits stacking and OpenAI async batches can outlive ephemeral cache TTLs. Modeling stacking per-provider avoids inflating savings estimates at the expense of showing slightly smaller OpenAI batch numbers.
3. **Atomic Postgres RPC budget reservation (`<= $5/day`) over Redis or in-memory counters:** In-memory counters reset across serverless cold starts and race under concurrent requests. Using `INSERT ... ON CONFLICT DO UPDATE ... WHERE (reserved + spent + est) <= cap` inside Supabase ensures concurrent requests cannot overshoot $5/day without adding a separate Redis service.
4. **System font stack over `next/font/google`:** `next/font/google` failed `next build` in offline environments when fetching Inter and JetBrains Mono from `fonts.googleapis.com`. Using a crisp native system sans/mono stack eliminates external font network latency (helping mobile Lighthouse Performance) and guarantees deterministic offline/CI builds.
5. **Server-recomputed report snapshots (`/api/reports`):** Rather than trusting dollar totals computed in the browser, `POST /api/reports` accepts only validated `WorkloadInput[]` and re-runs `optimizePortfolio()` on the server before persisting the snapshot, preventing client tampering on shared `/report/[id]` cards.

## Known Limitations

- **Resend sender domain restriction:** Using `onboarding@resend.dev` on the Resend free tier without a custom verified domain delivers emails only to the Resend account owner's verified email (`suryamajjuri18@gmail.com`). External visitor emails trigger Resend's domain-verification error (`emailStatus: "failed"`), though TokenPilot still saves the report in Supabase and displays the public report URL honestly. Verifying a custom domain in Resend unlocks arbitrary recipients.
- Provider pricing is maintained as a dated static TypeScript catalog (`2026-12-15`) rather than scraped live, so future provider price drops require a catalog PR.
- DeepSeek pricing uses conservative Peak-hour rates; teams running exclusively during UTC Off-Peak hours can achieve ~50% lower DeepSeek spend than modeled.
- Local development without Supabase env vars uses `.next/tokenpilot-dev-store.json` and in-memory rate/budget maps (disabled in production).
