import type { QualityRequirement, QualityTierRank } from "@/types/workload";

export const QUALITY_TIER_LABELS: Record<QualityTierRank, string> = {
  frontier: "Frontier",
  strong: "Strong",
  efficient: "Efficient",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export function meetsQualityRequirement(
  modelTier: QualityTierRank,
  requirement: QualityRequirement
): boolean {
  switch (requirement) {
    case "frontier":
      return modelTier === "frontier";
    case "good_enough":
      return modelTier === "frontier" || modelTier === "strong";
    case "cheapest":
      return (
        modelTier === "frontier" ||
        modelTier === "strong" ||
        modelTier === "efficient"
      );
  }
}

export function qualityRankScore(tier: QualityTierRank): number {
  switch (tier) {
    case "frontier":
      return 3;
    case "strong":
      return 2;
    case "efficient":
      return 1;
  }
}
