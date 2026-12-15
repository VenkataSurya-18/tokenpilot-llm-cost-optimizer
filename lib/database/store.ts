import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getSupabaseAdmin } from "@/lib/database/client";
import type { PortfolioOptimizationResult, WorkloadInput } from "@/types/workload";

export interface StoredPublicReport {
  id: string;
  createdAt: string;
  catalogDate: string;
  portfolio: PortfolioOptimizationResult;
  workloads: WorkloadInput[];
}

export interface LeadRecordInput {
  reportId: string;
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  ctaIntent: "save_report" | "meterline_call" | "price_alert";
  priceAlertOptIn: boolean;
  marketingConsent: boolean;
}

interface LocalDevStore {
  reports: Record<string, StoredPublicReport>;
  leads: Array<
    LeadRecordInput & {
      id: string;
      createdAt: string;
      emailDeliveryStatus: "pending" | "sent" | "failed" | "skipped";
      emailError: string | null;
    }
  >;
}

const LOCAL_STORE_PATH = path.join(process.cwd(), ".next", "tokenpilot-dev-store.json");

function readLocalStore(): LocalDevStore {
  try {
    if (existsSync(LOCAL_STORE_PATH)) {
      const raw = readFileSync(LOCAL_STORE_PATH, "utf8");
      return JSON.parse(raw) as LocalDevStore;
    }
  } catch {
    // Ignore parse errors in dev store
  }
  return { reports: {}, leads: [] };
}

function writeLocalStore(store: LocalDevStore): void {
  try {
    const dir = path.dirname(LOCAL_STORE_PATH);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(LOCAL_STORE_PATH, JSON.stringify(store), "utf8");
  } catch {
    // Best-effort in dev/test only
  }
}

export function generatePublicReportId(): string {
  return randomBytes(16).toString("base64url");
}

function sanitizeWorkloadsForPublicSnapshot(
  workloads: WorkloadInput[]
): WorkloadInput[] {
  return workloads.map((w) => ({
    id: w.id,
    name: w.name,
    providerId: w.providerId,
    modelId: w.modelId,
    monthlyRequests: w.monthlyRequests,
    avgInputTokens: w.avgInputTokens,
    avgOutputTokens: w.avgOutputTokens,
    taskType: w.taskType,
    qualityRequirement: w.qualityRequirement,
    repeatedPrefixPct: w.repeatedPrefixPct,
    batchEligiblePct: w.batchEligiblePct,
  }));
}

export async function savePublicReport(
  portfolio: PortfolioOptimizationResult,
  workloads: WorkloadInput[]
): Promise<{ report: StoredPublicReport; storageMode: "supabase" | "local" }> {
  const id = generatePublicReportId();
  const createdAt = new Date().toISOString();
  const sanitizedWorkloads = sanitizeWorkloadsForPublicSnapshot(workloads);

  const report: StoredPublicReport = {
    id,
    createdAt,
    catalogDate: portfolio.catalogDate,
    portfolio,
    workloads: sanitizedWorkloads,
  };

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_FALLBACK !== "true") {
      throw new Error("Database is not configured in production.");
    }
    const store = readLocalStore();
    store.reports[id] = report;
    writeLocalStore(store);
    return { report, storageMode: "local" };
  }

  const { error: reportErr } = await supabase.from("reports").insert({
    id,
    created_at: createdAt,
    catalog_date: portfolio.catalogDate,
    total_current_monthly_cost: portfolio.totalCurrentMonthlyCost,
    total_optimized_monthly_cost: portfolio.totalOptimizedMonthlyCost,
    total_monthly_savings: portfolio.totalMonthlySavings,
    total_annual_savings: portfolio.totalAnnualSavings,
    total_savings_pct: portfolio.totalSavingsPct,
    portfolio_snapshot: portfolio,
    workloads_snapshot: sanitizedWorkloads,
  });

  if (reportErr) {
    throw new Error(`Failed to persist report: ${reportErr.message}`);
  }

  const workloadRows = portfolio.workloads.map((w, idx) => ({
    report_id: id,
    workload_name: w.workloadName,
    current_provider: w.currentModel.providerId,
    current_model: w.currentModel.id,
    recommended_model: w.recommendedModel.id,
    monthly_requests: Math.round(sanitizedWorkloads[idx]?.monthlyRequests ?? 0),
    avg_input_tokens: Math.round(sanitizedWorkloads[idx]?.avgInputTokens ?? 0),
    avg_output_tokens: Math.round(sanitizedWorkloads[idx]?.avgOutputTokens ?? 0),
    task_type: sanitizedWorkloads[idx]?.taskType ?? "chat",
    quality_requirement:
      sanitizedWorkloads[idx]?.qualityRequirement ?? "good_enough",
    current_monthly_cost: w.currentMonthlyCost,
    optimized_monthly_cost: w.optimizedMonthlyCost,
  }));

  if (workloadRows.length > 0) {
    const { error: wlErr } = await supabase
      .from("report_workloads")
      .insert(workloadRows);
    if (wlErr) {
      throw new Error(`Failed to persist report workloads: ${wlErr.message}`);
    }
  }

  return { report, storageMode: "supabase" };
}

export async function getPublicReportById(
  id: string
): Promise<StoredPublicReport | null> {
  if (!/^[A-Za-z0-9_-]{12,40}$/.test(id)) {
    return null;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_FALLBACK !== "true") {
      return null;
    }
    const store = readLocalStore();
    return store.reports[id] ?? null;
  }

  const { data, error } = await supabase
    .from("reports")
    .select("id, created_at, catalog_date, portfolio_snapshot, workloads_snapshot")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id as string,
    createdAt: data.created_at as string,
    catalogDate: data.catalog_date as string,
    portfolio: data.portfolio_snapshot as PortfolioOptimizationResult,
    workloads: data.workloads_snapshot as WorkloadInput[],
  };
}

export async function saveLeadSubmission(
  input: LeadRecordInput,
  watchedModels: string[]
): Promise<{
  leadId: string;
  duplicate: boolean;
}> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_FALLBACK !== "true") {
      throw new Error("Database is not configured in production.");
    }
    const store = readLocalStore();
    const existing = store.leads.find(
      (l) =>
        l.reportId === input.reportId &&
        l.email === input.email &&
        l.ctaIntent === input.ctaIntent
    );
    if (existing) {
      return { leadId: existing.id, duplicate: true };
    }
    const leadId = randomBytes(12).toString("hex");
    store.leads.push({
      ...input,
      id: leadId,
      createdAt: new Date().toISOString(),
      emailDeliveryStatus: "pending",
      emailError: null,
    });
    writeLocalStore(store);
    return { leadId, duplicate: false };
  }

  const { data: existing } = await supabase
    .from("leads")
    .select("id")
    .eq("report_id", input.reportId)
    .eq("email", input.email)
    .eq("cta_intent", input.ctaIntent)
    .maybeSingle();

  if (existing?.id) {
    return { leadId: existing.id as string, duplicate: true };
  }

  const { data, error } = await supabase
    .from("leads")
    .insert({
      report_id: input.reportId,
      email: input.email,
      company_name: input.companyName || null,
      role: input.role || null,
      monthly_spend_band: input.monthlySpendBand || null,
      cta_intent: input.ctaIntent,
      price_alert_opt_in: input.priceAlertOptIn,
      marketing_consent: input.marketingConsent,
      email_delivery_status: "pending",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Failed to save lead: ${error?.message ?? "unknown"}`);
  }

  if (input.priceAlertOptIn || input.ctaIntent === "price_alert") {
    await supabase.from("price_alert_subscriptions").upsert(
      {
        report_id: input.reportId,
        email: input.email,
        watched_models: watchedModels,
        active: true,
      },
      { onConflict: "report_id,email" }
    );
  }

  return { leadId: data.id as string, duplicate: false };
}

export async function updateLeadEmailStatus(
  leadId: string,
  status: "sent" | "failed" | "skipped",
  errorMessage: string | null
): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const store = readLocalStore();
    const target = store.leads.find((l) => l.id === leadId);
    if (target) {
      target.emailDeliveryStatus = status;
      target.emailError = errorMessage;
      writeLocalStore(store);
    }
    return;
  }

  await supabase
    .from("leads")
    .update({
      email_delivery_status: status,
      email_error: errorMessage,
    })
    .eq("id", leadId);
}
