import type {
  CandidateDerivedObservation,
  CefrLevel,
  CompetencyLifecycleState,
  CompetencyLifecycleSummary,
  EnrichedCefrInsightData,
  EnrichedLearningTargetsInsightData,
  LearnerDomain,
  LearnerInsight,
  LearnerInterpretationRequest,
  LearnerInterpretationResult,
  LearnerRecommendationAction,
  LearningEvidence,
  MindInterpretationRequestV1,
  MindInterpretationResultV1,
  SevenEnglishSkill,
} from "@lurexa/types";
import { MIND_INTERPRETATION_CONTRACT_VERSION, SEVEN_ENGLISH_SKILLS } from "@lurexa/types";

const interpretationVersion = "learn-next-step-v1";
const mindCapability = "conservative-learning-intelligence";

const VALID_CEFR_LEVELS: readonly CefrLevel[] = [
  "PRE_A1",
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
];

type TargetableDomain = Extract<LearnerDomain, "grammar" | "vocabulary" | "pronunciation" | "fluency">;

const REVALIDATION_AGE_MS = 21 * 24 * 60 * 60 * 1000;
const RETENTION_SPAN_MS = 48 * 60 * 60 * 1000;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function uniqueStrings(values: readonly string[]): string[] {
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeScoreTo100(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value >= 0 && value <= 1) return Math.round(value * 100);
  return Math.round(clamp(value, 0, 100));
}

function parseCefrLevel(value: unknown): CefrLevel | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase().replace("-", "_") as CefrLevel;
  return VALID_CEFR_LEVELS.includes(normalized) ? normalized : null;
}

function parseConfidenceNumber(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return clamp(value > 1 ? value / 100 : value, 0, 1);
  }
  if (value === "high") return 0.9;
  if (value === "medium") return 0.72;
  if (value === "low") return 0.5;
  return clamp(fallback, 0, 1);
}

export function deterministicObservationId(
  learnerId: string,
  organizationId: string | undefined,
  observationType: string,
  targetKey: string,
): string {
  return `mind_${observationType}_${learnerId}_${organizationId ?? "global"}_${targetKey}`
    .replace(/[^a-zA-Z0-9._-]/g, "_");
}

function readCorrect(payload: unknown): boolean | null {
  const record = asRecord(payload);
  if (!record) return null;
  if (typeof record.correct === "boolean") return record.correct;
  if (typeof record.passed === "boolean") return record.passed;
  if (typeof record.firstAttemptCorrect === "boolean") return record.firstAttemptCorrect;
  return null;
}

function readGoals(payload: unknown): string[] {
  const record = asRecord(payload);
  if (!record) return [];
  const goals: string[] = [];
  if (typeof record.goal === "string" && record.goal.trim().length > 0) {
    goals.push(record.goal.trim());
  }
  if (Array.isArray(record.goals)) {
    for (const entry of record.goals) {
      if (typeof entry === "string" && entry.trim().length > 0) {
        goals.push(entry.trim());
      }
    }
  }
  return uniqueStrings(goals);
}

function readCompetencyIds(payload: unknown, source?: LearningEvidence["source"]): string[] {
  const record = asRecord(payload);
  const collected: string[] = [];
  if (record) {
    for (const key of ["competencyIds", "targetCompetencyIds"] as const) {
      const value = record[key];
      if (Array.isArray(value)) {
        for (const entry of value) {
          if (typeof entry === "string" && entry.trim().length > 0) {
            collected.push(entry.trim());
          }
        }
      }
    }
    if (typeof record.competencyId === "string" && record.competencyId.trim().length > 0) {
      collected.push(record.competencyId.trim());
    }
  }
  if (Array.isArray(source?.knowledgeObjectIds)) {
    for (const entry of source.knowledgeObjectIds) {
      if (typeof entry === "string" && entry.trim().length > 0) {
        collected.push(entry.trim());
      }
    }
  }
  return uniqueStrings(collected);
}

function readHintsUsed(payload: unknown): number {
  const record = asRecord(payload);
  if (!record) return 0;
  for (const key of ["hintsUsed", "scaffoldsUsed", "hintCount"] as const) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      return Math.round(value);
    }
  }
  return 0;
}

function readAttemptNumber(payload: unknown): number {
  const record = asRecord(payload);
  if (!record) return 1;
  for (const key of ["attemptNumber", "attempts"] as const) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 1) {
      return Math.round(value);
    }
  }
  return 1;
}

function readFirstAttemptStatus(payload: unknown): { isFirstAttempt: boolean; firstAttemptCorrect: boolean | null } {
  const record = asRecord(payload);
  if (!record) return { isFirstAttempt: false, firstAttemptCorrect: null };

  if (typeof record.firstAttemptCorrect === "boolean") {
    return { isFirstAttempt: true, firstAttemptCorrect: record.firstAttemptCorrect };
  }

  const attemptNumber = readAttemptNumber(payload);
  const isFirstAttempt =
    record.firstAttempt === true
    || (record.firstAttempt !== false && attemptNumber === 1);
  const correct = readCorrect(payload);

  if (isFirstAttempt && correct !== null) {
    return { isFirstAttempt: true, firstAttemptCorrect: correct };
  }

  if (isFirstAttempt && typeof record.intelligibilityScore === "number") {
    return { isFirstAttempt: true, firstAttemptCorrect: record.intelligibilityScore >= 0.72 };
  }

  return { isFirstAttempt, firstAttemptCorrect: null };
}

function readTransferPatternsFromPayload(payload: unknown): string[] {
  const record = asRecord(payload);
  if (!record) return [];
  const patterns: string[] = [];

  for (const key of ["l1TransferPatternsDetected", "detectedTransferPatterns"] as const) {
    const list = record[key];
    if (Array.isArray(list)) {
      for (const entry of list) {
        if (typeof entry === "string" && entry.trim().length > 0) {
          patterns.push(entry.trim());
        }
      }
    }
  }

  if (Array.isArray(record.transferHighlights)) {
    for (const item of record.transferHighlights) {
      if (typeof item === "string" && item.trim().length > 0) {
        patterns.push(item.trim());
      } else {
        const obj = asRecord(item);
        if (obj) {
          if (typeof obj.category === "string" && obj.category.trim().length > 0) {
            patterns.push(obj.category.trim());
          } else if (typeof obj.detectedPattern === "string" && obj.detectedPattern.trim().length > 0) {
            patterns.push(obj.detectedPattern.trim());
          }
        }
      }
    }
  }

  return uniqueStrings(patterns);
}

function readPlacementSkillBreakdown(payload: unknown): Partial<Record<SevenEnglishSkill, number>> {
  const record = asRecord(payload);
  if (!record) return {};

  const breakdown: Partial<Record<SevenEnglishSkill, number>> = {};
  const sourceObject = asRecord(record.skillBreakdown) ?? asRecord(record.subScores);

  if (sourceObject) {
    for (const skill of SEVEN_ENGLISH_SKILLS) {
      const raw = sourceObject[skill];
      if (typeof raw === "number" && Number.isFinite(raw)) {
        breakdown[skill] = normalizeScoreTo100(raw);
      } else {
        const nested = asRecord(raw);
        if (nested) {
          if (nested.untested === true) continue;
          const scoreVal =
            typeof nested.percent === "number" && Number.isFinite(nested.percent)
              ? nested.percent
              : typeof nested.scorePercent === "number" && Number.isFinite(nested.scorePercent)
                ? nested.scorePercent
                : typeof nested.score === "number" &&
                    Number.isFinite(nested.score) &&
                    typeof nested.maxScore === "number" &&
                    nested.maxScore > 0
                  ? (nested.score / nested.maxScore) * 100
                  : typeof nested.score === "number" && Number.isFinite(nested.score)
                    ? nested.score
                    : typeof nested.accuracy === "number" && Number.isFinite(nested.accuracy)
                      ? nested.accuracy
                      : null;
          if (scoreVal !== null) {
            breakdown[skill] = normalizeScoreTo100(scoreVal);
          }
        }
      }
    }

    // Legacy subScore aliases from PlacementSubScores
    if (breakdown.grammar === undefined && typeof sourceObject.syntax === "number") {
      breakdown.grammar = normalizeScoreTo100(sourceObject.syntax);
    }
    if (breakdown.speaking === undefined && typeof sourceObject.speakingFluency === "number") {
      breakdown.speaking = normalizeScoreTo100(sourceObject.speakingFluency);
    }
    if (breakdown.phonetics === undefined && typeof sourceObject.phonologicalIntelligibility === "number") {
      breakdown.phonetics = normalizeScoreTo100(sourceObject.phonologicalIntelligibility);
    }
  }

  if (typeof record.overallIntelligibilityScore === "number") {
    const score = normalizeScoreTo100(record.overallIntelligibilityScore);
    if (breakdown.speaking === undefined) breakdown.speaking = score;
    if (breakdown.phonetics === undefined) breakdown.phonetics = score;
  }

  return breakdown;
}

export function inferSkillsFromEvidence(item: LearningEvidence): SevenEnglishSkill[] {
  const skills = new Set<SevenEnglishSkill>();
  const evidenceType = String(item.type).toLowerCase();
  const payload = asRecord(item.payload);

  if (evidenceType === "pronunciation_observation") {
    skills.add("phonetics");
    skills.add("speaking");
  } else if (evidenceType === "fluency_observation" || evidenceType === "speaking_attempt") {
    skills.add("speaking");
  } else if (evidenceType === "listening_attempt") {
    skills.add("listening");
  } else if (evidenceType === "reading_attempt") {
    skills.add("reading");
  } else if (evidenceType === "writing_attempt") {
    skills.add("writing");
  } else if (evidenceType === "vocabulary_attempt") {
    skills.add("vocabulary");
  }

  if (payload) {
    const placementBreakdown = readPlacementSkillBreakdown(payload);
    for (const skill of Object.keys(placementBreakdown) as SevenEnglishSkill[]) {
      skills.add(skill);
    }

    const explicitSkill = typeof payload.skill === "string" ? payload.skill.toLowerCase() : null;
    if (explicitSkill) {
      mapTokenToSkills(explicitSkill, skills);
    }
    if (Array.isArray(payload.skills)) {
      for (const entry of payload.skills) {
        if (typeof entry === "string") mapTokenToSkills(entry.toLowerCase(), skills);
      }
    }
    if (typeof payload.domain === "string") {
      mapTokenToSkills(payload.domain.toLowerCase(), skills);
    }
    if (typeof payload.activityType === "string") {
      mapTokenToSkills(payload.activityType.toLowerCase(), skills);
    }
  }

  const tokens = [
    ...readCompetencyIds(item.payload, item.source),
    item.source.activityId ?? "",
    item.source.lessonId ?? "",
  ];
  for (const token of tokens) {
    mapTokenToSkills(token.toLowerCase(), skills);
  }

  return [...skills];
}

function mapTokenToSkills(token: string, target: Set<SevenEnglishSkill>): void {
  if (!token) return;
  if (token.includes("listen") || token.includes("audio") || token.includes("auditory")) target.add("listening");
  if (token.includes("speak") || token.includes("oral") || token.includes("fluenc") || token.includes("conv") || token.includes("roleplay") || token.includes("prag")) {
    target.add("speaking");
  }
  if (token.includes("read") || token.includes("comprehension")) target.add("reading");
  if (token.includes("writ") || token.includes("essay") || token.includes("dossier") || token.includes("description")) target.add("writing");
  if (token.includes("vocab") || token.includes("lexic") || token.includes("word") || token.includes("greeting") || token.includes("introduction") || token.includes("number")) {
    target.add("vocabulary");
  }
  if (token.includes("gram") || token.includes("syntax") || token.includes("tense") || token.includes("question") || token.includes("verb") || token.includes("sentence")) {
    target.add("grammar");
  }
  if (token.includes("phon") || token.includes("pronun") || token.includes("coda") || token.includes("cluster") || token.includes("vowel") || token.includes("th_") || token.includes("th-") || token.includes("pro-")) {
    target.add("phonetics");
  }
}

export function extractNumericScoreFromEvidence(item: LearningEvidence): number | null {
  const payload = asRecord(item.payload);
  if (!payload) return null;

  if (typeof payload.overallScorePercent === "number") return normalizeScoreTo100(payload.overallScorePercent);
  if (typeof payload.overallScorePercentage === "number") return normalizeScoreTo100(payload.overallScorePercentage);
  if (typeof payload.intelligibilityScore === "number") return normalizeScoreTo100(payload.intelligibilityScore);
  if (typeof payload.overallIntelligibilityScore === "number") return normalizeScoreTo100(payload.overallIntelligibilityScore);
  if (typeof payload.score === "number" && typeof payload.maxScore === "number" && payload.maxScore > 0) {
    return Math.round(clamp((payload.score / payload.maxScore) * 100, 0, 100));
  }
  if (typeof payload.score === "number" && Number.isFinite(payload.score)) {
    return normalizeScoreTo100(payload.score);
  }

  const correct = readCorrect(payload);
  if (correct === null) return null;
  if (!correct) return 20;

  const hintsUsed = readHintsUsed(payload);
  const { isFirstAttempt } = readFirstAttemptStatus(payload);
  if (isFirstAttempt && hintsUsed === 0) return 95;
  if (isFirstAttempt && hintsUsed > 0) return Math.max(65, 85 - hintsUsed * 8);
  return Math.max(60, 78 - hintsUsed * 6);
}

function mapCompetencyToTargetDomain(competencyId: string): TargetableDomain {
  const lower = competencyId.toLowerCase();
  if (lower.includes("phon") || lower.includes("pronun") || lower.includes("coda") || lower.includes("cluster") || lower.includes("th-") || lower.includes("th_") || lower.includes("vowel") || lower.includes("pro-")) {
    return "pronunciation";
  }
  if (lower.includes("speak") || lower.includes("fluenc") || lower.includes("conv") || lower.includes("listen") || lower.includes("prag")) {
    return "fluency";
  }
  if (lower.includes("vocab") || lower.includes("lexic") || lower.includes("read") || lower.includes("word")) {
    return "vocabulary";
  }
  return "grammar";
}

/**
 * Pure computation of CompetencyLifecycleState summaries across all observed
 * competencies, strictly separating unassisted first-attempt accuracy from
 * scaffolded / retry success per 05-LEARNER-MODEL-EDUCATIONAL-SPEC.md.
 */
export function computeCompetencyLifecycleStates(
  evidence: LearningEvidence[],
  nowMs: number = Date.now(),
): CompetencyLifecycleSummary[] {
  interface Accumulator {
    totalAttempts: number;
    successfulAttempts: number;
    firstAttemptCount: number;
    unassistedFirstSuccesses: number;
    hintsUsedTotal: number;
    latestHintsUsed: number;
    evidenceIds: string[];
    earliestSuccessAt: string | null;
    latestSuccessAt: string | null;
    lastObservedAt: string;
  }

  const byCompetency = new Map<string, Accumulator>();
  const chronological = evidence
    .slice()
    .sort((first, second) => first.observedAt.localeCompare(second.observedAt));

  for (const item of chronological) {
    const competencyIds = readCompetencyIds(item.payload, item.source);
    if (competencyIds.length === 0) continue;

    const payload = asRecord(item.payload);
    const correct = readCorrect(payload);
    const intelligibility =
      payload && typeof payload.intelligibilityScore === "number"
        ? payload.intelligibilityScore
        : null;
    const score = extractNumericScoreFromEvidence(item);
    const succeeded =
      correct !== null
        ? correct
        : intelligibility !== null
          ? intelligibility >= 0.72
          : score !== null
            ? score >= 70
            : null;

    if (succeeded === null) continue;

    const hintsUsed = readHintsUsed(payload);
    const { isFirstAttempt, firstAttemptCorrect } = readFirstAttemptStatus(payload);

    for (const competencyId of competencyIds) {
      const current: Accumulator = byCompetency.get(competencyId) ?? {
        totalAttempts: 0,
        successfulAttempts: 0,
        firstAttemptCount: 0,
        unassistedFirstSuccesses: 0,
        hintsUsedTotal: 0,
        latestHintsUsed: 0,
        evidenceIds: [],
        earliestSuccessAt: null,
        latestSuccessAt: null,
        lastObservedAt: item.observedAt,
      };

      current.totalAttempts += 1;
      if (succeeded) {
        current.successfulAttempts += 1;
        if (!current.earliestSuccessAt || item.observedAt < current.earliestSuccessAt) {
          current.earliestSuccessAt = item.observedAt;
        }
        if (!current.latestSuccessAt || item.observedAt > current.latestSuccessAt) {
          current.latestSuccessAt = item.observedAt;
        }
      }
      if (isFirstAttempt) {
        current.firstAttemptCount += 1;
        if ((firstAttemptCorrect ?? succeeded) && hintsUsed === 0) {
          current.unassistedFirstSuccesses += 1;
        }
      }
      current.hintsUsedTotal += hintsUsed;
      current.latestHintsUsed = hintsUsed;
      if (!current.evidenceIds.includes(item.id)) {
        current.evidenceIds.push(item.id);
      }
      if (item.observedAt >= current.lastObservedAt) {
        current.lastObservedAt = item.observedAt;
      }

      byCompetency.set(competencyId, current);
    }
  }

  const summaries: CompetencyLifecycleSummary[] = [];

  for (const [competencyId, acc] of byCompetency.entries()) {
    const scaffoldedAccuracy = acc.totalAttempts > 0 ? acc.successfulAttempts / acc.totalAttempts : 0;
    const firstAttemptAccuracy =
      acc.firstAttemptCount > 0
        ? acc.unassistedFirstSuccesses / acc.firstAttemptCount
        : Math.min(0.65, scaffoldedAccuracy * 0.8);

    const rawMastery = 0.65 * firstAttemptAccuracy + 0.35 * scaffoldedAccuracy;
    const cappedMastery =
      acc.unassistedFirstSuccesses < 2 || acc.hintsUsedTotal > acc.totalAttempts
        ? Math.min(0.74, rawMastery)
        : rawMastery;
    const masteryScore = Math.round(clamp(cappedMastery, 0, 1) * 100) / 100;

    const lastObservedMs = Date.parse(acc.lastObservedAt);
    const ageMs = Number.isFinite(lastObservedMs) ? Math.max(0, nowMs - lastObservedMs) : 0;
    const successSpanMs =
      acc.earliestSuccessAt && acc.latestSuccessAt
        ? Math.max(0, Date.parse(acc.latestSuccessAt) - Date.parse(acc.earliestSuccessAt))
        : 0;

    let state: CompetencyLifecycleState;
    if (acc.totalAttempts === 0) {
      state = "NOT_SEEN";
    } else if (
      ageMs > REVALIDATION_AGE_MS
      && (acc.unassistedFirstSuccesses >= 1 || scaffoldedAccuracy >= 0.7)
    ) {
      state = "NEEDS_REVALIDATION";
    } else if (
      acc.totalAttempts >= 4
      && acc.unassistedFirstSuccesses >= 3
      && firstAttemptAccuracy >= 0.85
      && acc.latestHintsUsed === 0
      && successSpanMs >= RETENTION_SPAN_MS
    ) {
      state = "RETAINED";
    } else if (
      acc.totalAttempts >= 3
      && acc.unassistedFirstSuccesses >= 2
      && firstAttemptAccuracy >= 0.8
      && acc.latestHintsUsed === 0
    ) {
      state = "MASTERED";
    } else if (acc.unassistedFirstSuccesses >= 1 && scaffoldedAccuracy >= 0.7) {
      state = "DEMONSTRATED";
    } else if (acc.totalAttempts >= 2 || acc.hintsUsedTotal > 0) {
      state = "PRACTICED";
    } else {
      state = "ENCOUNTERED";
    }

    summaries.push({
      competencyId,
      state,
      masteryScore,
      firstAttemptAccuracy: Math.round(clamp(firstAttemptAccuracy, 0, 1) * 100) / 100,
      scaffoldedAccuracy: Math.round(clamp(scaffoldedAccuracy, 0, 1) * 100) / 100,
      totalAttempts: acc.totalAttempts,
      firstAttemptCount: acc.firstAttemptCount,
      hintsUsedTotal: acc.hintsUsedTotal,
      evidenceIds: acc.evidenceIds,
      lastObservedAt: acc.lastObservedAt,
    });
  }

  return summaries.sort((first, second) => first.masteryScore - second.masteryScore);
}

function deriveCefrEstimate(evidence: LearningEvidence[]): {
  data: EnrichedCefrInsightData;
  confidence: number;
  summary: string;
  evidenceIds: string[];
} | null {
  const chronological = evidence
    .slice()
    .sort((first, second) => first.observedAt.localeCompare(second.observedAt));

  // Find placement or diagnostic assessment_result entries carrying an explicit CEFR level
  const placementAssessments = chronological.filter((item) => {
    if (item.type !== "assessment_result") return false;
    const payload = asRecord(item.payload);
    if (!payload) return false;
    return Boolean(
      parseCefrLevel(payload.estimatedLevel)
      ?? parseCefrLevel(payload.assessedCefrLevel)
      ?? parseCefrLevel(payload.recommendation),
    );
  });

  const latestPlacement = placementAssessments[placementAssessments.length - 1] ?? null;

  // Build 7-skill breakdown from placement breakdown + longitudinal evidence
  const skillTotals = new Map<SevenEnglishSkill, { sum: number; weight: number }>();
  const contributingIds: string[] = [];

  for (const placement of placementAssessments) {
    contributingIds.push(placement.id);
    const placementBreakdown = readPlacementSkillBreakdown(placement.payload);
    for (const [skill, score] of Object.entries(placementBreakdown) as Array<[SevenEnglishSkill, number]>) {
      const current = skillTotals.get(skill) ?? { sum: 0, weight: 0 };
      // Weight placement diagnostic scores strongly (weight 2) as calibrated baseline
      current.sum += score * 2;
      current.weight += 2;
      skillTotals.set(skill, current);
    }
  }

  const longitudinalScored: Array<{ item: LearningEvidence; score: number }> = [];
  for (const item of chronological) {
    if (placementAssessments.includes(item)) continue;
    const score = extractNumericScoreFromEvidence(item);
    if (score === null) continue;
    longitudinalScored.push({ item, score });

    const inferredSkills = inferSkillsFromEvidence(item);
    if (inferredSkills.length > 0) {
      contributingIds.push(item.id);
      const { isFirstAttempt } = readFirstAttemptStatus(item.payload);
      const weight = isFirstAttempt ? 1.2 : 0.8;
      for (const skill of inferredSkills) {
        const current = skillTotals.get(skill) ?? { sum: 0, weight: 0 };
        current.sum += score * weight;
        current.weight += weight;
        skillTotals.set(skill, current);
      }
    }
  }

  const skillBreakdown: Partial<Record<SevenEnglishSkill, number>> = {};
  for (const skill of SEVEN_ENGLISH_SKILLS) {
    const agg = skillTotals.get(skill);
    if (agg && agg.weight > 0) {
      skillBreakdown[skill] = Math.round(clamp(agg.sum / agg.weight, 0, 100));
    }
  }

  if (latestPlacement) {
    const payload = asRecord(latestPlacement.payload)!;
    const level =
      parseCefrLevel(payload.estimatedLevel)
      ?? parseCefrLevel(payload.assessedCefrLevel)
      ?? parseCefrLevel(payload.recommendation)!;

    const confidence = parseConfidenceNumber(
      payload.confidenceScore ?? payload.confidence ?? latestPlacement.provenance.confidence,
      0.75,
    );
    const overallScorePercent =
      typeof payload.overallScorePercent === "number"
        ? normalizeScoreTo100(payload.overallScorePercent)
        : typeof payload.overallScorePercentage === "number"
          ? normalizeScoreTo100(payload.overallScorePercentage)
          : typeof payload.overallIntelligibilityScore === "number"
            ? normalizeScoreTo100(payload.overallIntelligibilityScore)
            : typeof payload.score === "number"
              ? normalizeScoreTo100(payload.score)
              : undefined;
    const isProvisional = typeof payload.isProvisional === "boolean" ? payload.isProvisional : confidence < 0.7;
    const evidenceIds = uniqueStrings(contributingIds);
    const coveredSkillsCount = Object.keys(skillBreakdown).length;

    const data: EnrichedCefrInsightData = {
      kind: "cefr_estimate",
      level,
      confidence,
      ...(overallScorePercent !== undefined ? { overallScorePercent } : {}),
      isProvisional,
      ...(coveredSkillsCount > 0 ? { skillBreakdown } : {}),
      evidenceIds,
    };

    return {
      data,
      confidence,
      summary: coveredSkillsCount > 0
        ? `Estimated CEFR ${level} (${Math.round(confidence * 100)}% confidence) across ${coveredSkillsCount} evaluated English skills.`
        : `Estimated CEFR ${level} (${Math.round(confidence * 100)}% confidence) from diagnostic placement evidence.`,
      evidenceIds,
    };
  }

  // Fallback: longitudinal provisional CEFR only when >= 3 scored observations exist
  if (longitudinalScored.length >= 3) {
    const averageScore = Math.round(
      longitudinalScored.reduce((sum, entry) => sum + entry.score, 0) / longitudinalScored.length,
    );
    const level: CefrLevel = averageScore >= 85 ? "A2" : averageScore >= 55 ? "A1" : "PRE_A1";
    const confidence = clamp(0.45 + longitudinalScored.length * 0.04, 0.45, 0.68);
    const evidenceIds = uniqueStrings([
      ...contributingIds,
      ...longitudinalScored.map((entry) => entry.item.id),
    ]);

    const data: EnrichedCefrInsightData = {
      kind: "cefr_estimate",
      level,
      confidence,
      overallScorePercent: averageScore,
      isProvisional: true,
      ...(Object.keys(skillBreakdown).length > 0 ? { skillBreakdown } : {}),
      evidenceIds,
    };

    return {
      data,
      confidence,
      summary: `Provisional CEFR ${level} estimate inferred from ${longitudinalScored.length} longitudinal practice observations.`,
      evidenceIds,
    };
  }

  return null;
}

function goalTargetsFor(goal: string): Array<{ domain: TargetableDomain; target: string }> {
  const lower = goal.toLowerCase();
  if (lower.includes("pronun") || lower.includes("accent") || lower.includes("clear")) {
    return [{ domain: "pronunciation", target: `goal:${goal}:intelligibility-clarity` }];
  }
  if (lower.includes("travel") || lower.includes("daily") || lower.includes("convers") || lower.includes("speak")) {
    return [
      { domain: "fluency", target: `goal:${goal}:spoken-interaction` },
      { domain: "vocabulary", target: `goal:${goal}:functional-vocabulary` },
    ];
  }
  if (lower.includes("work") || lower.includes("career") || lower.includes("business") || lower.includes("interview")) {
    return [
      { domain: "fluency", target: `goal:${goal}:professional-communication` },
      { domain: "grammar", target: `goal:${goal}:structured-expression` },
    ];
  }
  if (lower.includes("exam") || lower.includes("academic") || lower.includes("school") || lower.includes("write")) {
    return [
      { domain: "grammar", target: `goal:${goal}:accuracy-control` },
      { domain: "vocabulary", target: `goal:${goal}:academic-lexicon` },
    ];
  }
  return [{ domain: "fluency", target: `goal:${goal}:communicative-practice` }];
}

function deriveLearningTargetsByDomain(
  evidence: LearningEvidence[],
  cefrEstimate: ReturnType<typeof deriveCefrEstimate>,
  competencyStates: CompetencyLifecycleSummary[],
): Array<{
  domain: TargetableDomain;
  data: EnrichedLearningTargetsInsightData;
  confidence: number;
  summary: string;
  evidenceIds: string[];
}> {
  const domainBuckets: Record<TargetableDomain, {
    targets: string[];
    evidenceIds: string[];
    priorityScore: number;
    competencies: CompetencyLifecycleSummary[];
  }> = {
    grammar: { targets: [], evidenceIds: [], priorityScore: 0, competencies: [] },
    vocabulary: { targets: [], evidenceIds: [], priorityScore: 0, competencies: [] },
    pronunciation: { targets: [], evidenceIds: [], priorityScore: 0, competencies: [] },
    fluency: { targets: [], evidenceIds: [], priorityScore: 0, competencies: [] },
  };

  const addTarget = (domain: TargetableDomain, target: string, ids: string[], weight: number): void => {
    const bucket = domainBuckets[domain];
    if (!bucket.targets.includes(target)) {
      bucket.targets.push(target);
    }
    for (const id of ids) {
      if (!bucket.evidenceIds.includes(id)) bucket.evidenceIds.push(id);
    }
    bucket.priorityScore = Math.max(bucket.priorityScore, weight);
  };

  // 1. Weakest skills from 7-skill CEFR / placement breakdown
  const skillBreakdown = cefrEstimate?.data.skillBreakdown;
  if (skillBreakdown && cefrEstimate) {
    const sortedSkills = (Object.entries(skillBreakdown) as Array<[SevenEnglishSkill, number]>)
      .sort((first, second) => first[1] - second[1]);

    for (const [skill, score] of sortedSkills) {
      if (score >= 80 && sortedSkills.length > 1) continue;
      const weight = score < 55 ? 0.9 : score < 75 ? 0.75 : 0.6;
      if (skill === "grammar" || skill === "writing") {
        addTarget("grammar", `${skill}-reinforcement`, cefrEstimate.evidenceIds, weight);
      } else if (skill === "vocabulary" || skill === "reading") {
        addTarget("vocabulary", `${skill}-active-recall`, cefrEstimate.evidenceIds, weight);
      } else if (skill === "phonetics") {
        addTarget("pronunciation", "phonetics-intelligibility-clarity", cefrEstimate.evidenceIds, weight);
      } else if (skill === "speaking" || skill === "listening") {
        addTarget("fluency", `${skill}-comprehension-fluency`, cefrEstimate.evidenceIds, weight);
      }
    }
  }

  // 2. Placement priorityReinforcements & es-DO L1 transfer patterns
  for (const item of evidence) {
    const payload = asRecord(item.payload);
    if (!payload) continue;

    if (Array.isArray(payload.priorityReinforcements)) {
      for (const reinforcement of payload.priorityReinforcements) {
        if (typeof reinforcement === "string" && reinforcement.trim().length > 0) {
          const domain = mapCompetencyToTargetDomain(reinforcement);
          addTarget(domain, reinforcement.trim(), [item.id], 0.85);
        }
      }
    }

    const patterns = readTransferPatternsFromPayload(payload);
    for (const pattern of patterns) {
      addTarget("pronunciation", `es-DO:${pattern}`, [item.id], 0.88);
    }
  }

  // 3. Struggling or unvalidated competencies from lifecycle states
  for (const comp of competencyStates) {
    const domain = mapCompetencyToTargetDomain(comp.competencyId);
    domainBuckets[domain].competencies.push(comp);
    if (
      comp.state === "ENCOUNTERED"
      || comp.state === "PRACTICED"
      || comp.state === "NEEDS_REVALIDATION"
      || comp.firstAttemptAccuracy < 0.7
    ) {
      const weight = comp.state === "NEEDS_REVALIDATION" ? 0.85 : comp.firstAttemptAccuracy < 0.5 ? 0.88 : 0.75;
      addTarget(domain, comp.competencyId, comp.evidenceIds, weight);
    }
  }

  // 4. Active learner goals from goal_update evidence
  const goalEvidence = evidence
    .filter((item) => item.type === "goal_update" && readGoals(item.payload).length > 0)
    .sort((first, second) => second.observedAt.localeCompare(first.observedAt));

  for (const item of goalEvidence.slice(0, 3)) {
    for (const goal of readGoals(item.payload)) {
      for (const mapped of goalTargetsFor(goal)) {
        addTarget(mapped.domain, mapped.target, [item.id], 0.7);
      }
    }
  }

  const results: Array<{
    domain: TargetableDomain;
    data: EnrichedLearningTargetsInsightData;
    confidence: number;
    summary: string;
    evidenceIds: string[];
  }> = [];

  for (const domain of ["pronunciation", "grammar", "vocabulary", "fluency"] as const) {
    const bucket = domainBuckets[domain];
    if (bucket.targets.length === 0 || bucket.evidenceIds.length === 0) continue;

    const topTargets = bucket.targets.slice(0, 5);
    const priority: "high" | "medium" | "low" =
      bucket.priorityScore >= 0.85 ? "high" : bucket.priorityScore >= 0.7 ? "medium" : "low";
    const confidence = Math.round(clamp(bucket.priorityScore || 0.7, 0.55, 0.92) * 100) / 100;

    const data: EnrichedLearningTargetsInsightData = {
      kind: "learning_targets",
      domain,
      targets: topTargets,
      priority,
      ...(skillBreakdown ? { skillBreakdown } : {}),
      ...(bucket.competencies.length > 0 ? { competencyStates: bucket.competencies.slice(0, 10) } : {}),
    };

    results.push({
      domain,
      data,
      confidence,
      summary: `Prioritized ${domain} focus targets (${priority} priority): ${topTargets.slice(0, 3).join(", ")}.`,
      evidenceIds: uniqueStrings(bucket.evidenceIds),
    });
  }

  return results;
}

function scoredEvidence(evidence: LearningEvidence[]): LearningEvidence[] {
  return evidence
    .filter((item) => item.source.product === "learn" && item.source.activityId && readCorrect(item.payload) !== null)
    .sort((first, second) => first.observedAt.localeCompare(second.observedAt));
}

function attemptsByActivity(evidence: LearningEvidence[]): Map<string, LearningEvidence[]> {
  const grouped = new Map<string, LearningEvidence[]>();
  for (const item of scoredEvidence(evidence)) {
    const activityId = item.source.activityId!;
    const current = grouped.get(activityId) ?? [];
    current.push(item);
    grouped.set(activityId, current);
  }
  return grouped;
}

function recommendationId(learnerId: string, organizationId?: string): string {
  return deterministicObservationId(learnerId, organizationId, "next_step", "primary");
}

function goalInsightId(learnerId: string, organizationId?: string): string {
  return deterministicObservationId(learnerId, organizationId, "goals", "active");
}

function cefrInsightId(learnerId: string, organizationId?: string): string {
  return deterministicObservationId(learnerId, organizationId, "cefr_estimate", "profile");
}

function learningTargetsInsightId(
  learnerId: string,
  organizationId: string | undefined,
  domain: TargetableDomain,
): string {
  return deterministicObservationId(learnerId, organizationId, "learning_targets", domain);
}

function buildRecommendation(evidence: LearningEvidence[]): {
  action: LearnerRecommendationAction;
  evidence: LearningEvidence[];
  confidence: number;
  summary: string;
} | null {
  const grouped = attemptsByActivity(evidence);

  // Highest priority: repeated current difficulty. One failure is never enough.
  for (const [activityId, attempts] of grouped) {
    const trailingFailures: LearningEvidence[] = [];
    for (let index = attempts.length - 1; index >= 0; index -= 1) {
      const attempt = attempts[index];
      if (!attempt || readCorrect(attempt.payload) !== false) break;
      trailingFailures.unshift(attempt);
    }
    if (trailingFailures.length < 2) continue;

    const latest = trailingFailures[trailingFailures.length - 1]!;
    const competencyIds = uniqueStrings(trailingFailures.flatMap((item) => readCompetencyIds(item.payload, item.source)));
    const outcome = competencyIds.length ? "targeted_practice" : "reinforce";
    const label = competencyIds.length
      ? `Practice ${competencyIds.slice(0, 2).join(" and ")}`
      : "Revisit this activity";
    return {
      action: {
        outcome,
        label,
        reason: "Recent attempts show this skill would benefit from another supported practice pass before increasing difficulty.",
        ...(latest.source.courseId ? { courseId: latest.source.courseId } : {}),
        ...(latest.source.lessonId ? { lessonId: latest.source.lessonId } : {}),
        activityId,
        ...(competencyIds.length ? { competencyIds } : {}),
      },
      evidence: trailingFailures,
      confidence: Math.min(0.88, 0.62 + trailingFailures.length * 0.06),
      summary: `Repeated recent difficulty suggests reinforcing ${competencyIds[0] ?? activityId} before increasing difficulty.`,
    };
  }

  // Second priority: a successful retry. Acknowledge recovery without calling it mastery.
  for (const [activityId, attempts] of grouped) {
    if (attempts.length < 2) continue;
    const latest = attempts[attempts.length - 1]!;
    const earlier = attempts.slice(0, -1);
    if (readCorrect(latest.payload) !== true || !earlier.some((item) => readCorrect(item.payload) === false)) continue;

    const competencyIds = readCompetencyIds(latest.payload, latest.source);
    return {
      action: {
        outcome: "continue",
        label: "Continue to the next learning step",
        reason: "You corrected an earlier difficulty. Continue while keeping this skill active in review.",
        ...(latest.source.courseId ? { courseId: latest.source.courseId } : {}),
        ...(latest.source.lessonId ? { lessonId: latest.source.lessonId } : {}),
        activityId,
        ...(competencyIds.length ? { competencyIds } : {}),
      },
      evidence: attempts.slice(-3),
      confidence: 0.72,
      summary: `A successful retry on ${activityId} supports continuing while retaining light review.`,
    };
  }

  // Normal continuation requires at least two recent successful scored observations.
  const recent = scoredEvidence(evidence).slice(-3);
  const recentSuccesses = recent.filter((item) => readCorrect(item.payload) === true);
  if (recentSuccesses.length >= 2) {
    const latest = recentSuccesses[recentSuccesses.length - 1]!;
    const competencyIds = uniqueStrings(recentSuccesses.flatMap((item) => readCompetencyIds(item.payload, item.source)));
    return {
      action: {
        outcome: "continue",
        label: "Keep moving forward",
        reason: "Recent activity results are consistently successful, so the next available lesson is an appropriate next step.",
        ...(latest.source.courseId ? { courseId: latest.source.courseId } : {}),
        ...(latest.source.lessonId ? { lessonId: latest.source.lessonId } : {}),
        ...(latest.source.activityId ? { activityId: latest.source.activityId } : {}),
        ...(competencyIds.length ? { competencyIds } : {}),
      },
      evidence: recentSuccesses,
      confidence: 0.68,
      summary: "Recent successful activity results support normal curriculum continuation without making a mastery claim.",
    };
  }

  // Placement diagnostic next-step recommendation when a calibrated placement assessment exists
  const latestPlacement = evidence
    .filter((item) => {
      if (item.type !== "assessment_result") return false;
      const payload = asRecord(item.payload);
      return Boolean(
        payload
        && (parseCefrLevel(payload.estimatedLevel)
          ?? parseCefrLevel(payload.assessedCefrLevel)
          ?? parseCefrLevel(payload.recommendation)),
      );
    })
    .sort((first, second) => second.observedAt.localeCompare(first.observedAt))[0];

  if (latestPlacement) {
    const payload = asRecord(latestPlacement.payload)!;
    const level =
      parseCefrLevel(payload.estimatedLevel)
      ?? parseCefrLevel(payload.assessedCefrLevel)
      ?? parseCefrLevel(payload.recommendation)!;
    const breakdown = readPlacementSkillBreakdown(payload);
    const weakest = (Object.entries(breakdown) as Array<[SevenEnglishSkill, number]>)
      .sort((first, second) => first[1] - second[1])[0];
    const priorityReinforcements = Array.isArray(payload.priorityReinforcements)
      ? payload.priorityReinforcements.filter((entry): entry is string => typeof entry === "string")
      : [];

    const label = weakest
      ? `Start ${level} path with ${weakest[0]} focus`
      : `Begin your ${level} learning path`;
    const reason = weakest
      ? `Placement calibrated your starting level at ${level} with ${weakest[0]} (${weakest[1]}%) as your highest-leverage growth focus.`
      : `Placement calibrated your starting level at ${level}. Complete your first guided lesson to confirm your baseline.`;

    return {
      action: {
        outcome: weakest && weakest[1] < 65 ? "targeted_practice" : "continue",
        label,
        reason,
        ...(latestPlacement.source.courseId ? { courseId: latestPlacement.source.courseId } : {}),
        ...(latestPlacement.source.lessonId ? { lessonId: latestPlacement.source.lessonId } : {}),
        ...(latestPlacement.source.activityId ? { activityId: latestPlacement.source.activityId } : {}),
        ...(priorityReinforcements.length > 0 ? { competencyIds: priorityReinforcements.slice(0, 3) } : {}),
      },
      evidence: [latestPlacement],
      confidence: parseConfidenceNumber(payload.confidenceScore ?? payload.confidence, 0.78),
      summary: reason,
    };
  }

  return null;
}

/**
 * Deterministic Lurexa Mind learning intelligence service.
 *
 * Produces evidence-backed, idempotently keyed CandidateDerivedObservations
 * covering CEFR proficiency estimates (with 7-skill breakdowns), prioritized
 * learning targets & competency lifecycle states, active learner goals, and
 * conservative next-step recommendations.
 */
export class ConservativeLearningIntelligenceService {
  /**
   * v1 Mind entrypoint. Its input is intentionally an authorized Core-owned
   * projection; this service neither reads Firestore nor persists anything.
   */
  async interpretAuthorizedEvidence(request: MindInterpretationRequestV1): Promise<MindInterpretationResultV1> {
    if (request.contractVersion !== MIND_INTERPRETATION_CONTRACT_VERSION) {
      throw new Error("Unsupported Mind interpretation contract version.");
    }
    if (request.purpose !== "mind_learning_interpretation") {
      throw new Error("Mind interpretation requires the approved Core purpose.");
    }
    if (request.input.evidence.some((entry) => entry.learnerId !== request.input.learnerId)) {
      throw new Error("Authorized Mind evidence must belong to the requested learner.");
    }
    if (request.input.organizationId && request.input.evidence.some((entry) => entry.organizationId !== request.input.organizationId)) {
      throw new Error("Authorized Mind evidence must remain within the organization boundary.");
    }
    if (!request.input.organizationId && request.input.evidence.some((entry) => entry.organizationId)) {
      throw new Error("Organization-scoped evidence requires an explicit organization boundary.");
    }
    if (request.input.context?.learnerId !== undefined && request.input.context.learnerId !== request.input.learnerId) {
      throw new Error("Authorized Mind context must belong to the requested learner.");
    }
    if (request.input.context?.organizationId !== undefined && request.input.context.organizationId !== request.input.organizationId) {
      throw new Error("Authorized Mind context must remain within the organization boundary.");
    }

    const requestedTypes = new Set(request.interpretationTypes);
    const requestedDomains: LearnerDomain[] = [];
    if (requestedTypes.has("recommendation")) {
      requestedDomains.push("recommendation");
    }
    if (requestedTypes.has("candidate_observation")) {
      requestedDomains.push("proficiency", "goal", "grammar", "vocabulary", "pronunciation", "fluency");
    }

    if (requestedDomains.length === 0) {
      return {
        contractVersion: MIND_INTERPRETATION_CONTRACT_VERSION,
        interpretationId: request.requestId,
        learnerId: request.input.learnerId,
        generatedAt: new Date().toISOString(),
        purpose: request.purpose,
        outputs: [],
        limitations: ["No evidence-supported interpretation is available for the requested type."],
        modelPolicyVersion: request.modelPolicyVersion,
      };
    }

    const legacy = await this.interpretLearnerEvidence({
      learnerId: request.input.learnerId,
      ...(request.input.organizationId ? { organizationId: request.input.organizationId } : {}),
      evidence: request.input.evidence,
      currentContext: request.input.context,
      requestedDomains,
    });

    const outputs: CandidateDerivedObservation[] = legacy.insights
      .filter((insight) => {
        const obsType = insight.domain === "recommendation" ? "recommendation" : "candidate_observation";
        return requestedTypes.has(obsType) && insight.basedOnEvidenceIds.length > 0;
      })
      .map((insight): CandidateDerivedObservation => {
        const obsType = insight.domain === "recommendation" ? "recommendation" : "candidate_observation";
        const isRecommendation = obsType === "recommendation";
        return {
          contractVersion: "1",
          observationId: insight.id,
          learnerId: insight.learnerId,
          ...(insight.organizationId ? { organizationId: insight.organizationId } : {}),
          type: obsType,
          status: "candidate",
          domain: insight.domain,
          summary: insight.summary,
          confidence: insight.confidence,
          basedOnEvidenceIds: uniqueStrings(insight.basedOnEvidenceIds),
          ...(insight.data ? { data: insight.data } : {}),
          generatedAt: insight.generatedAt,
          effectiveAt: insight.generatedAt,
          ...(insight.validity?.expiresAt ? { expiresAt: insight.validity.expiresAt } : {}),
          generatedBy: {
            capability: mindCapability,
            modelPolicyVersion: request.modelPolicyVersion,
            ruleVersion: interpretationVersion,
          },
          limitations: [
            isRecommendation
              ? "This deterministic recommendation is revisable guidance, not a mastery or proficiency determination."
              : "This derived learner-model observation is revisable as new authorized evidence is recorded.",
          ],
          scope: {
            purposes: ["learn_adaptive_practice", "coach_session_adaptation"],
            products: ["learn", "coach"],
          },
          reviewStatus: "automated_approved",
          provenance: { method: "deterministic_rule" },
        };
      });

    return {
      contractVersion: MIND_INTERPRETATION_CONTRACT_VERSION,
      interpretationId: request.requestId,
      learnerId: request.input.learnerId,
      generatedAt: new Date().toISOString(),
      purpose: request.purpose,
      outputs,
      limitations: outputs.length
        ? []
        : ["No evidence-supported interpretation is available for the requested type."],
      modelPolicyVersion: request.modelPolicyVersion,
    };
  }

  async interpretLearnerEvidence(
    request: LearnerInterpretationRequest,
  ): Promise<LearnerInterpretationResult> {
    const insights: LearnerInsight[] = [];
    const requestedDomains = new Set(request.requestedDomains ?? []);
    const includeAllDomains = requestedDomains.size === 0;
    const now = new Date().toISOString();

    const cefrEstimate =
      includeAllDomains
      || requestedDomains.has("proficiency")
      || requestedDomains.has("grammar")
      || requestedDomains.has("vocabulary")
      || requestedDomains.has("pronunciation")
      || requestedDomains.has("fluency")
        ? deriveCefrEstimate(request.evidence)
        : null;

    if ((includeAllDomains || requestedDomains.has("proficiency")) && cefrEstimate) {
      insights.push({
        id: cefrInsightId(request.learnerId, request.organizationId),
        learnerId: request.learnerId,
        ...(request.organizationId ? { organizationId: request.organizationId } : {}),
        domain: "proficiency",
        summary: cefrEstimate.summary,
        confidence: cefrEstimate.confidence,
        basedOnEvidenceIds: cefrEstimate.evidenceIds,
        data: cefrEstimate.data,
        generatedAt: now,
      });
    }

    if (includeAllDomains || requestedDomains.has("goal")) {
      const goalEvidence = request.evidence
        .filter((item) => item.type === "goal_update" && readGoals(item.payload).length > 0)
        .sort((first, second) => second.observedAt.localeCompare(first.observedAt));

      if (goalEvidence.length > 0) {
        const goals = uniqueStrings(goalEvidence.flatMap((item) => readGoals(item.payload)));
        const evidenceIds = uniqueStrings(goalEvidence.map((item) => item.id));
        if (goals.length > 0) {
          insights.push({
            id: goalInsightId(request.learnerId, request.organizationId),
            learnerId: request.learnerId,
            ...(request.organizationId ? { organizationId: request.organizationId } : {}),
            domain: "goal",
            summary: `Learner-declared goals: ${goals.map((g) => g.replace(/_/g, " ")).join(", ")}.`,
            confidence: 1,
            basedOnEvidenceIds: evidenceIds,
            data: {
              kind: "goals",
              goals,
            },
            generatedAt: now,
          });
        }
      }
    }

    const wantsTargets =
      includeAllDomains
      || requestedDomains.has("grammar")
      || requestedDomains.has("vocabulary")
      || requestedDomains.has("pronunciation")
      || requestedDomains.has("fluency");

    if (wantsTargets) {
      const competencyStates = computeCompetencyLifecycleStates(request.evidence);
      const targetInsights = deriveLearningTargetsByDomain(request.evidence, cefrEstimate, competencyStates);

      for (const targetInsight of targetInsights) {
        if (!includeAllDomains && !requestedDomains.has(targetInsight.domain)) continue;
        insights.push({
          id: learningTargetsInsightId(request.learnerId, request.organizationId, targetInsight.domain),
          learnerId: request.learnerId,
          ...(request.organizationId ? { organizationId: request.organizationId } : {}),
          domain: targetInsight.domain,
          summary: targetInsight.summary,
          confidence: targetInsight.confidence,
          basedOnEvidenceIds: targetInsight.evidenceIds,
          data: targetInsight.data,
          generatedAt: now,
        });
      }
    }

    if (includeAllDomains || requestedDomains.has("recommendation")) {
      const recommendation = buildRecommendation(request.evidence);
      if (recommendation) {
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        insights.push({
          id: recommendationId(request.learnerId, request.organizationId),
          learnerId: request.learnerId,
          ...(request.organizationId ? { organizationId: request.organizationId } : {}),
          domain: "recommendation",
          summary: recommendation.summary,
          confidence: recommendation.confidence,
          basedOnEvidenceIds: uniqueStrings(recommendation.evidence.map((item) => item.id)),
          data: {
            kind: "recommendation",
            actions: [recommendation.action.label],
            recommendations: [recommendation.action],
            interpretationVersion,
          },
          generatedAt: now,
          validity: { expiresAt },
        });
      }
    }

    return {
      learnerId: request.learnerId,
      insights,
      evidenceIds: request.evidence.map((item) => item.id),
      generatedAt: now,
    };
  }
}
