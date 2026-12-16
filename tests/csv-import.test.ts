import { describe, expect, it } from "vitest";
import {
  SAMPLE_OPENAI_USAGE_CSV,
  parseUsageCsv,
  resolveCsvModelIdentifier,
} from "@/lib/import/csv-usage";

describe("CSV Usage Import Parser", () => {
  it("parses and aggregates OpenAI usage CSV exports accurately with 30-day extrapolation", () => {
    const result = parseUsageCsv(SAMPLE_OPENAI_USAGE_CSV);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.workloads).toHaveLength(2);
    expect(result.summary.rowsProcessed).toBe(4);
    expect(result.summary.distinctDays).toBe(2);
    expect(result.summary.extrapolatedToMonthly).toBe(true);

    const astra = result.workloads[0]!;
    expect(astra.providerId).toBe("openai");
    expect(astra.modelId).toBe("gpt-6.3-astra");
    // 26,000 requests over 2 days -> extrapolated 30/2 = 15x -> 390,000 monthly requests
    expect(astra.monthlyRequests).toBe(390_000);
    // 78,000,000 context tokens / 26,000 reqs = 3,000 avg input tokens
    expect(astra.avgInputTokens).toBe(3000);
    // 11,700,000 output tokens / 26,000 reqs = 450 avg output tokens
    expect(astra.avgOutputTokens).toBe(450);
    // 46,800,000 cached / 78,000,000 input = 60% repeated prefix
    expect(astra.repeatedPrefixPct).toBe(60);
    expect(astra.inferredFields?.modelId).toBe(true);
    expect(astra.inferredFields?.monthlyRequests).toBe(true);
  });

  it("parses Anthropic token-only CSV exports with uncached_input_tokens and cache_read_input_tokens", () => {
    const anthropicCsv = [
      "usage_date_utc,model,uncached_input_tokens,cache_read_input_tokens,output_tokens",
      "2026-12-01,claude-3-5-sonnet,2000000,8000000,1500000",
    ].join("\n");

    const result = parseUsageCsv(anthropicCsv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const sonnet = result.workloads[0]!;
    expect(sonnet.providerId).toBe("anthropic");
    expect(sonnet.modelId).toBe("claude-sonnet-5-5");
    // 8M cache_read / (2M uncached + 8M cache_read) = 80% repeated prefix
    expect(sonnet.repeatedPrefixPct).toBe(80);
    expect(sonnet.inferredFields?.monthlyRequests).toBe(true);
    expect(result.summary.warnings.some((w) => w.includes("No request-count column"))).toBe(
      true
    );
  });

  it("skips non-LLM models like whisper or embeddings with a clear warning", () => {
    const mixedCsv = [
      "model,requests,input_tokens,output_tokens",
      "text-embedding-3-small,5000,1000000,0",
      "whisper-1,200,0,0",
      "claude-haiku-5-5,10000,5000000,1000000",
    ].join("\n");

    const result = parseUsageCsv(mixedCsv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.workloads).toHaveLength(1);
    expect(result.workloads[0]!.modelId).toBe("claude-haiku-5-5");
    expect(result.workloads[0]!.inferredFields?.modelId).toBeUndefined();
    expect(result.summary.rowsSkipped).toBe(2);
    expect(result.summary.warnings.some((w) => w.includes("Skipped 2 row(s)"))).toBe(
      true
    );
  });

  it("rejects empty, malformed, missing-column, and non-numeric CSV inputs", () => {
    expect(parseUsageCsv("").ok).toBe(false);
    expect(parseUsageCsv('model,input_tokens,output_tokens\n"unclosed,100,50').ok).toBe(
      false
    );
    expect(parseUsageCsv("foo,bar\n1,2").ok).toBe(false);
    expect(
      parseUsageCsv("model,requests,input_tokens,output_tokens\ngpt-4o,100,-50,20").ok
    ).toBe(false);
    expect(
      parseUsageCsv("model,requests,input_tokens,output_tokens\ntext-embedding-3-large,10,500,0")
        .ok
    ).toBe(false);
  });

  it("resolves exact catalog IDs and legacy OpenAI/Anthropic/Gemini aliases", () => {
    expect(resolveCsvModelIdentifier("deepseek-v4-pro")).toEqual({
      providerId: "deepseek",
      modelId: "deepseek-v4-pro",
      exactMatch: true,
    });
    expect(resolveCsvModelIdentifier("claude-3-7-sonnet-20250219")?.modelId).toBe(
      "claude-sonnet-5-5"
    );
    expect(resolveCsvModelIdentifier("unknown-model-xyz")).toBeNull();
  });
});
