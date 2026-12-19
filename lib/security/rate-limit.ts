import { getSupabaseAdmin } from "@/lib/database/client";

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: string;
}

interface MemoryBucket {
  windowStartMs: number;
  count: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export function resetMemoryRateLimitsForTest(): void {
  memoryBuckets.clear();
}

export async function checkIpRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitDecision> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("check_rate_limit", {
        p_key: bucketKey,
        p_window_seconds: windowSeconds,
        p_max_requests: maxRequests,
      });

      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as {
          allowed: boolean;
          remaining: number;
          reset_at: string;
        };
        return {
          allowed: row.allowed,
          remaining: row.remaining,
          resetAt: row.reset_at,
        };
      }
    } catch {
      // Fall back to process-local rate limiting on transient DB errors
    }
  }

  // Fallback for local dev / unit tests without Supabase credentials
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = memoryBuckets.get(bucketKey);

  if (!existing || existing.windowStartMs + windowMs <= now) {
    memoryBuckets.set(bucketKey, { windowStartMs: now, count: 1 });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      resetAt: new Date(now + windowMs).toISOString(),
    };
  }

  existing.count += 1;
  const allowed = existing.count <= maxRequests;
  return {
    allowed,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAt: new Date(existing.windowStartMs + windowMs).toISOString(),
  };
}
