"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Mail, PhoneCall, Bell, AlertCircle } from "lucide-react";
import type { PortfolioOptimizationResult, WorkloadInput } from "@/types/workload";

interface LeadCaptureCardProps {
  portfolio: PortfolioOptimizationResult;
  workloads: WorkloadInput[];
  savedReportId: string | null;
  onEnsureReportSaved: () => Promise<string | null>;
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

export function LeadCaptureCard({
  portfolio,
  savedReportId,
  onEnsureReportSaved,
}: LeadCaptureCardProps) {
  const monthlySavings = portfolio.totalMonthlySavings;
  const providerSavingsOnly =
    portfolio.totalCurrentMonthlyCost - portfolio.totalProviderOptimizedMonthlyCost;

  const isHighSavings = monthlySavings > 1000;
  const isAlreadyEfficient =
    monthlySavings < 50 || providerSavingsOnly <= 0.01;

  const defaultIntent: "save_report" | "meterline_call" | "price_alert" =
    isHighSavings
      ? "meterline_call"
      : isAlreadyEfficient
        ? "price_alert"
        : "save_report";

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [priceAlertOptIn, setPriceAlertOptIn] = useState(isAlreadyEfficient);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    message: string;
    reportUrl: string;
    emailStatus: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessData(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const reportId = savedReportId ?? (await onEnsureReportSaved());
      if (!reportId) {
        setErrorMsg(
          "Could not save the report snapshot before recording your email. Please try again."
        );
        return;
      }

      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          email: trimmedEmail,
          companyName: companyName.trim(),
          role: role.trim(),
          monthlySpendBand,
          ctaIntent: defaultIntent,
          priceAlertOptIn,
          marketingConsent,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        reportUrl?: string;
        emailStatus?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.message ||
            "Unable to save your request right now. Please try again."
        );
        return;
      }

      setSuccessData({
        message: data.message || "Your request has been saved.",
        reportUrl: data.reportUrl || `/report/${reportId}`,
        emailStatus: data.emailStatus || "sent",
      });
    } catch {
      setErrorMsg(
        "Network error while submitting your request. Your calculation results remain visible above."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Save report or request consultation"
      className={`rounded-xl border p-6 ${
        isHighSavings
          ? "border-emerald-300 bg-emerald-50/60"
          : isAlreadyEfficient
            ? "border-slate-300 bg-slate-50"
            : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isHighSavings
              ? "bg-emerald-700 text-white"
              : "bg-navy-950 text-white"
          }`}
        >
          {isHighSavings ? (
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
          ) : isAlreadyEfficient ? (
            <Bell className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Mail className="h-4 w-4" aria-hidden="true" />
          )}
        </div>

        <div>
          {isHighSavings ? (
            <>
              <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                High-Impact Opportunity ({formatUsd(monthlySavings)}/mo)
              </span>
              <h3 className="mt-2 text-lg font-semibold text-navy-950">
                Request a Meterline architecture &amp; committed-capacity review
              </h3>
              <p className="mt-1 text-sm text-slate-700">
                Because your estimated savings exceed $1,000/month, Meterline&apos;s
                routing gateway and committed-capacity model could capture
                substantial additional margin. Enter your email to save this
                report and request a call.
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                <strong>Assignment disclosure:</strong> Meterline is a fictional
                company created for the Credex assignment. Submitting records
                your request in PostgreSQL and emails your report link without
                fabricating a live calendar booking.
              </p>
            </>
          ) : isAlreadyEfficient ? (
            <>
              <h3 className="text-lg font-semibold text-navy-950">
                Your current setup is already reasonably efficient
              </h3>
              <p className="mt-1 text-sm text-slate-700">
                With estimated savings under $50/month (
                {formatUsd(monthlySavings)}/mo), migrating right now would save
                very little relative to engineering effort. We will not invent
                extra savings—instead, sign up to get notified when provider
                rates drop for your stack.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-lg font-semibold text-navy-950">
                Save &amp; email this optimization report
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Get a permanent public link to this snapshot delivered to your
                inbox so you can revisit it with your team.
              </p>
            </>
          )}
        </div>
      </div>

      {successData ? (
        <div
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-white p-4"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold text-navy-950">
                {successData.message}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Email delivery status:{" "}
                <span className="font-mono font-medium">
                  {successData.emailStatus}
                </span>
              </p>
              <p className="mt-2">
                <Link
                  href={successData.reportUrl}
                  className="font-medium text-teal-700 hover:underline"
                >
                  Open shareable public report →
                </Link>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-email"
                className="block text-xs font-medium text-slate-700"
              >
                Work or personal email <span className="text-rose-600">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-medium text-slate-700"
              >
                Company name (optional — omitted from public URL)
              </label>
              <input
                id="lead-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme AI"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-xs font-medium text-slate-700"
              >
                Role (optional)
              </label>
              <input
                id="lead-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Founder, Staff Engineer, Tech Lead"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="lead-spend-band"
                className="block text-xs font-medium text-slate-700"
              >
                Monthly LLM spend band (optional)
              </label>
              <select
                id="lead-spend-band"
                value={monthlySpendBand}
                onChange={(e) => setMonthlySpendBand(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950"
              >
                <option value="">Prefer not to say</option>
                <option value="under_500">Under $500 / mo</option>
                <option value="500_to_2500">$500 – $2,500 / mo</option>
                <option value="2500_to_10000">$2,500 – $10,000 / mo</option>
                <option value="over_10000">Over $10,000 / mo</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-start gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={priceAlertOptIn}
                onChange={(e) => setPriceAlertOptIn(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                Tell me when provider prices drop for the models in this report.
              </span>
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                Optional: I consent to occasional product updates from TokenPilot / Meterline.
              </span>
            </label>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
          >
            {submitting
              ? "Saving & sending..."
              : isHighSavings
                ? "Request Meterline Call & Email Report"
                : isAlreadyEfficient
                  ? "Notify Me on Price Drops"
                  : "Email Me This Report"}
          </button>
        </form>
      )}
    </section>
  );
}
