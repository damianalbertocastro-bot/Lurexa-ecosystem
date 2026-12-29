"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import type { SignatureOperationalRollupV1 } from "@lurexa/types";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";

const windows = [60, 360, 1440] as const;

function readError(payload: unknown): string {
  return typeof payload === "object" && payload !== null && typeof (payload as { error?: unknown }).error === "string"
    ? String((payload as { error: string }).error)
    : "Unable to load Signature Operations.";
}

export default function SignatureOperationsPage() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);
  const [windowMinutes, setWindowMinutes] = useState<number>(60);
  const [rollup, setRollup] = useState<SignatureOperationalRollupV1 | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextWindow: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch(`/api/admin/signature-operations?windowMinutes=${nextWindow}`, { cache: "no-store" });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(readError(body));
      setRollup(body as SignatureOperationalRollupV1);
    } catch (caught) {
      setRollup(null);
      setError(caught instanceof Error ? caught.message : "Unable to load Signature Operations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => AuthService.onUserChanged((user) => {
    if (!user) {
      router.replace("/login?continue=/signature-operations");
      return;
    }
    setAuthReady(true);
    void load(windowMinutes);
  }), [load, router, windowMinutes]);

  const resolutionRate = rollup && rollup.bridge.created > 0
    ? Math.round((rollup.bridge.resolved / rollup.bridge.created) * 100)
    : null;

  if (!authReady) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
        <AppLoadingState product="admin" label="Verifying admin access…" />
      </main>
    );
  }

  return <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
    <header className="border-b border-[var(--lx-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)]">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10"><div className="flex flex-wrap items-center justify-between gap-4"><ProductMark product="admin" /><Link href="/" className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-sm font-extrabold text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]">Platform operations</Link></div><p className="mt-10 text-[10px] font-extrabold tracking-[.2em] text-[var(--lx-primary-text)]">SIGNATURE OPERATIONS</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.035em] text-[var(--lx-ink)] sm:text-5xl lg:text-6xl">Measure the experience layer<br />without tracking learners.</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">Identity-free operational telemetry for projection health, latency, and Product Bridge continuity.</p></div>
    </header>

    <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8 lg:space-y-8 lg:px-10 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex flex-wrap gap-2" aria-label="Telemetry window">{windows.map((value) => <Button key={value} type="button" variant={windowMinutes === value ? "unstyled" : "secondary"} onClick={() => setWindowMinutes(value)} aria-pressed={windowMinutes === value} className={`min-h-11 rounded-xl px-4 text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)] ${windowMinutes === value ? "bg-[var(--lx-primary)] text-white" : "text-[var(--lx-primary-text)]"}`}>{value === 60 ? "1 hour" : value === 360 ? "6 hours" : "24 hours"}</Button>)}</div><Button type="button" variant="secondary" onClick={() => void load(windowMinutes)} className="min-h-11 rounded-xl px-4 text-sm font-extrabold text-[var(--lx-primary-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]">Refresh</Button></div>

      {loading ? <div role="status" aria-live="polite" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 text-sm font-bold text-[var(--lx-muted)]">Loading identity-free telemetry…</div> : null}
      {error ? <div role="alert" className="rounded-3xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-7 text-sm font-bold text-[var(--lx-destructive-text)]">{error}</div> : null}

      {rollup ? <>
        <section className="grid gap-4 sm:grid-cols-3 lg:gap-6" aria-label="Product Bridge health"><article className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)]">Bridges created</p><b className="mt-3 block text-3xl text-[var(--lx-ink)]">{rollup.bridge.created}</b></article><article className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)]">Bridges resolved</p><b className="mt-3 block text-3xl text-[var(--lx-ink)]">{rollup.bridge.resolved}</b></article><article className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)]">Resolution ratio</p><b className="mt-3 block text-3xl text-[var(--lx-ink)]">{resolutionRate === null ? "—" : `${resolutionRate}%`}</b><p className="mt-2 text-xs text-[var(--lx-muted)]">Descriptive telemetry only; not a learner success metric.</p></article></section>

        <section className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 lg:p-8"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-primary)]">PROJECTION HEALTH</p><h2 className="mt-2 text-2xl font-black text-[var(--lx-ink)]">Signature consumers</h2></div><div className="text-right text-xs font-bold text-[var(--lx-muted)]"><span className="block">Window: {rollup.windowMinutes} min</span><span className="mt-1 block">P95 warning budget: {rollup.performanceBudget.projectionP95WarningMs} ms</span></div></div><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><caption className="sr-only">Signature projection success, failure, average duration, and p95 duration by consumer.</caption><thead className="border-y border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-extrabold uppercase tracking-[.13em] text-[var(--lx-muted)]"><tr><th className="px-4 py-3" scope="col">Consumer</th><th className="px-4 py-3" scope="col">Projection</th><th className="px-4 py-3" scope="col">Success</th><th className="px-4 py-3" scope="col">Failure</th><th className="px-4 py-3" scope="col">Avg duration</th><th className="px-4 py-3" scope="col">P95 duration</th></tr></thead><tbody className="divide-y divide-[var(--lx-border)]">{rollup.projections.length ? rollup.projections.map((entry) => { const overBudget = entry.p95DurationMs !== null && entry.p95DurationMs > rollup.performanceBudget.projectionP95WarningMs; return <tr key={`${entry.consumer}:${entry.projection}`}><td className="px-4 py-4 font-extrabold capitalize">{entry.consumer}</td><td className="px-4 py-4">{entry.projection.replaceAll("_", " ")}</td><td className="px-4 py-4">{entry.successCount}</td><td className="px-4 py-4">{entry.failureCount}</td><td className="px-4 py-4">{entry.averageDurationMs === null ? "—" : `${entry.averageDurationMs} ms`}</td><td className={`px-4 py-4 font-extrabold ${overBudget ? "text-[var(--lx-warning-text)]" : "text-[var(--lx-muted)]"}`}>{entry.p95DurationMs === null ? "—" : `${entry.p95DurationMs} ms`}{overBudget ? <span className="ml-2 rounded-full bg-[var(--lx-warning-surface)] px-2 py-1 text-[10px] uppercase tracking-[.1em]">watch</span> : null}</td></tr>; }) : <tr><td colSpan={6} className="px-4 py-7 text-center text-[var(--lx-muted)]">No projection telemetry in this window.</td></tr>}</tbody></table></div></section>

        <aside className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 text-xs leading-5 text-[var(--lx-muted)]"><b className="text-[var(--lx-ink)]">Measurement boundaries:</b> {rollup.limitations.join(" ")}</aside>
      </> : null}
    </div>
  </main>;
}
