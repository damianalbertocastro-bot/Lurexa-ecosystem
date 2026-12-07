"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CoachShell } from "../components/CoachShell";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

interface RecentSessionItem {
  id: string;
  mode: "learner" | "educator_professional";
  cefr: string;
  packId?: string;
  packTitle?: string;
  status: "active" | "completed";
  updatedAt: string;
  completedAt?: string;
}

interface OverviewHistoryPayload {
  recentSessions?: RecentSessionItem[];
  summary?: {
    totalCompletedSessions: number;
    masteredCount: number;
    practicingCount: number;
    strugglingCount: number;
    averageIntelligibility: number | null;
  };
}

export default function HistoryPage() {
  const [data, setData] = useState<OverviewHistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void authenticatedFetch("/api/coach/overview", { method: "GET" })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Sign in to view your governed Coach session history.");
        }
        const payload = (await res.json()) as OverviewHistoryPayload;
        setData(payload);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Unable to load Coach history.");
      })
      .finally(() => setLoading(false));
  }, []);

  const sessions = data?.recentSessions ?? [];
  const summary = data?.summary;

  return (
    <CoachShell active="History">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1120px] px-5 py-12 sm:px-8 space-y-8">
        <header className="space-y-3">
          <p className="text-[11px] font-black tracking-[.18em] text-[var(--lx-primary)]">
            MEMORY WITHOUT SURVEILLANCE
          </p>
          <h1 className="text-4xl font-black tracking-[-.05em] sm:text-5xl text-[var(--lx-ink)]">
            Minimized Session History &amp; Learning Outcomes
          </h1>
          <p className="max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
            Completed Coach sessions preserve minimized, governed learning evidence (CEFR level, pack focus, and completion status). Raw transcripts are redacted on completion and never retained as permanent surveillance records, and when no sessions are recorded this screen intentionally shows no fabricated session list.
          </p>
        </header>

        {/* Real Summary KPIs */}
        <section className="grid gap-4 sm:grid-cols-3">
          <article className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
            <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
              Completed Sessions
            </p>
            <p className="mt-2 text-3xl font-black text-[var(--lx-ink)]">
              {summary?.totalCompletedSessions ?? 0}
            </p>
          </article>
          <article className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
            <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
              Average Intelligibility
            </p>
            <p className="mt-2 text-3xl font-black text-[var(--lx-primary)]">
              {summary?.averageIntelligibility !== null && summary?.averageIntelligibility !== undefined
                ? `${summary.averageIntelligibility}%`
                : "Unmeasured"}
            </p>
          </article>
          <article className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
            <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
              Phonemes Tracked
            </p>
            <p className="mt-2 text-3xl font-black text-[var(--lx-ink)]">
              {(summary?.masteredCount ?? 0) + (summary?.practicingCount ?? 0) + (summary?.strugglingCount ?? 0)}
            </p>
          </article>
        </section>

        {/* Session List */}
        <section className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black text-[var(--lx-ink)]">Recent Sessions</h2>
            <Link
              href="/practice"
              className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white"
            >
              Start a new session →
            </Link>
          </div>

          {loading ? (
            <p className="text-xs text-[var(--lx-muted)] animate-pulse">Loading governed session history…</p>
          ) : error ? (
            <p className="rounded-xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-4 text-xs font-semibold text-[var(--lx-muted)]">
              {error}
            </p>
          ) : sessions.length === 0 ? (
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 text-xs text-[var(--lx-muted)]">
              No Coach sessions recorded yet. Start a Speaking Studio session or launch any A1–C2 Speaking Pack to begin building your governed learning history.
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--lx-primary)]/10 px-2.5 py-0.5 text-[10px] font-black text-[var(--lx-primary)]">
                        CEFR {item.cefr}
                      </span>
                      <span className="text-xs font-black text-[var(--lx-ink)]">
                        {item.packTitle ?? (item.mode === "educator_professional" ? "Educator Coaching Session" : "Adaptive Speaking Session")}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--lx-muted)]">
                      Updated {new Date(item.completedAt ?? item.updatedAt).toLocaleString()} · Raw transcript redacted for privacy
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-black uppercase ${
                        item.status === "completed"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.packId ? (
                      <Link
                        href={`/practice?packId=${encodeURIComponent(item.packId)}`}
                        className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1 text-[11px] font-bold text-[var(--lx-primary)]"
                      >
                        Practice Again
                      </Link>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </CoachShell>
  );
}
