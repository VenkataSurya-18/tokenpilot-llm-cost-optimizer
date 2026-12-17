# System Architecture — TokenPilot

TokenPilot is a full-stack Next.js App Router application designed so every pricing decision, quality placement, and dollar calculation executes in deterministic TypeScript, while natural-language intake uses a tightly bounded, schema-validated server-side LLM call.

## 1. System Architecture Diagram

```mermaid
flowchart TD
    Visitor["Visitor (Browser / Mobile / Desktop)"] -->|"GET /"| Landing["Landing Page & Live Preview"]
    Visitor -->|"GET /calculator"| CalcUI["Multi-Workload Calculator (localStorage)"]
    CalcUI -->|"POST /api/intake (plain English)"| RateLimit["IP Hash Rate Limiter (Postgres RPC)"]
    RateLimit -->|"Allowed"| Budget["Atomic Daily $5 Budget Cap (Postgres RPC)"]
    Budget -->|"Reserved"| LLM["Server-Side LLM (Groq / OpenAI JSON)"]
    LLM -->|"Validated via Zod"| CalcUI
    LLM -->|"Timeout / Failure / Cap Hit"| ManualFallback["Graceful Fallback to Manual Form"]
    CalcUI -->|"Deterministic TypeScript"| CostEngine["Sequential Cost Waterfall Engine"]
    CostEngine --> Results["Results Dashboard + Recharts + Conditional CTA"]
    Results -->|"POST /api/reports"| ReportsAPI["Server Recompute + Save Snapshot"]
    ReportsAPI --> Supabase[("Supabase PostgreSQL (RLS Enabled)")]
    Results -->|"POST /api/leads"| LeadsAPI["Lead Capture + Resend Email"]
    LeadsAPI --> Supabase
    LeadsAPI --> Resend["Resend Transactional Email"]
    Visitor -->|"GET /report/[id]"| PublicReport["Public Snapshot Page (No PII)"]
    PublicReport --> Supabase
    PublicReport -->|"og:image"| OG["Dynamic OG Image (/api/og)"]
```

## 2. End-to-End Data Flow

1. **Intake:** A visitor arrives at `/` or `/calculator` without logging in. They either load a preset, fill the structured multi-workload form (persisted in `localStorage`), or enter a plain-English description.
2. **Structured AI Extraction:** `POST /api/intake` hashes the visitor's IP, checks per-IP rate limits, atomically reserves worst-case call cost against the daily $5.00 budget in PostgreSQL, wraps the sanitized text inside `<untrusted_workload_description>` tags, calls the LLM with a 12-second timeout and 1 retry on malformed JSON, validates against `aiIntakeResponseSchema`, reconciles actual token spend, and returns extracted workloads with `inferredFields` flagged.
3. **Human Review:** The UI populates the workload cards, marks inferred fields with amber badges, and waits for the user to review and click **Calculate Savings**.
4. **Deterministic Optimization:** `optimizePortfolio()` runs purely in TypeScript across `MODEL_CATALOG`, filtering downgrade and routing targets by both task-specific quality tiers and context-window feasibility (`avgInputTokens + avgOutputTokens`), ranking 30% easy-request router targets by post-caching/batch slice cost rather than raw base rate alone, evaluating full downgrade vs. routing as mutually exclusive allocation strategies, applying prompt caching and 24-hour batch pricing (respecting non-stacking provider rules), then layering Meterline's hypothetical 20% committed-capacity assumption.
5. **Persistence & Lead Capture:** Clicking **Copy Public Report Link** or submitting the conditional post-results form calls `POST /api/reports` (which recomputes the snapshot server-side and stores a redacted snapshot in `reports` + `report_workloads`), then optionally `POST /api/leads` (which writes private contact details to `leads` and sends the report URL via Resend).
6. **Public Growth Loop:** Visiting `/report/[id]` renders the historical snapshot from PostgreSQL with email, company name, and raw descriptions stripped, paired with a dynamic 1200×630 Open Graph card from `/api/og?id=[id]`.

## 3. Stack Selection & Reasoning

- **Next.js App Router + TypeScript (strict):** Unifies SSR/SEO pages (`/`, `/report/[id]`), dynamic OG generation (`next/og`), and serverless API routes (`/api/intake`, `/api/reports`, `/api/leads`) in one deployable TypeScript codebase without managing a separate backend service.
- **Tailwind CSS + Lucide Icons:** Keeps styling deterministic, tree-shaken, and fast for mobile Lighthouse targets without heavy UI component kit overhead.
- **Zod:** Enforces identical runtime validation across client submission, AI JSON parsing, and API route boundaries.
- **Supabase PostgreSQL:** Provides relational foreign keys, Row Level Security, and atomic PL/pgSQL RPCs (`reserve_ai_budget`, `check_rate_limit`) that remain race-free across concurrent serverless instances.
- **Resend:** Clean TypeScript SDK for transactional report delivery with explicit status handling when keys or domains are unconfigured.
- **Recharts + Accessible HTML Table:** Renders responsive waterfall charts visually while providing an exact tabular equivalent for screen readers.
- **Vitest + Playwright:** Fast unit/integration checks for deterministic math and security invariants, plus real browser E2E checks across desktop and mobile viewports.

## 4. Security, Privacy & LLM Cost/Latency Controls

- **Zero secrets in client code:** `LLM_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` are accessed strictly in server modules.
- **Atomic $5/day AI spend cap:** `reserve_ai_budget` executes an atomic `UPDATE ... WHERE (reserved_usd + spent_usd + estimated) <= cap` in PostgreSQL before any external LLM request fires, preventing concurrent requests from overshooting the $5/day limit. Timed-out calls conservatively charge the pre-estimated upper bound.
- **Bounded latency & input:** Intake descriptions are capped at 2,500 characters (`413` above 8 KB body), timeouts trigger at 12 seconds via `AbortController`, and `max_tokens` is capped at 1,800 (accommodating Groq `openai/gpt-oss-120b` internal reasoning tokens alongside strict schema JSON).
- **Prompt-injection isolation:** User text is stripped of control characters/delimiter tags, enclosed in `<untrusted_workload_description>`, and rejected if the output references unknown model IDs or fails Zod validation.
- **Public report privacy:** `reports.portfolio_snapshot` and `workloads_snapshot` omit email addresses, company names, roles, and raw natural-language inputs by schema design.

## 5. Scaling to 10,000 Reports per Day

At 10,000 reports/day (~0.12 req/s average, ~1–2 req/s peak bursts):
1. **Cache & edge render `/report/[id]` and `/api/og`:** Reports are immutable historical snapshots, so setting `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` at the Vercel CDN offloads >95% of viral link traffic from PostgreSQL.
2. **Async email & analytics queue:** Move Resend delivery off the `POST /api/leads` critical path into a lightweight background queue (e.g., Vercel Queues or Supabase Edge Function) with exponential backoff retries.
3. **Read/write separation & TTL cleanup:** Partition or periodically prune expired rows in `rate_limits` via a nightly cron job and enable PgBouncer connection pooling (`transaction` mode) in Supabase for serverless bursts.
4. **LLM intake tiering:** At 10,000 reports/day, a $5/day AI budget would cap free AI intake at ~1,500–2,500 calls/day on low-cost flash models; we would either add lightweight deterministic regex pre-parsing for simple descriptions ("40k requests on GPT-6") or gate free AI intake behind Turnstile + higher committed-budget sponsorship once Meterline monetizes leads.

## 6. Architectural Limitations

- **Pricing catalog updates:** Model rates are stored in a versioned TypeScript catalog (`lib/pricing/catalog.ts`) with a `checkedDate` snapshot; adding live provider price scraping would require moderation to avoid breaking historical accuracy.
- **Single-region synchronous DB writes:** `POST /api/reports` inserts synchronously into Supabase without a retry queue.
- **Local dev fallback store:** When `NEXT_PUBLIC_SUPABASE_URL` is absent in local development/CI, storage falls back to `.next/tokenpilot-dev-store.json` and in-memory maps (disabled in production unless explicitly enabled).
