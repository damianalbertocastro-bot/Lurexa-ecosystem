import type {
  AdaptiveLearningPathV1,
  AdaptivePathNodeV1,
  CompetencyLifecycleSummary,
  EnrichedLearnerContext,
  LearnerContextPurpose,
  LearnerContextRequest,
  LearnerPulseDimensionId,
  LearnerPulseDimensionV1,
  LearnerPulseHighlightV1,
  LearnerPulseMomentum,
  LearnerPulseProjectionV1,
  LearnerPulseState,
  LearningEvidence,
  MemoryThreadEventKind,
  MemoryThreadEventV1,
  MemoryThreadV1,
  MindTraceV1,
  SevenEnglishSkill,
  SignatureConfidence,
  SignatureEvidenceFreshness,
  SignatureProjectionRequestV1,
} from "@lurexa/types";
import { SEVEN_ENGLISH_SKILLS } from "@lurexa/types";
import type { ScopedLearnerContext } from "./learner-context.server";
import { getScopedLearnerContext } from "./learner-context.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import {
  extractNumericScoreFromEvidence,
  inferSkillsFromEvidence,
} from "./mind-learning-intelligence.server";

const VERSION = "1" as const;

const consumerPolicy = {
  learn: { product: "learn", purpose: "learn_adaptive_practice" },
  coach: { product: "coach", purpose: "coach_session_adaptation" },
} as const satisfies Record<
  "learn" | "coach",
  { product: LearnerContextRequest["requestingProduct"]; purpose: LearnerContextPurpose }
>;

type AuthorizedSignatureConsumer = keyof typeof consumerPolicy;

type SignatureServerInput = {
  actorId: string;
  request: SignatureProjectionRequestV1;
  /** Trusted server-only authorization scope. Not part of the reusable Signature visual contract. */
  authorizationCourseId?: string;
};

type DomainKey = "grammar" | "vocabulary" | "pronunciation" | "fluency";

function assertAuthorizedConsumer(
  consumer: SignatureProjectionRequestV1["consumer"],
): asserts consumer is AuthorizedSignatureConsumer {
  if (!(consumer in consumerPolicy)) {
    throw new Error(
      "This signature projection does not yet have an approved Core learner-context purpose for the requesting experience.",
    );
  }
}

function uniqueIds(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function evidenceFreshness(latestEvidenceAt: string | null, now = Date.now()): SignatureEvidenceFreshness {
  if (!latestEvidenceAt) return "unknown";
  const timestamp = Date.parse(latestEvidenceAt);
  if (!Number.isFinite(timestamp)) return "unknown";
  const ageDays = (now - timestamp) / 86_400_000;
  if (ageDays <= 14) return "current";
  if (ageDays <= 45) return "aging";
  return "stale";
}

function confidenceFromNumber(value?: number): SignatureConfidence {
  if (typeof value !== "number") return "low";
  if (value >= 0.8) return "high";
  if (value >= 0.55) return "medium";
  return "low";
}

function domainForDimension(dimension: LearnerPulseDimensionId): DomainKey | null {
  switch (dimension) {
    case "phonetics":
      return "pronunciation";
    case "speaking":
    case "listening":
      return "fluency";
    case "grammar":
    case "writing":
      return "grammar";
    case "vocabulary":
    case "reading":
      return "vocabulary";
    default:
      return null;
  }
}

function competenciesForDimension(
  context: EnrichedLearnerContext,
  dimension: LearnerPulseDimensionId,
): CompetencyLifecycleSummary[] {
  const states = context.competencyStates;
  if (!states) return [];

  return Object.values(states).filter((comp) => {
    const token = comp.competencyId.toLowerCase();
    switch (dimension) {
      case "listening":
        return token.includes("listen") || token.includes("audio");
      case "speaking":
        return token.includes("speak") || token.includes("oral") || token.includes("fluenc") || token.includes("conv") || token.includes("prag");
      case "reading":
        return token.includes("read") || token.includes("comprehension");
      case "writing":
        return token.includes("writ") || token.includes("dossier") || token.includes("description");
      case "vocabulary":
        return token.includes("vocab") || token.includes("word") || token.includes("greeting") || token.includes("introduction") || token.includes("number");
      case "grammar":
        return token.includes("gram") || token.includes("syntax") || token.includes("tense") || token.includes("question") || token.includes("verb");
      case "phonetics":
        return token.includes("phon") || token.includes("pronun") || token.includes("coda") || token.includes("cluster") || token.includes("th") || token.includes("pro-");
    }
  });
}

function readSkillScoreFromEvidence(entry: LearningEvidence, skill: SevenEnglishSkill): number | null {
  const payload = asRecord(entry.payload);
  if (payload) {
    const breakdown = asRecord(payload.skillBreakdown) ?? asRecord(payload.subScores);
    if (breakdown) {
      const raw = breakdown[skill];
      if (typeof raw === "number" && Number.isFinite(raw)) {
        return raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
      }
      const nested = asRecord(raw);
      if (nested) {
        if (nested.untested === true) return null;
        if (typeof nested.percent === "number" && Number.isFinite(nested.percent)) {
          return Math.round(nested.percent);
        }
        if (typeof nested.scorePercent === "number" && Number.isFinite(nested.scorePercent)) {
          return Math.round(nested.scorePercent);
        }
        if (
          typeof nested.score === "number" &&
          Number.isFinite(nested.score) &&
          typeof nested.maxScore === "number" &&
          nested.maxScore > 0
        ) {
          return Math.round((nested.score / nested.maxScore) * 100);
        }
        const val = typeof nested.score === "number" && Number.isFinite(nested.score) ? nested.score : null;
        if (val !== null) return val <= 1 ? Math.round(val * 100) : Math.round(val);
      }
    }
  }

  const inferred = inferSkillsFromEvidence(entry);
  if (!inferred.includes(skill)) return null;
  return extractNumericScoreFromEvidence(entry);
}

interface LongitudinalSkillSeries {
  evidenceIds: string[];
  points: Array<{ observedAt: string; score: number }>;
  windowStart?: string;
  windowEnd?: string;
}

function collectSkillSeries(
  evidence: LearningEvidence[],
  context: EnrichedLearnerContext,
  skill: SevenEnglishSkill,
): LongitudinalSkillSeries {
  const chronological = evidence
    .slice()
    .sort((first, second) => first.observedAt.localeCompare(second.observedAt));

  const points: Array<{ observedAt: string; score: number }> = [];
  const ids: string[] = [
    ...(context.proficiency?.skillEstimates?.[skill]?.evidenceIds ?? []),
    ...(context.evidenceRefsBySkill?.[skill] ?? []),
  ];

  let windowStart: string | undefined;
  let windowEnd: string | undefined;

  for (const entry of chronological) {
    const score = readSkillScoreFromEvidence(entry, skill);
    const inferred = inferSkillsFromEvidence(entry);
    if (score !== null || inferred.includes(skill)) {
      ids.push(entry.id);
      if (!windowStart || entry.observedAt < windowStart) windowStart = entry.observedAt;
      if (!windowEnd || entry.observedAt > windowEnd) windowEnd = entry.observedAt;
    }
    if (score !== null) {
      points.push({ observedAt: entry.observedAt, score });
    }
  }

  return {
    evidenceIds: uniqueIds(ids),
    points,
    windowStart,
    windowEnd,
  };
}

function computeMomentumFromPoints(
  points: Array<{ observedAt: string; score: number }>,
): { momentum: LearnerPulseMomentum; delta: number | null } {
  if (points.length < 2) {
    return { momentum: "unknown", delta: null };
  }

  const midpoint = Math.floor(points.length / 2);
  const earlier = points.slice(0, midpoint);
  const recent = points.slice(midpoint);

  const earlierMean = earlier.reduce((sum, pt) => sum + pt.score, 0) / earlier.length;
  const recentMean = recent.reduce((sum, pt) => sum + pt.score, 0) / recent.length;
  const delta = Math.round(recentMean - earlierMean);

  if (delta >= 15) return { momentum: "accelerating", delta };
  if (delta >= 5) return { momentum: "improving", delta };
  if (delta <= -12) return { momentum: "declining", delta };
  if (delta <= -5) return { momentum: "watch", delta };
  return { momentum: "steady", delta };
}

function computeOverallMomentum(
  dimensions: LearnerPulseDimensionV1[],
  evidence: LearningEvidence[],
): LearnerPulseMomentum {
  const scoredDimensions = dimensions.filter((dim) => dim.momentum !== "unknown");

  if (scoredDimensions.length === 0) {
    const allPoints = evidence
      .slice()
      .sort((first, second) => first.observedAt.localeCompare(second.observedAt))
      .flatMap((entry) => {
        const score = extractNumericScoreFromEvidence(entry);
        return score !== null ? [{ observedAt: entry.observedAt, score }] : [];
      });
    const overall = computeMomentumFromPoints(allPoints);
    return overall.momentum;
  }

  const momentumWeight: Record<LearnerPulseMomentum, number> = {
    accelerating: 2,
    improving: 1,
    steady: 0,
    watch: -1,
    declining: -2,
    unknown: 0,
  };

  const totalWeight = scoredDimensions.reduce((sum, dim) => sum + momentumWeight[dim.momentum], 0);
  const avgWeight = totalWeight / scoredDimensions.length;

  if (avgWeight >= 1.3) return "accelerating";
  if (avgWeight >= 0.35) return "improving";
  if (avgWeight <= -1.2) return "declining";
  if (avgWeight <= -0.35) return "watch";
  return "steady";
}

function stateForDomain(
  context: EnrichedLearnerContext,
  dimension: LearnerPulseDimensionId,
  domain: DomainKey | null,
  series: LongitudinalSkillSeries,
  momentum: LearnerPulseMomentum,
): {
  state: LearnerPulseState;
  confidence: SignatureConfidence;
  summary: string;
} {
  const skillEstimate = context.proficiency?.skillEstimates?.[dimension];
  const competencies = competenciesForDimension(context, dimension);
  const patterns = domain
    ? (context.recurringPatterns?.filter((pattern) => pattern.domain === domain) ?? [])
    : [];
  const targets = domain ? (context.activeTargets?.[domain] ?? []) : [];
  const l1Patterns =
    dimension === "phonetics" || dimension === "speaking"
      ? (context.l1TransferPatterns ?? [])
      : [];

  const needsRevalidation = competencies.some((comp) => comp.state === "NEEDS_REVALIDATION");
  const masteredCount = competencies.filter(
    (comp) => comp.state === "MASTERED" || comp.state === "RETAINED",
  ).length;
  const demonstratedCount = competencies.filter((comp) => comp.state === "DEMONSTRATED").length;

  const averagePointScore =
    series.points.length > 0
      ? Math.round(series.points.reduce((sum, pt) => sum + pt.score, 0) / series.points.length)
      : null;
  const effectiveScore = skillEstimate?.score ?? averagePointScore;

  // 1. Strong (Mastered): High verified skill score or mastered/retained competencies without active breakdown
  if (
    ((effectiveScore !== null && effectiveScore >= 85) || (masteredCount > 0 && masteredCount === competencies.length))
    && !needsRevalidation
    && momentum !== "declining"
    && patterns.length === 0
  ) {
    const levelLabel = skillEstimate?.cefr ? ` (${skillEstimate.cefr})` : "";
    return {
      state: "strong",
      confidence: confidenceFromNumber(skillEstimate?.confidence ?? (series.evidenceIds.length >= 2 ? 0.85 : 0.72)),
      summary: effectiveScore !== null
        ? `Strong ${dimension} mastery at ${effectiveScore}%${levelLabel} across ${series.evidenceIds.length} evidence record(s).`
        : `Consistent unassisted mastery demonstrated in ${dimension}.`,
    };
  }

  // 2. Stable (Proficient): Reliable proficiency (70-84%) or demonstrated competencies
  if (
    ((effectiveScore !== null && effectiveScore >= 70) || demonstratedCount > 0)
    && !needsRevalidation
    && momentum !== "declining"
  ) {
    const levelLabel = skillEstimate?.cefr ? ` (${skillEstimate.cefr})` : "";
    const detail = patterns.length > 0
      ? ` Continuing light refinement on ${patterns[0]!.id}.`
      : "";
    return {
      state: "stable",
      confidence: confidenceFromNumber(skillEstimate?.confidence ?? (series.evidenceIds.length >= 2 ? 0.78 : 0.65)),
      summary: effectiveScore !== null
        ? `Proficient ${dimension} baseline at ${effectiveScore}%${levelLabel}.${detail}`
        : `Demonstrated reliable ${dimension} performance across recent activities.${detail}`,
    };
  }

  // 3. Emerging (Needs Review / Early Foundation): Score < 50, declining trend, or competency needs revalidation
  if (
    needsRevalidation
    || (effectiveScore !== null && effectiveScore < 50)
    || (momentum === "declining" && effectiveScore !== null && effectiveScore < 65)
  ) {
    const focusNote =
      needsRevalidation
        ? "Delayed retrieval check recommended to revalidate earlier mastery."
        : l1Patterns.length > 0
          ? `Focused intelligibility practice prioritized on ${l1Patterns[0]!.phonemeOrPattern}.`
          : targets.length > 0
            ? `Prioritized focus: ${targets.slice(0, 2).join(", ")}.`
            : "Guided scaffolding recommended to build first-attempt confidence.";

    return {
      state: "emerging",
      confidence: confidenceFromNumber(skillEstimate?.confidence ?? (series.evidenceIds.length >= 2 ? 0.75 : 0.6)),
      summary: effectiveScore !== null
        ? `Emerging ${dimension} (${effectiveScore}%): ${focusNote}`
        : `Needs review in ${dimension}: ${focusNote}`,
    };
  }

  // 4. Developing: Moderate score (50-69%), recurring patterns, active targets, or practiced competencies
  if (
    effectiveScore !== null
    || patterns.length > 0
    || l1Patterns.length > 0
    || targets.length > 0
    || competencies.length > 0
  ) {
    if (patterns.length > 0) {
      const strongest = patterns.slice().sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))[0];
      return {
        state: "developing",
        confidence: confidenceFromNumber(strongest?.confidence ?? skillEstimate?.confidence),
        summary: strongest?.summary ?? `Developing ${dimension} with recurring pattern focus.`,
      };
    }

    if (l1Patterns.length > 0 && dimension === "phonetics") {
      return {
        state: "developing",
        confidence: confidenceFromNumber(skillEstimate?.confidence ?? 0.72),
        summary: `Developing ${dimension} clarity (es-DO transfer focus: ${l1Patterns.slice(0, 2).map((p) => p.phonemeOrPattern).join(", ")}).`,
      };
    }

    if (effectiveScore !== null) {
      const targetSuffix = targets.length > 0 ? ` Current focus: ${targets.slice(0, 2).join(", ")}.` : "";
      return {
        state: "developing",
        confidence: confidenceFromNumber(skillEstimate?.confidence ?? 0.68),
        summary: `Developing ${dimension} at ${effectiveScore}%.${targetSuffix}`,
      };
    }

    if (targets.length > 0) {
      return {
        state: "developing",
        confidence: "medium",
        summary: `Current focus: ${targets.slice(0, 2).join(", ")}.`,
      };
    }

    return {
      state: "developing",
      confidence: "medium",
      summary: `Active practice recorded across ${competencies.length} ${dimension} competenc${competencies.length === 1 ? "y" : "ies"}.`,
    };
  }

  // 5. Unknown: No evidence, no estimate, no targets
  return {
    state: "unknown",
    confidence: "low",
    summary: `Not enough recent evidence to characterize ${dimension} yet.`,
  };
}

function buildDimension(
  context: EnrichedLearnerContext,
  dimension: LearnerPulseDimensionId,
  freshness: SignatureEvidenceFreshness,
  evidence: LearningEvidence[],
): LearnerPulseDimensionV1 {
  const domain = domainForDimension(dimension);
  const series = collectSkillSeries(evidence, context, dimension);
  const trend = computeMomentumFromPoints(series.points);
  const derived = stateForDomain(context, dimension, domain, series, trend.momentum);
  const dimFreshness = series.windowEnd ? evidenceFreshness(series.windowEnd) : freshness;

  const limitations: string[] = [
    "State reflects governed evidence, competency lifecycle states, and approved targets; it is revisable as new evidence arrives.",
  ];
  if (trend.momentum === "unknown") {
    limitations.push("Momentum remains unknown until at least two chronological observations exist for this skill.");
  }

  return {
    dimension,
    state: derived.state,
    momentum: trend.momentum === "unknown" ? "unknown" : trend.momentum,
    confidence: derived.confidence,
    summary: derived.summary,
    evidenceBasis: {
      evidenceIds: series.evidenceIds,
      ...(series.windowStart ? { windowStart: series.windowStart } : {}),
      ...(series.windowEnd ? { windowEnd: series.windowEnd } : {}),
      freshness: series.evidenceIds.length > 0 ? dimFreshness : "unknown",
      limitations,
    },
  };
}

async function loadScopedContext(input: SignatureServerInput): Promise<ScopedLearnerContext> {
  assertAuthorizedConsumer(input.request.consumer);
  const delegatedLearnTeacher = input.request.consumer === "learn" && input.actorId !== input.request.learnerId;
  const policy = delegatedLearnTeacher
    ? { product: "learn", purpose: "teacher_instructional_support" } as const
    : consumerPolicy[input.request.consumer];
  return getScopedLearnerContext({
    actorId: input.actorId,
    request: {
      contractVersion: "1",
      learnerId: input.request.learnerId,
      ...(input.request.organizationId ? { organizationId: input.request.organizationId } : {}),
      ...(delegatedLearnTeacher && input.authorizationCourseId ? { courseId: input.authorizationCourseId } : {}),
      requestingProduct: policy.product,
      purpose: policy.purpose,
      domains: [
        "proficiency",
        "curriculum",
        "grammar",
        "vocabulary",
        "pronunciation",
        "fluency",
        "goal",
        "recommendation",
      ],
    },
  });
}

async function loadAuthorizedEvidence(
  input: SignatureServerInput,
  scoped: ScopedLearnerContext,
): Promise<LearningEvidence[]> {
  const delegatedLearnTeacher = input.request.consumer === "learn" && input.actorId !== input.request.learnerId;
  const organizationId = scoped.context.organizationId ?? null;
  const allEvidence = await new FirestoreLearningEvidenceRepository().listByLearner(input.request.learnerId);

  return allEvidence.filter((entry) => {
    if (organizationId ? entry.organizationId !== organizationId : Boolean(entry.organizationId)) {
      return false;
    }
    if (delegatedLearnTeacher && input.authorizationCourseId && entry.source.courseId !== input.authorizationCourseId) {
      return false;
    }
    return true;
  });
}

/**
 * Pure Learner Pulse v1 builder across all 7 English skills, longitudinal
 * momentum, and real source evidenceIds.
 */
export function buildLearnerPulseProjectionFromContext(input: {
  learnerId: string;
  consumer: SignatureProjectionRequestV1["consumer"];
  scoped: ScopedLearnerContext;
  evidence: LearningEvidence[];
}): LearnerPulseProjectionV1 {
  const { learnerId, consumer, scoped, evidence } = input;
  const freshness = evidenceFreshness(scoped.evidenceSummary.latestEvidenceAt);
  const dimensions: LearnerPulseDimensionId[] = [...SEVEN_ENGLISH_SKILLS];

  const projected = dimensions.map((dimension) =>
    buildDimension(scoped.context, dimension, freshness, evidence),
  );

  const computedOverallMomentum = computeOverallMomentum(projected, evidence);

  const highlights: LearnerPulseHighlightV1[] = [];

  for (const dim of projected) {
    if (dim.state === "strong" || dim.state === "stable") {
      highlights.push({ kind: "strength", label: dim.summary, dimension: dim.dimension });
    }
  }
  for (const dim of projected) {
    if (dim.momentum === "improving" || dim.momentum === "accelerating") {
      highlights.push({
        kind: "growth",
        label: `${dim.dimension[0]!.toUpperCase()}${dim.dimension.slice(1)} is ${dim.momentum} across recent observations.`,
        dimension: dim.dimension,
      });
    }
  }
  for (const dim of projected) {
    if (dim.state === "emerging" || dim.state === "developing") {
      highlights.push({ kind: "focus", label: dim.summary, dimension: dim.dimension });
    }
  }

  const baseProjection = {
    contractVersion: VERSION,
    learnerId,
    ...(scoped.context.organizationId ? { organizationId: scoped.context.organizationId } : {}),
    generatedAt: new Date().toISOString(),
    consumer,
    dimensions: projected,
    highlights: highlights.slice(0, 5),
    limitations: [
      ...scoped.limitations,
      "Learner Pulse is a read projection of governed learner context, not the Learner Model itself.",
      "Unknown is intentionally preserved when evidence is insufficient.",
    ],
  };

  if (computedOverallMomentum === "unknown") {
    return {
      ...baseProjection,
      overallMomentum: "unknown",
    };
  }

  return {
    ...baseProjection,
    overallMomentum: computedOverallMomentum,
  };
}

export async function getLearnerPulseProjection(input: SignatureServerInput): Promise<LearnerPulseProjectionV1> {
  const scoped = await loadScopedContext(input);
  const evidence = await loadAuthorizedEvidence(input, scoped);

  return buildLearnerPulseProjectionFromContext({
    learnerId: input.request.learnerId,
    consumer: input.request.consumer,
    scoped,
    evidence,
  });
}

function recommendationNode(
  recommendation: NonNullable<EnrichedLearnerContext["recommendations"]>[number],
  index: number,
): AdaptivePathNodeV1 {
  return {
    id: `recommendation-${index + 1}`,
    kind: recommendation.outcome === "targeted_practice" ? "reinforcement" : "review",
    state: "recommended",
    title: recommendation.label,
    product: "learn",
    destinationRef: recommendation.activityId ?? recommendation.lessonId ?? recommendation.courseId ?? "learn:recommended-practice",
    knowledgeObjectIds: recommendation.competencyIds ?? [],
    reason: recommendation.outcome === "targeted_practice"
      ? "reinforce_recurring_error"
      : "review_after_instability",
    required: false,
  };
}

export async function getAdaptiveLearningPathProjection(input: SignatureServerInput): Promise<AdaptiveLearningPathV1> {
  const scoped = await loadScopedContext(input);
  const evidence = await loadAuthorizedEvidence(input, scoped);
  const curriculum = scoped.context.curriculum;
  const currentNode: AdaptivePathNodeV1 | null = curriculum?.lessonId
    ? {
        id: `canonical-${curriculum.lessonId}`,
        kind: "canonical",
        state: "current",
        title: "Current lesson",
        product: "learn",
        destinationRef: curriculum.lessonId,
        canonicalRef: curriculum.lessonId,
        knowledgeObjectIds: [],
        reason: "canonical_sequence",
        required: true,
      }
    : null;

  const recommendations = (scoped.context.recommendations ?? []).slice(0, 3).map(recommendationNode);
  const latestEvidenceAt = scoped.evidenceSummary.latestEvidenceAt;
  const chronological = evidence.slice().sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const evidenceIds = uniqueIds(chronological.slice(-20).map((entry) => entry.id));

  return {
    contractVersion: VERSION,
    learnerId: input.request.learnerId,
    ...(scoped.context.organizationId ? { organizationId: scoped.context.organizationId } : {}),
    generatedAt: new Date().toISOString(),
    curriculumRef: curriculum?.courseId ?? "unknown",
    ...(currentNode ? { currentNodeId: currentNode.id } : {}),
    nodes: [...(currentNode ? [currentNode] : []), ...recommendations],
    constraints: {
      canonicalRequirementsPreserved: true,
      autonomousRequiredContentSkipping: false,
    },
    evidenceBasis: {
      evidenceIds,
      ...(chronological[0]?.observedAt ? { windowStart: chronological[0].observedAt } : {}),
      ...(latestEvidenceAt ? { windowEnd: latestEvidenceAt } : {}),
      freshness: evidenceFreshness(latestEvidenceAt),
      limitations: [
        "v1 adds optional overlays and does not rewrite the canonical curriculum.",
        "Recommendation destinations remain in Learn until a specific cross-product handoff is approved.",
      ],
    },
  };
}

function mindTraceAction(context: EnrichedLearnerContext): MindTraceV1["action"] {
  const recommendation = context.recommendations?.[0];
  if (!recommendation) {
    return { kind: "continue", label: "Continue your current learning path", product: "learn" };
  }

  return {
    kind: recommendation.outcome === "targeted_practice" ? "practice" : "review",
    label: recommendation.label,
    product: "learn",
    ...(recommendation.activityId || recommendation.lessonId || recommendation.courseId
      ? { destinationRef: recommendation.activityId ?? recommendation.lessonId ?? recommendation.courseId }
      : {}),
  };
}

/**
 * Pure MindTrace v1 builder producing an honest, evidence-cited learner-facing
 * rationale grounded in observed CEFR/skill estimates, active goals, L1 transfer
 * patterns, and exact source evidence counts.
 */
export function buildMindTraceProjectionFromContext(input: {
  learnerId: string;
  consumer: SignatureProjectionRequestV1["consumer"];
  scoped: ScopedLearnerContext;
  evidence: LearningEvidence[];
}): MindTraceV1 {
  const { learnerId, consumer, scoped, evidence } = input;
  const context = scoped.context;
  const pattern = context.recurringPatterns?.[0];
  const l1Pattern = context.l1TransferPatterns?.[0];
  const recommendation = context.recommendations?.[0];
  const latestEvidenceAt = scoped.evidenceSummary.latestEvidenceAt;

  const chronological = evidence.slice().sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const skillRefIds = Object.values(context.evidenceRefsBySkill ?? {}).flat();
  const evidenceIds = uniqueIds([
    ...chronological.slice(-20).map((entry) => entry.id),
    ...skillRefIds,
  ]);

  const skillEstimates = Object.values(context.proficiency?.skillEstimates ?? {});
  const weakestSkill = skillEstimates.slice().sort((a, b) => a.score - b.score)[0];
  const strongestSkill = skillEstimates.slice().sort((a, b) => b.score - a.score)[0];
  const goals = context.goals ?? [];
  const formattedGoals = goals.map((goal) => goal.replace(/_/g, " "));

  const signalParts: string[] = [];
  if (context.proficiency?.cefr) {
    signalParts.push(`CEFR ${context.proficiency.cefr} baseline`);
  }
  if (weakestSkill) {
    signalParts.push(`${weakestSkill.skill} (${weakestSkill.score}%) as top growth opportunity`);
  }
  if (strongestSkill && strongestSkill.skill !== weakestSkill?.skill && strongestSkill.score >= 70) {
    signalParts.push(`${strongestSkill.skill} (${strongestSkill.score}%) as strength`);
  }
  if (pattern) {
    signalParts.push(pattern.summary);
  } else if (l1Pattern) {
    signalParts.push(`recurring es-DO transfer target (${l1Pattern.phonemeOrPattern})`);
  }

  const signal = signalParts.length > 0
    ? `Observed across ${evidenceIds.length} governed evidence record(s): ${signalParts.map((part) => part.replace(/\.+$/, "")).join("; ")}.`
    : "Lurexa does not yet have enough evidence for a specific learning signal.";

  const interpretationParts: string[] = [];
  if (recommendation?.reason) {
    interpretationParts.push(recommendation.reason);
  } else if (weakestSkill) {
    interpretationParts.push(
      `Prioritizing ${weakestSkill.skill} builds balanced proficiency alongside your current curriculum path.`,
    );
  }
  if (formattedGoals.length > 0) {
    interpretationParts.push(`Aligned with your active goal${formattedGoals.length > 1 ? "s" : ""}: ${formattedGoals.slice(0, 2).join(" and ")}.`);
  }
  if (context.adaptationGuidance?.[0]) {
    interpretationParts.push(context.adaptationGuidance[0]);
  }

  const interpretation = interpretationParts.length > 0
    ? interpretationParts.join(" ")
    : "Continue collecting learning evidence before making a stronger adaptation.";

  const confidenceSource =
    pattern?.confidence
    ?? context.proficiency?.confidence
    ?? (evidenceIds.length >= 3 ? 0.78 : evidenceIds.length > 0 ? 0.6 : undefined);

  const deterministicTraceId = `mind-trace:${learnerId}:${context.organizationId ?? "global"}:${evidenceIds.length}`;

  return {
    contractVersion: VERSION,
    id: deterministicTraceId,
    learnerId,
    generatedAt: new Date().toISOString(),
    consumer,
    signal,
    interpretation,
    action: mindTraceAction(context),
    confidence: confidenceFromNumber(confidenceSource),
    evidenceBasis: {
      evidenceIds,
      ...(chronological[0]?.observedAt ? { windowStart: chronological[0].observedAt } : {}),
      ...(latestEvidenceAt ? { windowEnd: latestEvidenceAt } : {}),
      freshness: evidenceFreshness(latestEvidenceAt),
      limitations: scoped.limitations,
    },
    limitations: [
      "This is an approved learner-facing rationale, not model chain-of-thought.",
      "The explanation is intentionally bounded by the context Core authorized for this purpose.",
    ],
    explanationPolicy: "approved_summary_only",
  };
}

export async function getMindTraceProjection(input: SignatureServerInput): Promise<MindTraceV1> {
  const scoped = await loadScopedContext(input);
  const evidence = await loadAuthorizedEvidence(input, scoped);

  return buildMindTraceProjectionFromContext({
    learnerId: input.request.learnerId,
    consumer: input.request.consumer,
    scoped,
    evidence,
  });
}

function eventKind(evidence: LearningEvidence): MemoryThreadEventKind {
  switch (evidence.type) {
    case "correction_outcome":
      return "improved";
    case "assessment_result":
    case "activity_result":
      return "practiced";
    case "language_error":
    case "pronunciation_observation":
    case "fluency_observation":
      return "observed";
    default:
      return "context";
  }
}

function evidenceTitle(evidence: LearningEvidence): string {
  switch (evidence.type) {
    case "pronunciation_observation": return "Pronunciation observation";
    case "fluency_observation": return "Speaking fluency observation";
    case "language_error": return "Language pattern observed";
    case "correction_outcome": return "Correction outcome";
    case "assessment_result": return "Assessment evidence";
    case "activity_result": return "Practice completed";
    case "curriculum_progress": return "Curriculum progress";
    default: return "Learning context updated";
  }
}

export async function getMemoryThreadProjection(input: {
  actorId: string;
  request: SignatureProjectionRequestV1;
}): Promise<MemoryThreadV1> {
  if (input.actorId !== input.request.learnerId) {
    throw new Error("You may only request your own learner memory thread in v1.");
  }
  assertAuthorizedConsumer(input.request.consumer);

  const evidence = await new FirestoreLearningEvidenceRepository().listByLearner(input.request.learnerId);
  const scoped = evidence
    .filter((entry) => input.request.organizationId ? entry.organizationId === input.request.organizationId : true)
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt))
    .slice(-20);

  const events: MemoryThreadEventV1[] = scoped.map((entry) => ({
    id: `thread:${entry.id}`,
    occurredAt: entry.observedAt,
    kind: eventKind(entry),
    sourceProduct: entry.source.product,
    title: evidenceTitle(entry),
    summary: entry.source.activityId
      ? `Evidence recorded from activity ${entry.source.activityId}.`
      : "Evidence recorded through a Core-governed learning interaction.",
    evidenceIds: [entry.id],
    confidence: confidenceFromNumber(entry.provenance.confidence),
  }));

  return {
    contractVersion: VERSION,
    learnerId: input.request.learnerId,
    ...(input.request.organizationId ? { organizationId: input.request.organizationId } : {}),
    generatedAt: new Date().toISOString(),
    topic: {
      title: input.request.knowledgeObjectId ? "Knowledge-object learning history" : "Recent learning development",
      ...(input.request.knowledgeObjectId ? { knowledgeObjectId: input.request.knowledgeObjectId } : {}),
    },
    events,
    ...(events.length > 0 ? { currentSummary: `${events.length} recent governed learning events are available in this thread.` } : {}),
    limitations: [
      "v1 Memory Thread never exposes raw evidence payloads.",
      "Events describe governed evidence provenance and should not be interpreted as a complete autobiographical learner history.",
      "Knowledge-object filtering will become precise when evidence producers emit canonical knowledgeObjectIds.",
    ],
  };
}
