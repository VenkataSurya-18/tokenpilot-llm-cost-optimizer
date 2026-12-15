import type { Metadata } from "next";
import { CalculatorClient } from "@/components/calculator/CalculatorClient";

export const metadata: Metadata = {
  title: "Calculator & AI Workload Intake",
  description:
    "Calculate your current LLM API spend, test plain-English workload intake, and inspect deterministic savings across six providers.",
};

export default async function CalculatorPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string }>;
}) {
  const resolved = await searchParams;
  return <CalculatorClient initialPresetSlug={resolved.preset ?? null} />;
}
