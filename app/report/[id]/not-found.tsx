import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function ReportNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        404 · Report Not Found
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-navy-950">
        We couldn&apos;t find that shared cost report
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The link may be incomplete or expired. You can generate a new LLM cost
        audit in under two minutes with no login required.
      </p>
      <Link
        href="/calculator"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
      >
        Open Cost Calculator
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
