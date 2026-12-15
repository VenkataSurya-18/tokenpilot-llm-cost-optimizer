"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PortfolioOptimizationResult } from "@/types/workload";

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

interface ChartDatum {
  name: string;
  savings: number;
  fill: string;
  note: string;
}

export function SavingsChart({
  portfolio,
}: {
  portfolio: PortfolioOptimizationResult;
}) {
  const data: ChartDatum[] = [
    {
      name: "Downgrade",
      savings: Number(portfolio.leverTotals.downgrade.toFixed(2)),
      fill: "#047857",
      note: "Quality-matched cheaper models",
    },
    {
      name: `Routing (${portfolio.routingEasySplitPct}%)`,
      savings: Number(portfolio.leverTotals.routing.toFixed(2)),
      fill: "#0d9488",
      note: "Mutually exclusive with downgrade",
    },
    {
      name: "Caching",
      savings: Number(portfolio.leverTotals.caching.toFixed(2)),
      fill: "#0f766e",
      note: "Repeated input prefix read/write math",
    },
    {
      name: "24h Batch",
      savings: Number(portfolio.leverTotals.batch.toFixed(2)),
      fill: "#115e59",
      note: "Async deferrable workload discount",
    },
    {
      name: `Meterline (${portfolio.committedDiscountPct}%)`,
      savings: Number(portfolio.leverTotals.committed.toFixed(2)),
      fill: "#0b1220",
      note: "Assignment assumption on remaining spend",
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-navy-950">
            Monthly savings by optimization lever
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Sequential waterfall contributions summing strictly to{" "}
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              {formatUsd(portfolio.totalMonthlySavings)}/mo
            </span>{" "}
            without double-counting.
          </p>
        </div>
      </div>

      <div
        className="mt-5 h-64 w-full"
        role="img"
        aria-label="Bar chart showing monthly dollar savings per optimization lever"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: "#334155", fontSize: 12 }}
              axisLine={{ stroke: "#cbd5e1" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#475569", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(val: number) => `$${val}`}
            />
            <Tooltip
              cursor={{ fill: "rgba(15, 118, 110, 0.06)" }}
              formatter={(value) => [
                `${formatUsd(Number(value ?? 0))}/mo`,
                "Monthly savings",
              ]}
              contentStyle={{
                borderRadius: "8px",
                borderColor: "#cbd5e1",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="savings" radius={[6, 6, 0, 0]} maxBarSize={56} minPointSize={3}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Accessible data table equivalent for screen readers and keyboard inspection */}
      <div className="mt-4 overflow-x-auto border-t border-slate-100 pt-4">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">
            Monthly savings breakdown by optimization lever
          </caption>
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-1.5 pr-4 font-medium">Lever</th>
              <th className="py-1.5 pr-4 font-medium">How it applies</th>
              <th className="py-1.5 text-right font-medium">Monthly Savings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row) => (
              <tr key={row.name}>
                <td className="py-2 pr-4 font-medium text-navy-950">{row.name}</td>
                <td className="py-2 pr-4 text-slate-600">{row.note}</td>
                <td className="py-2 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatUsd(row.savings)}/mo
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
