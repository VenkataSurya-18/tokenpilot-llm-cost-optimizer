import Link from "next/link";
import { Compass } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-navy-950 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-navy-950 transition-opacity hover:opacity-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-950 text-emerald-400">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-semibold tracking-tight">
              TokenPilot
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              by Meterline (fictional)
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2 sm:gap-6"
        >
          <Link
            href="/#how-it-works"
            prefetch={false}
            className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-navy-950 sm:inline-block"
          >
            Methodology
          </Link>
          <Link
            href="/#faq"
            prefetch={false}
            className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-navy-950 sm:inline-block"
          >
            FAQ
          </Link>
          <Link
            href="/calculator?preset=support-stack"
            prefetch={false}
            className="hidden rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-navy-950 md:inline-block"
          >
            Try Example
          </Link>
          <Link
            href="/calculator"
            prefetch={false}
            className="rounded-lg bg-navy-950 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-navy-800"
          >
            Calculate Savings
          </Link>
        </nav>
      </div>
    </header>
  );
}
