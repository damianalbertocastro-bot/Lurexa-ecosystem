"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Card } from "@lurexa/ui/card";
import { AuthService, FieldTelemetryService, type DominicanFieldPilotTelemetryReport } from "@lurexa/backend";

export default function DominicanFieldPilotAnalyticsPage() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);
  const [telemetry] = useState<DominicanFieldPilotTelemetryReport>(() =>
    FieldTelemetryService.getDominicanFieldTelemetry()
  );

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (!user) {
        router.replace("/login?continue=/analytics/field-pilot");
        return;
      }
      setAuthReady(true);
    });
  }, [router]);

  if (!authReady) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
        <AppLoadingState product="admin" label="Verifying admin access…" />
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)] pb-16">
      {/* Header */}
      <section className="border-b border-[var(--lx-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)]">
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-5">
            <Link href="/" className="rounded-xl">
              <ProductMark product="admin" />
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] transition hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]"
              >
                Overview
              </Link>
              <Link
                href="/billing"
                className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] transition hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]"
              >
                Billing &amp; Licenses
              </Link>
              <Link
                href="/roster"
                className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] transition hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]"
              >
                Roster Sync
              </Link>
              <Link
                href="/analytics/phonetics"
                className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] transition hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]"
              >
                Phonetics &amp; Speaking
              </Link>
              <Link
                href="/analytics/field-pilot"
                className="rounded-xl bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-black text-white"
              >
                Dominican Field Pilot
              </Link>
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
              <EcosystemDropdown currentApp="admin" />
            </div>
          </header>

          <div className="mt-10 max-w-3xl pb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3.5 py-1 text-xs font-black uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
              <span>Low-Bandwidth &amp; Regional Dialect Pilot</span>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.035em] text-[var(--lx-ink)] sm:text-5xl">
              Dominican Field Pilot &amp; PWA Telemetry
            </h1>
            <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
              Live mobile telemetry under 3G/4G connectivity, offline audio sync reconciliation rates, and regional Dominican Spanish dialect articulatory metrics.
            </p>
          </div>
        </div>
      </section>

      {/* Main Metrics */}
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 space-y-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
              Active Field Learners
            </p>
            <b className="mt-3 block text-3xl tracking-[-.06em] text-[var(--lx-primary)]">
              {telemetry.totalFieldLearners}
            </b>
            <p className="mt-2 text-xs font-medium text-[var(--lx-muted)]">
              Across 4 regional pilot cohorts in Dominican Republic
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
              Offline Audio Sync Health
            </p>
            <b className="mt-3 block text-3xl tracking-[-.06em] text-emerald-600">
              {telemetry.offlineSyncPerformance.reconciledSuccessfulPercent}%
            </b>
            <p className="mt-2 text-xs font-medium text-[var(--lx-muted)]">
              {telemetry.offlineSyncPerformance.totalOfflineAudioCaptured} offline spoken recordings reconciled
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
              Mobile Network Mix
            </p>
            <b className="mt-3 block text-2xl tracking-[-.04em] text-[var(--lx-ink)]">
              42% 3G · 45% 4G
            </b>
            <p className="mt-2 text-xs font-medium text-[var(--lx-muted)]">
              Avg RTT: {telemetry.networkTelemetry.averageRoundTripLatencyMs}ms · Loss: {telemetry.networkTelemetry.audioPacketLossPercent}%
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
              PWA Caching Efficiency
            </p>
            <b className="mt-3 block text-3xl tracking-[-.06em] text-[var(--lx-secondary)]">
              98.2%
            </b>
            <p className="mt-2 text-xs font-medium text-[var(--lx-muted)]">
              Core audio models served locally via Service Worker
            </p>
          </div>
        </div>

        {/* Regional Dominican Dialect Breakdown */}
        <Card
          title="Dominican Regional Dialect Articulatory Matrix"
          subtitle="Acoustic variance patterns across Cibao, Santo Domingo, Sur, and Este cohorts"
        >
          <div className="overflow-x-auto rounded-2xl border border-[var(--lx-border)] mt-4">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[var(--lx-border)] bg-[var(--lx-canvas)]/95 backdrop-blur-md shadow-xs text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                <tr>
                  <th className="px-4 py-3">Region &amp; Dialect</th>
                  <th className="px-4 py-3">Cohort Share</th>
                  <th className="px-4 py-3">Dominant L1 Transfer Pattern</th>
                  <th className="px-4 py-3">Articulatory Target</th>
                  <th className="px-4 py-3 text-right">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                {telemetry.dialectCohorts.map((cohort) => (
                  <tr key={cohort.region} className="hover:bg-[var(--lx-canvas)] transition-colors">
                    <td className="px-4 py-3 font-bold text-[var(--lx-ink)]">
                      {cohort.regionName}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[var(--lx-primary)]">
                      {cohort.learnerPercentage}%
                    </td>
                    <td className="px-4 py-3 text-[var(--lx-ink)] max-w-xs">
                      {cohort.primaryL1TransferPattern}
                    </td>
                    <td className="px-4 py-3 text-[var(--lx-muted)] max-w-xs">
                      {cohort.articulatoryRemediationPriority}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-[var(--lx-success)]">
                      {cohort.averageIntelligibilityScore}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </main>
  );
}
