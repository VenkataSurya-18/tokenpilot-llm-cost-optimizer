export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelTier = "flagship" | "mid" | "small";

export type TaskType =
  | "chat"
  | "classification"
  | "summarization"
  | "code"
  | "rag"
  | "agentic";

export type QualityRequirement = "frontier" | "good_enough" | "cheapest";

export type QualityTierRank = "frontier" | "strong" | "efficient";

export interface TaskQualityPlacement {
  tier: QualityTierRank;
  evidenceSummary: string;
  sourceUrl: string;
  limitations: string;
  judgmentNote: string;
}

export interface ModelPricingSpec {
  id: string;
  providerId: ProviderId;
  providerName: string;
  displayName: string;
  tier: ModelTier;
  contextWindow: number;
  inputPer1M: number;
  outputPer1M: number;
  caching: {
    supported: boolean;
    type: "automatic" | "explicit_write" | "implicit" | "none";
    readPer1M: number | null;
    writePer1M: number | null;
    minTokens: number;
    ttlNote: string;
    cacheHitAssumptionPct: number;
    /** Whether cache write happens once per TTL window rather than per request */
    writeAmortizationNote: string;
  };
  batch: {
    supported: boolean;
    inputPer1M: number | null;
    outputPer1M: number | null;
    /** Whether batch discount can apply alongside prompt caching */
    stacksWithCaching: boolean;
    note: string;
  };
  pricingUrl: string;
  checkedDate: string;
  qualityByTask: Record<TaskType, TaskQualityPlacement>;
}

export type WorkloadFieldKey =
  | "name"
  | "providerId"
  | "modelId"
  | "monthlyRequests"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixPct"
  | "batchEligiblePct";

export interface WorkloadInput {
  id: string;
  name: string;
  providerId: ProviderId;
  modelId: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
  inferredFields?: Partial<Record<WorkloadFieldKey, boolean>>;
  unknownFields?: WorkloadFieldKey[];
}

export interface LeverContribution {
  lever: "downgrade" | "caching" | "batch" | "routing" | "committed";
  label: string;
  monthlySavings: number;
  remainingCostAfter: number;
  applied: boolean;
  reason: string;
  isAssumption?: boolean;
}

export interface ModelAlternativeOption {
  modelId: string;
  providerId: ProviderId;
  providerName: string;
  displayName: string;
  inputPer1M: number;
  outputPer1M: number;
  qualityTier: QualityTierRank;
  projectedMonthlyCost: number;
  monthlySavingsVsCurrent: number;
  tradeOff: string;
  pricingUrl: string;
}

export interface WorkloadOptimizationResult {
  workloadId: string;
  workloadName: string;
  currentModel: ModelPricingSpec;
  recommendedModel: ModelPricingSpec;
  allocationStrategy: "stay" | "downgrade" | "routing";
  recommendationReason: string;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  /** Cost after provider-native optimizations (before Meterline 20% assumption) */
  providerOptimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: LeverContribution[];
  topAlternatives: ModelAlternativeOption[];
  fewerThanThreeReason: string | null;
  assumptions: string[];
  warnings: string[];
}

export interface PortfolioOptimizationResult {
  catalogDate: string;
  totalCurrentMonthlyCost: number;
  totalOptimizedMonthlyCost: number;
  totalProviderOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  totalSavingsPct: number;
  leverTotals: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    committed: number;
  };
  workloads: WorkloadOptimizationResult[];
  routingEasySplitPct: number;
  committedDiscountPct: number;
}
