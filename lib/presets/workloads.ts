import type { WorkloadInput } from "@/types/workload";

export interface WorkloadPreset {
  slug: string;
  label: string;
  description: string;
  workloads: WorkloadInput[];
}

export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    slug: "support-stack",
    label: "Support Chatbot + Nightly Tagging",
    description:
      "40k monthly customer chats on GPT-6.3 Astra with a 65% repeated system prompt + 200k nightly ticket classifications.",
    workloads: [
      {
        id: "preset-support-chat",
        name: "Customer Support Chatbot",
        providerId: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 40_000,
        avgInputTokens: 3000,
        avgOutputTokens: 450,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 65,
        batchEligiblePct: 0,
      },
      {
        id: "preset-ticket-tagging",
        name: "Nightly Ticket Classification",
        providerId: "openai",
        modelId: "gpt-6.2-sol",
        monthlyRequests: 200_000,
        avgInputTokens: 800,
        avgOutputTokens: 80,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixPct: 40,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    slug: "rag-docs",
    label: "Internal RAG Q&A Assistant",
    description:
      "120k monthly Q&A queries on Claude Opus 5.5 with 70% shared policy context.",
    workloads: [
      {
        id: "preset-rag-qa",
        name: "Internal Policy RAG Q&A",
        providerId: "anthropic",
        modelId: "claude-opus-5-5",
        monthlyRequests: 120_000,
        avgInputTokens: 4500,
        avgOutputTokens: 350,
        taskType: "rag",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 70,
        batchEligiblePct: 0,
      },
    ],
  },
  {
    slug: "already-lean",
    label: "Already-Efficient Stack",
    description:
      "A lean classification job already running on Llama 3.1 8B Instant with batching.",
    workloads: [
      {
        id: "preset-lean-job",
        name: "Lean Spam Filter",
        providerId: "groq",
        modelId: "llama-3.1-8b-instant",
        monthlyRequests: 50_000,
        avgInputTokens: 400,
        avgOutputTokens: 20,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixPct: 0,
        batchEligiblePct: 100,
      },
    ],
  },
];

export function getPresetBySlug(slug: string | null): WorkloadPreset | undefined {
  if (!slug) return undefined;
  return WORKLOAD_PRESETS.find((p) => p.slug === slug);
}
