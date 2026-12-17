import {
  MODEL_CATALOG,
  PRICING_CATALOG_DATE,
  TASK_TYPE_LABELS,
  getModelById,
} from "@/lib/pricing/catalog";
import {
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_TIER_LABELS,
  meetsQualityRequirement,
  qualityRankScore,
} from "@/lib/model-tiers/tiers";
import type {
  LeverContribution,
  ModelAlternativeOption,
  ModelPricingSpec,
  PortfolioOptimizationResult,
  QualityRequirement,
  TaskType,
  WorkloadInput,
  WorkloadOptimizationResult,
} from "@/types/workload";

export const ROUTING_EASY_SPLIT_PCT = 30;
export const COMMITTED_CAPACITY_DISCOUNT_PCT = 20;

interface SingleModelEvaluation {
  model: ModelPricingSpec;
  baseCost: number;
  cachingSavings: number;
  costAfterCaching: number;
  batchSavings: number;
  costAfterBatch: number;
  cachingActive: boolean;
  batchActive: boolean;
  notes: string[];
}

export function computeRawMonthlyCost(
  model: ModelPricingSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  if (monthlyRequests <= 0) return 0;
  const inputCost =
    ((monthlyRequests * Math.max(0, avgInputTokens)) / 1_000_000) *
    model.inputPer1M;
  const outputCost =
    ((monthlyRequests * Math.max(0, avgOutputTokens)) / 1_000_000) *
    model.outputPer1M;
  return inputCost + outputCost;
}

function evaluateSingleModelLevers(
  model: ModelPricingSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixPct: number,
  batchEligiblePct: number
): SingleModelEvaluation {
  const baseCost = computeRawMonthlyCost(
    model,
    monthlyRequests,
    avgInputTokens,
    avgOutputTokens
  );
  const notes: string[] = [];

  if (baseCost === 0 || monthlyRequests <= 0) {
    return {
      model,
      baseCost: 0,
      cachingSavings: 0,
      costAfterCaching: 0,
      batchSavings: 0,
      costAfterBatch: 0,
      cachingActive: false,
      batchActive: false,
      notes,
    };
  }

  const clampedPrefixPct = Math.min(100, Math.max(0, repeatedPrefixPct));
  const clampedBatchPct = Math.min(100, Math.max(0, batchEligiblePct));

  const prefixTokensPerReq = avgInputTokens * (clampedPrefixPct / 100);
  const uncachedInputTokensPerReq = avgInputTokens - prefixTokensPerReq;

  // Stage 1: Prompt Caching
  let effectivePrefixRatePer1M = model.inputPer1M;
  let cachingSavings = 0;
  let cachingActive = false;

  if (
    clampedPrefixPct > 0 &&
    model.caching.supported &&
    model.caching.readPer1M !== null &&
    monthlyRequests > 1
  ) {
    if (prefixTokensPerReq >= model.caching.minTokens) {
      const hitRate = model.caching.cacheHitAssumptionPct / 100;
      const writeRate = model.caching.writePer1M ?? model.inputPer1M;
      const candidateEffectiveRate =
        hitRate * model.caching.readPer1M + (1 - hitRate) * writeRate;

      if (candidateEffectiveRate < model.inputPer1M) {
        effectivePrefixRatePer1M = candidateEffectiveRate;
        cachingSavings =
          ((monthlyRequests * prefixTokensPerReq) / 1_000_000) *
          (model.inputPer1M - effectivePrefixRatePer1M);
        cachingActive = true;
        notes.push(
          `${model.displayName} caching: ${model.caching.cacheHitAssumptionPct}% assumed hit rate on ${Math.round(prefixTokensPerReq).toLocaleString("en-US")} repeated prefix tokens/req (${model.caching.ttlNote}).`
        );
      }
    } else {
      notes.push(
        `Repeated prefix (~${Math.round(prefixTokensPerReq)} tokens) is below ${model.displayName}'s ${model.caching.minTokens.toLocaleString("en-US")}-token cache minimum.`
      );
    }
  } else if (clampedPrefixPct > 0 && !model.caching.supported) {
    notes.push(
      `${model.displayName} does not publish prompt caching discounts, so no caching savings are assumed.`
    );
  }

  const costAfterCaching = Math.max(0, baseCost - cachingSavings);

  // Stage 2: 24-Hour Batch API
  let batchSavings = 0;
  let batchActive = false;

  if (
    clampedBatchPct > 0 &&
    model.batch.supported &&
    model.batch.inputPer1M !== null &&
    model.batch.outputPer1M !== null
  ) {
    const batchShare = clampedBatchPct / 100;
    const batchRequests = monthlyRequests * batchShare;

    // Standard (already-cached) cost on the batch-eligible share
    const standardSlicePrefixCost =
      ((batchRequests * prefixTokensPerReq) / 1_000_000) *
      effectivePrefixRatePer1M;
    const standardSliceRestInputCost =
      ((batchRequests * uncachedInputTokensPerReq) / 1_000_000) *
      model.inputPer1M;
    const standardSliceOutputCost =
      ((batchRequests * avgOutputTokens) / 1_000_000) * model.outputPer1M;
    const standardSliceCost =
      standardSlicePrefixCost +
      standardSliceRestInputCost +
      standardSliceOutputCost;

    // Batch cost on the batch-eligible share (avoiding double-counting when provider prohibits stacking)
    const batchOutputCost =
      ((batchRequests * avgOutputTokens) / 1_000_000) * model.batch.outputPer1M;
    const batchRestInputCost =
      ((batchRequests * uncachedInputTokensPerReq) / 1_000_000) *
      model.batch.inputPer1M;

    let batchPrefixRatePer1M = model.batch.inputPer1M;
    if (cachingActive) {
      if (model.batch.stacksWithCaching && model.inputPer1M > 0) {
        const batchMultiplier = model.batch.inputPer1M / model.inputPer1M;
        batchPrefixRatePer1M = effectivePrefixRatePer1M * batchMultiplier;
      } else {
        // Non-stacking: take the lower single-mechanism rate per token, never both discounts stacked
        batchPrefixRatePer1M = Math.min(
          effectivePrefixRatePer1M,
          model.batch.inputPer1M
        );
      }
    }

    const batchPrefixCost =
      ((batchRequests * prefixTokensPerReq) / 1_000_000) * batchPrefixRatePer1M;
    const batchSliceCost = batchPrefixCost + batchRestInputCost + batchOutputCost;

    if (batchSliceCost < standardSliceCost) {
      batchSavings = standardSliceCost - batchSliceCost;
      batchActive = true;
      notes.push(
        `${model.displayName} batch pricing applied to ${clampedBatchPct}% deferrable traffic (${model.batch.note}).`
      );
    }
  } else if (clampedBatchPct > 0 && !model.batch.supported) {
    notes.push(
      `${model.displayName} has no 24-hour Batch API discount (${model.batch.note}).`
    );
  }

  const costAfterBatch = Math.max(0, costAfterCaching - batchSavings);

  return {
    model,
    baseCost,
    cachingSavings,
    costAfterCaching,
    batchSavings,
    costAfterBatch,
    cachingActive,
    batchActive,
    notes,
  };
}

function buildAlternativeTradeOff(
  alt: ModelPricingSpec,
  current: ModelPricingSpec,
  taskType: TaskType
): string {
  const placement = alt.qualityByTask[taskType];
  const currentPlacement = current.qualityByTask[taskType];
  const tierShift =
    placement.tier === currentPlacement.tier
      ? `Maintains ${QUALITY_TIER_LABELS[placement.tier].toLowerCase()} quality tier`
      : `Shifts from ${QUALITY_TIER_LABELS[currentPlacement.tier].toLowerCase()} to ${QUALITY_TIER_LABELS[placement.tier].toLowerCase()} tier`;
  return `${tierShift}; ${placement.limitations}`;
}

function buildRecommendationReason(
  current: ModelPricingSpec,
  recommended: ModelPricingSpec,
  strategy: "stay" | "downgrade" | "routing",
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  cachingSavings: number,
  batchSavings: number
): string {
  const taskLabel = TASK_TYPE_LABELS[taskType].toLowerCase();
  const reqLabel = QUALITY_REQUIREMENT_LABELS[qualityRequirement].toLowerCase();

  if (strategy === "downgrade") {
    return `Switching ${taskLabel} from ${current.displayName} to ${recommended.displayName} satisfies your "${reqLabel}" bar while cutting base token rates at published ${recommended.providerName} pricing.`;
  }
  if (strategy === "routing") {
    return `Routing ${ROUTING_EASY_SPLIT_PCT}% of routine ${taskLabel} requests to ${recommended.displayName} while keeping ${100 - ROUTING_EASY_SPLIT_PCT}% on ${current.displayName} lowers spend without a full model migration.`;
  }
  if (cachingSavings > 0 || batchSavings > 0) {
    return `Keeping ${current.displayName} preserves your quality floor while enabling native provider discounts (caching/batch) on eligible traffic.`;
  }
  return `${current.displayName} is already the most cost-effective choice that satisfies your "${reqLabel}" requirement for ${taskLabel}.`;
}

export function optimizeWorkload(
  workload: WorkloadInput,
  catalog: ModelPricingSpec[] = MODEL_CATALOG
): WorkloadOptimizationResult {
  const currentModel = getModelById(workload.modelId) ?? catalog.find((m) => m.id === workload.modelId);
  if (!currentModel) {
    throw new Error(`Unsupported model identifier: "${workload.modelId}"`);
  }

  const monthlyRequests = Number.isFinite(workload.monthlyRequests)
    ? Math.max(0, workload.monthlyRequests)
    : 0;
  const avgInputTokens = Number.isFinite(workload.avgInputTokens)
    ? Math.max(0, workload.avgInputTokens)
    : 0;
  const avgOutputTokens = Number.isFinite(workload.avgOutputTokens)
    ? Math.max(0, workload.avgOutputTokens)
    : 0;

  const currentMonthlyCost = computeRawMonthlyCost(
    currentModel,
    monthlyRequests,
    avgInputTokens,
    avgOutputTokens
  );

  // Zero-volume or zero-token workload edge case
  if (currentMonthlyCost === 0) {
    return {
      workloadId: workload.id,
      workloadName: workload.name,
      currentModel,
      recommendedModel: currentModel,
      allocationStrategy: "stay",
      recommendationReason:
        "Monthly request volume or token count is zero, so current and optimized spend are both $0.00.",
      currentMonthlyCost: 0,
      optimizedMonthlyCost: 0,
      providerOptimizedMonthlyCost: 0,
      monthlySavings: 0,
      annualSavings: 0,
      savingsPct: 0,
      levers: [
        {
          lever: "downgrade",
          label: "Model downgrade",
          monthlySavings: 0,
          remainingCostAfter: 0,
          applied: false,
          reason: "Zero request or token volume.",
        },
        {
          lever: "caching",
          label: "Prompt caching",
          monthlySavings: 0,
          remainingCostAfter: 0,
          applied: false,
          reason: "Zero request or token volume.",
        },
        {
          lever: "batch",
          label: "24h Batch API",
          monthlySavings: 0,
          remainingCostAfter: 0,
          applied: false,
          reason: "Zero request or token volume.",
        },
        {
          lever: "routing",
          label: `Easy-request routing (${ROUTING_EASY_SPLIT_PCT}%)`,
          monthlySavings: 0,
          remainingCostAfter: 0,
          applied: false,
          reason: "Zero request or token volume.",
        },
        {
          lever: "committed",
          label: `Meterline committed capacity (${COMMITTED_CAPACITY_DISCOUNT_PCT}%)`,
          monthlySavings: 0,
          remainingCostAfter: 0,
          applied: false,
          reason: "Assignment assumption: zero eligible spend.",
          isAssumption: true,
        },
      ],
      topAlternatives: [],
      fewerThanThreeReason:
        "Enter positive monthly requests and token counts to compare model alternatives.",
      assumptions: [],
      warnings: [
        "Monthly volume or token count is zero; enter active production volume to model savings.",
      ],
    };
  }

  // Evaluate Strategy 1A: Staying on currentModel + native caching/batch
  const stayEval = evaluateSingleModelLevers(
    currentModel,
    monthlyRequests,
    avgInputTokens,
    avgOutputTokens,
    workload.repeatedPrefixPct,
    workload.batchEligiblePct
  );

  const totalTokensPerReq = avgInputTokens + avgOutputTokens;

  // Evaluate Strategy 1B: Quality-safe & context-feasible full model downgrades
  const qualityEligibleModels = catalog.filter((candidate) => {
    const placement = candidate.qualityByTask[workload.taskType];
    return meetsQualityRequirement(placement.tier, workload.qualityRequirement);
  });

  const contextExcludedCount = qualityEligibleModels.filter(
    (candidate) =>
      candidate.id !== currentModel.id &&
      candidate.contextWindow < totalTokensPerReq &&
      computeRawMonthlyCost(
        candidate,
        monthlyRequests,
        avgInputTokens,
        avgOutputTokens
      ) < currentMonthlyCost
  ).length;

  const eligibleModels = qualityEligibleModels.filter(
    (candidate) => candidate.contextWindow >= totalTokensPerReq
  );

  const candidateEvaluations = eligibleModels
    .filter((m) => m.id !== currentModel.id)
    .map((m) =>
      evaluateSingleModelLevers(
        m,
        monthlyRequests,
        avgInputTokens,
        avgOutputTokens,
        workload.repeatedPrefixPct,
        workload.batchEligiblePct
      )
    )
    .sort((a, b) => {
      if (a.costAfterBatch !== b.costAfterBatch) {
        return a.costAfterBatch - b.costAfterBatch;
      }
      return (
        qualityRankScore(b.model.qualityByTask[workload.taskType].tier) -
        qualityRankScore(a.model.qualityByTask[workload.taskType].tier)
      );
    });

  // Only count downgrade candidates whose base cost is strictly <= currentMonthlyCost (monotonic waterfall)
  const bestDowngradeEval = candidateEvaluations.find(
    (ev) => ev.baseCost <= currentMonthlyCost && ev.costAfterBatch < stayEval.costAfterBatch
  );

  const strategyOneEval = bestDowngradeEval ?? stayEval;
  const strategyOneMode: "stay" | "downgrade" = bestDowngradeEval
    ? "downgrade"
    : "stay";

  // Evaluate Strategy 2: Intelligent 30% easy-request routing (mutually exclusive with full downgrade)
  // Disabled when qualityRequirement === "frontier" so we never route frontier traffic to smaller tiers.
  let routingEval: {
    smallModel: ModelPricingSpec;
    routingSavings: number;
    cachingSavings: number;
    batchSavings: number;
    costAfterBatch: number;
    notes: string[];
  } | null = null;

  if (workload.qualityRequirement !== "frontier") {
    const easyShare = ROUTING_EASY_SPLIT_PCT / 100;
    const primaryShare = 1 - easyShare;

    const cheaperSmallSlices = catalog
      .filter(
        (m) =>
          m.id !== currentModel.id && m.contextWindow >= totalTokensPerReq
      )
      .filter(
        (m) =>
          computeRawMonthlyCost(
            m,
            monthlyRequests,
            avgInputTokens,
            avgOutputTokens
          ) < currentMonthlyCost
      )
      .map((m) =>
        evaluateSingleModelLevers(
          m,
          monthlyRequests * easyShare,
          avgInputTokens,
          avgOutputTokens,
          workload.repeatedPrefixPct,
          workload.batchEligiblePct
        )
      )
      .sort((a, b) => {
        if (a.costAfterBatch !== b.costAfterBatch) {
          return a.costAfterBatch - b.costAfterBatch;
        }
        return (
          qualityRankScore(b.model.qualityByTask[workload.taskType].tier) -
          qualityRankScore(a.model.qualityByTask[workload.taskType].tier)
        );
      });

    const bestEasySlice = cheaperSmallSlices[0];
    if (bestEasySlice) {
      const primarySlice = evaluateSingleModelLevers(
        currentModel,
        monthlyRequests * primaryShare,
        avgInputTokens,
        avgOutputTokens,
        workload.repeatedPrefixPct,
        workload.batchEligiblePct
      );

      const combinedBase = primarySlice.baseCost + bestEasySlice.baseCost;
      const routingSavings = Math.max(0, currentMonthlyCost - combinedBase);
      const cachingSavings =
        primarySlice.cachingSavings + bestEasySlice.cachingSavings;
      const batchSavings = primarySlice.batchSavings + bestEasySlice.batchSavings;
      const costAfterBatch =
        primarySlice.costAfterBatch + bestEasySlice.costAfterBatch;

      routingEval = {
        smallModel: bestEasySlice.model,
        routingSavings,
        cachingSavings,
        batchSavings,
        costAfterBatch,
        notes: [...primarySlice.notes, ...bestEasySlice.notes],
      };
    }
  }

  // Pick the lowest defensible provider cost between Strategy 1 and Strategy 2
  const useRouting =
    routingEval !== null &&
    routingEval.costAfterBatch < strategyOneEval.costAfterBatch;

  const allocationStrategy: "stay" | "downgrade" | "routing" = useRouting
    ? "routing"
    : strategyOneMode;

  const recommendedModel = useRouting
    ? routingEval!.smallModel
    : strategyOneEval.model;

  const downgradeSavings =
    allocationStrategy === "downgrade"
      ? Math.max(0, currentMonthlyCost - strategyOneEval.baseCost)
      : 0;
  const routingSavings =
    allocationStrategy === "routing" ? routingEval!.routingSavings : 0;
  const cachingSavings =
    allocationStrategy === "routing"
      ? routingEval!.cachingSavings
      : strategyOneEval.cachingSavings;
  const batchSavings =
    allocationStrategy === "routing"
      ? routingEval!.batchSavings
      : strategyOneEval.batchSavings;

  const providerOptimizedMonthlyCost = Math.max(
    0,
    currentMonthlyCost -
      downgradeSavings -
      routingSavings -
      cachingSavings -
      batchSavings
  );

  // Lever 5: Meterline flat 20% committed-capacity assumption
  const committedSavings =
    providerOptimizedMonthlyCost * (COMMITTED_CAPACITY_DISCOUNT_PCT / 100);
  const optimizedMonthlyCost = Math.max(
    0,
    providerOptimizedMonthlyCost - committedSavings
  );

  // Sequential waterfall accounting (exact reconciliation)
  const afterDowngrade = currentMonthlyCost - downgradeSavings;
  const afterRouting = afterDowngrade - routingSavings;
  const afterCaching = afterRouting - cachingSavings;
  const afterBatch = afterCaching - batchSavings;

  const levers: LeverContribution[] = [
    {
      lever: "downgrade",
      label: "Model downgrade",
      monthlySavings: downgradeSavings,
      remainingCostAfter: afterDowngrade,
      applied: downgradeSavings > 0,
      reason:
        allocationStrategy === "downgrade"
          ? `Switching to ${recommendedModel.displayName} cuts base token spend while meeting "${QUALITY_REQUIREMENT_LABELS[workload.qualityRequirement]}".`
          : allocationStrategy === "routing"
            ? "Skipped in favor of 30% easy-request routing."
            : "No cheaper eligible model outperformed keeping your current model.",
    },
    {
      lever: "routing",
      label: `Easy-request routing (${ROUTING_EASY_SPLIT_PCT}%)`,
      monthlySavings: routingSavings,
      remainingCostAfter: afterRouting,
      applied: routingSavings > 0,
      reason:
        allocationStrategy === "routing"
          ? `Assumes ${ROUTING_EASY_SPLIT_PCT}% of requests are routine enough for ${recommendedModel.displayName} while ${100 - ROUTING_EASY_SPLIT_PCT}% stay on ${currentModel.displayName}.`
          : workload.qualityRequirement === "frontier"
            ? 'Disabled because quality requirement is set to "Must stay frontier".'
            : "Not stacked because full model downgrade already achieved a lower cost.",
    },
    {
      lever: "caching",
      label: "Prompt caching",
      monthlySavings: cachingSavings,
      remainingCostAfter: afterCaching,
      applied: cachingSavings > 0,
      reason:
        cachingSavings > 0
          ? `Applies verified cache read/write rates on ${workload.repeatedPrefixPct}% repeated prefix for the selected model.`
          : workload.repeatedPrefixPct <= 0
            ? "Repeated input prefix is 0%."
            : "Prefix length is below model cache minimum or model has no published cache discount.",
    },
    {
      lever: "batch",
      label: "24h Batch API",
      monthlySavings: batchSavings,
      remainingCostAfter: afterBatch,
      applied: batchSavings > 0,
      reason:
        batchSavings > 0
          ? `Applies batch pricing to ${workload.batchEligiblePct}% deferrable requests without double-counting non-stackable caches.`
          : workload.batchEligiblePct <= 0
            ? "Deferrable traffic is 0%."
            : "Selected model does not publish a 24-hour Batch API rate.",
    },
    {
      lever: "committed",
      label: `Meterline committed capacity (${COMMITTED_CAPACITY_DISCOUNT_PCT}%)`,
      monthlySavings: committedSavings,
      remainingCostAfter: optimizedMonthlyCost,
      applied: committedSavings > 0,
      isAssumption: true,
      reason: `Assignment assumption: hypothetical ${COMMITTED_CAPACITY_DISCOUNT_PCT}% Meterline discount on remaining eligible spend.`,
    },
  ];

  // Top 3 eligible cheaper alternatives (with caching/batch factored in)
  const cheaperAlternatives = candidateEvaluations.filter(
    (ev) => ev.costAfterBatch < stayEval.costAfterBatch
  );

  const topAlternatives: ModelAlternativeOption[] = cheaperAlternatives
    .slice(0, 3)
    .map((ev) => ({
      modelId: ev.model.id,
      providerId: ev.model.providerId,
      providerName: ev.model.providerName,
      displayName: ev.model.displayName,
      inputPer1M: ev.model.inputPer1M,
      outputPer1M: ev.model.outputPer1M,
      qualityTier: ev.model.qualityByTask[workload.taskType].tier,
      projectedMonthlyCost: ev.costAfterBatch,
      monthlySavingsVsCurrent: Math.max(
        0,
        currentMonthlyCost - ev.costAfterBatch
      ),
      tradeOff: buildAlternativeTradeOff(
        ev.model,
        currentModel,
        workload.taskType
      ),
      pricingUrl: ev.model.pricingUrl,
    }));

  const contextNote =
    contextExcludedCount > 0
      ? ` (${contextExcludedCount} cheaper model${contextExcludedCount === 1 ? "" : "s"} excluded because context window is below ${Math.round(totalTokensPerReq).toLocaleString("en-US")} tokens)`
      : "";

  const fewerThanThreeReason =
    topAlternatives.length < 3
      ? `Only ${topAlternatives.length} alternative model${topAlternatives.length === 1 ? "" : "s"} in the verified catalog satisfy "${QUALITY_REQUIREMENT_LABELS[workload.qualityRequirement]}" for ${TASK_TYPE_LABELS[workload.taskType].toLowerCase()} at a lower cost than ${currentModel.displayName}${contextNote}.`
      : null;

  const monthlySavings = Math.max(0, currentMonthlyCost - optimizedMonthlyCost);
  const annualSavings = monthlySavings * 12;
  const savingsPct =
    currentMonthlyCost > 0 ? (monthlySavings / currentMonthlyCost) * 100 : 0;

  const assumptions = [
    ...(useRouting ? routingEval!.notes : strategyOneEval.notes),
    `Meterline committed capacity (${COMMITTED_CAPACITY_DISCOUNT_PCT}% off remaining spend) is a modeled assignment assumption, not a verified public provider list discount.`,
  ];

  if (allocationStrategy === "routing") {
    assumptions.push(
      `Routing split assumes ${ROUTING_EASY_SPLIT_PCT}% of requests are simple enough for a small model; unsuitable if nearly every prompt requires deep multi-step reasoning.`
    );
  }

  const warnings: string[] = [
    "Quality tiers reflect public benchmarks and engineering judgment—validate any model change on representative production prompts before switching.",
  ];

  if (totalTokensPerReq > currentModel.contextWindow) {
    warnings.push(
      `Average request size (${Math.round(totalTokensPerReq).toLocaleString("en-US")} tokens) exceeds ${currentModel.displayName}'s ${currentModel.contextWindow.toLocaleString("en-US")}-token context window; verify chunking or truncate inputs.`
    );
  }

  if (cachingSavings > 0 && monthlyRequests < 1_000) {
    warnings.push(
      "Monthly volume is below 1,000 requests/mo; 5m–30m ephemeral prompt caches may see lower hit rates unless requests arrive in bursts."
    );
  }

  if (
    (recommendedModel.id === "claude-haiku-5-5" ||
      currentModel.id === "claude-haiku-5-5") &&
    avgInputTokens > 100_000
  ) {
    warnings.push(
      "Claude Haiku 5.5 prompts exceeding 100k input tokens may incur Anthropic's tiered long-context pricing."
    );
  }

  if (
    recommendedModel.id === "gemini-3.8-flash" ||
    currentModel.id === "gemini-3.8-flash"
  ) {
    warnings.push(
      "Gemini 3.8 Flash uses introductory $0.75/$3.75 pricing valid through Dec 31, 2026 (standard $1.50/$7.50 rates begin Jan 1, 2027)."
    );
  }

  if (
    recommendedModel.providerId === "deepseek" ||
    currentModel.providerId === "deepseek"
  ) {
    warnings.push(
      "DeepSeek calculations use conservative Peak-hour rates; Off-Peak hours are 50% cheaper."
    );
  }

  return {
    workloadId: workload.id,
    workloadName: workload.name,
    currentModel,
    recommendedModel,
    allocationStrategy,
    recommendationReason: buildRecommendationReason(
      currentModel,
      recommendedModel,
      allocationStrategy,
      workload.taskType,
      workload.qualityRequirement,
      cachingSavings,
      batchSavings
    ),
    currentMonthlyCost,
    optimizedMonthlyCost,
    providerOptimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPct,
    levers,
    topAlternatives,
    fewerThanThreeReason,
    assumptions,
    warnings,
  };
}

export function optimizePortfolio(
  workloads: WorkloadInput[],
  catalog: ModelPricingSpec[] = MODEL_CATALOG
): PortfolioOptimizationResult {
  const results = workloads.map((w) => optimizeWorkload(w, catalog));

  const totalCurrentMonthlyCost = results.reduce(
    (sum, r) => sum + r.currentMonthlyCost,
    0
  );
  const totalOptimizedMonthlyCost = results.reduce(
    (sum, r) => sum + r.optimizedMonthlyCost,
    0
  );
  const totalProviderOptimizedMonthlyCost = results.reduce(
    (sum, r) => sum + r.providerOptimizedMonthlyCost,
    0
  );

  const leverTotals = {
    downgrade: 0,
    caching: 0,
    batch: 0,
    routing: 0,
    committed: 0,
  };

  for (const r of results) {
    for (const lever of r.levers) {
      leverTotals[lever.lever] += lever.monthlySavings;
    }
  }

  const totalMonthlySavings = Math.max(
    0,
    totalCurrentMonthlyCost - totalOptimizedMonthlyCost
  );
  const totalAnnualSavings = totalMonthlySavings * 12;
  const totalSavingsPct =
    totalCurrentMonthlyCost > 0
      ? (totalMonthlySavings / totalCurrentMonthlyCost) * 100
      : 0;

  return {
    catalogDate: PRICING_CATALOG_DATE,
    totalCurrentMonthlyCost,
    totalOptimizedMonthlyCost,
    totalProviderOptimizedMonthlyCost,
    totalMonthlySavings,
    totalAnnualSavings,
    totalSavingsPct,
    leverTotals,
    workloads: results,
    routingEasySplitPct: ROUTING_EASY_SPLIT_PCT,
    committedDiscountPct: COMMITTED_CAPACITY_DISCOUNT_PCT,
  };
}
