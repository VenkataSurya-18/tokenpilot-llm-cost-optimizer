# Model Quality Tiers — TokenPilot

TokenPilot does **not** assign a single universal score to every model. A small model can match frontier accuracy on structured ticket classification while failing badly on multi-file agentic code refactoring. Every model in `lib/pricing/catalog.ts` is placed into one of three tiers (`frontier`, `strong`, `efficient`) separately for each of the six task categories.

## How Quality Requirements Filter Recommendations

| User Selection | Allowed Model Tiers | Design Rule |
| :--- | :--- | :--- |
| **Must stay frontier** | `frontier` only | Never recommends `strong` or `efficient` models; also disables 30% small-model routing. |
| **Good enough is fine** | `frontier`, `strong` | Permits downgrades to proven mid-tier/high-value `strong` models or 30% routing to a small model. |
| **Cheapest that works** | `frontier`, `strong`, `efficient` | Evaluates all models, including ultra-low-cost `efficient` models, picking the lowest defensible total cost. |

> **Important disclaimer:** Benchmark leaderboards (SWE-bench Verified, LiveCodeBench, GPQA Diamond, Artificial Analysis Intelligence Index) measure standardized tasks and are influenced by harness design and prompt formatting. They **do not guarantee equivalent results** on your specific production prompts. Teams should always validate recommended alternatives on representative production examples before switching.

## Evidence Sources Used

- **Artificial Analysis Intelligence Index:** https://artificialanalysis.ai/leaderboards/models — Composite benchmark across reasoning, knowledge work, coding, and latency/throughput. *Limitation:* Aggregates across public tasks that may under-weight proprietary domain jargon or tone requirements.
- **SWE-bench Verified:** https://www.swebench.com/ — End-to-end repository bug resolution. *Limitation:* Agent scaffold choices can shift scores by 10+ points.
- **LiveBench / LiveCodeBench:** https://livebench.ai/ — Contamination-resistant competitive coding and reasoning tasks. *Limitation:* Algorithmic puzzles differ from typical CRUD/enterprise integration code.
- **Provider Technical Documentation & Model Cards:**
  - OpenAI: https://openai.com/api/pricing/
  - Anthropic: https://www.anthropic.com/pricing
  - Google Gemini: https://ai.google.dev/gemini-api/docs/pricing
  - Mistral Large 4 & Small 4: https://mistral.ai/news/mistral-large-4 and https://mistral.ai/news/mistral-small-4
  - DeepSeek V4 Pro & Flash: https://api-docs.deepseek.com/quick_start/pricing
  - Groq Llama 4 / 3.3 / 3.1: https://groq.com/pricing

## Task-Specific Placements & Engineering Judgment

### 1. Chat
- **Frontier:** `gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`, `deepseek-v4-pro` — Placed here based on top-tier Artificial Analysis Intelligence Index (~59–65) and GPQA Diamond (92.8%–97%) reasoning leadership.
- **Strong:** `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-3.8-flash`, `mistral-large-4`, `mistral-small-4`, `deepseek-flash`, `llama-3.3-70b-versatile`, `llama-4-maverick-17b`. *Engineering judgment:* `mistral-large-4` is placed in `strong` rather than `frontier` for open-ended chat because Artificial Analysis ranks top closed frontier models slightly ahead on nuance, even though Mistral Large 4 excels on value ($0.70/$2.10).
- **Efficient:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `ministral-3-3b`, `llama-3.1-8b-instant`. Best for FAQ triage and tightly scoped conversational flows.

### 2. Classification & Extraction
- **Frontier:** `gpt-6.3-astra`, `gpt-6.2-sol`, `claude-opus-5-5`, `claude-sonnet-5-5`, `gemini-4-carbon`, `mistral-large-4`, `deepseek-v4-pro`. *Engineering judgment:* Mid-tier `gpt-6.2-sol` and `claude-sonnet-5-5` are promoted to `frontier` here because JSON schema adherence and bounded taxonomy classification saturate well before flagship price tiers.
- **Strong:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `mistral-small-4`, `deepseek-flash`, `llama-3.3-70b-versatile`, `llama-4-maverick-17b`. *Engineering judgment:* Small instruction-tuned models (`gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`) reliably handle well-defined ticket tagging and entity extraction with few-shot examples, justifying `strong` placement.
- **Efficient:** `ministral-3-3b`, `llama-3.1-8b-instant`. Best for binary/small-taxonomy tagging.

### 3. Summarization
- **Frontier:** `gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`, `mistral-large-4`, `deepseek-v4-pro` — All feature >=1M context windows and high comprehension scores for long, complex documents.
- **Strong:** `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-3.8-flash`, `mistral-small-4`, `deepseek-flash`, `llama-3.3-70b-versatile`, `llama-4-maverick-17b`.
- **Efficient:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `ministral-3-3b`, `llama-3.1-8b-instant`.

### 4. Code Generation
- **Frontier:** `gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`, `mistral-large-4`, `deepseek-v4-pro` — Grounded in SWE-bench Verified (80%+ base to 95%+ agentic for Astra/Opus/DeepSeek V4 Pro; 61.7% DeepSWE v1.1 for Mistral Large 4) and LiveCodeBench (~84–90%+).
- **Strong:** `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-3.8-flash`. Balanced IDE/PR assistants with strong LiveCodeBench scores at 2x–5x lower cost.
- **Efficient:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `mistral-small-4`, `ministral-3-3b`, `deepseek-flash`, `llama-3.3-70b-versatile`, `llama-4-maverick-17b`, `llama-3.1-8b-instant`. *Engineering judgment:* Small/open-weight models under 70B parameters are kept in `efficient` for coding to avoid recommending under-powered models for complex repo edits.

### 5. RAG & Question Answering
- **Frontier:** `gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`, `mistral-large-4`, `deepseek-v4-pro` — 1M+ context windows and strong conflicting-evidence synthesis.
- **Strong:** `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-3.8-flash`, `mistral-small-4`, `deepseek-flash`, `llama-3.3-70b-versatile`, `llama-4-maverick-17b`.
- **Efficient:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `ministral-3-3b`, `llama-3.1-8b-instant`.

### 6. Agentic & Multi-Step Workflows
- **Frontier:** `gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`, `mistral-large-4`, `deepseek-v4-pro` — Highest tool-calling reliability across multi-step recovery loops.
- **Strong:** `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-3.8-flash` — Reliable for bounded 2–5 step tool chains.
- **Efficient:** `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `mistral-small-4`, `ministral-3-3b`, `deepseek-flash`, `llama-3.3-70b-versatile`, `llama-4-maverick-17b`, `llama-3.1-8b-instant` — Recommended primarily as sub-agent routers or leaf classifiers rather than autonomous planners.
