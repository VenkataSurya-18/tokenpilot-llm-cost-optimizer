import { describe, expect, it } from "vitest";
import {
  COMMITTED_CAPACITY_DISCOUNT_PCT,
  ROUTING_EASY_SPLIT_PCT,
  computeRawMonthlyCost,
  optimizePortfolio,
  optimizeWorkload,
} from "@/lib/cost-engine/engine";
import { MODEL_CATALOG, getModelById } from "@/lib/pricing/catalog";
import type { WorkloadInput } from "@/types/workload";

function baseWorkload(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    id: "w-1",
    name: "Test Workload",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: 100_000,
    avgInputTokens: 2000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe("Deterministic Cost Engine", () => {
  it("calculates exact baseline monthly cost from published token rates", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    // 100,000 * 2,000 = 200M input -> 200 * $8 = $1,600
    // 100,000 * 500 = 50M output -> 50 * $40 = $2,000
    const cost = computeRawMonthlyCost(astra, 100_000, 2000, 500);
    expect(cost).toBeCloseTo(3600, 6);
  });

  it("aggregates multiple workloads accurately in optimizePortfolio", () => {
    const w1 = baseWorkload({ id: "w-1", name: "Chat" });
    const w2 = baseWorkload({
      id: "w-2",
      name: "Classifier",
      providerId: "anthropic",
      modelId: "claude-sonnet-5-5",
      monthlyRequests: 200_000,
      avgInputTokens: 1000,
      avgOutputTokens: 100,
      taskType: "classification",
      qualityRequirement: "cheapest",
    });

    const portfolio = optimizePortfolio([w1, w2]);
    expect(portfolio.workloads).toHaveLength(2);
    expect(portfolio.totalCurrentMonthlyCost).toBeCloseTo(
      portfolio.workloads[0]!.currentMonthlyCost +
        portfolio.workloads[1]!.currentMonthlyCost,
      6
    );
    expect(portfolio.totalOptimizedMonthlyCost).toBeCloseTo(
      portfolio.workloads[0]!.optimizedMonthlyCost +
        portfolio.workloads[1]!.optimizedMonthlyCost,
      6
    );
    expect(portfolio.totalAnnualSavings).toBeCloseTo(
      portfolio.totalMonthlySavings * 12,
      6
    );
  });

  it("never recommends non-frontier models when qualityRequirement is frontier", () => {
    const workload = baseWorkload({
      providerId: "openai",
      modelId: "gpt-6.3-astra",
      taskType: "code",
      qualityRequirement: "frontier",
    });

    const result = optimizeWorkload(workload);
    const recTier = result.recommendedModel.qualityByTask.code.tier;
    expect(recTier).toBe("frontier");
    for (const alt of result.topAlternatives) {
      const altModel = getModelById(alt.modelId)!;
      expect(altModel.qualityByTask.code.tier).toBe("frontier");
    }
    // Routing must be disabled for strict frontier workloads
    const routingLever = result.levers.find((l) => l.lever === "routing")!;
    expect(routingLever.monthlySavings).toBe(0);
    expect(routingLever.applied).toBe(false);
  });

  it("finds quality-safe model downgrade savings for good_enough and cheapest", () => {
    const workload = baseWorkload({
      providerId: "openai",
      modelId: "gpt-6.3-astra",
      taskType: "classification",
      qualityRequirement: "cheapest",
    });

    const result = optimizeWorkload(workload);
    expect(result.allocationStrategy).toBe("downgrade");
    expect(result.recommendedModel.id).not.toBe("gpt-6.3-astra");
    const downgradeLever = result.levers.find((l) => l.lever === "downgrade")!;
    expect(downgradeLever.monthlySavings).toBeGreaterThan(0);
    expect(result.optimizedMonthlyCost).toBeLessThan(result.currentMonthlyCost);
  });

  it("models Anthropic explicit cache write surcharge and read savings accurately", () => {
    // Stay on claude-opus-5-5 (frontier chat) with 60% repeated prefix of 4,000 tokens -> 2,400 prefix tokens (>= 1,024 min)
    // Use catalog restricted to Opus 5.5 so we isolate caching math on Opus 5.5 cleanly
    const opus = getModelById("claude-opus-5-5")!;
    const workload = baseWorkload({
      providerId: "anthropic",
      modelId: "claude-opus-5-5",
      monthlyRequests: 100_000,
      avgInputTokens: 4000,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "frontier",
      repeatedPrefixPct: 60,
      batchEligiblePct: 0,
    });

    const result = optimizeWorkload(workload, [opus]);
    // Prefix volume = 100,000 * 2,400 = 240M tokens
    // Effective rate = 0.85 * $0.20 + 0.15 * $5.00 = $0.17 + $0.75 = $0.92/1M (vs $4.00/1M standard)
    // Expected caching savings = 240 * ($4.00 - $0.92) = 240 * $3.08 = $739.20
    const cachingLever = result.levers.find((l) => l.lever === "caching")!;
    expect(cachingLever.applied).toBe(true);
    expect(cachingLever.monthlySavings).toBeCloseTo(739.2, 4);
  });

  it("does not grant caching savings when repeated prefix is below model minimum token threshold", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    // 500 input tokens * 80% = 400 tokens < 1,024 minTokens
    const workload = baseWorkload({
      providerId: "openai",
      modelId: "gpt-6.3-astra",
      avgInputTokens: 500,
      repeatedPrefixPct: 80,
      qualityRequirement: "frontier",
    });

    const result = optimizeWorkload(workload, [astra]);
    const cachingLever = result.levers.find((l) => l.lever === "caching")!;
    expect(cachingLever.monthlySavings).toBe(0);
    expect(cachingLever.applied).toBe(false);
  });

  it("calculates batch savings only for the deferrable traffic share", () => {
    const sol = getModelById("gpt-6.2-sol")!;
    const workload = baseWorkload({
      providerId: "openai",
      modelId: "gpt-6.2-sol",
      monthlyRequests: 100_000,
      avgInputTokens: 1000,
      avgOutputTokens: 500,
      repeatedPrefixPct: 0,
      batchEligiblePct: 40,
      qualityRequirement: "frontier",
    });

    // Base cost = 100 * $2 + 50 * $10 = $200 + $500 = $700
    // 40% batch at 50% off saves 40% * 50% * $700 = $140
    const result = optimizeWorkload(workload, [sol]);
    const batchLever = result.levers.find((l) => l.lever === "batch")!;
    expect(result.currentMonthlyCost).toBeCloseTo(700, 6);
    expect(batchLever.monthlySavings).toBeCloseTo(140, 6);
  });

  it("evaluates 30% easy-request routing when downgrade is not chosen", () => {
    // Provide only current flagship + tiny router model where only routing applies if downgrade isn't quality-eligible
    const astra = getModelById("gpt-6.3-astra")!;
    const luna = getModelById("gpt-6-luna")!;
    // Set luna's chat tier to efficient while workload asks for good_enough -> full downgrade to luna is blocked by quality filter,
    // so 30% easy-request routing to luna wins over staying 100% on astra!
    const workload = baseWorkload({
      providerId: "openai",
      modelId: "gpt-6.3-astra",
      taskType: "chat",
      qualityRequirement: "good_enough",
      monthlyRequests: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 500,
    });

    const result = optimizeWorkload(workload, [astra, luna]);
    expect(result.allocationStrategy).toBe("routing");
    const routingLever = result.levers.find((l) => l.lever === "routing")!;
    const downgradeLever = result.levers.find((l) => l.lever === "downgrade")!;
    expect(downgradeLever.monthlySavings).toBe(0);
    // 30% of $3,600 ($1,080) moves to luna ($45 * 0.3 = $13.50) -> saves $1,066.50
    const expectedRoutingSavings =
      (ROUTING_EASY_SPLIT_PCT / 100) * (3600 - computeRawMonthlyCost(luna, 100_000, 2000, 500));
    expect(routingLever.monthlySavings).toBeCloseTo(expectedRoutingSavings, 4);
  });

  it("proves levers never double-count: non-stackable cache + batch and exclusive downgrade vs routing", () => {
    const maverick = getModelById("llama-4-maverick-17b")!;
    // On Groq Llama 4 Maverick, caching (50% read, 75% hit) and batch (50% off) do NOT stack.
    // 100% repeated prefix (2,000 tokens >= 1,024) AND 100% batch eligible:
    const workload = baseWorkload({
      providerId: "groq",
      modelId: "llama-4-maverick-17b",
      monthlyRequests: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 1000,
      repeatedPrefixPct: 100,
      batchEligiblePct: 100,
      taskType: "chat",
      qualityRequirement: "good_enough",
    });

    const result = optimizeWorkload(workload, [maverick]);
    const cachingLever = result.levers.find((l) => l.lever === "caching")!;
    const batchLever = result.levers.find((l) => l.lever === "batch")!;

    // Base input = 200 * $0.20 = $40; Base output = 100 * $0.60 = $60; Total = $100
    // Caching saves 75% * 50% * $40 = $15 -> effective input cost is $25 ($0.125/1M)
    // Batch (non-stacking) lowers input from $0.125/1M to $0.10/1M (saves only $5, NOT $20!) + output from $0.60 to $0.30 (saves $30) -> total batch = $35
    expect(cachingLever.monthlySavings).toBeCloseTo(15, 6);
    expect(batchLever.monthlySavings).toBeCloseTo(35, 6);
    expect(result.providerOptimizedMonthlyCost).toBeCloseTo(50, 6);

    // Also prove downgrade and routing never apply together in full catalog
    const fullResult = optimizeWorkload(
      baseWorkload({
        providerId: "openai",
        modelId: "gpt-6.3-astra",
        repeatedPrefixPct: 60,
        batchEligiblePct: 50,
        qualityRequirement: "good_enough",
      })
    );
    const fullDowngrade = fullResult.levers.find((l) => l.lever === "downgrade")!;
    const fullRouting = fullResult.levers.find((l) => l.lever === "routing")!;
    expect(fullDowngrade.monthlySavings > 0 && fullRouting.monthlySavings > 0).toBe(
      false
    );
  });

  it("reconciles all sequential lever contributions exactly with total savings", () => {
    const workload = baseWorkload({
      providerId: "anthropic",
      modelId: "claude-opus-5-5",
      monthlyRequests: 85_000,
      avgInputTokens: 3500,
      avgOutputTokens: 600,
      taskType: "rag",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 70,
      batchEligiblePct: 25,
    });

    const result = optimizeWorkload(workload);
    const leverSum = result.levers.reduce((sum, l) => sum + l.monthlySavings, 0);
    expect(leverSum).toBeCloseTo(result.monthlySavings, 8);
    expect(result.currentMonthlyCost - leverSum).toBeCloseTo(
      result.optimizedMonthlyCost,
      8
    );
    expect(result.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);
    expect(result.monthlySavings).toBeLessThanOrEqual(result.currentMonthlyCost);

    const committed = result.levers.find((l) => l.lever === "committed")!;
    expect(committed.monthlySavings).toBeCloseTo(
      result.providerOptimizedMonthlyCost * (COMMITTED_CAPACITY_DISCOUNT_PCT / 100),
      8
    );
  });

  it("handles zero request volume gracefully with zero costs and zero savings", () => {
    const result = optimizeWorkload(baseWorkload({ monthlyRequests: 0 }));
    expect(result.currentMonthlyCost).toBe(0);
    expect(result.optimizedMonthlyCost).toBe(0);
    expect(result.monthlySavings).toBe(0);
    expect(result.savingsPct).toBe(0);
  });

  it("produces zero savings for unsupported provider features", () => {
    // DeepSeek has no 24h Batch API; Mistral Small 4 has no prompt caching
    const deepseekPro = getModelById("deepseek-v4-pro")!;
    const dsResult = optimizeWorkload(
      baseWorkload({
        providerId: "deepseek",
        modelId: "deepseek-v4-pro",
        batchEligiblePct: 100,
        repeatedPrefixPct: 0,
        qualityRequirement: "frontier",
      }),
      [deepseekPro]
    );
    expect(dsResult.levers.find((l) => l.lever === "batch")!.monthlySavings).toBe(0);

    const mistralSmall = getModelById("mistral-small-4")!;
    const msResult = optimizeWorkload(
      baseWorkload({
        providerId: "mistral",
        modelId: "mistral-small-4",
        repeatedPrefixPct: 90,
        batchEligiblePct: 0,
        qualityRequirement: "good_enough",
      }),
      [mistralSmall]
    );
    expect(msResult.levers.find((l) => l.lever === "caching")!.monthlySavings).toBe(0);
  });

  it("handles already-efficient workloads honestly with zero provider-native savings", () => {
    const result = optimizeWorkload(
      baseWorkload({
        providerId: "groq",
        modelId: "llama-3.1-8b-instant",
        monthlyRequests: 50_000,
        avgInputTokens: 400,
        avgOutputTokens: 20,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixPct: 0,
        batchEligiblePct: 0,
      })
    );
    expect(result.allocationStrategy).toBe("stay");
    expect(result.providerOptimizedMonthlyCost).toBeCloseTo(
      result.currentMonthlyCost,
      6
    );
    expect(result.monthlySavings).toBeLessThan(1);
    expect(result.topAlternatives).toHaveLength(0);
    expect(result.fewerThanThreeReason).toBeTruthy();
  });

  it("rejects unsupported model IDs and safely clamps negative numeric inputs", () => {
    expect(() =>
      optimizeWorkload(baseWorkload({ modelId: "non-existent-model" }))
    ).toThrow(/Unsupported model identifier/);

    const clamped = optimizeWorkload(
      baseWorkload({
        monthlyRequests: -500,
        avgInputTokens: Number.NaN,
        repeatedPrefixPct: 250,
      })
    );
    expect(clamped.currentMonthlyCost).toBe(0);
    expect(clamped.optimizedMonthlyCost).toBe(0);
    expect(MODEL_CATALOG.length).toBeGreaterThanOrEqual(17);
  });

  it("does not apply prompt caching on single-request workloads (monthlyRequests === 1)", () => {
    const opus = getModelById("claude-opus-5-5")!;
    const singleReq = optimizeWorkload(
      baseWorkload({
        providerId: "anthropic",
        modelId: "claude-opus-5-5",
        monthlyRequests: 1,
        avgInputTokens: 10_000,
        avgOutputTokens: 500,
        repeatedPrefixPct: 80,
        qualityRequirement: "frontier",
      }),
      [opus]
    );
    expect(singleReq.levers.find((l) => l.lever === "caching")!.monthlySavings).toBe(0);
  });

  it("handles high-volume extreme token workloads without overflow or negative balances", () => {
    const result = optimizeWorkload(
      baseWorkload({
        monthlyRequests: 5_000_000,
        avgInputTokens: 100_000,
        avgOutputTokens: 20_000,
        repeatedPrefixPct: 75,
        batchEligiblePct: 50,
      })
    );
    expect(Number.isFinite(result.currentMonthlyCost)).toBe(true);
    expect(result.optimizedMonthlyCost).toBeGreaterThan(0);
    expect(result.monthlySavings).toBeLessThanOrEqual(result.currentMonthlyCost);
  });

  it("excludes models whose context window is smaller than avgInputTokens + avgOutputTokens", () => {
    // 260,000 + 40,000 = 300,000 tokens exceeds Groq 131k AND Mistral Small/Ministral 256k windows
    const longContextResult = optimizeWorkload(
      baseWorkload({
        providerId: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 10_000,
        avgInputTokens: 260_000,
        avgOutputTokens: 40_000,
        taskType: "rag",
        qualityRequirement: "cheapest",
      })
    );

    expect(longContextResult.recommendedModel.contextWindow).toBeGreaterThanOrEqual(
      300_000
    );
    for (const alt of longContextResult.topAlternatives) {
      expect(getModelById(alt.modelId)!.contextWindow).toBeGreaterThanOrEqual(
        300_000
      );
    }

    // When the current model itself is exceeded, surface a context-window warning
    const overflowResult = optimizeWorkload(
      baseWorkload({
        providerId: "groq",
        modelId: "llama-3.1-8b-instant",
        monthlyRequests: 5_000,
        avgInputTokens: 150_000,
        avgOutputTokens: 20_000,
        taskType: "rag",
        qualityRequirement: "cheapest",
      })
    );
    expect(
      overflowResult.warnings.some((w) =>
        w.includes("exceeds Llama 3.1 8B Instant")
      )
    ).toBe(true);
  });

  it("chooses the routing target with the lowest post-caching/batch cost on the 30% slice", () => {
    const frontierModel = getModelById("gpt-6.3-astra")!;
    const noCacheSmall = {
      ...getModelById("gpt-6-luna")!,
      id: "small-no-cache",
      displayName: "Small No Cache",
      inputPer1M: 0.2,
      outputPer1M: 0.5,
      caching: {
        supported: false,
        type: "none" as const,
        readPer1M: null,
        writePer1M: null,
        minTokens: 0,
        ttlNote: "None",
        cacheHitAssumptionPct: 0,
        writeAmortizationNote: "None",
      },
      batch: {
        supported: false,
        inputPer1M: null,
        outputPer1M: null,
        stacksWithCaching: false,
        note: "None",
      },
    };
    const cachedSmall = {
      ...getModelById("gpt-6-luna")!,
      id: "small-with-cache",
      displayName: "Small With Cache",
      inputPer1M: 0.25,
      outputPer1M: 0.5,
      caching: {
        supported: true,
        type: "automatic" as const,
        readPer1M: 0.02,
        writePer1M: 0.25,
        minTokens: 1024,
        ttlNote: "30m automatic cache",
        cacheHitAssumptionPct: 80,
        writeAmortizationNote: "80% hit assumption",
      },
      batch: {
        supported: false,
        inputPer1M: null,
        outputPer1M: null,
        stacksWithCaching: false,
        note: "None",
      },
    };

    // High repeated prefix makes small-with-cache strictly cheaper after caching despite higher list input price
    const result = optimizeWorkload(
      baseWorkload({
        providerId: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 90,
        batchEligiblePct: 0,
      }),
      [frontierModel, noCacheSmall, cachedSmall]
    );

    expect(result.allocationStrategy).toBe("routing");
    expect(result.recommendedModel.id).toBe("small-with-cache");
  });

  it("warns on low-volume caching TTL assumptions and verifies pricing invariants across all 17 models", () => {
    const opus = getModelById("claude-opus-5-5")!;
    const lowVol = optimizeWorkload(
      baseWorkload({
        providerId: "anthropic",
        modelId: "claude-opus-5-5",
        monthlyRequests: 250,
        avgInputTokens: 4000,
        avgOutputTokens: 400,
        repeatedPrefixPct: 75,
        qualityRequirement: "frontier",
      }),
      [opus]
    );
    expect(
      lowVol.warnings.some((w) => w.includes("below 1,000 requests/mo"))
    ).toBe(true);

    // Every catalog model must satisfy strict accounting and pricing sanity rules
    for (const model of MODEL_CATALOG) {
      expect(model.contextWindow).toBeGreaterThanOrEqual(128_000);
      expect(model.inputPer1M).toBeGreaterThan(0);
      expect(model.outputPer1M).toBeGreaterThan(0);
      if (model.caching.supported) {
        expect(model.caching.readPer1M).not.toBeNull();
        expect(model.caching.readPer1M!).toBeLessThan(model.inputPer1M);
      }
      if (model.batch.supported) {
        expect(model.batch.inputPer1M!).toBeLessThanOrEqual(model.inputPer1M);
        expect(model.batch.outputPer1M!).toBeLessThanOrEqual(model.outputPer1M);
      }

      const res = optimizeWorkload(
        baseWorkload({
          providerId: model.providerId,
          modelId: model.id,
          monthlyRequests: 50_000,
          avgInputTokens: 3000,
          avgOutputTokens: 500,
          repeatedPrefixPct: 60,
          batchEligiblePct: 40,
          taskType: "rag",
          qualityRequirement: "good_enough",
        })
      );
      const leverSum = res.levers.reduce((sum, l) => sum + l.monthlySavings, 0);
      expect(leverSum).toBeCloseTo(res.monthlySavings, 8);
      expect(res.optimizedMonthlyCost).toBeLessThanOrEqual(
        res.providerOptimizedMonthlyCost
      );
      expect(res.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);
    }
  });
});
