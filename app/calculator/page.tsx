import type { Metadata } from "next";
import {
  CalculatorClient,
  type CalculatorModelOption,
} from "@/components/calculator/CalculatorClient";
import {
  MODEL_CATALOG,
  PROVIDER_METADATA,
  TASK_TYPE_LABELS,
} from "@/lib/pricing/catalog";
import { QUALITY_REQUIREMENT_LABELS } from "@/lib/model-tiers/tiers";
import type { ProviderId } from "@/types/workload";

export const metadata: Metadata = {
  title: "Calculator & AI Workload Intake",
  description:
    "Calculate your current LLM API spend, test plain-English workload intake, and inspect deterministic savings across six providers.",
};

export default function CalculatorPage() {
  const models: CalculatorModelOption[] = MODEL_CATALOG.map((m) => ({
    id: m.id,
    providerId: m.providerId,
    displayName: m.displayName,
    tier: m.tier,
    inputPer1M: m.inputPer1M,
    outputPer1M: m.outputPer1M,
  }));

  const providers = (
    Object.entries(PROVIDER_METADATA) as Array<
      [ProviderId, (typeof PROVIDER_METADATA)[ProviderId]]
    >
  ).map(([id, meta]) => ({ id, name: meta.name }));

  return (
    <CalculatorClient
      models={models}
      providers={providers}
      taskTypeLabels={TASK_TYPE_LABELS}
      qualityRequirementLabels={QUALITY_REQUIREMENT_LABELS}
    />
  );
}
