"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import type {
  AdaptiveLearningPathV1,
  CefrLevel,
  LearnerContextResponse,
  LearnerPulseDimensionId,
  LearnerPulseDimensionV1,
  LearnerPulseMomentum,
  LearnerPulseProjectionV1,
  MindTraceV1,
  SignatureConfidence,
  SubscriptionTier,
} from "@lurexa/types";

export interface ObservedTransferFocusItem {
  id: string;
  label: string;
  note?: string;
  source: "mind_pattern" | "placement_diagnostic" | "active_target";
}

export interface PlacementSkillSnapshot {
  score: number;
  maxScore: number;
  level?: string;
}

export interface LearnerContextSummaryPayload {
  activeGoals: string[];
  l1Profile: {
    language: string | null;
    variety: string | null;
    label: string | null;
    isDominicanSpanish: boolean;
  };
  dailyTimeBudgetMinutes: number | null;
  activeTier: SubscriptionTier | null;
  observedTransferFocus: ObservedTransferFocusItem[];
  skillEvidenceCounts: Partial<Record<LearnerPulseDimensionId, number>>;
  placementSkillStates: Partial<Record<LearnerPulseDimensionId, PlacementSkillSnapshot>>;
  practiceActivityDates: string[];
  totalEvidenceCount: number;
  placementCompleted: boolean;
  proficiencyEstimate: {
    cefr: CefrLevel;
    source: "mind_insight" | "placement";
  } | null;
}

export interface LearnerContextDashboardPayload extends LearnerContextResponse {
  summary?: LearnerContextSummaryPayload | null;
}

export interface UniversalLearnerModelProps {
  pulse?: LearnerPulseProjectionV1 | null;
  mindTrace?: MindTraceV1 | null;
  adaptivePath?: AdaptiveLearningPathV1 | null;
  learnerContext?: LearnerContextDashboardPayload | null;
  cefrLevel?: CefrLevel | null;
  placementCompleted?: boolean;
  activeTier?: SubscriptionTier | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

type DisplaySkillState =
  | "unknown"
  | "emerging"
  | "developing"
  | "proficient"
  | "mastered"
  | "needs_review";

interface SkillCardModel {
  id: LearnerPulseDimensionId;
  label: string;
  state: DisplaySkillState;
  confidence: SignatureConfidence | null;
  momentum: LearnerPulseMomentum;
  evidenceCount: number;
  summary: string;
  basisLabel: string | null;
}

const CANONICAL_SKILLS: ReadonlyArray<{ id: LearnerPulseDimensionId; label: string }> = [
  { id: "listening", label: "Listening" },
  { id: "speaking", label: "Speaking" },
  { id: "reading", label: "Reading" },
  { id: "writing", label: "Writing" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "grammar", label: "Grammar" },
  { id: "phonetics", label: "Phonetics" },
];

const VALID_CEFR_LEVELS: readonly CefrLevel[] = [
  "PRE_A1",
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
];

const STATE_CONFIG: Record<
  DisplaySkillState,
  { label: string; badgeVariant: "default" | "success" | "warning" | "info"; cardClass: string }
> = {
  mastered: {
    label: "Mastered",
    badgeVariant: "success",
    cardClass: "border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)]/40",
  },
  proficient: {
    label: "Proficient",
    badgeVariant: "info",
    cardClass: "border-[var(--lx-info)]/30 bg-[var(--lx-info-surface)]/40",
  },
  developing: {
    label: "Developing",
    badgeVariant: "info",
    cardClass: "border-[var(--lx-secondary)]/25 bg-[var(--lx-canvas)]",
  },
  emerging: {
    label: "Emerging",
    badgeVariant: "warning",
    cardClass: "border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)]/40",
  },
  needs_review: {
    label: "Needs review",
    badgeVariant: "warning",
    cardClass: "border-[var(--lx-warning)]/40 bg-[var(--lx-warning-surface)]/60",
  },
  unknown: {
    label: "Not yet assessed",
    badgeVariant: "default",
    cardClass: "border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)]/70",
  },
};

const MOMENTUM_LABELS: Record<LearnerPulseMomentum, { glyph: string; text: string }> = {
  accelerating: { glyph: "↑", text: "Accelerating" },
  improving: { glyph: "↗", text: "Improving" },
  steady: { glyph: "→", text: "Steady" },
  watch: { glyph: "↘", text: "Needs attention" },
  declining: { glyph: "↓", text: "Review due" },
  unknown: { glyph: "·", text: "Baseline" },
};

const GOAL_LABELS: Record<string, string> = {
  daily_life: "Daily life communication",
  daily_conversation: "Daily conversation",
  work: "Work & career English",
  career: "Career advancement",
  travel: "Travel & international culture",
  study: "Academic & exam readiness",
  academic: "Academic English",
};

function formatGoal(raw: string): string {
  const key = raw.trim().toLowerCase();
  return GOAL_LABELS[key] ?? raw.replace(/[_-]+/g, " ");
}

function mapPulseState(dimension: LearnerPulseDimensionV1): DisplaySkillState {
  if (dimension.state === "unknown") return "unknown";
  if (dimension.momentum === "watch" || dimension.momentum === "declining") return "needs_review";
  if (dimension.state === "strong") return "mastered";
  if (dimension.state === "stable") return "proficient";
  if (dimension.state === "developing") return "developing";
  return "emerging";
}

function mapPlacementRatioToState(score: number, maxScore: number): DisplaySkillState {
  if (maxScore <= 0) return "unknown";
  const ratio = score / maxScore;
  if (ratio >= 0.85) return "mastered";
  if (ratio >= 0.65) return "proficient";
  if (ratio >= 0.4) return "developing";
  if (ratio > 0) return "emerging";
  return "needs_review";
}

function formatConfidence(confidence: SignatureConfidence): string {
  if (confidence === "high") return "High confidence";
  if (confidence === "medium") return "Medium confidence";
  return "Early signal";
}

function formatFreshness(freshness: string | undefined): string {
  if (freshness === "current") return "Current evidence";
  if (freshness === "aging") return "Aging evidence";
  if (freshness === "stale") return "Needs fresh evidence";
  return "Awaiting evidence";
}

function formatTierLabel(tier: SubscriptionTier | null | undefined): string | null {
  if (!tier) return null;
  return tier.toUpperCase();
}

export const UniversalLearnerModelCard: React.FC<UniversalLearnerModelProps> = ({
  pulse = null,
  mindTrace = null,
  adaptivePath = null,
  learnerContext = null,
  cefrLevel = null,
  placementCompleted = false,
  activeTier = null,
  loading = false,
  error = null,
  onRetry,
}) => {
  const router = useRouter();

  const summary = learnerContext?.summary ?? null;
  const effectivePlacementCompleted = placementCompleted || Boolean(summary?.placementCompleted);

  const verifiedCefr: CefrLevel | null = useMemo(() => {
    const candidates: Array<CefrLevel | null | undefined> = [
      learnerContext?.context?.proficiency?.cefr,
      summary?.proficiencyEstimate?.cefr,
      effectivePlacementCompleted ? cefrLevel : null,
    ];
    for (const candidate of candidates) {
      if (candidate && VALID_CEFR_LEVELS.includes(candidate)) {
        return candidate;
      }
    }
    return null;
  }, [learnerContext, summary, effectivePlacementCompleted, cefrLevel]);

  const cefrSourceLabel = useMemo(() => {
    if (learnerContext?.context?.proficiency?.cefr || summary?.proficiencyEstimate?.source === "mind_insight") {
      return "Mind-calibrated";
    }
    if (verifiedCefr && effectivePlacementCompleted) {
      return "Placement baseline";
    }
    return "Not yet calibrated";
  }, [learnerContext, summary, verifiedCefr, effectivePlacementCompleted]);

  const displayTier = formatTierLabel(summary?.activeTier ?? activeTier);

  const skillModels = useMemo<SkillCardModel[]>(() => {
    const pulseBySkill = new Map<LearnerPulseDimensionId, LearnerPulseDimensionV1>();
    for (const dimension of pulse?.dimensions ?? []) {
      pulseBySkill.set(dimension.dimension, dimension);
    }

    const enrichedProficiency = learnerContext?.context?.proficiency as
      | (NonNullable<LearnerContextResponse["context"]["proficiency"]> & {
          skillEstimates?: Partial<
            Record<
              LearnerPulseDimensionId,
              {
                score?: number;
                cefr?: CefrLevel;
                confidence?: number;
                evidenceIds?: string[];
              }
            >
          >;
        })
      | undefined;
    const skillEstimates = enrichedProficiency?.skillEstimates;

    return CANONICAL_SKILLS.map(({ id, label }) => {
      const pulseDim = pulseBySkill.get(id);
      const mindSkillEstimate = skillEstimates?.[id];
      const placementSkill = summary?.placementSkillStates?.[id];
      const recordedCount = summary?.skillEvidenceCounts?.[id] ?? 0;
      const pulseEvidenceCount = pulseDim?.evidenceBasis.evidenceIds.length ?? 0;
      const estimateEvidenceCount = mindSkillEstimate?.evidenceIds?.length ?? 0;
      const evidenceCount = Math.max(recordedCount, pulseEvidenceCount, estimateEvidenceCount);

      if (pulseDim && pulseDim.state !== "unknown") {
        return {
          id,
          label,
          state: mapPulseState(pulseDim),
          confidence: pulseDim.confidence,
          momentum: pulseDim.momentum,
          evidenceCount,
          summary: pulseDim.summary,
          basisLabel: evidenceCount > 0
            ? `${evidenceCount} ${evidenceCount === 1 ? "evidence record" : "evidence records"}`
            : "Active learner target",
        };
      }

      if (mindSkillEstimate && typeof mindSkillEstimate.score === "number") {
        const state = mapPlacementRatioToState(mindSkillEstimate.score, 100);
        const numericConfidence = mindSkillEstimate.confidence ?? 0.5;
        const confidence: SignatureConfidence =
          numericConfidence >= 0.8 ? "high" : numericConfidence >= 0.55 ? "medium" : "low";
        return {
          id,
          label,
          state,
          confidence,
          momentum: "unknown",
          evidenceCount,
          summary: mindSkillEstimate.cefr
            ? `Evidence-backed estimate: ${mindSkillEstimate.cefr} standing (${Math.round(mindSkillEstimate.score)}% mastery signal).`
            : `Evidence-backed estimate recorded (${Math.round(mindSkillEstimate.score)}% mastery signal).`,
          basisLabel: evidenceCount > 0
            ? `${evidenceCount} ${evidenceCount === 1 ? "evidence record" : "evidence records"}`
            : "Mind skill estimate",
        };
      }

      if (placementSkill && placementSkill.maxScore > 0) {
        const placementState = mapPlacementRatioToState(placementSkill.score, placementSkill.maxScore);
        const placementConfidence: SignatureConfidence =
          placementSkill.maxScore >= 3 ? "medium" : "low";
        return {
          id,
          label,
          state: placementState,
          confidence: placementConfidence,
          momentum: "unknown",
          evidenceCount: Math.max(evidenceCount, placementSkill.maxScore),
          summary: placementSkill.level
            ? `Placement check estimated ${placementSkill.level} (${placementSkill.score}/${placementSkill.maxScore} items).`
            : `Placement check recorded ${placementSkill.score}/${placementSkill.maxScore} items.`,
          basisLabel: `Placement: ${placementSkill.score}/${placementSkill.maxScore}`,
        };
      }

      return {
        id,
        label,
        state: "unknown",
        confidence: null,
        momentum: "unknown",
        evidenceCount: 0,
        summary: "Not yet assessed — take placement or practice to unlock",
        basisLabel: null,
      };
    });
  }, [pulse, learnerContext, summary]);

  const assessedSkillCount = useMemo(
    () => skillModels.filter((skill) => skill.state !== "unknown").length,
    [skillModels],
  );

  const activeGoals = useMemo(() => {
    const merged = [
      ...(summary?.activeGoals ?? []),
      ...(learnerContext?.context?.goals ?? []),
    ];
    return [...new Set(merged.map((g) => g.trim()).filter(Boolean))];
  }, [summary, learnerContext]);

  const observedTargets = useMemo(() => {
    const targets = learnerContext?.context?.activeTargets;
    if (!targets) return [];
    const list: Array<{ domain: string; target: string }> = [];
    const append = (domain: string, items?: string[]) => {
      for (const item of items ?? []) {
        if (item.trim()) list.push({ domain, target: item.trim() });
      }
    };
    append("Pronunciation", targets.pronunciation);
    append("Speaking", targets.fluency);
    append("Grammar", targets.grammar);
    append("Vocabulary", targets.vocabulary);
    return list.slice(0, 6);
  }, [learnerContext]);

  const observedTransferFocus = summary?.observedTransferFocus ?? [];
  const l1Profile = summary?.l1Profile ?? null;
  const dailyBudget = summary?.dailyTimeBudgetMinutes ?? null;
  const adaptiveNodes = useMemo(() => adaptivePath?.nodes ?? [], [adaptivePath]);

  const primaryRecommendationCta = useMemo(() => {
    const topContextRec = learnerContext?.context?.recommendations?.[0];
    if (topContextRec?.courseId && topContextRec.lessonId) {
      return {
        label: mindTrace?.action.label || topContextRec.label || "Continue recommended practice",
        href: `/learn/${topContextRec.courseId}/${topContextRec.lessonId}`,
      };
    }

    if (mindTrace?.action.product === "coach") {
      return {
        label: mindTrace.action.label || "Practice speaking in Lurexa Coach",
        href: "/coach",
      };
    }

    const recommendedNode = adaptiveNodes.find((node) => node.state === "recommended")
      ?? adaptiveNodes.find((node) => node.state === "current");
    if (recommendedNode) {
      if (recommendedNode.product === "coach") {
        return { label: recommendedNode.title, href: "/coach" };
      }
      const courseId = learnerContext?.context?.curriculum?.courseId;
      if (courseId && recommendedNode.destinationRef && !recommendedNode.destinationRef.includes(":")) {
        return {
          label: recommendedNode.title,
          href: `/learn/${courseId}/${recommendedNode.destinationRef}`,
        };
      }
    }

    if (!effectivePlacementCompleted && assessedSkillCount === 0) {
      return {
        label: "Take 3-Min Placement Test",
        href: "/placement",
      };
    }

    return {
      label: "Practice Speaking in Coach",
      href: "/coach",
    };
  }, [learnerContext, mindTrace, adaptiveNodes, effectivePlacementCompleted, assessedSkillCount]);

  if (loading) {
    return (
      <article
        aria-label="Loading Universal Learner Model"
        aria-busy="true"
        className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8 shadow-[var(--lx-card-shadow)] space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-4">
          <div className="space-y-2">
            <div className="h-3 w-36 animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
            <div className="h-6 w-64 max-w-full animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
            <div className="h-3 w-80 max-w-full animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
          </div>
          <div className="h-16 w-28 animate-pulse rounded-2xl bg-[var(--lx-canvas)] motion-reduce:animate-none" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5, 6].map((slot) => (
            <div
              key={slot}
              className="h-28 animate-pulse rounded-2xl bg-[var(--lx-canvas)] motion-reduce:animate-none"
            />
          ))}
        </div>
        <div className="h-32 animate-pulse rounded-2xl bg-[var(--lx-canvas)] motion-reduce:animate-none" />
      </article>
    );
  }

  return (
    <article
      aria-labelledby="universal-learner-model-heading"
      className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8 shadow-[var(--lx-card-shadow)] space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--lx-border)] pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--lx-primary)]">
              Universal Learner Model
            </span>
            <Badge variant={assessedSkillCount > 0 ? "info" : "default"}>
              {assessedSkillCount}/7 Skills Assessed
            </Badge>
            {displayTier && <Badge variant="default">Plan: {displayTier}</Badge>}
            {dailyBudget !== null && (
              <Badge variant="success">{dailyBudget} min/day goal</Badge>
            )}
          </div>
          <h2
            id="universal-learner-model-heading"
            className="text-xl font-black tracking-tight text-[var(--color-brand-navy)]"
          >
            One Evolving Profile Across Lurexa
          </h2>
          <p className="text-xs leading-relaxed text-[var(--lx-muted)]">
            Live evidence-backed standing across Learn and Coach. Unassessed skills stay transparent until you practice or complete placement.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2.5 text-center min-w-[120px]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
            CEFR Standing
          </p>
          <p className="mt-0.5 text-2xl font-black text-[var(--color-brand-navy)]">
            {verifiedCefr ?? "—"}
          </p>
          <p className="text-[10px] font-semibold text-[var(--lx-primary)]">
            {cefrSourceLabel}
          </p>
        </div>
      </div>

      {error && !pulse && !mindTrace && !learnerContext && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)]/50 p-4 text-xs text-[var(--lx-ink)] flex flex-wrap items-center justify-between gap-3"
        >
          <p className="font-medium">
            Live Learner Model projections could not be loaded right now ({error}).
          </p>
          {onRetry && (
            <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
              Retry sync
            </Button>
          )}
        </div>
      )}

      {/* 7-Skill Evidence Grid */}
      <section aria-labelledby="seven-skills-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="seven-skills-heading"
            className="text-xs font-extrabold uppercase tracking-wider text-[var(--lx-muted)]"
          >
            7 English Skills · Evidence-Backed Status
          </h3>
          {typeof summary?.totalEvidenceCount === "number" && (
            <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
              {summary.totalEvidenceCount === 0
                ? "No governed practice evidence recorded yet"
                : `${summary.totalEvidenceCount} governed evidence ${summary.totalEvidenceCount === 1 ? "event" : "events"} recorded`}
            </span>
          )}
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {skillModels.map((skill) => {
            const style = STATE_CONFIG[skill.state];
            const momentum = MOMENTUM_LABELS[skill.momentum];
            const isUnknown = skill.state === "unknown";

            return (
              <li
                key={skill.id}
                className={`rounded-2xl border p-4 transition flex flex-col justify-between gap-2.5 ${style.cardClass}`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-black text-[var(--lx-ink)]">
                      {skill.label}
                    </span>
                    <Badge variant={style.badgeVariant} className="text-[11px] px-2.5 py-0.5">
                      {style.label}
                    </Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--lx-muted)]">
                    {skill.summary}
                  </p>
                </div>

                {!isUnknown ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--lx-border)]/70 text-[11px] font-semibold text-[var(--lx-muted)]">
                    {skill.confidence && (
                      <span className="rounded-md bg-[var(--lx-surface)] px-2 py-0.5 border border-[var(--lx-border)]">
                        {formatConfidence(skill.confidence)}
                      </span>
                    )}
                    <span
                      className="rounded-md bg-[var(--lx-surface)] px-2 py-0.5 border border-[var(--lx-border)]"
                      title={`Momentum: ${momentum.text}`}
                    >
                      {momentum.glyph} {momentum.text}
                    </span>
                    {skill.basisLabel && (
                      <span className="rounded-md bg-[var(--lx-surface)] px-2 py-0.5 border border-[var(--lx-border)] text-[var(--lx-ink)]">
                        {skill.basisLabel}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="pt-1 border-t border-[var(--lx-border)]/60 text-[11px] font-semibold text-[var(--lx-muted)]">
                    0 evidence records
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Transparent MindTrace Callout + L1 Transfer Focus */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Why Lurexa recommends this (MindTrace) */}
        <section
          aria-labelledby="mindtrace-callout-heading"
          className="rounded-2xl border border-[var(--lx-primary)]/20 bg-[var(--lx-canvas)] p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--lx-primary)]">
                  MindTrace · Transparent Reasoning
                </p>
                <h3
                  id="mindtrace-callout-heading"
                  className="text-base font-black text-[var(--color-brand-navy)]"
                >
                  Why Lurexa recommends this
                </h3>
              </div>
              <Badge variant={mindTrace?.evidenceBasis.freshness === "current" ? "success" : "info"}>
                {formatFreshness(mindTrace?.evidenceBasis.freshness)}
              </Badge>
            </div>

            {/* Goal alignment */}
            <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lx-muted)]">
                Goal Alignment
              </p>
              {activeGoals.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {activeGoals.map((goal) => (
                    <Badge key={goal} variant="info" className="text-[11px] px-2.5 py-0.5">
                      {formatGoal(goal)}
                    </Badge>
                  ))}
                  {dailyBudget !== null && (
                    <Badge variant="default" className="text-[11px] px-2.5 py-0.5">
                      Pace: {dailyBudget} min/day
                    </Badge>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[var(--lx-muted)]">
                  No learning goal saved yet — set your goal in onboarding or profile to personalize pacing and scenarios.
                </p>
              )}
            </div>

            {/* Signal & Interpretation */}
            <div className="space-y-2 text-xs leading-relaxed">
              <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lx-muted)]">
                  Observed Signal
                </p>
                <p className="mt-1 text-[var(--lx-ink)] font-medium">
                  {mindTrace?.signal
                    ?? "Lurexa Mind is waiting for your first completed placement or practice activity to detect recurring learning patterns."}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lx-secondary)]">
                  Recommendation Rationale
                </p>
                <p className="mt-1 text-[var(--lx-muted)]">
                  {mindTrace?.interpretation
                    ?? "Start with the adaptive placement check or your first lesson so Lurexa can calibrate targeted practice around real evidence."}
                </p>
              </div>
            </div>

            {/* Observed Active Targets */}
            {observedTargets.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lx-muted)]">
                  Active Learning Targets
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {observedTargets.map((item, idx) => (
                    <span
                      key={`${item.domain}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lx-ink)]"
                    >
                      <span className="text-[var(--lx-primary)] font-bold">{item.domain}:</span>
                      <span>{item.target}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full"
              onClick={() => router.push(primaryRecommendationCta.href)}
            >
              {primaryRecommendationCta.label} →
            </Button>
            <p className="text-[11px] text-[var(--lx-muted)] leading-relaxed">
              Approved learner-facing rationale via Core-scoped context
              {mindTrace?.confidence ? ` · ${formatConfidence(mindTrace.confidence)}` : ""}. Guidance is revisable and never a permanent mastery verdict.
            </p>
          </div>
        </section>

        {/* L1 Transfer Focus & Adaptive Path */}
        <section
          aria-labelledby="l1-transfer-heading"
          className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--lx-secondary)]">
                  Linguistic Transfer & Intelligibility
                </p>
                <h3
                  id="l1-transfer-heading"
                  className="text-base font-black text-[var(--color-brand-navy)]"
                >
                  L1 Transfer Focus
                </h3>
              </div>
              {l1Profile?.label ? (
                <Badge variant="info">{l1Profile.label}</Badge>
              ) : (
                <Badge variant="default">L1 not set</Badge>
              )}
            </div>

            {observedTransferFocus.length > 0 ? (
              <ul className="space-y-2">
                {observedTransferFocus.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[var(--lx-warning)]/30 bg-[var(--lx-surface)] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--lx-ink)]">{item.label}</span>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lx-primary)]">
                        {item.source === "mind_pattern"
                          ? "Mind observed"
                          : item.source === "placement_diagnostic"
                            ? "Placement"
                            : "Active target"}
                      </span>
                    </div>
                    {item.note && (
                      <p className="text-[11px] leading-relaxed text-[var(--lx-muted)]">
                        {item.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-xs leading-relaxed text-[var(--lx-muted)] space-y-2">
                {l1Profile?.isDominicanSpanish ? (
                  <p>
                    <strong className="text-[var(--lx-ink)]">Dominican Spanish (es-DO) intelligibility support is active.</strong>{" "}
                    No recurring transfer patterns have been observed yet — complete a Coach speaking session or placement check so Lurexa Mind can surface personalized clarity drills.
                  </p>
                ) : l1Profile?.label ? (
                  <p>
                    <strong className="text-[var(--lx-ink)]">{l1Profile.label} profile active.</strong>{" "}
                    Complete speaking or placement practice to surface evidence-backed intelligibility targets tailored to your L1 transfer patterns.
                  </p>
                ) : (
                  <p>
                    No L1 linguistic profile or transfer observations recorded yet. Set your native language in onboarding or practice in Coach to unlock personalized intelligibility coaching.
                  </p>
                )}
                <p className="text-[11px] font-semibold text-[var(--lx-primary)]">
                  Pedagogical principle: Lurexa optimizes for intelligibility, clarity, and communicative control — never accent erasure.
                </p>
              </div>
            )}

            {/* Adaptive Learning Path Nodes (when present) */}
            {adaptiveNodes.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lx-muted)]">
                  Governed Adaptive Path
                </p>
                <ul className="space-y-1.5">
                  {adaptiveNodes.slice(0, 3).map((node) => (
                    <li
                      key={node.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[var(--lx-ink)] truncate">
                        {node.title}
                      </span>
                      <Badge
                        variant={node.state === "current" ? "info" : "default"}
                        className="text-[10px] px-2 py-0.5 shrink-0 capitalize"
                      >
                        {node.state}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={() => router.push("/coach")}
            >
              Open Lurexa Coach
            </Button>
            {!effectivePlacementCompleted && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="flex-1"
                onClick={() => router.push("/placement")}
              >
                Take Placement
              </Button>
            )}
          </div>
        </section>
      </div>
    </article>
  );
};

