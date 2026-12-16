import { getModelById } from "@/lib/pricing/catalog";
import { workloadArraySchema } from "@/lib/validation/schemas";
import type { ProviderId, WorkloadFieldKey, WorkloadInput } from "@/types/workload";

const MAX_CSV_BYTES = 1_048_576; // 1 MB safety limit
const MAX_CSV_ROWS = 10_000;

export interface CsvImportSuccess {
  ok: true;
  workloads: WorkloadInput[];
  summary: {
    rowsProcessed: number;
    rowsSkipped: number;
    distinctDays: number | null;
    extrapolatedToMonthly: boolean;
    warnings: string[];
  };
}

export interface CsvImportFailure {
  ok: false;
  error: string;
}

export type CsvImportResult = CsvImportSuccess | CsvImportFailure;

interface MappedCatalogModel {
  providerId: ProviderId;
  modelId: string;
  exactMatch: boolean;
}

const MODEL_ALIASES: Array<{
  match: (raw: string) => boolean;
  providerId: ProviderId;
  modelId: string;
}> = [
  // OpenAI legacy & family aliases
  {
    match: (r) =>
      r.startsWith("gpt-4o-mini") ||
      r.startsWith("gpt-4.1-mini") ||
      r.startsWith("gpt-4.1-nano") ||
      r.startsWith("gpt-5-nano") ||
      r.startsWith("gpt-5-mini"),
    providerId: "openai",
    modelId: "gpt-6-luna",
  },
  {
    match: (r) => r.startsWith("gpt-4.1") || r.startsWith("gpt-5"),
    providerId: "openai",
    modelId: "gpt-6.2-sol",
  },
  {
    match: (r) =>
      r.startsWith("gpt-4o") ||
      r.startsWith("gpt-4") ||
      r === "o1" ||
      r.startsWith("o3"),
    providerId: "openai",
    modelId: "gpt-6.3-astra",
  },
  // Anthropic legacy & family aliases
  {
    match: (r) => r.includes("haiku"),
    providerId: "anthropic",
    modelId: "claude-haiku-5-5",
  },
  {
    match: (r) => r.includes("sonnet"),
    providerId: "anthropic",
    modelId: "claude-sonnet-5-5",
  },
  {
    match: (r) => r.includes("opus"),
    providerId: "anthropic",
    modelId: "claude-opus-5-5",
  },
  // Google Gemini aliases
  {
    match: (r) => r.includes("flash-lite"),
    providerId: "google",
    modelId: "gemini-3.5-flash-lite",
  },
  {
    match: (r) => r.includes("flash") && r.includes("gemini"),
    providerId: "google",
    modelId: "gemini-3.8-flash",
  },
  {
    match: (r) => r.includes("gemini") && (r.includes("pro") || r.includes("carbon")),
    providerId: "google",
    modelId: "gemini-4-carbon",
  },
];

export function resolveCsvModelIdentifier(
  rawModel: string
): MappedCatalogModel | null {
  const normalized = rawModel.trim().toLowerCase();
  if (!normalized) return null;

  const exact = getModelById(normalized);
  if (exact) {
    return {
      providerId: exact.providerId,
      modelId: exact.id,
      exactMatch: true,
    };
  }

  for (const alias of MODEL_ALIASES) {
    if (alias.match(normalized)) {
      return {
        providerId: alias.providerId,
        modelId: alias.modelId,
        exactMatch: false,
      };
    }
  }

  return null;
}

function splitCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  const cleaned = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]!;
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  if (inQuotes) {
    throw new Error("Malformed CSV: unclosed quote detected.");
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c !== "")) {
    rows.push(currentRow);
  }

  return rows;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalizedHeaders = headers.map((h) =>
    h.toLowerCase().replace(/[\s-]+/g, "_")
  );
  for (const candidate of candidates) {
    const idx = normalizedHeaders.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseNonNegativeInt(raw: string | undefined): number | null {
  if (raw === undefined || raw === "") return null;
  const cleaned = raw.replace(/,/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

export function parseUsageCsv(csvText: string): CsvImportResult {
  if (!csvText || !csvText.trim()) {
    return { ok: false, error: "CSV input is empty." };
  }

  if (new TextEncoder().encode(csvText).length > MAX_CSV_BYTES) {
    return {
      ok: false,
      error: "CSV file exceeds the 1 MB maximum size limit.",
    };
  }

  let rows: string[][];
  try {
    rows = splitCsvLines(csvText);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to parse CSV syntax.",
    };
  }

  if (rows.length < 2) {
    return {
      ok: false,
      error: "CSV must include a header row and at least one data row.",
    };
  }

  if (rows.length - 1 > MAX_CSV_ROWS) {
    return {
      ok: false,
      error: `CSV exceeds maximum supported row count (${MAX_CSV_ROWS.toLocaleString("en-US")} rows).`,
    };
  }

  const headers = rows[0]!;
  const modelCol = findColumnIndex(headers, [
    "model",
    "model_id",
    "model_name",
    "snapshot",
  ]);
  const inputCol = findColumnIndex(headers, [
    "input_tokens",
    "prompt_tokens",
    "n_context_tokens_total",
    "uncached_input_tokens",
    "input",
  ]);
  const inputIsUncachedOnly =
    inputCol !== -1 &&
    headers[inputCol]!.toLowerCase().replace(/[\s-]+/g, "_") ===
      "uncached_input_tokens";
  const outputCol = findColumnIndex(headers, [
    "output_tokens",
    "completion_tokens",
    "n_generated_tokens_total",
    "output",
  ]);
  const requestsCol = findColumnIndex(headers, [
    "requests",
    "n_requests",
    "num_requests",
    "num_model_requests",
    "request_count",
    "message_count",
    "count",
  ]);
  const cachedCol = findColumnIndex(headers, [
    "cached_tokens",
    "input_cached_tokens",
    "cache_read_input_tokens",
    "cached_input_tokens",
  ]);
  const dateCol = findColumnIndex(headers, [
    "date",
    "usage_date_utc",
    "timestamp",
    "day",
  ]);

  if (modelCol === -1 || inputCol === -1 || outputCol === -1) {
    return {
      ok: false,
      error:
        "Missing required columns. Expected headers for model (e.g. model), input tokens (e.g. input_tokens or n_context_tokens_total), and output tokens (e.g. output_tokens or n_generated_tokens_total).",
    };
  }

  interface Bucket {
    rawModelName: string;
    mapped: MappedCatalogModel;
    totalRequests: number;
    totalUncachedInput: number;
    totalCachedInput: number;
    totalOutput: number;
    rowCount: number;
    requestsExplicit: boolean;
  }

  const buckets = new Map<string, Bucket>();
  const distinctDates = new Set<string>();
  const warnings: string[] = [];
  const skippedModels = new Set<string>();
  let rowsProcessed = 0;
  let rowsSkipped = 0;

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r]!;
    const rawModel = row[modelCol]?.trim() ?? "";
    if (!rawModel) {
      rowsSkipped += 1;
      continue;
    }

    const mapped = resolveCsvModelIdentifier(rawModel);
    if (!mapped) {
      rowsSkipped += 1;
      skippedModels.add(rawModel);
      continue;
    }

    const inputTokens = parseNonNegativeInt(row[inputCol]);
    const outputTokens = parseNonNegativeInt(row[outputCol]);
    if (inputTokens === null || outputTokens === null) {
      return {
        ok: false,
        error: `Row ${r + 1} has an invalid numeric value for input or output tokens.`,
      };
    }

    let reqs = 0;
    let requestsExplicit = false;
    if (requestsCol !== -1) {
      const parsedReqs = parseNonNegativeInt(row[requestsCol]);
      if (parsedReqs === null) {
        return {
          ok: false,
          error: `Row ${r + 1} has an invalid numeric value for requests.`,
        };
      }
      reqs = parsedReqs;
      requestsExplicit = true;
    }

    let cachedTokens = 0;
    if (cachedCol !== -1 && row[cachedCol] !== undefined && row[cachedCol] !== "") {
      const parsedCached = parseNonNegativeInt(row[cachedCol]);
      if (parsedCached === null) {
        return {
          ok: false,
          error: `Row ${r + 1} has an invalid numeric value for cached tokens.`,
        };
      }
      cachedTokens = parsedCached;
    }

    if (dateCol !== -1 && row[dateCol]) {
      distinctDates.add(row[dateCol]!.slice(0, 10));
    }

    rowsProcessed += 1;
    const key = mapped.modelId;
    const existing = buckets.get(key);
    if (existing) {
      existing.totalRequests += reqs;
      existing.totalUncachedInput += inputTokens;
      existing.totalCachedInput += cachedTokens;
      existing.totalOutput += outputTokens;
      existing.rowCount += 1;
      existing.requestsExplicit = existing.requestsExplicit && requestsExplicit;
    } else {
      buckets.set(key, {
        rawModelName: rawModel,
        mapped,
        totalRequests: reqs,
        totalUncachedInput: inputTokens,
        totalCachedInput: cachedTokens,
        totalOutput: outputTokens,
        rowCount: 1,
        requestsExplicit,
      });
    }
  }

  if (skippedModels.size > 0) {
    warnings.push(
      `Skipped ${rowsSkipped} row(s) with unsupported or non-LLM models (${Array.from(skippedModels).slice(0, 4).join(", ")}).`
    );
  }

  if (buckets.size === 0) {
    return {
      ok: false,
      error:
        "No supported LLM chat/text models were found in the CSV. Supported providers: OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq.",
    };
  }

  const dayCount = distinctDates.size > 0 ? distinctDates.size : null;
  const extrapolateFactor =
    dayCount !== null && dayCount > 0 && dayCount < 25 ? 30 / dayCount : 1;
  const extrapolatedToMonthly = extrapolateFactor !== 1;

  if (extrapolatedToMonthly && dayCount !== null) {
    warnings.push(
      `CSV spans ${dayCount} distinct day(s); monthly request volumes were extrapolated to 30 days and marked Inferred for your review.`
    );
  }

  const workloads: WorkloadInput[] = [];
  let idx = 0;

  for (const bucket of buckets.values()) {
    idx += 1;
    const totalInput = inputIsUncachedOnly
      ? bucket.totalUncachedInput + bucket.totalCachedInput
      : Math.max(bucket.totalUncachedInput, bucket.totalCachedInput);
    const inferredFlags: Partial<Record<WorkloadFieldKey, boolean>> = {
      taskType: true,
      qualityRequirement: true,
      batchEligiblePct: true,
    };

    if (!bucket.mapped.exactMatch) {
      inferredFlags.modelId = true;
      warnings.push(
        `Mapped console model "${bucket.rawModelName}" to catalog model "${bucket.mapped.modelId}".`
      );
    }

    let rawRequests = bucket.totalRequests;
    if (!bucket.requestsExplicit) {
      // Token-only export without request count column: estimate ~1,000 input tokens/request and flag inferred
      rawRequests = Math.max(bucket.rowCount, Math.round(totalInput / 1000));
      inferredFlags.monthlyRequests = true;
      inferredFlags.avgInputTokens = true;
      inferredFlags.avgOutputTokens = true;
      warnings.push(
        `No request-count column found for "${bucket.rawModelName}"; estimated requests assuming ~1,000 input tokens/call.`
      );
    }

    if (extrapolatedToMonthly) {
      inferredFlags.monthlyRequests = true;
    }

    if (cachedCol === -1) {
      inferredFlags.repeatedPrefixPct = true;
    }

    const monthlyRequests = Math.round(rawRequests * extrapolateFactor);
    const divisor = Math.max(1, rawRequests);
    const avgInputTokens =
      rawRequests === 0 ? 0 : Math.min(2_000_000, Math.round(totalInput / divisor));
    const avgOutputTokens =
      rawRequests === 0
        ? 0
        : Math.min(500_000, Math.round(bucket.totalOutput / divisor));
    const repeatedPrefixPct =
      totalInput > 0
        ? Math.min(100, Math.round((bucket.totalCachedInput / totalInput) * 100))
        : 0;

    workloads.push({
      id: `csv-${Date.now()}-${idx}`,
      name: `Imported ${bucket.rawModelName}`.slice(0, 80),
      providerId: bucket.mapped.providerId,
      modelId: bucket.mapped.modelId,
      monthlyRequests,
      avgInputTokens,
      avgOutputTokens,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct,
      batchEligiblePct: 0,
      inferredFields: inferredFlags,
    });
  }

  const boundedWorkloads = workloads.slice(0, 12);
  if (workloads.length > 12) {
    warnings.push(
      `CSV contained ${workloads.length} distinct models; imported the first 12 workload lines.`
    );
  }

  const validation = workloadArraySchema.safeParse(boundedWorkloads);
  if (!validation.success) {
    return {
      ok: false,
      error:
        validation.error.issues[0]?.message ??
        "Imported CSV values failed workload validation.",
    };
  }

  return {
    ok: true,
    workloads: validation.data,
    summary: {
      rowsProcessed,
      rowsSkipped,
      distinctDays: dayCount,
      extrapolatedToMonthly,
      warnings: Array.from(new Set(warnings)),
    },
  };
}

export const SAMPLE_OPENAI_USAGE_CSV = `date,model,n_requests,n_context_tokens_total,n_generated_tokens_total,cached_tokens
2026-12-01,gpt-4o,12000,36000000,5400000,21600000
2026-12-02,gpt-4o,14000,42000000,6300000,25200000
2026-12-01,gpt-4o-mini,95000,76000000,7600000,0
2026-12-02,gpt-4o-mini,105000,84000000,8400000,0`;
