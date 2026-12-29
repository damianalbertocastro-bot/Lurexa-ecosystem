import type {
  MindSuggestion,
  MindSuggestionCalibrationRecord,
  MindSuggestionSourceType,
  TeacherInterventionBrief,
  TeacherInterventionResponse,
} from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import {
  filterActiveHumanTeacherOverrides,
  getActiveHumanTeacherOverrides,
  pinHumanTeacherOverride,
  verifyAuthoritativeTeacherOrgAccess,
} from "./teacher-intervention.server";

const MIND_SUGGESTIONS_COLLECTION = "mind-suggestions";
const CALIBRATION_COLLECTION = "mind_suggestion_calibration";
const MAX_SYNTHESIZED_BUBBLES = 3;

export class ThinkingBubbleAuthorizationError extends Error {
  readonly statusCode = 403;
  constructor(message = "Teacher, educator, or admin organization membership is required.") {
    super(message);
    this.name = "ThinkingBubbleAuthorizationError";
  }
}

export class ThinkingBubbleValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "ThinkingBubbleValidationError";
  }
}

export class ThinkingBubbleNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message = "Mind suggestion not found.") {
    super(message);
    this.name = "ThinkingBubbleNotFoundError";
  }
}

function sanitizeText(value: string, maxLength: number): string {
  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function sanitizeIdSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface SpokenEvidenceSignal {
  id: string;
  lessonId?: string;
  activityId?: string;
  durationMs?: number;
  competencyIds?: string[];
  observedAt?: string;
  detectedPatterns?: string[];
}

export interface LearnerProfileSignal {
  cefrLevel?: string;
  l1SourceLanguage?: string;
  identifiedDominicanTransfers?: string[];
  linguisticTransferPatterns?: Array<{
    phonemeOrPattern: string;
    domain?: string;
    intelligibilityScore?: number;
    frequency?: number;
  }>;
  weakSkills?: Array<{ skill: string; score: number }>;
  recentHomeworkMistakes?: Array<{
    id?: string;
    competencyId?: string;
    summary: string;
    skill?: string;
  }>;
}

export interface ThinkingBubbleEvidenceInput {
  learnerId: string;
  organizationId: string;
  courseId?: string;
  spokenEvidence?: SpokenEvidenceSignal[];
  interventions?: TeacherInterventionBrief[];
  learnerProfile?: LearnerProfileSignal | null;
  calibrationHistory?: MindSuggestionCalibrationRecord[];
  now?: string;
}

interface TransferTemplate {
  patternKey: string;
  title: string;
  targetSkill: string;
  diagnosticSummary: string;
  suggestedTeacherNote: string;
  suggestedActionLabel: string;
}

const DOMINICAN_TRANSFER_TEMPLATES: Record<string, TransferTemplate> = {
  s_cluster_epenthesis: {
    patternKey: "s_cluster_epenthesis",
    title: "Initial /s/-Cluster Onset Support",
    targetSkill: "phonetics",
    diagnosticSummary:
      "Spoken evidence shows recurring prosthetic /e/ insertion before initial /sp-/, /st-/, and /sk-/ clusters (common Dominican Spanish L1 transfer).",
    suggestedTeacherNote:
      "Focus on smooth voiceless /s/ airflow before /p, t, k/ (e.g., 'speak', 'start', 'schedule') for clarity—prioritize intelligibility over accent erasure.",
    suggestedActionLabel: "Pin /s/-cluster onset practice",
  },
  coda_weakening: {
    patternKey: "coda_weakening",
    title: "Final Consonant Intelligibility Check",
    targetSkill: "phonetics",
    diagnosticSummary:
      "Spoken evidence indicates weakening or deletion of word-final /s/, /t/, and /d/, which can blur plurals and past-tense meaning.",
    suggestedTeacherNote:
      "Cue the learner to hold syllable-final /s/, /t/, and /d/ gently in connected speech so plurals and past-tense verbs stay clearly intelligible.",
    suggestedActionLabel: "Pin final consonant clarity focus",
  },
  interdental_stopping: {
    patternKey: "interdental_stopping",
    title: "Interdental Fricative Clarity (/θ/ & /ð/)",
    targetSkill: "phonetics",
    diagnosticSummary:
      "Recent speaking evidence shows dental stop substitution for /θ/ and /ð/ in high-frequency words ('think', 'this', 'three').",
    suggestedTeacherNote:
      "Practice light tongue-tip airflow on high-frequency 'th' contrasts ('think/this') during roleplay while keeping the learner's natural speaking voice.",
    suggestedActionLabel: "Pin /θ/ & /ð/ intelligibility drill",
  },
  liquid_neutralization: {
    patternKey: "liquid_neutralization",
    title: "/l/ vs /r/ Contrast Coaching",
    targetSkill: "phonetics",
    diagnosticSummary:
      "Spoken observations show occasional neutralization between /l/ and /r/ in syllable-final and cluster positions.",
    suggestedTeacherNote:
      "Highlight clear /l/ vs /r/ contrasts in workplace and everyday minimal pairs during the next guided speaking turns.",
    suggestedActionLabel: "Pin /l/ vs /r/ contrast focus",
  },
  vowel_duration_gap: {
    patternKey: "vowel_duration_gap",
    title: "Tense vs. Lax Vowel Contrast (/iː/ vs /ɪ/)",
    targetSkill: "phonetics",
    diagnosticSummary:
      "Acoustic evidence suggests neutral vowel duration between tense /iː/ ('leave') and lax /ɪ/ ('live').",
    suggestedTeacherNote:
      "Model short meaningful contrasts like 'live/leave' and 'ship/sheep' in context so listener comprehension stays effortless.",
    suggestedActionLabel: "Pin /iː/ vs /ɪ/ vowel clarity",
  },
  third_person_inflection: {
    patternKey: "third_person_inflection",
    title: "3rd-Person Singular -s Articulation",
    targetSkill: "grammar",
    diagnosticSummary:
      "Evidence shows omitted 3rd-person singular '-s' markers in spoken and written present-tense narration.",
    suggestedTeacherNote:
      "Prompt the learner to keep final '-s' audible on 3rd-person verbs ('she works', 'he speaks') through quick communicative recasts.",
    suggestedActionLabel: "Pin 3rd-person -s reminder",
  },
};

function matchTransferTemplate(rawPattern: string): TransferTemplate | null {
  const normalized = rawPattern.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (DOMINICAN_TRANSFER_TEMPLATES[normalized]) {
    return DOMINICAN_TRANSFER_TEMPLATES[normalized];
  }
  if (normalized.includes("cluster") || normalized.includes("epenthesis") || normalized.includes("s_cluster")) {
    return DOMINICAN_TRANSFER_TEMPLATES.s_cluster_epenthesis!;
  }
  if (normalized.includes("coda") || normalized.includes("final_consonant") || normalized.includes("final_s")) {
    return DOMINICAN_TRANSFER_TEMPLATES.coda_weakening!;
  }
  if (normalized.includes("interdental") || normalized.includes("th_stop") || normalized.includes("dental")) {
    return DOMINICAN_TRANSFER_TEMPLATES.interdental_stopping!;
  }
  if (normalized.includes("liquid") || normalized.includes("l_r")) {
    return DOMINICAN_TRANSFER_TEMPLATES.liquid_neutralization!;
  }
  if (normalized.includes("vowel") || normalized.includes("duration")) {
    return DOMINICAN_TRANSFER_TEMPLATES.vowel_duration_gap!;
  }
  if (normalized.includes("third_person") || normalized.includes("inflection")) {
    return DOMINICAN_TRANSFER_TEMPLATES.third_person_inflection!;
  }
  return null;
}

function buildDeterministicSuggestionId(
  organizationId: string,
  learnerId: string,
  sourceType: MindSuggestionSourceType,
  slug: string,
): string {
  return `msug_${sanitizeIdSegment(organizationId)}_${sanitizeIdSegment(learnerId)}_${sourceType}_${sanitizeIdSegment(slug)}`;
}

export const CEFR_WEAK_SKILL_THRESHOLDS: Record<string, number> = {
  PRE_A1: 60,
  A1: 65,
  A2: 70,
  B1: 75,
  B2: 80,
  C1: 85,
  C2: 88,
};

export function getCefrWeakSkillThreshold(cefrLevel?: string): number {
  const normalized = (cefrLevel ?? "").trim().toUpperCase();
  return CEFR_WEAK_SKILL_THRESHOLDS[normalized] ?? 75;
}

function inferSkillFromCompetencyOrPayload(
  competencyIds: string[],
  payload: Record<string, unknown>,
): string {
  if (typeof payload.skill === "string" && payload.skill.trim()) {
    return payload.skill.trim().toLowerCase();
  }
  const primaryComp = (competencyIds[0] ?? "").toUpperCase();
  if (primaryComp.includes(".LISTEN")) return "listening";
  if (primaryComp.includes(".SPEAK") || primaryComp.includes(".CONV")) return "speaking";
  if (primaryComp.includes(".READ")) return "reading";
  if (primaryComp.includes(".WRITE")) return "writing";
  if (primaryComp.includes(".VOCAB")) return "vocabulary";
  if (primaryComp.includes(".PHON")) return "phonetics";
  if (primaryComp.includes(".GRAM")) return "grammar";
  return "grammar";
}

export interface CoreEvidenceRecordLike {
  id: string;
  organizationId?: string;
  type?: string;
  observedAt?: string;
  source?: { activityId?: string; lessonId?: string };
  payload?: Record<string, unknown>;
}

/**
 * Pure extractor surfacing recent failed/incorrect Core `learning-evidence`
 * rows as teacher-facing homework mistake signals for Thinking Bubbles.
 */
export function extractRecentHomeworkMistakesFromEvidence(
  records: CoreEvidenceRecordLike[],
  organizationId: string,
): NonNullable<LearnerProfileSignal["recentHomeworkMistakes"]> {
  return records
    .filter((record) => {
      if (record.organizationId && record.organizationId !== organizationId) return false;
      if (record.type !== "activity_result" && record.type !== "assessment_result") return false;
      const payload = record.payload;
      if (!payload) return false;
      return payload.correct === false || payload.passed === false;
    })
    .sort((a, b) => {
      const timeDiff = (b.observedAt ?? "").localeCompare(a.observedAt ?? "");
      if (timeDiff !== 0) return timeDiff;
      const aFirst = a.payload?.firstAttempt === true ? 1 : 0;
      const bFirst = b.payload?.firstAttempt === true ? 1 : 0;
      return bFirst - aFirst;
    })
    .slice(0, 5)
    .map((record) => {
      const payload = record.payload ?? {};
      const competencyIds = Array.isArray(payload.competencyIds)
        ? payload.competencyIds.filter((value): value is string => typeof value === "string")
        : [];
      const skill = inferSkillFromCompetencyOrPayload(competencyIds, payload);
      const activityLabel = record.source?.activityId || record.source?.lessonId || skill;
      const attemptLabel = payload.firstAttempt === true ? "first-attempt miss" : "retry miss";
      return {
        id: record.id,
        ...(competencyIds[0] ? { competencyId: competencyIds[0] } : {}),
        skill,
        summary: `Recent ${attemptLabel} on ${activityLabel}${competencyIds[0] ? ` (${competencyIds[0]})` : ""}.`,
      };
    });
}

type CalibrationTally = {
  acceptOrEditCount: number;
  dismissCount: number;
};

function buildCalibrationTallies(
  history: MindSuggestionCalibrationRecord[] | undefined,
): Map<string, CalibrationTally> {
  const tallies = new Map<string, CalibrationTally>();
  for (const record of history ?? []) {
    const key = record.l1TransferPattern
      ? `pattern:${record.l1TransferPattern.trim().toLowerCase()}`
      : record.targetSkill
        ? `skill:${record.targetSkill.trim().toLowerCase()}`
        : null;
    if (!key) continue;
    const current = tallies.get(key) ?? { acceptOrEditCount: 0, dismissCount: 0 };
    if (record.action === "dismiss") current.dismissCount += 1;
    else current.acceptOrEditCount += 1;
    tallies.set(key, current);
  }
  return tallies;
}

function getCalibrationTallyForBubble(
  tallies: Map<string, CalibrationTally>,
  bubble: Pick<MindSuggestion, "l1TransferPattern" | "targetSkill">,
): CalibrationTally | null {
  if (bubble.l1TransferPattern) {
    const byPattern = tallies.get(`pattern:${bubble.l1TransferPattern.trim().toLowerCase()}`);
    if (byPattern) return byPattern;
  }
  if (bubble.targetSkill) {
    return tallies.get(`skill:${bubble.targetSkill.trim().toLowerCase()}`) ?? null;
  }
  return null;
}

function adjustConfidence(
  base: MindSuggestion["confidence"],
  tally: CalibrationTally | null,
): MindSuggestion["confidence"] {
  if (!tally) return base;
  const rank: Record<MindSuggestion["confidence"], number> = { low: 0, medium: 1, high: 2 };
  const fromRank: MindSuggestion["confidence"][] = ["low", "medium", "high"];
  let next = rank[base];
  if (tally.acceptOrEditCount >= 1 && tally.dismissCount === 0) {
    next = Math.min(2, next + 1);
  } else if (tally.dismissCount === 1 && tally.acceptOrEditCount === 0) {
    next = Math.max(0, next - 1);
  }
  return fromRank[next] ?? base;
}

/**
 * Pure, deterministic synthesizer turning grounded Core learner evidence
 * (`spoken-evidence`, `learning-evidence`, `teacher-interventions`,
 * `learner-profiles`, and `mind_suggestion_calibration` history) into up to
 * 3 Teacher-Only Thinking Bubbles.
 */
export function synthesizeThinkingBubblesFromEvidence(
  input: ThinkingBubbleEvidenceInput,
): MindSuggestion[] {
  const now = input.now ?? new Date().toISOString();
  const bubbles: MindSuggestion[] = [];
  const usedIds = new Set<string>();
  const calibrationTallies = buildCalibrationTallies(input.calibrationHistory);

  const isSuppressedByCalibration = (
    candidate: Pick<MindSuggestion, "l1TransferPattern" | "targetSkill">,
  ): boolean => {
    const tally = getCalibrationTallyForBubble(calibrationTallies, candidate);
    return Boolean(tally && tally.dismissCount >= 2 && tally.dismissCount > tally.acceptOrEditCount);
  };

  const pushBubble = (bubble: MindSuggestion): boolean => {
    if (bubbles.length >= MAX_SYNTHESIZED_BUBBLES) return false;
    if (usedIds.has(bubble.id)) return false;
    if (isSuppressedByCalibration(bubble)) return false;
    const tally = getCalibrationTallyForBubble(calibrationTallies, bubble);
    usedIds.add(bubble.id);
    bubbles.push({
      ...bubble,
      confidence: adjustConfidence(bubble.confidence, tally),
      visibility: "teacher_only",
      status: "pending",
    });
    return true;
  };

  const spokenEvidence = [...(input.spokenEvidence ?? [])].sort((a, b) =>
    (b.observedAt ?? "").localeCompare(a.observedAt ?? ""),
  );
  const profile = input.learnerProfile ?? null;

  // 1. Spoken Evidence + Dominican Spanish L1 Transfer pattern signal
  const transferPatternsFromProfile = (profile?.linguisticTransferPatterns ?? [])
    .slice()
    .sort((a, b) => {
      const scoreDiff = (a.intelligibilityScore ?? 1) - (b.intelligibilityScore ?? 1);
      if (scoreDiff !== 0) return scoreDiff;
      return (b.frequency ?? 0) - (a.frequency ?? 0);
    });

  const rawTransferCandidates: string[] = [
    ...transferPatternsFromProfile.map((item) => item.phonemeOrPattern),
    ...(profile?.identifiedDominicanTransfers ?? []),
    ...spokenEvidence.flatMap((record) => record.detectedPatterns ?? []),
  ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);

  let pushedTransfer = false;
  for (const rawCandidate of rawTransferCandidates) {
    const template = matchTransferTemplate(rawCandidate);
    const primaryTransferStats = transferPatternsFromProfile.find(
      (item) => item.phonemeOrPattern === rawCandidate,
    ) ?? transferPatternsFromProfile[0];
    const latestSpoken = spokenEvidence[0];
    const confidence: MindSuggestion["confidence"] =
      spokenEvidence.length >= 2 || (primaryTransferStats?.frequency ?? 0) >= 3
        ? "high"
        : spokenEvidence.length >= 1 || primaryTransferStats
          ? "medium"
          : "low";

    if (template) {
      pushedTransfer = pushBubble({
        id: buildDeterministicSuggestionId(
          input.organizationId,
          input.learnerId,
          "spoken_evidence",
          template.patternKey,
        ),
        learnerId: input.learnerId,
        organizationId: input.organizationId,
        ...(input.courseId ? { courseId: input.courseId } : {}),
        sourceType: "spoken_evidence",
        ...(latestSpoken?.id ? { sourceRecordId: latestSpoken.id } : {}),
        title: template.title,
        diagnosticSummary: template.diagnosticSummary,
        suggestedTeacherNote: template.suggestedTeacherNote,
        suggestedActionLabel: template.suggestedActionLabel,
        targetSkill: template.targetSkill,
        l1TransferPattern: template.patternKey,
        confidence,
        visibility: "teacher_only",
        status: "pending",
        createdAt: now,
      });
    } else {
      const cleanPattern = sanitizeText(rawCandidate, 80);
      pushedTransfer = pushBubble({
        id: buildDeterministicSuggestionId(
          input.organizationId,
          input.learnerId,
          "spoken_evidence",
          cleanPattern.toLowerCase(),
        ),
        learnerId: input.learnerId,
        organizationId: input.organizationId,
        ...(input.courseId ? { courseId: input.courseId } : {}),
        sourceType: "spoken_evidence",
        ...(latestSpoken?.id ? { sourceRecordId: latestSpoken.id } : {}),
        title: `Spoken Intelligibility Focus: ${cleanPattern}`,
        diagnosticSummary: `Recent learner profile and spoken evidence surfaced recurring pattern "${cleanPattern}" affecting communicative clarity.`,
        suggestedTeacherNote: `Provide gentle communicative recasts and one targeted speaking rehearsal on "${cleanPattern}" during upcoming practice.`,
        suggestedActionLabel: `Pin ${cleanPattern} speaking focus`,
        targetSkill: primaryTransferStats?.domain ?? "phonetics",
        l1TransferPattern: cleanPattern,
        confidence,
        visibility: "teacher_only",
        status: "pending",
        createdAt: now,
      });
    }
    if (pushedTransfer) break;
  }

  if (!pushedTransfer && rawTransferCandidates.length === 0 && spokenEvidence.length > 0) {
    const latestSpoken = spokenEvidence[0]!;
    const durationSec = latestSpoken.durationMs
      ? Math.max(1, Math.round(latestSpoken.durationMs / 1000))
      : null;
    const compSummary = latestSpoken.competencyIds?.length
      ? ` covering ${latestSpoken.competencyIds.slice(0, 2).join(", ")}`
      : "";
    pushBubble({
      id: buildDeterministicSuggestionId(
        input.organizationId,
        input.learnerId,
        "spoken_evidence",
        latestSpoken.activityId ?? latestSpoken.id,
      ),
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      ...(input.courseId ? { courseId: input.courseId } : {}),
      sourceType: "spoken_evidence",
      sourceRecordId: latestSpoken.id,
      title: "Spoken Evidence Pacing & Clarity Follow-Up",
      diagnosticSummary: `Recorded speaking evidence${durationSec ? ` (${durationSec}s)` : ""}${compSummary} is ready for targeted pacing and clarity coaching.`,
      suggestedTeacherNote:
        "Encourage steady stress-timed phrasing and complete communicative sentences during the learner's next speaking roleplay.",
      suggestedActionLabel: "Pin spoken pacing guidance",
      targetSkill: "speaking",
      confidence: spokenEvidence.length >= 2 ? "medium" : "low",
      visibility: "teacher_only",
      status: "pending",
      createdAt: now,
    });
  }

  // 2. Homework / Weak Skill mastery signal (CEFR-aware thresholds)
  const cefrLevel = profile?.cefrLevel || "A1";
  const weakSkillThreshold = getCefrWeakSkillThreshold(profile?.cefrLevel);
  const homeworkCandidates = profile?.recentHomeworkMistakes ?? [];
  const weakestSkills = (profile?.weakSkills ?? [])
    .filter((entry) => typeof entry.score === "number" && entry.score < weakSkillThreshold)
    .sort((a, b) => a.score - b.score);

  let pushedHomeworkOrWeakSkill = false;
  for (const primaryHomework of homeworkCandidates) {
    const skill = primaryHomework.skill || "grammar";
    pushedHomeworkOrWeakSkill = pushBubble({
      id: buildDeterministicSuggestionId(
        input.organizationId,
        input.learnerId,
        "homework",
        primaryHomework.competencyId ?? primaryHomework.id ?? skill,
      ),
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      ...(input.courseId ? { courseId: input.courseId } : {}),
      sourceType: "homework",
      ...(primaryHomework.id ? { sourceRecordId: primaryHomework.id } : {}),
      title: `Homework Reinforcement: ${skill.charAt(0).toUpperCase() + skill.slice(1)}`,
      diagnosticSummary: sanitizeText(primaryHomework.summary, 360),
      suggestedTeacherNote: `Revisit ${primaryHomework.competencyId ? `competency ${primaryHomework.competencyId}` : skill} with one low-stakes guided prompt before introducing new structures.`,
      suggestedActionLabel: `Pin ${skill} homework follow-up`,
      targetSkill: skill,
      confidence: "high",
      visibility: "teacher_only",
      status: "pending",
      createdAt: now,
    });
    if (pushedHomeworkOrWeakSkill) break;
  }

  if (!pushedHomeworkOrWeakSkill) {
    for (const weakestSkill of weakestSkills) {
      const skillLabel = weakestSkill.skill.trim().toLowerCase();
      const displaySkill = skillLabel.charAt(0).toUpperCase() + skillLabel.slice(1);
      pushedHomeworkOrWeakSkill = pushBubble({
        id: buildDeterministicSuggestionId(
          input.organizationId,
          input.learnerId,
          "homework",
          `weak_skill_${skillLabel}`,
        ),
        learnerId: input.learnerId,
        organizationId: input.organizationId,
        ...(input.courseId ? { courseId: input.courseId } : {}),
        sourceType: "homework",
        title: `${displaySkill} Mastery Scaffolding (${Math.round(weakestSkill.score)}%)`,
        diagnosticSummary: `Current ${displaySkill.toLowerCase()} mastery estimate is ${Math.round(weakestSkill.score)}%, below the CEFR ${cefrLevel} target threshold (${weakSkillThreshold}%).`,
        suggestedTeacherNote: `Give extra scaffolding and one applied ${displaySkill.toLowerCase()} check-in during the next 3 sessions before increasing complexity.`,
        suggestedActionLabel: `Pin ${displaySkill.toLowerCase()} reinforcement`,
        targetSkill: skillLabel,
        confidence: weakestSkill.score < weakSkillThreshold - 15 ? "high" : "medium",
        visibility: "teacher_only",
        status: "pending",
        createdAt: now,
      });
      if (pushedHomeworkOrWeakSkill) break;
    }
  }

  // 3. Prior intervention follow-up OR Pre-class communicative brief
  const interventions = [...(input.interventions ?? [])].sort((a, b) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
  );
  const latestOpenOrResolved = interventions.find(
    (item) => item.status === "open" || item.overrideStatus === "resolved",
  );

  let pushedThird = false;
  if (latestOpenOrResolved && bubbles.length < MAX_SYNTHESIZED_BUBBLES) {
    const signalPreview = latestOpenOrResolved.learningSignals?.activeTargets?.[0]
      || latestOpenOrResolved.response?.recommendedAction
      || "recent teacher support focus";
    pushedThird = pushBubble({
      id: buildDeterministicSuggestionId(
        input.organizationId,
        input.learnerId,
        "intervention",
        latestOpenOrResolved.id,
      ),
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      ...(input.courseId ? { courseId: input.courseId } : {}),
      sourceType: "intervention",
      sourceRecordId: latestOpenOrResolved.id,
      title: "Intervention Continuity Check-In",
      diagnosticSummary: `Previous intervention (${latestOpenOrResolved.status}) highlighted "${sanitizeText(signalPreview, 140)}". Confirm whether the learner retained this target independently.`,
      suggestedTeacherNote: `Verify unassisted retention of "${sanitizeText(signalPreview, 180)}" with a short warm-up turn before advancing.`,
      suggestedActionLabel: "Pin retention follow-up",
      targetSkill: latestOpenOrResolved.response?.priority ?? "communication",
      confidence: "medium",
      visibility: "teacher_only",
      status: "pending",
      createdAt: now,
    });
  }

  if (!pushedThird && bubbles.length < MAX_SYNTHESIZED_BUBBLES) {
    pushBubble({
      id: buildDeterministicSuggestionId(
        input.organizationId,
        input.learnerId,
        "pre_class_brief",
        `cefr_${cefrLevel.toLowerCase()}_retrieval`,
      ),
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      ...(input.courseId ? { courseId: input.courseId } : {}),
      sourceType: "pre_class_brief",
      title: `Pre-Class Retrieval Warm-Up (${cefrLevel})`,
      diagnosticSummary: `Prioritize live retrieval and spontaneous application at CEFR ${cefrLevel} rather than re-explaining asynchronous lesson content.`,
      suggestedTeacherNote: `Open the next ${cefrLevel} interaction with a 2-minute unassisted recall prompt so the learner activates recent vocabulary and speaking confidence.`,
      suggestedActionLabel: "Pin pre-class retrieval prompt",
      targetSkill: "speaking",
      confidence: "low",
      visibility: "teacher_only",
      status: "pending",
      createdAt: now,
    });
  }

  return bubbles.slice(0, MAX_SYNTHESIZED_BUBBLES);
}

/**
 * Pure helper constructing a calibration telemetry record for teacher actions
 * on Thinking Bubbles (`accept` | `edit` | `dismiss`).
 */
export function buildMindSuggestionCalibrationRecord(input: {
  suggestion: MindSuggestion;
  teacherActorId: string;
  action: "accept" | "edit" | "dismiss";
  now?: string;
  id?: string;
}): MindSuggestionCalibrationRecord {
  const createdAt = input.now ?? new Date().toISOString();
  const id =
    input.id ??
    `mcal_${sanitizeIdSegment(input.suggestion.id)}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    suggestionId: input.suggestion.id,
    learnerId: input.suggestion.learnerId,
    organizationId: input.suggestion.organizationId,
    teacherActorId: input.teacherActorId,
    action: input.action,
    wasEdited: input.action === "edit",
    ...(input.suggestion.targetSkill ? { targetSkill: input.suggestion.targetSkill } : {}),
    ...(input.suggestion.l1TransferPattern ? { l1TransferPattern: input.suggestion.l1TransferPattern } : {}),
    createdAt,
  };
}

/**
 * Pure state-transition helper for acting on a Thinking Bubble, enabling
 * deterministic unit tests of `accept`, `edit`, and `dismiss` rules.
 */
export function applyThinkingBubbleActionPure(input: {
  suggestion: MindSuggestion;
  teacherActorId: string;
  action: "accept" | "edit" | "dismiss";
  editedNote?: string;
  now?: string;
}): {
  updatedSuggestion: MindSuggestion;
  shouldPinOverride: boolean;
  pinnedNote: string | null;
  calibration: MindSuggestionCalibrationRecord;
} {
  const now = input.now ?? new Date().toISOString();

  if (input.action === "edit") {
    const cleanEdited = typeof input.editedNote === "string" ? sanitizeText(input.editedNote, 2_000) : "";
    if (!cleanEdited) {
      throw new ThinkingBubbleValidationError("A non-empty edited teacher note is required for edit actions.");
    }
    const updatedSuggestion: MindSuggestion = {
      ...input.suggestion,
      visibility: "teacher_only",
      status: "edited_and_pinned",
      editedNote: cleanEdited,
      resolvedAt: now,
      resolvedByTeacherId: input.teacherActorId,
    };
    return {
      updatedSuggestion,
      shouldPinOverride: true,
      pinnedNote: cleanEdited,
      calibration: buildMindSuggestionCalibrationRecord({
        suggestion: updatedSuggestion,
        teacherActorId: input.teacherActorId,
        action: "edit",
        now,
      }),
    };
  }

  if (input.action === "accept") {
    const pinnedNote = sanitizeText(input.suggestion.suggestedTeacherNote, 2_000);
    if (!pinnedNote) {
      throw new ThinkingBubbleValidationError("Suggested teacher note is empty and cannot be pinned.");
    }
    const updatedSuggestion: MindSuggestion = {
      ...input.suggestion,
      visibility: "teacher_only",
      status: "accepted",
      resolvedAt: now,
      resolvedByTeacherId: input.teacherActorId,
    };
    return {
      updatedSuggestion,
      shouldPinOverride: true,
      pinnedNote,
      calibration: buildMindSuggestionCalibrationRecord({
        suggestion: updatedSuggestion,
        teacherActorId: input.teacherActorId,
        action: "accept",
        now,
      }),
    };
  }

  const updatedSuggestion: MindSuggestion = {
    ...input.suggestion,
    visibility: "teacher_only",
    status: "dismissed",
    resolvedAt: now,
    resolvedByTeacherId: input.teacherActorId,
  };
  return {
    updatedSuggestion,
    shouldPinOverride: false,
    pinnedNote: null,
    calibration: buildMindSuggestionCalibrationRecord({
      suggestion: updatedSuggestion,
      teacherActorId: input.teacherActorId,
      action: "dismiss",
      now,
    }),
  };
}

function mapSkillToInterventionPriority(
  targetSkill?: string,
  l1TransferPattern?: string,
): TeacherInterventionResponse["priority"] {
  const normalized = (targetSkill ?? "").trim().toLowerCase();
  if (l1TransferPattern || normalized === "phonetics" || normalized === "pronunciation") {
    return "pronunciation";
  }
  if (normalized === "speaking" || normalized === "fluency") return "fluency";
  if (normalized === "grammar" || normalized === "writing") return "accuracy";
  if (normalized === "listening" || normalized === "reading" || normalized === "vocabulary") {
    return "strategy";
  }
  return "communication";
}

async function resolveAuthorizedTeacherOrgId(input: {
  teacherActorId: string;
  organizationId?: string;
  learnerId?: string;
}): Promise<string> {
  const requestedOrgId = input.organizationId?.trim();
  if (requestedOrgId) {
    const access = await verifyAuthoritativeTeacherOrgAccess(input.teacherActorId, requestedOrgId);
    if (!access.allowed) {
      throw new ThinkingBubbleAuthorizationError(
        "You must be an authorized teacher, educator, or admin in this organization to access Mind Thinking Bubbles.",
      );
    }
    return requestedOrgId;
  }

  // Resolve teacher's authoritative orgs by reading candidate org IDs and
  // verifying each against authoritative `organizations/{orgId}/members/{uid}`.
  const database = getServerFirestore();
  const membershipDocs = await database
    .collection("user-memberships")
    .doc(input.teacherActorId)
    .collection("organizations")
    .get();

  const candidateOrgIds = membershipDocs.docs.map((doc) => doc.id).filter(Boolean);
  const authorizedOrgIds: string[] = [];

  for (const orgId of candidateOrgIds) {
    const access = await verifyAuthoritativeTeacherOrgAccess(input.teacherActorId, orgId);
    if (access.allowed) {
      authorizedOrgIds.push(orgId);
    }
  }

  if (authorizedOrgIds.length === 0) {
    throw new ThinkingBubbleAuthorizationError(
      "Teacher-only Mind Thinking Bubbles are restricted to authorized educators and administrators.",
    );
  }

  if (input.learnerId?.trim()) {
    for (const orgId of authorizedOrgIds) {
      const [orgMember, userMembership] = await Promise.all([
        database.collection("organizations").doc(orgId).collection("members").doc(input.learnerId).get(),
        database.collection("user-memberships").doc(input.learnerId).collection("organizations").doc(orgId).get(),
      ]);
      if (orgMember.exists || userMembership.exists) {
        return orgId;
      }
    }
  }

  return authorizedOrgIds[0]!;
}

function assertSafeDocumentId(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new ThinkingBubbleValidationError(`Invalid ${fieldName}.`);
  }
  return trimmed;
}

const INACTIVE_MEMBER_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

function isLearnerMemberRecordActive(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  if (typeof data.status === "string" && INACTIVE_MEMBER_STATUSES.has(data.status.trim().toLowerCase())) {
    return false;
  }
  return true;
}

async function assertLearnerInOrganization(learnerId: string, organizationId: string): Promise<void> {
  const safeLearnerId = assertSafeDocumentId(learnerId, "learnerId");
  const safeOrgId = assertSafeDocumentId(organizationId, "organizationId");
  const database = getServerFirestore();
  const [orgMember, interventionsSnap] = await Promise.all([
    database.collection("organizations").doc(safeOrgId).collection("members").doc(safeLearnerId).get(),
    database
      .collection("teacher-interventions")
      .where("learnerId", "==", safeLearnerId)
      .where("organizationId", "==", safeOrgId)
      .limit(1)
      .get(),
  ]);

  const hasActiveOrgMembership =
    orgMember.exists && isLearnerMemberRecordActive(orgMember.data() as Record<string, unknown> | undefined);

  if (!hasActiveOrgMembership && interventionsSnap.empty) {
    throw new ThinkingBubbleAuthorizationError("Learner is not a member of this authorized organization.");
  }
}

async function readCoreEvidenceForSynthesis(
  learnerId: string,
  organizationId: string,
): Promise<{
  spokenEvidence: SpokenEvidenceSignal[];
  interventions: TeacherInterventionBrief[];
  learnerProfile: LearnerProfileSignal | null;
  calibrationHistory: MindSuggestionCalibrationRecord[];
}> {
  const database = getServerFirestore();
  const [spokenSnap, interventionsSnap, profileSnap, learningEvidenceSnap, calibrationSnap] = await Promise.all([
    database.collection("spoken-evidence").where("learnerId", "==", learnerId).get().catch(() => null),
    database.collection("teacher-interventions").where("learnerId", "==", learnerId).get().catch(() => null),
    database.collection("learner-profiles").doc(learnerId).get().catch(() => null),
    database.collection("learning-evidence").where("learnerId", "==", learnerId).get().catch(() => null),
    database.collection(CALIBRATION_COLLECTION).where("learnerId", "==", learnerId).get().catch(() => null),
  ]);

  const spokenEvidence: SpokenEvidenceSignal[] = (spokenSnap?.docs ?? []).map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      ...(typeof data.lessonId === "string" ? { lessonId: data.lessonId } : {}),
      ...(typeof data.activityId === "string" ? { activityId: data.activityId } : {}),
      ...(typeof data.durationMs === "number" ? { durationMs: data.durationMs } : {}),
      ...(Array.isArray(data.competencyIds)
        ? { competencyIds: data.competencyIds.filter((c): c is string => typeof c === "string") }
        : {}),
      ...(typeof data.observedAt === "string" ? { observedAt: data.observedAt } : {}),
      ...(Array.isArray(data.detectedPatterns)
        ? { detectedPatterns: data.detectedPatterns.filter((p): p is string => typeof p === "string") }
        : {}),
    };
  });

  const interventions: TeacherInterventionBrief[] = (interventionsSnap?.docs ?? [])
    .map((doc) => ({ ...doc.data(), id: doc.id }) as TeacherInterventionBrief)
    .filter((item) => !item.organizationId || item.organizationId === organizationId);

  const recentHomeworkMistakes = extractRecentHomeworkMistakesFromEvidence(
    (learningEvidenceSnap?.docs ?? []).map((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return {
        id: doc.id,
        organizationId: typeof data.organizationId === "string" ? data.organizationId : undefined,
        type: typeof data.type === "string" ? data.type : undefined,
        observedAt: typeof data.observedAt === "string" ? data.observedAt : undefined,
        source: typeof data.source === "object" && data.source !== null
          ? (data.source as { activityId?: string; lessonId?: string })
          : undefined,
        payload: typeof data.payload === "object" && data.payload !== null && !Array.isArray(data.payload)
          ? (data.payload as Record<string, unknown>)
          : undefined,
      };
    }),
    organizationId,
  );

  const calibrationHistory: MindSuggestionCalibrationRecord[] = (calibrationSnap?.docs ?? [])
    .map((doc) => ({ ...doc.data(), id: doc.id }) as MindSuggestionCalibrationRecord)
    .filter((record) => record.organizationId === organizationId)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 40);

  let learnerProfile: LearnerProfileSignal | null = null;
  if (profileSnap?.exists) {
    const raw = profileSnap.data() as Record<string, unknown>;
    const transferProfile = (
      typeof raw.linguisticTransferProfile === "object" && raw.linguisticTransferProfile !== null
        ? raw.linguisticTransferProfile
        : null
    ) as Record<string, unknown> | null;

    const knownDifficulties = Array.isArray(transferProfile?.knownDifficulties)
      ? (transferProfile.knownDifficulties as Array<Record<string, unknown>>)
          .filter((item) => typeof item?.phonemeOrPattern === "string")
          .map((item) => ({
            phonemeOrPattern: String(item.phonemeOrPattern),
            domain: typeof item.domain === "string" ? item.domain : undefined,
            intelligibilityScore: typeof item.intelligibilityScore === "number" ? item.intelligibilityScore : undefined,
            frequency: typeof item.frequency === "number" ? item.frequency : undefined,
          }))
      : undefined;

    const identifiedDominicanTransfers = Array.isArray(raw.identifiedDominicanTransfers)
      ? raw.identifiedDominicanTransfers.filter((item): item is string => typeof item === "string")
      : undefined;

    const skillBreakdownRaw =
      typeof raw.skillEstimates === "object" && raw.skillEstimates !== null
        ? (raw.skillEstimates as Record<string, unknown>)
        : null;
    const weakSkills: Array<{ skill: string; score: number }> = [];
    if (skillBreakdownRaw) {
      for (const [skill, value] of Object.entries(skillBreakdownRaw)) {
        if (typeof value === "number") {
          weakSkills.push({ skill, score: value });
        } else if (typeof value === "object" && value !== null && typeof (value as { score?: unknown }).score === "number") {
          weakSkills.push({ skill, score: (value as { score: number }).score });
        }
      }
    }

    learnerProfile = {
      cefrLevel: typeof raw.cefrLevel === "string"
        ? raw.cefrLevel
        : typeof raw.cefr === "string"
          ? raw.cefr
          : undefined,
      l1SourceLanguage: typeof transferProfile?.sourceLanguage === "string" ? transferProfile.sourceLanguage : undefined,
      identifiedDominicanTransfers,
      linguisticTransferPatterns: knownDifficulties,
      weakSkills: weakSkills.length > 0 ? weakSkills : undefined,
      ...(recentHomeworkMistakes.length > 0 ? { recentHomeworkMistakes } : {}),
    };
  } else if (recentHomeworkMistakes.length > 0) {
    learnerProfile = {
      recentHomeworkMistakes,
    };
  }

  return { spokenEvidence, interventions, learnerProfile, calibrationHistory };
}

export async function listThinkingBubblesForTeacher(input: {
  teacherActorId: string;
  organizationId?: string;
  learnerId?: string;
  courseId?: string;
}): Promise<{
  organizationId: string;
  suggestions: MindSuggestion[];
  activeOverrides: TeacherInterventionBrief[];
}> {
  const organizationId = await resolveAuthorizedTeacherOrgId({
    teacherActorId: input.teacherActorId,
    organizationId: input.organizationId,
    learnerId: input.learnerId,
  });

  const learnerId = input.learnerId?.trim() || undefined;
  if (learnerId) {
    await assertLearnerInOrganization(learnerId, organizationId);
  }

  const database = getServerFirestore();
  const suggestionsQuery = database
    .collection(MIND_SUGGESTIONS_COLLECTION)
    .where("organizationId", "==", organizationId);

  const [suggestionsSnap, activeOverrides] = await Promise.all([
    suggestionsQuery.get(),
    learnerId
      ? getActiveHumanTeacherOverrides(learnerId, organizationId)
      : database
          .collection("teacher-interventions")
          .where("organizationId", "==", organizationId)
          .get()
          .then((snap) =>
            filterActiveHumanTeacherOverrides(
              snap.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as TeacherInterventionBrief),
            ),
          )
          .catch(() => []),
  ]);

  let existing = suggestionsSnap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id, visibility: "teacher_only" as const }) as MindSuggestion)
    .filter((item) => !learnerId || item.learnerId === learnerId)
    .filter((item) => !input.courseId || !item.courseId || item.courseId === input.courseId);

  const existingById = new Map(existing.map((item) => [item.id, item]));
  const hasPendingForLearner = existing.some((item) => item.status === "pending");

  if (learnerId && !hasPendingForLearner) {
    const coreEvidence = await readCoreEvidenceForSynthesis(learnerId, organizationId);
    const synthesized = synthesizeThinkingBubblesFromEvidence({
      learnerId,
      organizationId,
      courseId: input.courseId,
      spokenEvidence: coreEvidence.spokenEvidence,
      interventions: coreEvidence.interventions,
      learnerProfile: coreEvidence.learnerProfile,
      calibrationHistory: coreEvidence.calibrationHistory,
    }).filter((candidate) => !existingById.has(candidate.id));

    if (synthesized.length > 0) {
      await Promise.all(
        synthesized.map((bubble) =>
          database
            .collection(MIND_SUGGESTIONS_COLLECTION)
            .doc(bubble.id)
            .set(stripUndefined(bubble), { merge: true })
            .catch((error) => {
              console.error("Failed to persist synthesized Mind Thinking Bubble.", error);
            }),
        ),
      );
      existing = [...synthesized, ...existing];
    }
  }

  const sorted = existing.sort((first, second) => {
    if (first.status === "pending" && second.status !== "pending") return -1;
    if (first.status !== "pending" && second.status === "pending") return 1;
    return (second.createdAt ?? "").localeCompare(first.createdAt ?? "");
  });

  return {
    organizationId,
    suggestions: sorted,
    activeOverrides,
  };
}

export async function actOnThinkingBubble(input: {
  teacherActorId: string;
  organizationId?: string;
  suggestionId: string;
  learnerId: string;
  courseId?: string;
  action: "accept" | "edit" | "dismiss";
  editedNote?: string;
  expiresAfterSessions?: number;
}): Promise<{
  organizationId: string;
  suggestion: MindSuggestion;
  intervention: TeacherInterventionBrief | null;
  calibration: MindSuggestionCalibrationRecord;
}> {
  const safeSuggestionId = assertSafeDocumentId(input.suggestionId ?? "", "suggestionId");
  const safeLearnerId = assertSafeDocumentId(input.learnerId ?? "", "learnerId");

  const organizationId = await resolveAuthorizedTeacherOrgId({
    teacherActorId: input.teacherActorId,
    organizationId: input.organizationId,
    learnerId: safeLearnerId,
  });

  await assertLearnerInOrganization(safeLearnerId, organizationId);

  const database = getServerFirestore();
  const suggestionRef = database.collection(MIND_SUGGESTIONS_COLLECTION).doc(safeSuggestionId);
  const snapshot = await suggestionRef.get();

  let suggestion: MindSuggestion | null = null;
  if (snapshot.exists) {
    suggestion = {
      ...snapshot.data(),
      id: snapshot.id,
      visibility: "teacher_only",
    } as MindSuggestion;
  } else {
    // Re-synthesize strictly from server-owned Core evidence rather than trusting any client payload.
    const coreEvidence = await readCoreEvidenceForSynthesis(safeLearnerId, organizationId);
    const synthesized = synthesizeThinkingBubblesFromEvidence({
      learnerId: safeLearnerId,
      organizationId,
      courseId: input.courseId,
      spokenEvidence: coreEvidence.spokenEvidence,
      interventions: coreEvidence.interventions,
      learnerProfile: coreEvidence.learnerProfile,
      calibrationHistory: coreEvidence.calibrationHistory,
    });
    suggestion = synthesized.find((candidate) => candidate.id === safeSuggestionId) ?? null;
  }

  if (!suggestion) {
    throw new ThinkingBubbleNotFoundError("Mind suggestion not found.");
  }

  if (suggestion.organizationId !== organizationId || suggestion.learnerId !== safeLearnerId) {
    throw new ThinkingBubbleAuthorizationError(
      "This Mind suggestion does not belong to the authorized organization or learner.",
    );
  }

  const now = new Date().toISOString();
  const transition = applyThinkingBubbleActionPure({
    suggestion,
    teacherActorId: input.teacherActorId,
    action: input.action,
    editedNote: input.editedNote,
    now,
  });

  let pinnedIntervention: TeacherInterventionBrief | null = null;
  if (transition.shouldPinOverride && transition.pinnedNote) {
    pinnedIntervention = await pinHumanTeacherOverride({
      learnerId: suggestion.learnerId,
      teacherId: input.teacherActorId,
      organizationId,
      courseId: suggestion.courseId,
      teacherInterventionNote: transition.pinnedNote,
      recommendedAction: suggestion.suggestedActionLabel || transition.pinnedNote,
      priority: mapSkillToInterventionPriority(suggestion.targetSkill, suggestion.l1TransferPattern),
      expiresAfterSessions: input.expiresAfterSessions,
      ...(suggestion.l1TransferPattern ? { targetPhonemesOrPatterns: [suggestion.l1TransferPattern] } : {}),
      sourceSuggestionId: suggestion.id,
    });
  }

  const finalSuggestion: MindSuggestion = {
    ...transition.updatedSuggestion,
    ...(pinnedIntervention ? { linkedInterventionId: pinnedIntervention.id } : {}),
  };

  await Promise.all([
    suggestionRef.set(stripUndefined(finalSuggestion), { merge: true }),
    database
      .collection(CALIBRATION_COLLECTION)
      .doc(transition.calibration.id)
      .set(stripUndefined(transition.calibration)),
  ]);

  return {
    organizationId,
    suggestion: finalSuggestion,
    intervention: pinnedIntervention,
    calibration: transition.calibration,
  };
}
