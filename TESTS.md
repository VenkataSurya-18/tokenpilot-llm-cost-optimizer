# Automated Tests — TokenPilot

TokenPilot uses **Vitest** for unit and integration tests (with mocked external network calls and in-memory fallback verification) and **Playwright** for end-to-end browser verification across desktop and mobile viewports.

## Test Execution Commands

- **Unit & integration suite:** `npm run test`
- **End-to-end browser suite:** `npm run test:e2e`
- **Lint & strict typecheck:** `npm run lint` and `npm run typecheck`

---

## 1. Cost Engine Unit Tests (`tests/cost-engine.test.ts` — 14 tests)

| Test Case | What It Verifies |
| :--- | :--- |
| Basic monthly pricing | Exact `(requests * input / 1M * priceIn) + (requests * output / 1M * priceOut)` calculation on `gpt-6.3-astra`. |
| Multi-workload portfolio aggregation | `optimizePortfolio` sums baseline spend, optimized spend, and annual savings accurately across multiple workloads. |
| Frontier quality filtering | `qualityRequirement: "frontier"` blocks `strong` and `efficient` alternatives and disables 30% small-model routing. |
| Model downgrade savings | Eligible cheaper models reduce base cost when `good_enough` or `cheapest` is selected. |
| Anthropic cache write/read math | Models 85% cache hit at 0.05x read + 15% cache miss at 1.25x write surcharge on `claude-opus-5-5`. |
| Minimum cache token threshold | Prefixes below model `minTokens` (e.g. 400 < 1,024 tokens) yield `$0` caching savings. |
| Batch API eligibility | Applies 50% batch discount strictly to the deferrable traffic share (`batchEligiblePct`). |
| Intelligent 30% routing | Routes 30% easy requests to the cheapest model while keeping 70% on the current model when downgrade is constrained. |
| **Anti-double-counting proof** | Proves Groq non-stackable cache + batch yields `$50` total (`$15 + $35`, never `$15 + $50`), and downgrade + routing are mutually exclusive. |
| Sequential waterfall reconciliation | Proves `sum(levers) === currentMonthlyCost - optimizedMonthlyCost`, non-negative balances, and Meterline 20% assumption math. |
| Zero request volume | Returns `$0` baseline, `$0` optimized spend, and `$0` savings cleanly. |
| Unsupported provider features | DeepSeek `100%` batch yields `$0` batch savings; Mistral Small 4 `90%` prefix yields `$0` cache savings. |
| Already-efficient workload | Lean `llama-3.1-8b-instant` workload produces `$0` provider-native savings and explains why fewer than 3 alternatives exist. |
| Invalid/extreme inputs | Unsupported model IDs throw descriptive errors; negative/NaN numbers clamp safely without fabricating volume. |

## 2. AI Intake & Schema Validation Tests (`tests/ai-intake.test.ts` — 8 tests)

| Test Case | What It Verifies |
| :--- | :--- |
| Valid structured JSON | Strips markdown code fences, validates schema, and flags inferred/unknown fields on `WorkloadInput`. |
| Malformed JSON rejection | Throws `AiIntakeError("INVALID_JSON")` on unparseable text. |
| Missing required fields | Throws `AiIntakeError("SCHEMA_VALIDATION_FAILED")` on incomplete objects. |
| Unsupported model rejection | Rejects model identifiers outside `MODEL_CATALOG`. |
| Provider-model mismatch | Rejects payloads pairing `providerId: "anthropic"` with `modelId: "gpt-6.3-astra"`. |
| Invalid percentages | Rejects `repeatedPrefixPct > 100` and `batchEligiblePct < 0`. |
| Retry & fallback behavior | Uses mocked `fetch` to prove 1 retry on malformed JSON and clean `AiIntakeError` fallback on persistent HTTP 500. |
| Prompt injection neutralization | Verifies `</untrusted_workload_description>` breakout tags are stripped before prompt interpolation. |

## 3. Security, Budget, Privacy & Route Handler Tests (`tests/security-and-reports.test.ts` — 6 tests)

| Test Case | What It Verifies |
| :--- | :--- |
| IP rate limiting | Enforces max requests per window and returns `allowed: false` on excess calls. |
| Concurrent AI budget cap (`<= $5/day`) | Fires 10 concurrent `Promise.all` reservations against a tight cap, proving only valid capacity is granted and reconciliation restores unused budget. |
| Public report privacy | Verifies saved public snapshots strip `email`, `companyName`, and `inferredFields`. |
| Lead validation | Validates email formatting/normalization and rejects malformed email addresses. |
| `/api/intake` no-key fallback | Verifies HTTP 503 with `fallbackToManual: true` when `LLM_API_KEY` is unconfigured. |
| `/api/leads` email-skipped resilience | Verifies report link stays accessible and returns honest `emailStatus: "skipped"` when `RESEND_API_KEY` is absent. |

## 4. Playwright End-to-End Tests (`tests/e2e/tokenpilot.spec.ts` — 4 tests)

- Landing page hero, interactive tab switcher, and navigation to `/calculator`.
- Multi-workload calculation, `localStorage` persistence across reload, lead/report saving, and `/report/[id]` privacy verification (including `/api/og?id=` tag presence).
- Plain-English AI intake review-before-calculate workflow (verifying `"Inferred"` badges appear and results do not auto-calculate) + 503 fallback banner.
- Mobile (`375×812`) zero-horizontal-overflow verification across landing, calculator, and results views.

## Latest Observed Results

- **Vitest (`npm run test`):** 3 test files passed, **28 / 28 tests passed** (`1.20s`), executed after final engine and security edits.
- **Playwright (`npm run test:e2e -- --project=chromium`):** **4 / 4 E2E tests passed** against the compiled production Next.js server (`navigates from landing page`, `calculates multi-workload savings, persists in localStorage, and opens public report`, `reviews AI-extracted inferred fields before calculating and handles fallback`, `renders cleanly without horizontal overflow on mobile viewport`).
- **Limitations:** Automated tests use in-memory/local fallback stores and mocked `fetch` for deterministic CI execution; live Supabase RPCs, Resend delivery, and live LLM intake require separate smoke tests against provisioned credentials.
