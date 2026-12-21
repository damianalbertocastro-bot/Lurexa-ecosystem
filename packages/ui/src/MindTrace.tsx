import React from "react";

export type MindTraceView = {
  id: string;
  signal: string;
  interpretation: string;
  action: { label: string };
  confidence: string;
  evidenceBasis: { freshness: string };
  limitations: string[];
};

export interface MindTraceProps {
  trace: MindTraceView;
  className?: string;
  onAction?: () => void;
  onFeedback?: (kind: "inaccurate" | "stale") => void;
}

export function MindTrace({ trace, className = "", onAction, onFeedback }: MindTraceProps) {
  return (
    <section className={`rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-[var(--lx-card-shadow)] ${className}`} aria-labelledby={`${trace.id}-title`}>
      <div className="flex items-center gap-3">
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-[var(--lx-canvas)] dark:border-indigo-700" aria-hidden="true">
          <span className="absolute h-5 w-5 rounded-full border border-sky-300 dark:border-sky-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-indigo-500 to-teal-400 shadow-[0_0_16px_rgba(56,189,248,.5)]" />
        </span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Mind Trace</p>
          <h2 id={`${trace.id}-title`} className="text-base font-bold tracking-[-.02em] text-[var(--lx-ink)]">Why Lurexa suggested this</h2>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--lx-muted)]">Signal</span>
          <p className="mt-2 text-sm leading-6 text-[var(--lx-ink)]">{trace.signal}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-800/60 dark:bg-sky-950/35">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-700 dark:text-sky-300">Interpretation</span>
          <p className="mt-2 text-sm leading-6 text-[var(--lx-ink)]">{trace.interpretation}</p>
        </div>
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-800/60 dark:bg-teal-950/35">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-300">Action</span>
          <p className="mt-2 text-sm font-semibold leading-6 text-[var(--lx-ink)]">{trace.action.label}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs text-[var(--lx-muted)]">
          <span className="rounded-full bg-[var(--lx-canvas)] px-2.5 py-1">Confidence: {trace.confidence}</span>
          <span className="rounded-full bg-[var(--lx-canvas)] px-2.5 py-1">Evidence: {trace.evidenceBasis.freshness}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onFeedback && (
            <button
              type="button"
              onClick={() => onFeedback("inaccurate")}
              className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-muted)] transition hover:text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
            >
              This feels off
            </button>
          )}
          {onAction && (
            <button type="button" onClick={onAction} className="min-h-10 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] focus-visible:ring-offset-2">
              {trace.action.label}
            </button>
          )}
        </div>
      </div>

      {trace.limitations.length > 0 && (
        <details className="mt-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3 text-xs text-[var(--lx-muted)]">
          <summary className="cursor-pointer font-semibold text-[var(--lx-muted)]">What this explanation does not claim</summary>
          <ul className="mt-2 space-y-1.5 pl-4">
            {trace.limitations.map((limitation) => <li key={limitation} className="list-disc leading-5">{limitation}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
