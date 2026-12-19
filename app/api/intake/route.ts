import { NextRequest, NextResponse } from "next/server";
import {
  AiIntakeError,
  getIntakeConfigFromEnv,
  runPlainEnglishIntake,
} from "@/lib/ai/intake";
import {
  calculateActualCallCostUsd,
  estimateMaxIntakeCallCostUsd,
  getDailyBudgetCapUsd,
  reconcileDailyAiBudget,
  reserveDailyAiBudget,
} from "@/lib/security/budget";
import { checkIpRateLimit } from "@/lib/security/rate-limit";
import { extractClientIp, hashClientIp, redactForLog } from "@/lib/security/sanitize";
import { intakeRequestSchema } from "@/lib/validation/schemas";

export async function GET() {
  const config = getIntakeConfigFromEnv();
  return NextResponse.json({
    available: Boolean(config),
    provider: config?.provider ?? null,
    dailyBudgetCapUsd: getDailyBudgetCapUsd(),
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > 8_192) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToManual: true,
          code: "PAYLOAD_TOO_LARGE",
          message: "Request body exceeds maximum allowed size.",
        },
        { status: 413 }
      );
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "INVALID_REQUEST",
        message: "Invalid JSON request body.",
      },
      { status: 400 }
    );
  }

  const parsedInput = intakeRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "VALIDATION_ERROR",
        message:
          parsedInput.error.issues[0]?.message ??
          "Invalid workload description.",
      },
      { status: 400 }
    );
  }

  // IP-based rate limit: max 12 intake requests per 15 minutes per IP hash
  const clientIpHash = hashClientIp(extractClientIp(request.headers));
  const rateDecision = await checkIpRateLimit(
    `intake:${clientIpHash}`,
    12,
    15 * 60
  );

  if (!rateDecision.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "RATE_LIMITED",
        message:
          "Too many plain-English requests from this network. Please use the manual calculator below or try again shortly.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": "900",
        },
      }
    );
  }

  const config = getIntakeConfigFromEnv();
  if (!config) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "AI_DISABLED",
        message:
          "Plain-English AI intake is currently unconfigured. Use the manual workload builder below—all cost math works without an AI key.",
      },
      { status: 503 }
    );
  }

  // Reserve up to 2 attempts worth of worst-case token cost atomically before calling provider
  const singleAttemptMaxUsd = estimateMaxIntakeCallCostUsd(
    parsedInput.data.description.length
  );
  const maxReservedUsd = Number((singleAttemptMaxUsd * 2).toFixed(6));

  let reservation;
  try {
    reservation = await reserveDailyAiBudget(
      maxReservedUsd,
      getDailyBudgetCapUsd()
    );
  } catch (err) {
    console.error(
      "AI budget reservation error",
      redactForLog({ error: err instanceof Error ? err.message : "unknown" })
    );
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "BUDGET_UNAVAILABLE",
        message:
          "Unable to verify daily AI budget right now. Please use the manual calculator below.",
      },
      { status: 503 }
    );
  }

  if (!reservation.granted) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "DAILY_BUDGET_EXHAUSTED",
        message:
          "The daily $5.00 AI intake budget has been reached. The manual calculator remains fully available below.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await runPlainEnglishIntake(parsedInput.data.description, config);
    const actualCost = result.usage
      ? calculateActualCallCostUsd(
          result.usage.inputTokens,
          result.usage.outputTokens,
          result.providerUsed
        )
      : singleAttemptMaxUsd;

    try {
      await reconcileDailyAiBudget(
        reservation.dayKey,
        reservation.reservedUsd,
        actualCost
      );
    } catch (reconcileErr) {
      console.warn(
        "AI budget reconciliation error",
        redactForLog({
          error:
            reconcileErr instanceof Error ? reconcileErr.message : "unknown",
        })
      );
    }

    return NextResponse.json({
      ok: true,
      workloads: result.workloads,
      assumptionsNote: result.assumptionsNote,
      meta: {
        attempts: result.attempts,
        reviewRequired: true,
      },
    });
  } catch (err) {
    // Conservatively charge full single-attempt estimate if timed out or usage unknown
    let conservativeCost = singleAttemptMaxUsd;
    let message =
      "Could not parse that description cleanly. Please enter or adjust your workloads manually below.";
    let code = "AI_FALLBACK";

    if (err instanceof AiIntakeError) {
      code = err.code;
      message = err.message;
      if (
        err.code !== "TIMEOUT" &&
        (err.usageAccumulated.inputTokens > 0 ||
          err.usageAccumulated.outputTokens > 0)
      ) {
        conservativeCost = calculateActualCallCostUsd(
          err.usageAccumulated.inputTokens,
          err.usageAccumulated.outputTokens,
          config.provider
        );
      }
    }

    try {
      await reconcileDailyAiBudget(
        reservation.dayKey,
        reservation.reservedUsd,
        conservativeCost
      );
    } catch (reconcileErr) {
      console.warn(
        "AI budget fallback reconciliation error",
        redactForLog({
          error:
            reconcileErr instanceof Error ? reconcileErr.message : "unknown",
        })
      );
    }

    console.warn(
      "AI intake fallback",
      redactForLog({ code, ipHash: clientIpHash })
    );

    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code,
        message,
      },
      { status: 422 }
    );
  }
}
