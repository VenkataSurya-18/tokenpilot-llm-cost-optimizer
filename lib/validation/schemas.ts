import { z } from "zod";
import { MODEL_CATALOG, getModelById } from "@/lib/pricing/catalog";
import type { WorkloadFieldKey } from "@/types/workload";

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarization",
  "code",
  "rag",
  "agentic",
] as const;

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good_enough",
  "cheapest",
] as const;

export const WORKLOAD_FIELD_KEYS = [
  "name",
  "providerId",
  "modelId",
  "monthlyRequests",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPct",
  "batchEligiblePct",
] as const satisfies readonly WorkloadFieldKey[];

const VALID_MODEL_IDS = new Set(MODEL_CATALOG.map((m) => m.id));

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
}

export const workloadInputSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    name: z
      .string()
      .transform(stripControlChars)
      .pipe(
        z
          .string()
          .min(1, "Workload name is required")
          .max(80, "Workload name must be 80 characters or fewer")
      ),
    providerId: z.enum(PROVIDER_IDS),
    modelId: z
      .string()
      .refine((id) => VALID_MODEL_IDS.has(id), {
        message: "Model identifier is not in the verified pricing catalog",
      }),
    monthlyRequests: z
      .number()
      .finite("Monthly requests must be a valid number")
      .min(0, "Monthly requests cannot be negative")
      .max(10_000_000_000, "Monthly requests exceeds maximum limit (10B)"),
    avgInputTokens: z
      .number()
      .finite("Average input tokens must be a valid number")
      .min(0, "Average input tokens cannot be negative")
      .max(2_000_000, "Average input tokens exceeds 2,000,000 limit"),
    avgOutputTokens: z
      .number()
      .finite("Average output tokens must be a valid number")
      .min(0, "Average output tokens cannot be negative")
      .max(500_000, "Average output tokens exceeds 500,000 limit"),
    taskType: z.enum(TASK_TYPES),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixPct: z
      .number()
      .finite("Repeated prefix % must be a valid number")
      .min(0, "Repeated prefix % must be between 0 and 100")
      .max(100, "Repeated prefix % must be between 0 and 100"),
    batchEligiblePct: z
      .number()
      .finite("Batch-eligible % must be a valid number")
      .min(0, "Batch-eligible % must be between 0 and 100")
      .max(100, "Batch-eligible % must be between 0 and 100"),
    inferredFields: z
      .partialRecord(z.enum(WORKLOAD_FIELD_KEYS), z.boolean())
      .optional(),
    unknownFields: z.array(z.enum(WORKLOAD_FIELD_KEYS)).optional(),
  })
  .superRefine((data, ctx) => {
    const model = getModelById(data.modelId);
    if (model && model.providerId !== data.providerId) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Model "${data.modelId}" belongs to provider "${model.providerId}", not "${data.providerId}".`,
      });
    }
  });

export const workloadArraySchema = z
  .array(workloadInputSchema)
  .min(1, "Add at least one workload line")
  .max(12, "Maximum 12 workload lines per report");

export const intakeRequestSchema = z.object({
  description: z
    .string()
    .transform((val) => stripControlChars(val).replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(10, "Please describe your workload in at least 10 characters.")
        .max(2500, "Workload description must be 2,500 characters or fewer.")
    ),
});

export const aiExtractedWorkloadSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    providerId: z.enum(PROVIDER_IDS),
    modelId: z.string().refine((id) => VALID_MODEL_IDS.has(id), {
      message: "Unsupported model identifier returned by AI parser",
    }),
    monthlyRequests: z.number().finite().min(0).max(10_000_000_000),
    avgInputTokens: z.number().finite().min(0).max(2_000_000),
    avgOutputTokens: z.number().finite().min(0).max(500_000),
    taskType: z.enum(TASK_TYPES),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixPct: z.number().finite().min(0).max(100),
    batchEligiblePct: z.number().finite().min(0).max(100),
    explicitFields: z.array(z.enum(WORKLOAD_FIELD_KEYS)),
    inferredFields: z.array(z.enum(WORKLOAD_FIELD_KEYS)),
    unknownFields: z.array(z.enum(WORKLOAD_FIELD_KEYS)),
  })
  .superRefine((data, ctx) => {
    const model = getModelById(data.modelId);
    if (model && model.providerId !== data.providerId) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Model "${data.modelId}" does not match provider "${data.providerId}"`,
      });
    }
  });

export const aiIntakeResponseSchema = z.object({
  workloads: z.array(aiExtractedWorkloadSchema).min(1).max(8),
  assumptionsNote: z.string().trim().max(600),
});

export const createReportRequestSchema = z.object({
  workloads: workloadArraySchema,
});

export const leadCaptureRequestSchema = z.object({
  reportId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{12,40}$/, "Invalid report identifier"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address")
    .max(254, "Email address is too long"),
  companyName: z
    .string()
    .transform(stripControlChars)
    .pipe(z.string().max(100, "Company name must be 100 characters or fewer"))
    .optional()
    .or(z.literal("")),
  role: z
    .string()
    .transform(stripControlChars)
    .pipe(z.string().max(80, "Role must be 80 characters or fewer"))
    .optional()
    .or(z.literal("")),
  monthlySpendBand: z
    .enum([
      "",
      "under_500",
      "500_to_2500",
      "2500_to_10000",
      "over_10000",
    ])
    .optional(),
  ctaIntent: z.enum(["save_report", "meterline_call", "price_alert"]),
  priceAlertOptIn: z.boolean().default(false),
  marketingConsent: z.boolean().default(false),
});

export type ValidatedAiIntakeResponse = z.infer<typeof aiIntakeResponseSchema>;
export type ValidatedLeadCaptureRequest = z.infer<
  typeof leadCaptureRequestSchema
>;
