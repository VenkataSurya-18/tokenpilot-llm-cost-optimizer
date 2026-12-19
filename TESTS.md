# Automated Tests — TokenPilot

TokenPilot uses **Vitest** for unit and integration tests (with mocked external network calls and in-memory fallback verification) and **Playwright** for end-to-end browser verification across desktop and mobile viewports.

## Test Execution Commands

- **Unit & integration suite:** `npm run test`
- **End-to-end browser suite:** `npm run test:e2e`
- **Lint & strict typecheck:** `npm run lint` and `npm run typecheck`

---

## 1. Cost Engine Unit Tests (`tests/cost-engine.test.ts` — 19 tests)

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
| Single-request caching floor | `monthlyRequests === 1` yields `$0` caching savings because there are no repeat requests within TTL. |
| High-volume scale guard | 5M requests × 100k tokens computes finite costs and keeps `optimizedMonthlyCost > 0` without overflow. |
| Context-window feasibility guard | Blocks `<300k`-context downgrade and routing candidates (Groq 131k, Mistral Small/Ministral 256k) for 300k-token prompts and warns when current model context is exceeded. |
| Post-lever router target selection | Proves 30% easy-request routing picks a cached model (`costAfterBatch` lower) over a lower-list-price non-cached model when prefixes repeat. |
| Low-volume cache caveat & catalog audit | Verifies `<1,000 req/mo` TTL warning and asserts accounting reconciliation, non-negative bounds, and valid cache/batch rates across all 17 `MODEL_CATALOG` models. |

## 2. CSV Usage Import Tests (`tests/csv-import.test.ts` — 5 tests)

| Test Case | What It Verifies |
| :--- | :--- |
| OpenAI usage CSV aggregation | Aggregates multi-day OpenAI exports (`n_requests`, `n_context_tokens_total`, `n_generated_tokens_total`, `cached_tokens`), maps legacy models (`gpt-4o`, `gpt-4o-mini`), extrapolates 2-day exports to 30 days, and flags inferred fields. |
| Anthropic token-only CSV | Combines `uncached_input_tokens` + `cache_read_input_tokens` without double-counting and estimates/flags requests when no request-count column exists. |
| Non-LLM row skipping | Skips `text-embedding-3-small` and `whisper-1` rows cleanly with explicit warnings while preserving valid LLM rows. |
| Malformed & missing-column rejection | Rejects empty inputs, unclosed quotes, missing headers, negative token numbers, and CSVs with zero supported models. |
| Model alias resolution | Verifies exact catalog IDs and legacy OpenAI/Anthropic/Gemini console aliases resolve accurately. |

## 3. AI Intake & Schema Validation Tests (`tests/ai-intake.test.ts` — 8 tests)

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

## 4. Security, Budget, Privacy & Route Handler Tests (`tests/security-and-reports.test.ts` — 11 tests)

| Test Case | What It Verifies |
| :--- | :--- |
| IP rate limiting | Enforces max requests per window and returns `allowed: false` on excess calls. |
| Concurrent AI budget cap (`<= $5/day`) | Fires 10 concurrent `Promise.all` reservations against a tight cap, proving only valid capacity is granted and reconciliation restores unused budget. |
| Public report privacy | Verifies saved public snapshots strip `email`, `companyName`, and `inferredFields`. |
| Lead validation | Validates email formatting/normalization and rejects malformed email addresses. |
| `/api/intake` no-key fallback | Verifies HTTP 503 with `fallbackToManual: true` when `LLM_API_KEY` is unconfigured. |
| `/api/leads` email-skipped resilience | Verifies report link stays accessible and returns honest `emailStatus: "skipped"` when `RESEND_API_KEY` is absent. |
| Payload size & malformed JSON guards | Verifies HTTP `413` over 8 KB on `/api/intake` and HTTP `400` on invalid JSON payloads in `/api/reports`. |
| Route `429` rate limit + `Retry-After` | Exhausts the 10-request window on `/api/leads` and asserts HTTP `429` with `Retry-After: 900`. |
| Database lookup failure resilience (`503`) | Simulates a rejected database query holding a secret token and confirms `/api/leads` returns safe `503` JSON while redacting the secret from logs. |
| Log & credential redaction | Verifies `redactForLog` masks case-insensitive secret keys, emails, `gsk_`, and `Bearer` substrings. |
| Control-char & whitespace validation | Verifies `workloadInputSchema` and `intakeRequestSchema` sanitize control characters and reject whitespace-padded short descriptions and cross-provider mismatches. |

## 5. Markdown Report Exporter Tests (`tests/markdown-report.test.ts` — 1 test)

| Test Case | What It Verifies |
| :--- | :--- |
| Markdown audit formatting | Verifies `buildMarkdownAuditReport` outputs headline savings, sequential waterfall rows, per-workload alternatives, pricing URLs, and public snapshot link cleanly without PII. |

## 6. Playwright End-to-End Tests (`tests/e2e/tokenpilot.spec.ts` — 5 tests)

- Landing page hero, interactive tab switcher, and navigation to `/calculator`.
- Multi-workload calculation, `localStorage` persistence across reload, mocked `/api/leads` + real `/api/reports`, and `/report/[id]` privacy verification (including `/api/og?id=` tag presence).
- Plain-English AI intake review-before-calculate workflow (verifying `"Inferred"` badges appear and results do not auto-calculate) + 503 fallback banner.
- Mobile (`375×812`) zero-horizontal-overflow verification across landing, calculator, and results views.
- CSV usage import (`Load sample OpenAI CSV` + invalid CSV file upload error state).

## Latest Observed Results

- **Vitest (`npm run test`):** 5 test files passed, **44 / 44 tests passed** (`cost-engine.test.ts` 19, `ai-intake.test.ts` 8, `csv-import.test.ts` 5, `security-and-reports.test.ts` 11, `markdown-report.test.ts` 1).
- **Playwright (`npm run test:e2e -- --project=chromium --workers=1`):** **5 / 5 E2E tests passed** (`15.2s`) against the compiled production Next.js server (`navigates from landing page`, `calculates multi-workload savings, persists in localStorage, and opens public report`, `reviews AI-extracted inferred fields before calculating and handles fallback`, `renders cleanly without horizontal overflow on mobile viewport`, `imports sample OpenAI usage CSV and validates uploaded CSV errors`).
- **Limitations:** Automated Vitest and Playwright E2E suites use deterministic mocks for external email/LLM APIs in CI (`ALLOW_LOCAL_FALLBACK=true` for local Playwright runs); live Supabase, Groq, and Resend integrations were separately verified end-to-end against the deployed Vercel application.
