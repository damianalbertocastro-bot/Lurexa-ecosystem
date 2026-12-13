"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AuthService } from "@lurexa/backend";
import type {
  CohortL1VarietyKey,
  CohortPhonemicCell,
  CohortPhonemicHeatmapReport,
} from "@lurexa/types";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";

type L1FilterOption = "all" | "es-DO" | "es-PR" | "es-MX" | "es-CO";

export interface BusinessPoolSummaryPayload {
  organizationId: string;
  monthKey: string;
  periodStart: string;
  periodEnd: string;
  billingStatus: string;
  seatAllowance: number | null;
  pooledUsage: {
    aiTurnsUsed: number;
    aiTurnsLimit: number | null;
    aiTurnsRemaining: number | null;
    voiceMinutesUsed: number;
    voiceMinutesLimit: number | null;
    voiceMinutesRemaining: number | null;
  };
  perSeatCaps: {
    aiTurns: number | null;
    voiceMinutes: number | null;
    liveVoiceMinutes: number | null;
  };
  activeSeatCount: number;
}

interface PhonemicHeatmapApiResponse {
  heatmap?: CohortPhonemicHeatmapReport;
  poolSummary?: BusinessPoolSummaryPayload | null;
  error?: string;
}

export interface CohortPhonemicHeatmapPanelProps {
  organizationId?: string;
  courseId?: string;
  authToken?: string | null;
}

const L1_FILTER_PILLS: ReadonlyArray<{ value: L1FilterOption; label: string }> = [
  { value: "all", label: "All Varieties" },
  { value: "es-DO", label: "Dominican (es-DO)" },
  { value: "es-PR", label: "Puerto Rican (es-PR)" },
  { value: "es-MX", label: "Mexican (es-MX)" },
  { value: "es-CO", label: "Colombian (es-CO)" },
];

const L1_SEGMENTS: ReadonlyArray<{
  key: CohortL1VarietyKey;
  shortLabel: string;
  barClass: string;
}> = [
  { key: "es-DO", shortLabel: "es-DO", barClass: "bg-[var(--lx-primary)]" },
  { key: "es-PR", shortLabel: "es-PR", barClass: "bg-[var(--lx-secondary)]" },
  { key: "es-MX", shortLabel: "es-MX", barClass: "bg-[var(--lx-accent)]" },
  { key: "es-CO", shortLabel: "es-CO", barClass: "bg-[var(--lx-success)]" },
  { key: "other", shortLabel: "Other", barClass: "bg-[var(--lx-muted)]" },
];

function severityMeta(severity: CohortPhonemicCell["severity"]): {
  label: string;
  badgeVariant: "warning" | "info" | "success";
  badgeClassName: string;
  barClassName: string;
} {
  if (severity === "priority") {
    return {
      label: "Priority",
      badgeVariant: "warning",
      badgeClassName:
        "!bg-[var(--lx-destructive-surface)] !text-[var(--lx-destructive)] !border-[var(--lx-destructive)]/25",
      barClassName: "bg-[var(--lx-destructive)]",
    };
  }
  if (severity === "moderate") {
    return {
      label: "Moderate",
      badgeVariant: "warning",
      badgeClassName: "",
      barClassName: "bg-[var(--lx-warning)]",
    };
  }
  return {
    label: "Low",
    badgeVariant: "success",
    badgeClassName: "",
    barClassName: "bg-[var(--lx-success)]",
  };
}

function billingBadgeVariant(status: string): "success" | "warning" | "info" | "default" {
  const normalized = status.trim().toLowerCase();
  if (normalized === "active" || normalized === "trialing") return "success";
  if (normalized === "past_due" || normalized === "paused" || normalized === "canceled" || normalized === "cancelled") {
    return "warning";
  }
  if (normalized === "unconfigured") return "default";
  return "info";
}

function usagePercent(used: number, limit: number | null): number {
  if (limit === null || limit <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

export function CohortPhonemicHeatmapPanel({
  organizationId,
  courseId,
  authToken,
}: CohortPhonemicHeatmapPanelProps) {
  const [subscribedToken, setSubscribedToken] = useState<string | null>(null);
  const [l1Filter, setL1Filter] = useState<L1FilterOption>("all");
  const [heatmap, setHeatmap] = useState<CohortPhonemicHeatmapReport | null>(null);
  const [poolSummary, setPoolSummary] = useState<BusinessPoolSummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedToken = authToken !== undefined ? authToken : subscribedToken;

  useEffect(() => {
    if (authToken !== undefined) {
      return;
    }

    const unsubscribe = AuthService.onUserChanged((user) => {
      if (!user) {
        setSubscribedToken(null);
        return;
      }
      void user
        .getIdToken()
        .then((token) => setSubscribedToken(token))
        .catch(() => setSubscribedToken(null));
    });

    return unsubscribe;
  }, [authToken]);

  const fetchHeatmap = useCallback(
    async (token: string, activeFilter: L1FilterOption, isActive?: () => boolean) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (organizationId) params.set("organizationId", organizationId);
        if (courseId) params.set("courseId", courseId);
        params.set("l1Filter", activeFilter);

        const response = await fetch(`/api/analytics/phonemic-heatmap?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const body = (await response.json()) as PhonemicHeatmapApiResponse;
        if (isActive && !isActive()) return;
        if (!response.ok || !body.heatmap) {
          throw new Error(body.error ?? "Unable to load cohort phonemic heatmap.");
        }
        setHeatmap(body.heatmap);
        setPoolSummary(body.poolSummary ?? null);
      } catch (caught) {
        if (isActive && !isActive()) return;
        setError(caught instanceof Error ? caught.message : "Unable to load cohort phonemic heatmap.");
      } finally {
        if (!isActive || isActive()) {
          setLoading(false);
        }
      }
    },
    [courseId, organizationId],
  );

  useEffect(() => {
    if (!resolvedToken) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) {
        void fetchHeatmap(resolvedToken, l1Filter, () => active);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [fetchHeatmap, l1Filter, resolvedToken]);

  if (!resolvedToken) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Main Contrastive Phonemic Heatmap Card */}
      <Card
        title="Contrastive Cohort Phonemic Heatmap"
        subtitle="Multi-L1 to Global English spoken diagnostics governed by Lurexa Core. Designed for communicative intelligibility and spoken confidence — never accent erasure."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {heatmap ? (
              <Badge variant="info">
                {heatmap.totalLearnersEvaluated} learner{heatmap.totalLearnersEvaluated === 1 ? "" : "s"} evaluated
              </Badge>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              isLoading={loading}
              onClick={() => void fetchHeatmap(resolvedToken, l1Filter)}
            >
              Refresh
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Multi-L1 Dialect Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lx-border)] pb-4">
            <div
              role="group"
              aria-label="Filter cohort phonemic heatmap by L1 Spanish variety"
              className="flex flex-wrap items-center gap-2"
            >
              {L1_FILTER_PILLS.map((pill) => {
                const active = l1Filter === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setL1Filter(pill.value)}
                    className={`min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                      active
                        ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white shadow-xs"
                        : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)] hover:border-[var(--lx-secondary)]/50"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {heatmap ? (
              <p className="text-xs text-[var(--lx-muted)]">
                Cohort: <strong className="text-[var(--lx-ink)]">{heatmap.cohortLabel}</strong>
              </p>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-2xl border border-[var(--lx-destructive)]/25 bg-[var(--lx-destructive-surface)] p-4 text-sm font-medium text-[var(--lx-destructive)]"
            >
              {error}
            </div>
          ) : null}

          {loading && !heatmap ? (
            <div
              role="status"
              className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 text-center text-sm font-semibold text-[var(--lx-muted)]"
            >
              Loading Core-governed phonemic heatmap…
            </div>
          ) : heatmap?.suppressedForPrivacy ? (
            /* Privacy-Threshold Guard Banner */
            <div
              role="status"
              className="rounded-2xl border border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)] p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--lx-warning)]">
                  Privacy-Threshold Guard Active (k-Anonymity &ge; {heatmap.minPrivacyThreshold} learners)
                </p>
                <Badge variant="warning">
                  {heatmap.totalLearnersEvaluated} / {heatmap.minPrivacyThreshold} learners
                </Badge>
              </div>
              <p className="text-sm leading-6 text-[var(--lx-ink)]">
                {heatmap.privacyNotice ??
                  `Cohort phonemic breakdowns are withheld until at least ${heatmap.minPrivacyThreshold} learners are evaluated to prevent individual re-identification.`}
              </p>
              <p className="text-xs text-[var(--lx-muted)]">
                Lurexa Insight never fabricates placeholder cohort percentages when k-anonymity thresholds are not met. Try selecting &ldquo;All Varieties&rdquo; or wait for additional cohort learners to record spoken evidence.
              </p>
            </div>
          ) : heatmap ? (
            <>
              {/* Pedagogical framing banner */}
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3 text-xs leading-5 text-[var(--lx-muted)]">
                <strong className="text-[var(--lx-ink)]">Intelligibility-first pedagogy:</strong>{" "}
                High-prevalence transfer cells highlight meaning-bearing contrasts where targeted coaching increases listener clarity and speaker confidence across Global English varieties — never accent erasure.
              </div>

              {/* 6-Pattern Contrastive Phonemic Heatmap Grid */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {heatmap.cells.map((cell) => {
                  const meta = severityMeta(cell.severity);
                  const totalL1 = Object.values(cell.l1Breakdown).reduce((sum, count) => sum + count, 0);

                  return (
                    <article
                      key={cell.patternKey}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 transition-colors hover:border-[var(--lx-secondary)]/40"
                    >
                      <div className="space-y-4">
                        {/* Header row: IPA + Severity */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="inline-flex rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--lx-primary)]">
                            {cell.ipaContrast}
                          </span>
                          <Badge variant={meta.badgeVariant} className={meta.badgeClassName}>
                            {meta.label}
                          </Badge>
                        </div>

                        {/* Pattern Title */}
                        <div>
                          <h4 className="text-base font-bold leading-snug text-[var(--lx-ink)]">
                            {cell.label}
                          </h4>
                          <p className="mt-1 text-xs text-[var(--lx-muted)]">
                            {cell.affectedLearnerCount} learner{cell.affectedLearnerCount === 1 ? "" : "s"} affected ·{" "}
                            {cell.occurrenceCount} observation{cell.occurrenceCount === 1 ? "" : "s"}
                          </p>
                        </div>

                        {/* Prevalence & Intelligibility Metrics */}
                        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                              Prevalence
                            </p>
                            <p className="mt-0.5 text-xl font-extrabold text-[var(--lx-ink)]">
                              {cell.prevalencePercent}%
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                              Avg Intelligibility
                            </p>
                            <p className="mt-0.5 text-xl font-extrabold text-[var(--lx-ink)]">
                              {cell.avgIntelligibilityScore > 0 ? `${cell.avgIntelligibilityScore}/100` : "—"}
                            </p>
                          </div>
                        </div>

                        {/* Prevalence Bar */}
                        <div className="space-y-1.5">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--lx-surface)]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${meta.barClassName}`}
                              style={{ width: `${Math.max(0, Math.min(100, cell.prevalencePercent))}%` }}
                            />
                          </div>
                        </div>

                        {/* Example Words */}
                        <div className="flex flex-wrap gap-1.5">
                          {cell.exampleWords.map((word) => (
                            <span
                              key={word}
                              className="rounded-md border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--lx-ink)]"
                            >
                              {word}
                            </span>
                          ))}
                        </div>

                        {/* L1 Distribution Mini-Bar */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--lx-muted)]">
                            <span>L1 variety share</span>
                            <span>{totalL1 > 0 ? `${totalL1} learner${totalL1 === 1 ? "" : "s"}` : "No observations"}</span>
                          </div>
                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--lx-surface)]">
                            {totalL1 > 0 ? (
                              L1_SEGMENTS.map((segment) => {
                                const count = cell.l1Breakdown[segment.key] ?? 0;
                                if (count <= 0) return null;
                                const pct = (count / totalL1) * 100;
                                return (
                                  <div
                                    key={segment.key}
                                    title={`${segment.shortLabel}: ${count}`}
                                    className={`h-full ${segment.barClass}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                );
                              })
                            ) : (
                              <div className="h-full w-full bg-[var(--lx-border)]/60" />
                            )}
                          </div>
                          {totalL1 > 0 ? (
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-[var(--lx-muted)]">
                              {L1_SEGMENTS.map((segment) => {
                                const count = cell.l1Breakdown[segment.key] ?? 0;
                                if (count <= 0) return null;
                                return (
                                  <span key={segment.key} className="inline-flex items-center gap-1">
                                    <span className={`h-2 w-2 rounded-full ${segment.barClass}`} />
                                    {segment.shortLabel}: {count}
                                  </span>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Recommended Teacher Move */}
                      <div className="mt-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3.5">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--lx-secondary)]">
                          Recommended teacher move
                        </p>
                        <p className="mt-1 text-xs leading-5 text-[var(--lx-ink)]">
                          {cell.recommendedTeacherMove}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </Card>

      {/* Pooled Business Quota & Per-Seat Caps Card */}
      {poolSummary ? (
        <Card
          title="Pooled Business Quota & Per-Seat Caps"
          subtitle={`Live organizational AI & voice pool consumption for billing period ${poolSummary.monthKey}.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={billingBadgeVariant(poolSummary.billingStatus)} className="capitalize">
                Billing: {poolSummary.billingStatus.replace(/_/g, " ")}
              </Badge>
              <Badge variant="info">
                {poolSummary.activeSeatCount}
                {poolSummary.seatAllowance !== null ? ` / ${poolSummary.seatAllowance}` : ""} active seat
                {poolSummary.activeSeatCount === 1 ? "" : "s"}
              </Badge>
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Pooled AI Turns */}
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                  Pooled AI Turns
                </span>
                {poolSummary.pooledUsage.aiTurnsRemaining !== null ? (
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {poolSummary.pooledUsage.aiTurnsRemaining.toLocaleString()} left
                  </span>
                ) : null}
              </div>
              <p className="text-2xl font-extrabold text-[var(--lx-ink)]">
                {poolSummary.pooledUsage.aiTurnsUsed.toLocaleString()}
                <span className="text-sm font-semibold text-[var(--lx-muted)]">
                  {" "}
                  /{" "}
                  {poolSummary.pooledUsage.aiTurnsLimit !== null
                    ? poolSummary.pooledUsage.aiTurnsLimit.toLocaleString()
                    : "Uncapped"}
                </span>
              </p>
              {poolSummary.pooledUsage.aiTurnsLimit !== null ? (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--lx-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--lx-primary)] transition-all"
                    style={{
                      width: `${usagePercent(
                        poolSummary.pooledUsage.aiTurnsUsed,
                        poolSummary.pooledUsage.aiTurnsLimit,
                      )}%`,
                    }}
                  />
                </div>
              ) : null}
            </div>

            {/* Pooled Voice Minutes */}
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                  Pooled Voice Minutes
                </span>
                {poolSummary.pooledUsage.voiceMinutesRemaining !== null ? (
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {poolSummary.pooledUsage.voiceMinutesRemaining.toLocaleString()} min left
                  </span>
                ) : null}
              </div>
              <p className="text-2xl font-extrabold text-[var(--lx-ink)]">
                {poolSummary.pooledUsage.voiceMinutesUsed.toLocaleString()}
                <span className="text-sm font-semibold text-[var(--lx-muted)]">
                  {" "}
                  /{" "}
                  {poolSummary.pooledUsage.voiceMinutesLimit !== null
                    ? `${poolSummary.pooledUsage.voiceMinutesLimit.toLocaleString()} min`
                    : "Uncapped"}
                </span>
              </p>
              {poolSummary.pooledUsage.voiceMinutesLimit !== null ? (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--lx-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--lx-secondary)] transition-all"
                    style={{
                      width: `${usagePercent(
                        poolSummary.pooledUsage.voiceMinutesUsed,
                        poolSummary.pooledUsage.voiceMinutesLimit,
                      )}%`,
                    }}
                  />
                </div>
              ) : null}
            </div>

            {/* Optional Per-Seat Caps */}
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                Per-Seat Monthly Caps
              </span>
              <dl className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--lx-muted)]">AI turns / seat</dt>
                  <dd className="font-bold text-[var(--lx-ink)]">
                    {poolSummary.perSeatCaps.aiTurns !== null
                      ? poolSummary.perSeatCaps.aiTurns.toLocaleString()
                      : "No cap"}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--lx-muted)]">Voice min / seat</dt>
                  <dd className="font-bold text-[var(--lx-ink)]">
                    {poolSummary.perSeatCaps.voiceMinutes !== null
                      ? `${poolSummary.perSeatCaps.voiceMinutes.toLocaleString()} min`
                      : "No cap"}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--lx-muted)]">Live voice / seat</dt>
                  <dd className="font-bold text-[var(--lx-ink)]">
                    {poolSummary.perSeatCaps.liveVoiceMinutes !== null
                      ? `${poolSummary.perSeatCaps.liveVoiceMinutes.toLocaleString()} min`
                      : "No cap"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
