import React from "react";

export type ProductBridgeView = {
  bridgeId: string;
  source: string;
  destination: string;
};

export interface ProductBridgeProps {
  bridge: ProductBridgeView;
  title?: string;
  description?: string;
  className?: string;
  onContinue?: () => void;
  onStay?: () => void;
  stayLabel?: string;
}

export function ProductBridge({
  bridge,
  title = "Continue with your context",
  description,
  className = "",
  onContinue,
  onStay,
  stayLabel = "Stay here",
}: ProductBridgeProps) {
  return (
    <section className={`overflow-hidden rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)] ${className}`} aria-labelledby={`${bridge.bridgeId}-title`}>
      <div className="bg-[linear-gradient(120deg,rgba(79,70,229,.10),rgba(56,189,248,.10),rgba(45,212,191,.10))] p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Lurexa Bridge</p>
        <h2 id={`${bridge.bridgeId}-title`} className="mt-1 text-xl font-bold tracking-[-.03em] text-[var(--lx-ink)]">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">{description ?? `Move from Lurexa ${bridge.source} to Lurexa ${bridge.destination} without starting over.`}</p>

        <div className="mt-6 flex items-center gap-3" aria-label={`Bridge from ${bridge.source} to ${bridge.destination}`}>
          <div className="min-w-0 flex-1 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/95 px-4 py-3 shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lx-muted)]">From</span>
            <div className="mt-0.5 truncate text-sm font-bold capitalize text-[var(--lx-ink)]">Lurexa {bridge.source}</div>
          </div>
          <div className="relative flex w-20 shrink-0 items-center justify-center" aria-hidden="true">
            <span className="absolute h-px w-full bg-gradient-to-r from-indigo-300 via-sky-400 to-teal-300 dark:from-indigo-600 dark:via-sky-500 dark:to-teal-500" />
            <span className="relative h-4 w-4 rounded-full border-4 border-[var(--lx-surface)] bg-sky-500 shadow-[0_0_18px_rgba(56,189,248,.55)]" />
          </div>
          <div className="min-w-0 flex-1 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/95 px-4 py-3 shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lx-muted)]">To</span>
            <div className="mt-0.5 truncate text-sm font-bold capitalize text-[var(--lx-ink)]">Lurexa {bridge.destination}</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs leading-5 text-[var(--lx-muted)]">Purpose-scoped · server-validated · expires automatically</p>
          <div className="flex flex-wrap items-center gap-2">
            {onStay && (
              <button type="button" onClick={onStay} className="min-h-10 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-sm font-semibold text-[var(--lx-ink)] transition hover:bg-[var(--lx-canvas)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] focus-visible:ring-offset-2">
                {stayLabel}
              </button>
            )}
            {onContinue && (
              <button type="button" onClick={onContinue} className="min-h-10 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] focus-visible:ring-offset-2">
                Continue
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
