import type { ModelPricingSpec, ProviderId, TaskType } from "@/types/workload";

export const PRICING_CATALOG_DATE = "2026-12-15";

export const PROVIDER_METADATA: Record<
  ProviderId,
  { name: string; pricingUrl: string; notes: string }
> = {
  openai: {
    name: "OpenAI",
    pricingUrl: "https://openai.com/api/pricing/",
    notes: "Automatic caching for prefixes >= 1,024 tokens; 50% Batch API discount.",
  },
  anthropic: {
    name: "Anthropic",
    pricingUrl: "https://www.anthropic.com/pricing",
    notes:
      "Explicit 5m cache write (1.25x input) and cache read (0.05x-0.10x); 50% Batch API stacks with caching.",
  },
  google: {
    name: "Google Gemini",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    notes:
      "Implicit/context caching (up to 90-95% read discount); 50% Batch API stacks on Gemini 3/4 models.",
  },
  mistral: {
    name: "Mistral AI",
    pricingUrl: "https://mistral.ai/pricing",
    notes: "50% Batch API discount; prompt caching available on Mistral Large 4.",
  },
  deepseek: {
    name: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    notes:
      "Conservative Peak-hour rates used as baseline (Off-Peak is 50% cheaper); automatic context caching; no separate 24h Batch API.",
  },
  groq: {
    name: "Groq (Open-Weight)",
    pricingUrl: "https://groq.com/pricing",
    notes:
      "Open-weight Meta Llama models on Groq LPU; automatic 50% cache discount or 50% Batch API (non-stacking).",
  },
};

export const MODEL_CATALOG: ModelPricingSpec[] = [
  // ===========================
  // 1. OPENAI
  // ===========================
  {
    id: "gpt-6.3-astra",
    providerId: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6.3 Astra",
    tier: "flagship",
    contextWindow: 1_050_000,
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.4,
      writePer1M: 8.0,
      minTokens: 1024,
      ttlNote: "30-minute default ephemeral TTL; automatic prefix match.",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote:
        "No write surcharge on automatic cache; 75% hit rate assumed for active repeated prefixes.",
    },
    batch: {
      supported: true,
      inputPer1M: 4.0,
      outputPer1M: 20.0,
      stacksWithCaching: false,
      note: "50% Batch API discount for 24h async jobs; cache stacking excluded conservatively due to async scheduler drift.",
    },
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "frontier",
        evidenceSummary:
          "Top-tier OpenAI flagship ranking alongside Claude Opus 5.5 on Artificial Analysis Intelligence Index.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations:
          "Aggregate leaderboard score does not measure brand tone or domain-specific refusal behavior.",
        judgmentNote: "Placed in frontier tier for complex multi-turn dialogue.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "Exceeds accuracy requirements for structured schema extraction and nuanced taxonomy labeling.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations:
          "Frontier reasoning capacity is usually over-provisioned for deterministic tagging.",
        judgmentNote: "Frontier tier, though rarely cost-justified for classification.",
      },
      summarization: {
        tier: "frontier",
        evidenceSummary:
          "1.05M context window with leading GPQA Diamond (96%+) comprehension accuracy.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations:
          "High per-token output rate makes verbose summaries expensive.",
        judgmentNote: "Frontier tier for high-stakes legal/research synthesis.",
      },
      code: {
        tier: "frontier",
        evidenceSummary:
          "95%+ bracket on SWE-bench Verified and ~90% Pass@1 on LiveCodeBench.",
        sourceUrl: "https://www.swebench.com/",
        limitations:
          "Agent harness differences account for several percentage points on SWE-bench.",
        judgmentNote: "Placed in frontier tier for repository-scale code generation.",
      },
      rag: {
        tier: "frontier",
        evidenceSummary:
          "Strong long-context synthesis across 1.05M token windows.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations:
          "Retrieval chunk quality usually dominates RAG accuracy more than model size.",
        judgmentNote: "Frontier tier for multi-document synthesis.",
      },
      agentic: {
        tier: "frontier",
        evidenceSummary:
          "Top LiveCodeBench and multi-step tool-calling consistency in OpenAI GPT-6 generation.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations:
          "Multi-step error rates still depend on tool schema clarity and retry loops.",
        judgmentNote: "Frontier tier for autonomous multi-step execution.",
      },
    },
  },
  {
    id: "gpt-6.2-sol",
    providerId: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6.2 Sol",
    tier: "mid",
    contextWindow: 1_050_000,
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.1,
      writePer1M: 2.0,
      minTokens: 1024,
      ttlNote: "30-minute automatic prefix cache.",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote:
        "Automatic caching with 75% assumed hit rate and standard miss pricing.",
    },
    batch: {
      supported: true,
      inputPer1M: 1.0,
      outputPer1M: 5.0,
      stacksWithCaching: false,
      note: "50% Batch API discount; not stacked with ephemeral cache.",
    },
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "Balanced OpenAI GPT-6 tier retaining 1.05M context at 4x lower cost than Astra.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations:
          "Slightly lower peak reasoning score than Astra on subtle edge cases.",
        judgmentNote: "Strong tier for production customer and product chat.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "Matches frontier reliability on structured JSON extraction and multi-label tagging.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Still more expensive than small models for simple binary labels.",
        judgmentNote:
          "Engineering judgment: promoted to frontier for classification because schema adherence saturates before Astra.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary:
          "High factual recall across 1.05M context at 75% lower cost than GPT-6.3 Astra.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations: "May compress dense technical nuance slightly more aggressively.",
        judgmentNote: "Strong tier for general and technical summarization.",
      },
      code: {
        tier: "strong",
        evidenceSummary:
          "High LiveCodeBench Pass@1 performance while cutting token cost 4x vs Astra.",
        sourceUrl: "https://livebench.ai/",
        limitations: "Complex multi-file refactoring may still benefit from Astra or Opus.",
        judgmentNote: "Strong tier for standard PR generation and code review.",
      },
      rag: {
        tier: "strong",
        evidenceSummary:
          "Strong grounded synthesis over retrieved chunks with 1.05M context.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Citation strictness should be tested on domain prompts.",
        judgmentNote: "Strong tier for customer-facing RAG Q&A.",
      },
      agentic: {
        tier: "strong",
        evidenceSummary:
          "Reliable tool calling and structured outputs at balanced latency and cost.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Long-horizon planning (>15 steps) can drift vs flagship tier.",
        judgmentNote: "Strong tier for bounded 2-5 step workflows.",
      },
    },
  },
  {
    id: "gpt-6-luna",
    providerId: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6 Luna",
    tier: "small",
    contextWindow: 1_050_000,
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.01,
      writePer1M: 0.1,
      minTokens: 1024,
      ttlNote: "30-minute automatic prefix cache.",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote: "75% assumed hit rate on prefixes >= 1,024 tokens.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.05,
      outputPer1M: 0.25,
      stacksWithCaching: false,
      note: "50% Batch API discount; not stacked with ephemeral cache.",
    },
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "efficient",
        evidenceSummary:
          "High-volume low-latency GPT-6 tier designed for routine Q&A and routing.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Weaker at nuanced multi-constraint instruction following.",
        judgmentNote: "Efficient tier suitable for simple support or routing.",
      },
      classification: {
        tier: "strong",
        evidenceSummary:
          "Structured JSON output and high-throughput classification at $0.10/$0.50 per 1M tokens.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Ambiguous taxonomies (>30 overlapping classes) need few-shot examples.",
        judgmentNote:
          "Engineering judgment: strong tier for classification/extraction when schema is well-defined.",
      },
      summarization: {
        tier: "efficient",
        evidenceSummary:
          "Fast summarization for tickets, transcripts, and short documents.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Can miss subtle caveats in dense legal or scientific prose.",
        judgmentNote: "Efficient tier for operational summaries.",
      },
      code: {
        tier: "efficient",
        evidenceSummary:
          "Handles boilerplate, tests, and single-function edits cheaply.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Not suited for cross-repository architectural edits.",
        judgmentNote: "Efficient tier for autocomplete and simple scripts.",
      },
      rag: {
        tier: "efficient",
        evidenceSummary:
          "Good answer extraction when retrieval already isolates relevant paragraphs.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Struggles with conflicting evidence across noisy chunks.",
        judgmentNote: "Efficient tier for clean single-hop RAG.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary:
          "Works well as a fast router or leaf tool-caller inside multi-agent pipelines.",
        sourceUrl: "https://openai.com/api/pricing/",
        limitations: "Higher failure rate on unguided multi-step planning.",
        judgmentNote: "Efficient tier for deterministic sub-tasks only.",
      },
    },
  },

  // ===========================
  // 2. ANTHROPIC
  // ===========================
  {
    id: "claude-opus-5-5",
    providerId: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Opus 5.5",
    tier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    caching: {
      supported: true,
      type: "explicit_write",
      readPer1M: 0.2,
      writePer1M: 5.0,
      minTokens: 1024,
      ttlNote: "5-minute ephemeral TTL (1.25x write, 0.05x read on Opus 5.5).",
      cacheHitAssumptionPct: 85,
      writeAmortizationNote:
        "Explicit cache breakpoints yield ~85% hit rate; 15% misses pay 1.25x write surcharge.",
    },
    batch: {
      supported: true,
      inputPer1M: 2.0,
      outputPer1M: 10.0,
      stacksWithCaching: true,
      note: "Anthropic Message Batches (50% off) explicitly stack with prompt caching.",
    },
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "frontier",
        evidenceSummary:
          "Flagship Claude 5.5 model leading nuanced long-context dialogue benchmarks.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations: "Higher latency and cost than Sonnet 5.5 for straightforward chats.",
        judgmentNote: "Frontier tier for high-touch advisory or complex chat.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "Top precision on ambiguous policy moderation and legal classification.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Over-powered for routine ticket tagging.",
        judgmentNote: "Frontier tier, rarely needed for standard extraction.",
      },
      summarization: {
        tier: "frontier",
        evidenceSummary:
          "High faithfulness across 1M context windows with strong instruction adherence.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Output tokens cost $20/1M.",
        judgmentNote: "Frontier tier for executive/compliance synthesis.",
      },
      code: {
        tier: "frontier",
        evidenceSummary:
          "Top-tier SWE-bench Verified performance (95%+ agentic configs) and multi-file editing.",
        sourceUrl: "https://www.swebench.com/",
        limitations: "Evaluation scores depend heavily on harness scaffolding.",
        judgmentNote: "Frontier tier for complex software engineering.",
      },
      rag: {
        tier: "frontier",
        evidenceSummary:
          "Strong groundedness and low hallucination on conflicting multi-doc retrieval.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Slower time-to-first-token than Flash/Sonnet models.",
        judgmentNote: "Frontier tier for high-stakes enterprise RAG.",
      },
      agentic: {
        tier: "frontier",
        evidenceSummary:
          "Purpose-built flagship for long-running agentic coding and tool orchestration.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Expensive when loop counts grow without prompt caching.",
        judgmentNote: "Frontier tier for complex autonomous workflows.",
      },
    },
  },
  {
    id: "claude-sonnet-5-5",
    providerId: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Sonnet 5.5",
    tier: "mid",
    contextWindow: 1_000_000,
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    caching: {
      supported: true,
      type: "explicit_write",
      readPer1M: 0.1,
      writePer1M: 2.5,
      minTokens: 1024,
      ttlNote: "5-minute TTL (1.25x write, 0.05x read on Sonnet 5.5).",
      cacheHitAssumptionPct: 85,
      writeAmortizationNote:
        "85% assumed hit rate with 15% cache-write misses at 1.25x input rate.",
    },
    batch: {
      supported: true,
      inputPer1M: 1.0,
      outputPer1M: 5.0,
      stacksWithCaching: true,
      note: "50% Message Batches discount stacks with prompt caching.",
    },
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "Balanced intelligence and speed across 1M context at half the price of Opus 5.5.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Marginally below Opus on highly ambiguous reasoning chains.",
        judgmentNote: "Strong tier for primary SaaS chat assistants.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "Reliably executes strict JSON schemas and complex multi-rule extraction.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Costlier than Haiku 5.5 for straightforward categorization.",
        judgmentNote: "Frontier-grade accuracy for structured extraction tasks.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary:
          "Consistent tone and faithful citation across long transcripts and documents.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "May require explicit length constraints for concise outputs.",
        judgmentNote: "Strong tier for production summarization.",
      },
      code: {
        tier: "strong",
        evidenceSummary:
          "High code quality and tool-use reliability at 50% lower cost than Opus 5.5.",
        sourceUrl: "https://livebench.ai/",
        limitations: "Deep architectural debugging can still favor Opus 5.5.",
        judgmentNote: "Strong tier for everyday IDE and PR assistants.",
      },
      rag: {
        tier: "strong",
        evidenceSummary:
          "Strong adherence to provided context with minimal unsupported extrapolation.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Requires explicit prompt caching setup to minimize repeated context fees.",
        judgmentNote: "Strong tier for customer/internal RAG.",
      },
      agentic: {
        tier: "strong",
        evidenceSummary:
          "Dependable multi-step tool orchestration at interactive latency.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Complex 20+ turn autonomous loops may need Opus-level recovery.",
        judgmentNote: "Strong tier for standard agentic pipelines.",
      },
    },
  },
  {
    id: "claude-haiku-5-5",
    providerId: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Haiku 5.5",
    tier: "small",
    contextWindow: 1_000_000,
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    caching: {
      supported: true,
      type: "explicit_write",
      readPer1M: 0.01,
      writePer1M: 0.125,
      minTokens: 1024,
      ttlNote: "5-minute TTL (1.25x write, 0.10x read on Haiku 5.5).",
      cacheHitAssumptionPct: 85,
      writeAmortizationNote:
        "85% assumed hit rate; 15% writes at 1.25x still net >70% prefix savings.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.05,
      outputPer1M: 0.25,
      stacksWithCaching: true,
      note: "50% Message Batches discount stacks with caching.",
    },
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "efficient",
        evidenceSummary:
          "Low-latency Claude 5.5 tier priced at $0.10/$0.50 per 1M tokens (<=100k prompts).",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Prompts >100k tokens may incur higher tiered rates; less nuance than Sonnet.",
        judgmentNote: "Efficient tier for fast customer triage and FAQ chat.",
      },
      classification: {
        tier: "strong",
        evidenceSummary:
          "Fast, high-precision classification and entity extraction at 20x lower cost than Sonnet 5.5.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Needs clear schema examples for edge-case labels.",
        judgmentNote:
          "Engineering judgment: strong tier for ticket tagging and structured extraction.",
      },
      summarization: {
        tier: "efficient",
        evidenceSummary:
          "Handles short-to-medium document summaries rapidly and cheaply.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Less synthesis depth on multi-document briefings.",
        judgmentNote: "Efficient tier for digest and support-thread summaries.",
      },
      code: {
        tier: "efficient",
        evidenceSummary:
          "Suitable for fast code explanations, unit-test stubs, and lint fixes.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Not recommended for complex multi-file bug fixing.",
        judgmentNote: "Efficient tier for lightweight coding tasks.",
      },
      rag: {
        tier: "efficient",
        evidenceSummary:
          "Strong latency-to-cost ratio when top-k chunks directly contain the answer.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Can struggle with multi-hop synthesis across distant chunks.",
        judgmentNote: "Efficient tier for straightforward knowledge-base lookups.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary:
          "Ideal for high-frequency routing steps and simple tool dispatch.",
        sourceUrl: "https://www.anthropic.com/pricing",
        limitations: "Unreliable as the sole planner for open-ended agent workflows.",
        judgmentNote: "Efficient tier for sub-agent routing and guardrails.",
      },
    },
  },

  // ===========================
  // 3. GOOGLE GEMINI
  // ===========================
  {
    id: "gemini-4-carbon",
    providerId: "google",
    providerName: "Google Gemini",
    displayName: "Gemini 4 Carbon",
    tier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    caching: {
      supported: true,
      type: "implicit",
      readPer1M: 0.2,
      writePer1M: 4.0,
      minTokens: 4096,
      ttlNote:
        "Implicit caching triggers automatically above 4,096 prefix tokens (95% read discount).",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote:
        "Implicit cache requires >=4,096 repeated tokens; 75% hit rate assumed.",
    },
    batch: {
      supported: true,
      inputPer1M: 2.0,
      outputPer1M: 10.0,
      stacksWithCaching: true,
      note: "50% Batch API discount stacks with context caching on Gemini 3/4.",
    },
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "frontier",
        evidenceSummary:
          "Top-tier Gemini 4 reasoning model scoring ~60-62 on Artificial Analysis Intelligence Index.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations: "Thinking tokens count toward output token billing.",
        judgmentNote: "Frontier tier for deep reasoning conversations.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "High scientific and logical precision (95%+ GPQA Diamond bracket).",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Reasoning overhead adds latency and output tokens on simple labels.",
        judgmentNote: "Frontier tier, over-provisioned for routine classification.",
      },
      summarization: {
        tier: "frontier",
        evidenceSummary:
          "Handles million-token synthesis across complex technical documents.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Output pricing ($20/1M) includes internal thinking tokens.",
        judgmentNote: "Frontier tier for complex research synthesis.",
      },
      code: {
        tier: "frontier",
        evidenceSummary:
          "Strong LiveCodeBench and repository reasoning performance.",
        sourceUrl: "https://livebench.ai/",
        limitations: "Verbose reasoning traces can raise output token counts.",
        judgmentNote: "Frontier tier for algorithmic and backend engineering.",
      },
      rag: {
        tier: "frontier",
        evidenceSummary:
          "Native long-context architecture with 95% implicit cache discount above 4,096 tokens.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Minimum 4,096-token threshold excludes short system prompts from implicit cache.",
        judgmentNote: "Frontier tier for massive-context RAG.",
      },
      agentic: {
        tier: "frontier",
        evidenceSummary:
          "High reasoning reliability for multi-step tool planning.",
        sourceUrl: "https://artificialanalysis.ai/leaderboards/models",
        limitations: "Thinking token usage increases multi-turn agent cost.",
        judgmentNote: "Frontier tier for reasoning-heavy agents.",
      },
    },
  },
  {
    id: "gemini-3.8-flash",
    providerId: "google",
    providerName: "Google Gemini",
    displayName: "Gemini 3.8 Flash",
    tier: "mid",
    contextWindow: 1_000_000,
    inputPer1M: 0.75,
    outputPer1M: 3.75,
    caching: {
      supported: true,
      type: "implicit",
      readPer1M: 0.15,
      writePer1M: 0.75,
      minTokens: 1024,
      ttlNote:
        "Introductory $0.75/$3.75 pricing valid through Dec 31, 2026 (standard $1.50/$7.50 Jan 1, 2027); $0.15/1M cached read.",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote:
        "75% assumed hit rate; note scheduled Jan 2027 standard rate increase in warnings.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.375,
      outputPer1M: 1.875,
      stacksWithCaching: true,
      note: "50% Batch API discount stacks with context caching.",
    },
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "Low-latency workhorse model balancing quality and throughput at introductory $0.75/$3.75 rates.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations:
          "Introductory pricing expires Dec 31, 2026 (scheduled to double to $1.50/$7.50).",
        judgmentNote: "Strong tier for responsive product chat.",
      },
      classification: {
        tier: "strong",
        evidenceSummary:
          "Reliable structured JSON and extraction across large document batches.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Smaller models like Flash-Lite or GPT-6 Luna are cheaper for simple labels.",
        judgmentNote: "Strong tier for complex extraction.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary:
          "1M context window handles full transcripts and reports in a single pass.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Verify faithfulness on dense financial tables.",
        judgmentNote: "Strong tier for long-document summarization.",
      },
      code: {
        tier: "strong",
        evidenceSummary:
          "Fast code generation and refactoring suited to CI bots and PR checks.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Less accurate on deep multi-file bug hunts than Carbon or Opus 5.5.",
        judgmentNote: "Strong tier for routine engineering workflows.",
      },
      rag: {
        tier: "strong",
        evidenceSummary:
          "High throughput and large context window make it a common RAG default.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Monitor scheduled Jan 2027 pricing transition in cost forecasts.",
        judgmentNote: "Strong tier for production RAG Q&A.",
      },
      agentic: {
        tier: "strong",
        evidenceSummary:
          "Fast tool-calling loop speeds reduce end-to-end agent latency.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Complex multi-step recovery may need frontier reasoning.",
        judgmentNote: "Strong tier for latency-sensitive workflows.",
      },
    },
  },
  {
    id: "gemini-3.5-flash-lite",
    providerId: "google",
    providerName: "Google Gemini",
    displayName: "Gemini 3.5 Flash-Lite",
    tier: "small",
    contextWindow: 1_000_000,
    inputPer1M: 0.25,
    outputPer1M: 1.5,
    caching: {
      supported: true,
      type: "implicit",
      readPer1M: 0.025,
      writePer1M: 0.25,
      minTokens: 1024,
      ttlNote: "90% cached input discount ($0.025/1M).",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote: "75% assumed hit rate for prefixes >= 1,024 tokens.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.125,
      outputPer1M: 0.75,
      stacksWithCaching: true,
      note: "50% Batch API discount stacks with context caching.",
    },
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "efficient",
        evidenceSummary:
          "High-throughput lightweight Gemini model for simple Q&A and triage.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Less consistent on complex multi-constraint instructions.",
        judgmentNote: "Efficient tier for basic conversational workflows.",
      },
      classification: {
        tier: "strong",
        evidenceSummary:
          "Purpose-built for high-volume classification, routing, and tagging.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Use zero-shot testing before deploying on >20-class taxonomies.",
        judgmentNote: "Engineering judgment: strong tier for classification.",
      },
      summarization: {
        tier: "efficient",
        evidenceSummary:
          "Economical summarization of short-to-medium support logs.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Lower nuance on dense technical documents.",
        judgmentNote: "Efficient tier for digest pipelines.",
      },
      code: {
        tier: "efficient",
        evidenceSummary:
          "Lightweight code formatting and simple helper generation.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Not suited for architectural or multi-file coding.",
        judgmentNote: "Efficient tier for trivial code transforms.",
      },
      rag: {
        tier: "efficient",
        evidenceSummary:
          "Fast extraction over pre-filtered search snippets.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Higher risk of missing subtle cross-chunk qualifications.",
        judgmentNote: "Efficient tier for simple factual RAG.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary: "Fast intent routing and guardrails.",
        sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
        limitations: "Unreliable for autonomous multi-step planning.",
        judgmentNote: "Efficient tier for router nodes.",
      },
    },
  },

  // ===========================
  // 4. MISTRAL AI
  // ===========================
  {
    id: "mistral-large-4",
    providerId: "mistral",
    providerName: "Mistral AI",
    displayName: "Mistral Large 4",
    tier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.07,
      writePer1M: 0.7,
      minTokens: 1024,
      ttlNote: "Cached input billed at ~10% of base input ($0.07/1M).",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote: "75% assumed hit rate on automatic prefix matching.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.35,
      outputPer1M: 1.05,
      stacksWithCaching: false,
      note: "50% Batch API discount; not stacked with caching conservatively.",
    },
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "1.05T MoE (52B active) flagship with strong multilingual and enterprise capabilities at $0.70/$2.10.",
        sourceUrl: "https://mistral.ai/news/mistral-large-4",
        limitations:
          "Trails top closed frontier models slightly on Artificial Analysis composite index.",
        judgmentNote:
          "Engineering judgment: placed in strong tier for chat—exceptional value, though not top-3 closed frontier.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "High accuracy in cybersecurity, legal, and structured JSON classification.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Smaller Mistral models are cheaper for basic tagging.",
        judgmentNote: "Frontier tier for domain-heavy classification.",
      },
      summarization: {
        tier: "frontier",
        evidenceSummary:
          "1M context window handles full enterprise documents cleanly.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Verify regional EU vs global endpoint pricing differences (+10%).",
        judgmentNote: "Frontier tier for multilingual enterprise summaries.",
      },
      code: {
        tier: "frontier",
        evidenceSummary:
          "Scores 61.7% on DeepSWE v1.1 and 59.4% on SWE-Atlas-QnA among open-weight flagships.",
        sourceUrl: "https://mistral.ai/news/mistral-large-4",
        limitations:
          "Still trails Claude Opus 5.5 / GPT-6.3 Astra on hardest SWE-bench Verified runs.",
        judgmentNote: "Frontier tier for open-weight/EU-hosted coding agents.",
      },
      rag: {
        tier: "frontier",
        evidenceSummary:
          "1M context window and strong grounded extraction at $0.70/$2.10 per 1M tokens.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Monitor output verbosity on open-ended prompts.",
        judgmentNote: "Frontier tier for cost-efficient enterprise RAG.",
      },
      agentic: {
        tier: "frontier",
        evidenceSummary:
          "Designed for agentic coding, cybersecurity, and tool-use pipelines.",
        sourceUrl: "https://mistral.ai/news/mistral-large-4",
        limitations: "Evaluate against closed frontier models on 15+ step trajectories.",
        judgmentNote: "Frontier tier for structured enterprise agents.",
      },
    },
  },
  {
    id: "mistral-small-4",
    providerId: "mistral",
    providerName: "Mistral AI",
    displayName: "Mistral Small 4",
    tier: "mid",
    contextWindow: 256_000,
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    caching: {
      supported: false,
      type: "none",
      readPer1M: null,
      writePer1M: null,
      minTokens: 0,
      ttlNote: "Prompt caching pricing not published for Mistral Small 4; excluded.",
      cacheHitAssumptionPct: 0,
      writeAmortizationNote: "No caching savings assumed.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.075,
      outputPer1M: 0.3,
      stacksWithCaching: false,
      note: "50% Batch API discount on docs.mistral.ai.",
    },
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "Hybrid MoE (6B active) model combining instruct and configurable reasoning at 40% lower latency.",
        sourceUrl: "https://mistral.ai/news/mistral-small-4",
        limitations: "Reasoning effort toggle can increase output token counts if enabled.",
        judgmentNote: "Strong tier for fast European/multilingual product chat.",
      },
      classification: {
        tier: "strong",
        evidenceSummary:
          "Strong structured extraction and JSON reliability at $0.15/$0.60.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "No verified prompt caching discount on published pricing.",
        judgmentNote: "Strong tier for classification pipelines.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary:
          "256k context handles long transcripts cleanly at very low output cost.",
        sourceUrl: "https://mistral.ai/news/mistral-small-4",
        limitations: "256k limit vs 1M on Large 4.",
        judgmentNote: "Strong tier for general summarization.",
      },
      code: {
        tier: "efficient",
        evidenceSummary:
          "Unifies Devstral coding lineage for fast single-file edits and completions.",
        sourceUrl: "https://mistral.ai/news/mistral-small-4",
        limitations: "Not suited for complex repository-wide debugging.",
        judgmentNote: "Efficient tier for routine coding assistance.",
      },
      rag: {
        tier: "strong",
        evidenceSummary:
          "256k context and configurable reasoning deliver reliable grounded Q&A.",
        sourceUrl: "https://mistral.ai/news/mistral-small-4",
        limitations: "Absence of verified prefix caching raises costs for very long static prompts.",
        judgmentNote: "Strong tier for low-cost RAG.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary:
          "Supports tool calling and reasoning toggles for bounded workflows.",
        sourceUrl: "https://mistral.ai/news/mistral-small-4",
        limitations: "Complex multi-step plans perform better on Large 4 or Sonnet 5.5.",
        judgmentNote: "Efficient tier for simple tool workflows.",
      },
    },
  },
  {
    id: "ministral-3-3b",
    providerId: "mistral",
    providerName: "Mistral AI",
    displayName: "Ministral 3 (3B)",
    tier: "small",
    contextWindow: 256_000,
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    caching: {
      supported: false,
      type: "none",
      readPer1M: null,
      writePer1M: null,
      minTokens: 0,
      ttlNote: "Prompt caching not available; excluded.",
      cacheHitAssumptionPct: 0,
      writeAmortizationNote: "No caching savings assumed.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.05,
      outputPer1M: 0.05,
      stacksWithCaching: false,
      note: "50% Batch API discount.",
    },
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "efficient",
        evidenceSummary:
          "Distilled 3B edge model built via Cascade Distillation for ultra-low-cost output ($0.10/$0.10).",
        sourceUrl: "https://arxiv.org/abs/2512.00000",
        limitations: "3B capacity limits complex reasoning and broad world knowledge.",
        judgmentNote: "Efficient tier for scripted or tightly scoped chat.",
      },
      classification: {
        tier: "efficient",
        evidenceSummary:
          "Very cheap binary/few-class classification and routing ($0.10/1M in & out).",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Ambiguous edge cases need larger models or fine-tuning.",
        judgmentNote: "Efficient tier for straightforward classification.",
      },
      summarization: {
        tier: "efficient",
        evidenceSummary:
          "Lowest output price in catalog ($0.10/1M) for high-volume short summaries.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "May drop nuance in long or technical documents.",
        judgmentNote: "Efficient tier for short log/notification summaries.",
      },
      code: {
        tier: "efficient",
        evidenceSummary: "Tiny footprint suitable only for simple syntax/regex helpers.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Weak on multi-function logic and complex APIs.",
        judgmentNote: "Efficient tier; avoid for non-trivial codegen.",
      },
      rag: {
        tier: "efficient",
        evidenceSummary: "Extracts simple answers from clean single-passage context.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Struggles with multi-hop synthesis.",
        judgmentNote: "Efficient tier for narrow FAQ lookup.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary: "Designed as an edge classifier/router node.",
        sourceUrl: "https://mistral.ai/pricing",
        limitations: "Unsuitable for multi-step reasoning.",
        judgmentNote: "Efficient tier for intent classification only.",
      },
    },
  },

  // ===========================
  // 5. DEEPSEEK
  // ===========================
  {
    id: "deepseek-v4-pro",
    providerId: "deepseek",
    providerName: "DeepSeek",
    displayName: "DeepSeek V4 Pro",
    tier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.044,
      writePer1M: 1.32,
      minTokens: 64,
      ttlNote:
        "Automatic context caching at Peak rate ($0.044/1M cache hit vs $1.32/1M miss; Off-Peak is 50% lower).",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote:
        "Conservative Peak-hour prices used; Off-Peak hours cut rates another 50%.",
    },
    batch: {
      supported: false,
      inputPer1M: null,
      outputPer1M: null,
      stacksWithCaching: false,
      note: "DeepSeek uses Peak/Off-Peak time windows rather than a separate 24h Batch API endpoint; batch discount excluded.",
    },
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "frontier",
        evidenceSummary:
          "1M-context flagship reasoning model delivering frontier quality at $1.32/$3.96 Peak rates.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "No native vision on V4 Pro; international latency may exceed US-hosted APIs.",
        judgmentNote: "Frontier tier for text-only reasoning and chat.",
      },
      classification: {
        tier: "frontier",
        evidenceSummary:
          "Strong complex classification and reasoning-backed compliance checks.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "DeepSeek Flash is 4x cheaper for standard tagging.",
        judgmentNote: "Frontier tier for nuanced rule-based classification.",
      },
      summarization: {
        tier: "frontier",
        evidenceSummary:
          "92.8% GPQA Diamond reasoning comprehension across 1M context.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "Data residency/compliance requirements may preclude non-US hosted endpoints.",
        judgmentNote: "Frontier tier where DeepSeek hosting meets compliance needs.",
      },
      code: {
        tier: "frontier",
        evidenceSummary:
          "80.6% base to 96.2% agentic SWE-bench Verified and 90%+ LiveCodeBench bracket.",
        sourceUrl: "https://www.swebench.com/",
        limitations: "Check data governance policies before sending proprietary code.",
        judgmentNote: "Frontier tier for high-value coding workflows.",
      },
      rag: {
        tier: "frontier",
        evidenceSummary:
          "1M context and ultra-cheap $0.044/1M cache hits lower long-context RAG cost.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "No 24h batch endpoint; Peak rates apply during 01:00-04:00 & 06:00-10:00 UTC weekdays.",
        judgmentNote: "Frontier tier for deep technical RAG.",
      },
      agentic: {
        tier: "frontier",
        evidenceSummary:
          "Supports thinking + non-thinking modes and tool calling across 1M context.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "Higher network round-trip latency from US/EU servers vs local providers.",
        judgmentNote: "Frontier tier for cost-conscious coding/research agents.",
      },
    },
  },
  {
    id: "deepseek-flash",
    providerId: "deepseek",
    providerName: "DeepSeek",
    displayName: "DeepSeek Flash",
    tier: "small",
    contextWindow: 1_000_000,
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.006,
      writePer1M: 0.3,
      minTokens: 64,
      ttlNote:
        "Automatic context caching at Peak rate ($0.006/1M cache hit vs $0.30/1M miss).",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote:
        "Conservative Peak-hour prices used; Off-Peak is 50% lower ($0.003/$0.15/$0.60).",
    },
    batch: {
      supported: false,
      inputPer1M: null,
      outputPer1M: null,
      stacksWithCaching: false,
      note: "No separate 24h Batch API endpoint; off-peak scheduling is optional outside this calculator.",
    },
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "High-throughput DeepSeek-V4.1-Flash model supporting thinking/non-thinking modes and vision.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "Check latency and data-residency requirements.",
        judgmentNote: "Strong tier for high-volume chat.",
      },
      classification: {
        tier: "strong",
        evidenceSummary:
          "JSON output and tool-calling support with $0.006/1M cached prefix reads.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "No separate batch endpoint.",
        judgmentNote: "Strong tier for structured extraction.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary: "1M context window handles long inputs at low Peak cost ($0.30/$1.20).",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "May lag V4 Pro on dense multi-step synthesis.",
        judgmentNote: "Strong tier for operational summarization.",
      },
      code: {
        tier: "efficient",
        evidenceSummary: "Fast code completion and lightweight script generation.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "Use V4 Pro or Opus/Astra for multi-file debugging.",
        judgmentNote: "Efficient tier for routine coding helpers.",
      },
      rag: {
        tier: "strong",
        evidenceSummary: "1M context + automatic caching fits repetitive RAG prefixes.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "Verify geographic latency for real-time user-facing RAG.",
        judgmentNote: "Strong tier for high-prefix RAG.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary: "Supports tool calls for lightweight multi-step workflows.",
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        limitations: "Complex planning benefits from Pro/frontier models.",
        judgmentNote: "Efficient tier for simple agent loops.",
      },
    },
  },

  // ===========================
  // 6. GROQ (OPEN-WEIGHT LLAMA)
  // ===========================
  {
    id: "llama-3.3-70b-versatile",
    providerId: "groq",
    providerName: "Groq (Open-Weight)",
    displayName: "Llama 3.3 70B (Groq)",
    tier: "flagship",
    contextWindow: 131_072,
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    caching: {
      supported: false,
      type: "none",
      readPer1M: null,
      writePer1M: null,
      minTokens: 0,
      ttlNote: "Automatic caching on Groq prioritizes newer endpoints; excluded for 3.3 70B.",
      cacheHitAssumptionPct: 0,
      writeAmortizationNote: "No caching savings assumed.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.295,
      outputPer1M: 0.395,
      stacksWithCaching: false,
      note: "50% Groq Batch API discount.",
    },
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "70B open-weight Llama running on Groq LPUs for ultra-low time-to-first-token.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "131k context window and older generation than Llama 4 / GPT-6.",
        judgmentNote: "Strong tier for low-latency open-weight chat.",
      },
      classification: {
        tier: "strong",
        evidenceSummary: "Consistent classification accuracy with fast LPU inference.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "More expensive than Llama 4 Scout or 3.1 8B for simple tags.",
        judgmentNote: "Strong tier for open-weight classification.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary: "Handles up to 131k tokens cleanly at $0.59/$0.79 per 1M.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "131k limit precludes multi-hundred-page single-shot inputs.",
        judgmentNote: "Strong tier for open-weight summarization.",
      },
      code: {
        tier: "efficient",
        evidenceSummary: "Decent single-file coding help at sub-second response times.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Trails frontier coding models on SWE-bench Verified.",
        judgmentNote: "Efficient tier for quick code snippets.",
      },
      rag: {
        tier: "strong",
        evidenceSummary: "Fast LPU output generation keeps interactive RAG snappy.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "No verified prompt caching discount on this model.",
        judgmentNote: "Strong tier for latency-critical RAG.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary: "Fast inference helps multi-turn latency, though tool accuracy lags frontier.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Complex tool schemas can fail more often than Claude/GPT-6.",
        judgmentNote: "Efficient tier for simple tool chains.",
      },
    },
  },
  {
    id: "llama-4-maverick-17b",
    providerId: "groq",
    providerName: "Groq (Open-Weight)",
    displayName: "Llama 4 Maverick 17B (Groq)",
    tier: "mid",
    contextWindow: 131_072,
    inputPer1M: 0.2,
    outputPer1M: 0.6,
    caching: {
      supported: true,
      type: "automatic",
      readPer1M: 0.1,
      writePer1M: 0.2,
      minTokens: 1024,
      ttlNote: "Automatic prefix caching (50% input discount, 2-hour idle expiry).",
      cacheHitAssumptionPct: 75,
      writeAmortizationNote: "75% assumed hit rate; cannot stack with Batch API on Groq.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.1,
      outputPer1M: 0.3,
      stacksWithCaching: false,
      note: "50% Batch API discount; Groq states batch discounts do not stack with prompt caching.",
    },
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "strong",
        evidenceSummary:
          "17B-128e MoE open-weight Llama 4 architecture delivering fast, fluent responses at $0.20/$0.60.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "131k context window; trails closed frontier models on nuanced reasoning.",
        judgmentNote: "Strong tier for cost-sensitive open-weight chat.",
      },
      classification: {
        tier: "strong",
        evidenceSummary: "Strong instruction following and structured output at low cost.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Batch and caching cannot stack on Groq.",
        judgmentNote: "Strong tier for extraction and classification.",
      },
      summarization: {
        tier: "strong",
        evidenceSummary: "Fast, coherent summarization within 131k context.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Not suited for >131k token documents.",
        judgmentNote: "Strong tier for open-weight summaries.",
      },
      code: {
        tier: "efficient",
        evidenceSummary: "Useful for fast boilerplate and code explanation.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Not recommended for complex multi-file engineering.",
        judgmentNote: "Efficient tier for routine coding.",
      },
      rag: {
        tier: "strong",
        evidenceSummary: "Automatic caching + LPU speed lowers latency and cost for RAG.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Verify hallucination rate on domain-specific prompts.",
        judgmentNote: "Strong tier for open-weight RAG.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary: "Supports tool calling with fast turnaround.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Long multi-step reasoning lags frontier tiers.",
        judgmentNote: "Efficient tier for simple tool dispatch.",
      },
    },
  },
  {
    id: "llama-3.1-8b-instant",
    providerId: "groq",
    providerName: "Groq (Open-Weight)",
    displayName: "Llama 3.1 8B Instant (Groq)",
    tier: "small",
    contextWindow: 131_072,
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    caching: {
      supported: false,
      type: "none",
      readPer1M: null,
      writePer1M: null,
      minTokens: 0,
      ttlNote: "Prompt caching discount excluded conservatively for 8B Instant.",
      cacheHitAssumptionPct: 0,
      writeAmortizationNote: "No caching savings assumed.",
    },
    batch: {
      supported: true,
      inputPer1M: 0.025,
      outputPer1M: 0.04,
      stacksWithCaching: false,
      note: "50% Groq Batch API discount ($0.025/$0.04 per 1M tokens).",
    },
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CATALOG_DATE,
    qualityByTask: {
      chat: {
        tier: "efficient",
        evidenceSummary:
          "Lowest-cost open-weight model ($0.05/$0.08 per 1M) running at extreme Groq LPU speeds.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "8B parameter capacity struggles with nuanced reasoning and long instructions.",
        judgmentNote: "Efficient tier for simple greetings, FAQ triage, and routing.",
      },
      classification: {
        tier: "efficient",
        evidenceSummary:
          "Ultra-cheap binary/multi-class tagging and sentiment classification.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Complex nested JSON extraction has higher schema error rate.",
        judgmentNote: "Efficient tier for straightforward classification.",
      },
      summarization: {
        tier: "efficient",
        evidenceSummary: "Fast short-text summarization at $0.08/1M output tokens.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Noticeable quality drop on long or technical documents.",
        judgmentNote: "Efficient tier for short snippets.",
      },
      code: {
        tier: "efficient",
        evidenceSummary: "Minimal viability—suitable only for trivial syntax completions.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "High bug rate on non-trivial programming tasks.",
        judgmentNote: "Efficient tier; avoid for production codegen.",
      },
      rag: {
        tier: "efficient",
        evidenceSummary: "Extracts simple facts from short clean passages.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Prone to omissions on complex multi-passage questions.",
        judgmentNote: "Efficient tier for simple lookups.",
      },
      agentic: {
        tier: "efficient",
        evidenceSummary: "Intent router / guardrail leaf node only.",
        sourceUrl: "https://groq.com/pricing",
        limitations: "Not reliable for multi-step planning.",
        judgmentNote: "Efficient tier for routing only.",
      },
    },
  },
];

export function getModelById(modelId: string): ModelPricingSpec | undefined {
  return MODEL_CATALOG.find((m) => m.id === modelId);
}

export function getModelsByProvider(providerId: ProviderId): ModelPricingSpec[] {
  return MODEL_CATALOG.filter((m) => m.providerId === providerId);
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification & extraction",
  summarization: "Summarization",
  code: "Code generation",
  rag: "RAG & question answering",
  agentic: "Agentic & multi-step workflows",
};
