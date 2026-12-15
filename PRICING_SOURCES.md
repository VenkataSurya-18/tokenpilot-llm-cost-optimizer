# Pricing Sources — TokenPilot

All token, prompt caching, and batch API prices in `lib/pricing/catalog.ts` were verified during submission week on **2026-12-15**. Prices are expressed in USD per 1,000,000 (1M) tokens. Where a provider does not publish a separate discount (e.g. caching on Mistral Small 4 or 24h Batch API on DeepSeek), the engine marks that feature unavailable (`$0` savings) rather than guessing.

## OpenAI
- **GPT-6.3 Astra** (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- **GPT-6.2 Sol** (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- **GPT-6 Luna** (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- Prompt caching (automatic, >= 1,024-token prefix, 30m default TTL, no write surcharge):
  - GPT-6.3 Astra: write $8.00 (standard input) / read $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
  - GPT-6.2 Sol: write $2.00 (standard input) / read $0.10 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
  - GPT-6 Luna: write $0.10 (standard input) / read $0.01 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- Batch API (24-hour async): 50% discount on input and output tokens ($4.00/$20.00 Astra, $1.00/$5.00 Sol, $0.05/$0.25 Luna) — https://openai.com/api/pricing/ — checked 2026-12-15
- **Restrictions:** Batch cache hits are best-effort due to async scheduler drift over 24h windows; TokenPilot does **not** stack Batch + Caching discounts on OpenAI to prevent double-counting.

## Anthropic
- **Claude Opus 5.5** (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
- **Claude Sonnet 5.5** (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
- **Claude Haiku 5.5** (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens (<=100k tokens) — https://www.anthropic.com/pricing — checked 2026-12-15
- Prompt caching (explicit breakpoints, >= 1,024-token prefix, 5-minute TTL at 1.25x write):
  - Claude Opus 5.5: write $5.00 / read $0.20 (0.05x) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
  - Claude Sonnet 5.5: write $2.50 / read $0.10 (0.05x) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
  - Claude Haiku 5.5: write $0.125 / read $0.01 (0.10x) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
- Batch API (Message Batches): 50% discount on input and output ($2.00/$10.00 Opus 5.5, $1.00/$5.00 Sonnet 5.5, $0.05/$0.25 Haiku 5.5) — https://www.anthropic.com/pricing — checked 2026-12-15
- **Restrictions:** Anthropic explicitly documents that Message Batches stack with prompt caching (50% off cache read and write rates). Haiku 5.5 prompts exceeding 100,000 tokens may incur tiered long-context rates.

## Google Gemini
- **Gemini 4 Carbon** (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- **Gemini 3.8 Flash** (`gemini-3.8-flash`): input $0.75 / output $3.75 per 1M tokens (introductory rate through 2026-12-31; scheduled standard rate $1.50 / $7.50 starting 2027-01-01) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`): input $0.25 / output $1.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Prompt caching (implicit/context caching):
  - Gemini 4 Carbon: write $4.00 (standard) / read $0.20 per 1M tokens (min 4,096 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
  - Gemini 3.8 Flash: write $0.75 (standard) / read $0.15 per 1M tokens (min 1,024 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
  - Gemini 3.5 Flash-Lite: write $0.25 (standard) / read $0.025 per 1M tokens (min 1,024 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Batch API: 50% discount on input and output ($2.00/$10.00 Carbon, $0.375/$1.875 Flash, $0.125/$0.75 Flash-Lite), stacking with context caching on Gemini 3/4 models — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- **Restrictions:** Thinking tokens count toward billed output tokens on reasoning models.

## Mistral AI
- **Mistral Large 4** (`mistral-large-4`): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- **Mistral Small 4** (`mistral-small-4`): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- **Ministral 3 (3B)** (`ministral-3-3b`): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- Prompt caching:
  - Mistral Large 4: write $0.70 (standard) / read $0.07 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
  - Mistral Small 4 & Ministral 3 (3B): marked unavailable (`supported: false`) — https://mistral.ai/pricing — checked 2026-12-15
- Batch API: 50% discount across supported models ($0.35/$1.05 Large 4, $0.075/$0.30 Small 4, $0.05/$0.05 Ministral 3 3B), max 1M ongoing requests per workspace — https://docs.mistral.ai/platform/batch-processing/ — checked 2026-12-15
- **Restrictions:** Regional EU/specific residency endpoints may add ~10% uplift; batch and caching are not stacked conservatively.

## DeepSeek
- **DeepSeek V4 Pro** (`deepseek-v4-pro`): Peak input $1.32 (cache miss) / output $3.96 per 1M tokens (Off-Peak: $0.66 / $1.98) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- **DeepSeek Flash** (`deepseek-flash`): Peak input $0.30 (cache miss) / output $1.20 per 1M tokens (Off-Peak: $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Prompt caching (automatic context caching, 64-token granularity):
  - DeepSeek V4 Pro: Peak cache hit $0.044 per 1M tokens (Off-Peak $0.022) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
  - DeepSeek Flash: Peak cache hit $0.006 per 1M tokens (Off-Peak $0.003) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Batch API: unavailable (`supported: false`). DeepSeek uses time-of-day Peak (01:00–04:00 & 06:00–10:00 UTC weekdays) and Off-Peak (50% cheaper) pricing instead of a 24h Batch API endpoint. TokenPilot uses conservative Peak rates so bills are never under-estimated.
- **Note on catalog depth:** DeepSeek's official Dec 2026 API catalog centers on two active V4 endpoints (`deepseek-v4-pro` and `deepseek-flash`); rather than inventing a third tier price, only these two verified models are included.

## Groq (Open-Weight Meta Llama)
- **Llama 3.3 70B Versatile** (`llama-3.3-70b-versatile`): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-15
- **Llama 4 Maverick 17B** (`llama-4-maverick-17b`): input $0.20 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-15
- **Llama 3.1 8B Instant** (`llama-3.1-8b-instant`): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-15
- Prompt caching (automatic, 50% input discount, 2-hour idle expiry):
  - Llama 4 Maverick 17B: write $0.20 (standard) / read $0.10 per 1M tokens — https://groq.com/pricing — checked 2026-12-15
  - Llama 3.3 70B & Llama 3.1 8B Instant: marked unavailable conservatively (`supported: false`) because Groq limits automatic caching to select newer endpoints.
- Batch API: 50% discount on supported Groq models ($0.295/$0.395 Llama 3.3 70B, $0.10/$0.30 Llama 4 Maverick, $0.025/$0.04 Llama 3.1 8B) — https://groq.com/pricing — checked 2026-12-15
- **Restrictions:** Groq explicitly documents that Batch API discounts do **not** stack with prompt caching; TokenPilot enforces non-stacking in the cost engine.
