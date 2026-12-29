"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService } from "@lurexa/backend";
import { Card } from "@lurexa/ui/card";
import { Badge } from "@lurexa/ui/Badge";
import { InsightShell } from "./components/InsightShell";
import { CohortPhonemicHeatmapPanel } from "./components/CohortPhonemicHeatmapPanel";

interface LiveInstitutionalAnalytics {
  organizationId: string;
  organizationName: string;
  governedSource: "core_firestore";
  metricDefinitionVersion: "1.0.0";
  aggregationScope: "organization";
  privacyThresholdMet: boolean;
  minimumPrivacyGroupSize: number;
  privacyCellBasis: "distinct_learners_per_cell";
  activeLearnersCount: number;
  publishedCoursesCount: number;
  evidenceRecordsCount: number;
  evidenceSampleLimit: 500;
  evidenceRecordsTruncated: boolean;
  cefrEvidenceObservations: Record<string, number>;
  topTransferPatternObservations: Array<{ pattern: string; occurrences: number }>;
  generatedAt: string;
  notice?: string;
}

export default function InsightOverviewPage() {
  const [analytics, setAnalytics] = useState<LiveInstitutionalAnalytics | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setAnalytics(null);
        setAuthToken(null);
        setAuthRequired(true);
        setError(null);
        setLoading(false);
        return;
      }

      setAuthRequired(false);
      setLoading(true);
      setError(null);
      try {
        const token = await user.getIdToken();
        setAuthToken(token);
        const res = await fetch("/api/analytics", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as LiveInstitutionalAnalytics & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || "Unable to load institutional analytics.");
        }
        setAnalytics(data);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load institutional analytics.");
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const cefrEntries = analytics ? Object.entries(analytics.cefrEvidenceObservations) : [];

  return (
    <InsightShell active="Overview">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Executive Header */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800/80 dark:text-indigo-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  Institutional Intelligence
                </span>
                {analytics?.organizationName ? (
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
                    {analytics.organizationName}
                  </span>
                ) : null}
                <Badge variant="success">Core Authenticated API</Badge>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Institutional Evidence &amp; Phonemic Transfer Overview
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-500 font-normal dark:text-slate-400">
                Organization-level CEFR-tagged evidence observations and Dominican Spanish transfer-pattern observations, using versioned definitions and Core privacy thresholds. These are evidence events, not a learner proficiency distribution.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/cohorts"
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Phonemic Heatmaps →
              </Link>
              <Link
                href="/interventions"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Active Interventions
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Loading Core-governed institutional analytics…
            </p>
          </Card>
        ) : authRequired ? (
          <Card className="p-8 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Sign in with an Institutional Account
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Lurexa Insight never renders unauthenticated or fabricated cohort metrics. Sign in with an authorized organization manager, teacher, or admin account to inspect live cohort intelligence.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              Sign in to Lurexa Insight →
            </Link>
          </Card>
        ) : error ? (
          <Card className="p-8 space-y-3 border-amber-200 dark:border-amber-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Institutional Access Required</h2>
            <p className="text-sm text-amber-800 dark:text-amber-300" role="alert">
              {error}
            </p>
          </Card>
        ) : analytics ? (
          <>
            {analytics.notice ? (
              <Card className="p-5 border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Privacy Threshold Active (k-Anonymity &ge; {analytics.minimumPrivacyGroupSize} learners)
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{analytics.notice}</p>
              </Card>
            ) : null}

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Active Cohort Learners
                </span>
                <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight my-2">
                  {analytics.activeLearnersCount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enrolled student members in {analytics.organizationName}
                </p>
              </Card>

              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Published Courses
                </span>
                <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight my-2">
                  {analytics.publishedCoursesCount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active governed courses in this organization
                </p>
              </Card>

              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Governed Evidence Sample
                </span>
                <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight my-2">
                  {analytics.privacyThresholdMet ? analytics.evidenceRecordsCount.toLocaleString() : "Withheld"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {analytics.privacyThresholdMet
                    ? analytics.evidenceRecordsTruncated ? `First ${analytics.evidenceSampleLimit} records sampled; total exceeds sample limit` : "Verified Core evidence records in the current sample"
                    : `Requires ${analytics.minimumPrivacyGroupSize}+ active learners`}
                </p>
              </Card>
            </section>

            <p className="text-xs text-slate-500 dark:text-slate-400">Privacy rule: each displayed breakdown cell requires at least {analytics.minimumPrivacyGroupSize} distinct learners. Counts represent evidence events, not unique learners or CEFR proficiency.</p>
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">CEFR Evidence Observations</h2>
                {cefrEntries.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No privacy-eligible CEFR cohort observations recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {cefrEntries.map(([level, count]) => (
                      <div key={level} className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 p-3">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">CEFR {level}</span>
                        <Badge variant="info">{count} observations</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Observed Phonological Transfer Radar
                </h2>
                {analytics.topTransferPatternObservations.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No privacy-eligible phonological transfer patterns observed yet for this organization.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {analytics.topTransferPatternObservations.map((item) => (
                      <div key={item.pattern} className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 p-3">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">
                          {item.pattern.replace(/_/g, " ")}
                        </span>
                        <Badge variant="default">{item.occurrences} events</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </section>

            <CohortPhonemicHeatmapPanel
              organizationId={analytics.organizationId}
              authToken={authToken}
            />
          </>
        ) : null}
      </div>
    </InsightShell>
  );
}
