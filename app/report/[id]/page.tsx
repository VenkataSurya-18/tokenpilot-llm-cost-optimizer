import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicReportById } from "@/lib/database/store";
import { ResultsDashboard } from "@/components/results/ResultsDashboard";

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: "Report Not Found",
    };
  }

  const monthlySavings = formatUsd(report.portfolio.totalMonthlySavings);
  const annualSavings = formatUsd(report.portfolio.totalAnnualSavings);
  const pct = Math.round(report.portfolio.totalSavingsPct);

  const title = `Save ${monthlySavings}/mo (${pct}%) on LLM API Spend`;
  const description = `TokenPilot deterministic audit: ${annualSavings}/yr projected savings across ${report.portfolio.workloads.length} workload(s). Pricing snapshot ${report.catalogDate}.`;
  const ogImageUrl = `/api/og?id=${encodeURIComponent(report.id)}`;

  return {
    title,
    description,
    openGraph: {
      title: `TokenPilot Report: ${title}`,
      description,
      type: "article",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `TokenPilot savings report showing ${monthlySavings}/mo in estimated LLM API savings`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `TokenPilot Report: ${title}`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <ResultsDashboard
        portfolio={report.portfolio}
        workloads={report.workloads}
        publicMode={true}
        publicReportId={report.id}
        publicCreatedAt={report.createdAt}
      />
    </div>
  );
}
