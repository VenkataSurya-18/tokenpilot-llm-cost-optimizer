import { getSupabaseAdmin } from "@/lib/database/client";

export const MAX_HARD_DAILY_BUDGET_USD = 5.0;

export function getDailyBudgetCapUsd(): number {
  const configured = Number(process.env.LLM_DAILY_BUDGET_USD ?? "5.0");
  if (!Number.isFinite(configured) || configured <= 0) {
    return MAX_HARD_DAILY_BUDGET_USD;
  }
  return Math.min(MAX_HARD_DAILY_BUDGET_USD, configured);
}

export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function estimateMaxIntakeCallCostUsd(inputCharLength: number): number {
  // Conservative worst-case pricing envelope covering Gemini 3.8 Flash / GPT-4o-mini / GPT-6.2 Sol class intake calls
  // System prompt (~900 tokens) + bounded user input (~inputChars/3 tokens) + 1200 max output tokens
  const estimatedInputTokens = 900 + Math.ceil(Math.max(0, inputCharLength) / 3);
  const maxOutputTokens = 1200;
  const worstCaseInputPer1M = 2.0;
  const worstCaseOutputPer1M = 10.0;
  const cost =
    (estimatedInputTokens / 1_000_000) * worstCaseInputPer1M +
    (maxOutputTokens / 1_000_000) * worstCaseOutputPer1M;
  return Number(cost.toFixed(6));
}

export function calculateActualCallCostUsd(
  inputTokens: number,
  outputTokens: number,
  provider: "openai" | "gemini"
): number {
  // Verified intake model rates; falls back to conservative upper bound
  const inputPer1M = provider === "gemini" ? 0.75 : 2.0;
  const outputPer1M = provider === "gemini" ? 3.75 : 10.0;
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * inputPer1M +
    (Math.max(0, outputTokens) / 1_000_000) * outputPer1M;
  return Number(cost.toFixed(6));
}

export interface BudgetReservationResult {
  granted: boolean;
  remainingUsd: number;
  dayKey: string;
  reservedUsd: number;
}

interface MemoryBudgetEntry {
  reservedUsd: number;
  spentUsd: number;
}

const memoryBudgetLedger = new Map<string, MemoryBudgetEntry>();

export function resetMemoryBudgetForTest(): void {
  memoryBudgetLedger.clear();
}

export async function reserveDailyAiBudget(
  estimatedCostUsd: number,
  dailyCapUsd: number = getDailyBudgetCapUsd(),
  dayKey: string = getUtcDateKey()
): Promise<BudgetReservationResult> {
  const safeEstimated = Math.max(0, estimatedCostUsd);
  const safeCap = Math.min(MAX_HARD_DAILY_BUDGET_USD, Math.max(0, dailyCapUsd));

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase.rpc("reserve_ai_budget", {
      p_day: dayKey,
      p_estimated_cost_usd: safeEstimated,
      p_daily_cap_usd: safeCap,
    });

    if (error) {
      throw new Error(`Budget reservation failed: ${error.message}`);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new Error("Budget reservation returned empty result");
    }

    return {
      granted: Boolean((row as { granted: boolean }).granted),
      remainingUsd: Number((row as { remaining_usd: number }).remaining_usd),
      dayKey,
      reservedUsd: safeEstimated,
    };
  }

  // Synchronous in-memory atomic fallback for local dev/tests (single Node process)
  const current = memoryBudgetLedger.get(dayKey) ?? {
    reservedUsd: 0,
    spentUsd: 0,
  };
  const projectedTotal = current.reservedUsd + current.spentUsd + safeEstimated;

  if (projectedTotal > safeCap) {
    return {
      granted: false,
      remainingUsd: Math.max(0, safeCap - (current.reservedUsd + current.spentUsd)),
      dayKey,
      reservedUsd: 0,
    };
  }

  current.reservedUsd += safeEstimated;
  memoryBudgetLedger.set(dayKey, current);

  return {
    granted: true,
    remainingUsd: Math.max(0, safeCap - (current.reservedUsd + current.spentUsd)),
    dayKey,
    reservedUsd: safeEstimated,
  };
}

export async function reconcileDailyAiBudget(
  dayKey: string,
  reservedUsd: number,
  actualUsd: number
): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    await supabase.rpc("reconcile_ai_budget", {
      p_day: dayKey,
      p_reserved_usd: Math.max(0, reservedUsd),
      p_actual_usd: Math.max(0, actualUsd),
    });
    return;
  }

  const current = memoryBudgetLedger.get(dayKey);
  if (!current) return;
  current.reservedUsd = Math.max(0, current.reservedUsd - reservedUsd);
  current.spentUsd += Math.max(0, actualUsd);
  memoryBudgetLedger.set(dayKey, current);
}
