"use client";

import React, { useState } from "react";

export type MemoryThreadEventView = {
  id: string;
  occurredAt: string;
  kind: "observed" | "practiced" | "feedback" | "improved" | "stabilized" | "regressed" | "context";
  sourceProduct: string;
  title: string;
  summary: string;
};

export type MemoryThreadView = {
  topic: { title: string };
  events: MemoryThreadEventView[];
  currentSummary?: string;
};

export interface MemoryThreadProps {
  thread: MemoryThreadView;
  className?: string;
}

const eventLabel: Record<MemoryThreadEventView["kind"], string> = {
  observed: "Observed",
  practiced: "Practiced",
  feedback: "Feedback",
  improved: "Improved",
  stabilized: "Stabilized",
  regressed: "Needs attention",
  context: "Context",
};

const dotStyle: Record<MemoryThreadEventView["kind"], string> = {
  observed: "bg-amber-400",
  practiced: "bg-sky-400",
  feedback: "bg-violet-400",
  improved: "bg-teal-500",
  stabilized: "bg-emerald-500",
  regressed: "bg-rose-400",
  context: "bg-slate-400",
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

export function MemoryThread({ thread, className = "" }: MemoryThreadProps) {
  const [kindFilter, setKindFilter] = useState<"all" | MemoryThreadEventView["kind"]>("all");
  const availableKinds = Array.from(new Set(thread.events.map((event) => event.kind)));
  const visibleEvents = kindFilter === "all" ? thread.events : thread.events.filter((event) => event.kind === kindFilter);

  return (
    <section className={`rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-[var(--lx-card-shadow)] sm:p-6 ${className}`} aria-labelledby="memory-thread-title">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600 dark:text-violet-300">Lurexa Memory Thread</p>
      <h2 id="memory-thread-title" className="mt-1 text-xl font-bold tracking-[-.03em] text-[var(--lx-ink)]">{thread.topic.title}</h2>
      {thread.currentSummary && <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">{thread.currentSummary}</p>}

      {thread.events.length > 2 && availableKinds.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter timeline events">
          <button
            type="button"
            aria-pressed={kindFilter === "all"}
            onClick={() => setKindFilter("all")}
            className={`min-h-8 rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
              kindFilter === "all"
                ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white"
                : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
          >
            All ({thread.events.length})
          </button>
          {availableKinds.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={kindFilter === kind}
              onClick={() => setKindFilter(kind)}
              className={`min-h-8 rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                kindFilter === kind
                  ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white"
                  : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
              }`}
            >
              {eventLabel[kind]}
            </button>
          ))}
        </div>
      )}

      <ol className="relative mt-6 space-y-5 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-[var(--lx-border)]">
        {visibleEvents.map((event) => (
          <li key={event.id} className="relative pl-8">
            <span className={`absolute left-0 top-1.5 z-10 h-[15px] w-[15px] rounded-full border-4 border-[var(--lx-surface)] shadow-sm ${dotStyle[event.kind]}`} aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--lx-muted)]">
              <time dateTime={event.occurredAt} className="font-semibold">{formatDate(event.occurredAt)}</time>
              <span aria-hidden="true">·</span>
              <span className="font-semibold capitalize">Lurexa {event.sourceProduct}</span>
              <span className="rounded-full bg-[var(--lx-canvas)] px-2 py-0.5 font-semibold text-[var(--lx-muted)]">{eventLabel[event.kind]}</span>
            </div>
            <h3 className="mt-1 text-sm font-bold text-[var(--lx-ink)]">{event.title}</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--lx-muted)]">{event.summary}</p>
          </li>
        ))}
      </ol>

      {thread.events.length === 0 && <div className="mt-5 rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-sm text-[var(--lx-muted)]">This thread is intentionally empty until governed learning evidence exists.</div>}

      <p className="mt-5 text-xs leading-5 text-[var(--lx-muted)]">This is a learning-development projection, not a raw activity log or a complete record of everything you have done.</p>
    </section>
  );
}
