import type {
  CefrLevel,
  LearnerContext,
  LearnerContextResponse,
  LearnerDomain,
  LearnerRecommendationAction,
} from "./learner";
import type { PlacementMode } from "./placement";

export type LearnerUiLocale = "es" | "en";

export interface LearnerUiPreferences {
  uiLocale?: LearnerUiLocale;
  uiLocaleOverride?: boolean;
}

export type ScaffoldingStage = "a1_early" | "a1_late" | "a2" | "immersion";

const A1_MODULE_ONE_SLUGS: ReadonlySet<string> = new Set<string>([
  "english-a1-introductions",
  "english-a1-who-am-i",
  "english-a1-people-around-me",
  "english-a1-spell-it",
  "english-a1-real-introductions",
]);

const A1_MODULE_ONE_LESSON_SLUGS: ReadonlySet<string> = new Set<string>([
  "a1-introduce-yourself",
  "a1-ask-your-name",
  "a1-countries-identity",
  "a1-be-questions",
  "a1-student-worker",
  "a1-personal-profile",
  "a1-spell-your-name",
  "a1-ask-repeat",
  "a1-build-introduction",
  "a1-introduction-conversation",
  "a1-module-one-create-apply",
]);

export function isSpanishL1(sourceLanguage?: string | null): boolean {
  if (!sourceLanguage) return false;
  return /^es(?:$|[-_])/i.test(sourceLanguage.trim());
}

export function extractA1ModuleNumber(input: {
  moduleId?: string | null;
  lessonId?: string | null;
  activityId?: string | null;
  moduleNumber?: number | null;
  moduleOrder?: number | null;
}): number | null {
  if (
    typeof input.moduleNumber === "number" &&
    Number.isInteger(input.moduleNumber) &&
    input.moduleNumber >= 1 &&
    input.moduleNumber <= 8
  ) {
    return input.moduleNumber;
  }

  const normalizedModuleId = input.moduleId?.trim().toLowerCase() ?? "";
  if (normalizedModuleId && A1_MODULE_ONE_SLUGS.has(normalizedModuleId)) {
    return 1;
  }

  const normalizedLessonId = input.lessonId?.trim().toLowerCase() ?? "";
  if (normalizedLessonId && A1_MODULE_ONE_LESSON_SLUGS.has(normalizedLessonId)) {
    return 1;
  }

  const candidates = [input.moduleId, input.lessonId, input.activityId];
  for (const raw of candidates) {
    if (!raw) continue;
    const match = raw.match(/(?:^|[-_.])m([1-8])(?:$|[-_.])/i);
    if (match?.[1]) {
      return Number.parseInt(match[1], 10);
    }
  }

  if (
    typeof input.moduleOrder === "number" &&
    Number.isInteger(input.moduleOrder) &&
    input.moduleOrder >= 1 &&
    input.moduleOrder <= 8
  ) {
    return input.moduleOrder;
  }

  return null;
}

export function resolveScaffoldingStage(
  cefrLevel?: CefrLevel | string | null,
  a1ModuleNumber?: number | null,
): ScaffoldingStage {
  const normalized = cefrLevel?.trim().toUpperCase() ?? "";
  if (normalized === "PRE_A1" || normalized === "A1") {
    if (typeof a1ModuleNumber === "number" && a1ModuleNumber >= 5) {
      return "a1_late";
    }
    return "a1_early";
  }
  if (normalized === "A2") {
    return "a2";
  }
  return "immersion";
}

export function resolveDefaultLearnerUiLocale(input: {
  cefrLevel?: CefrLevel | string | null;
  sourceLanguage?: string | null;
  uiLocale?: LearnerUiLocale | null;
  uiLocaleOverride?: boolean | null;
}): LearnerUiLocale {
  if (input.uiLocaleOverride === true && (input.uiLocale === "es" || input.uiLocale === "en")) {
    return input.uiLocale;
  }
  const normalizedCefr = input.cefrLevel?.trim().toUpperCase() ?? "";
  if ((normalizedCefr === "PRE_A1" || normalizedCefr === "A1") && isSpanishL1(input.sourceLanguage)) {
    return "es";
  }
  if (normalizedCefr && normalizedCefr !== "PRE_A1" && normalizedCefr !== "A1") {
    return "en";
  }
  if (input.uiLocale === "es" || input.uiLocale === "en") {
    return input.uiLocale;
  }
  return "en";
}

export type SevenEnglishSkill =
  | "listening"
  | "speaking"
  | "reading"
  | "writing"
  | "vocabulary"
  | "grammar"
  | "phonetics";

export const SEVEN_ENGLISH_SKILLS: readonly SevenEnglishSkill[] = [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "phonetics",
] as const;

export type CompetencyLifecycleState =
  | "NOT_SEEN"
  | "ENCOUNTERED"
  | "PRACTICED"
  | "DEMONSTRATED"
  | "MASTERED"
  | "RETAINED"
  | "NEEDS_REVALIDATION";

export interface SkillProficiencyEstimate {
  skill: SevenEnglishSkill;
  score: number; // 0 to 100
  cefr?: CefrLevel;
  confidence: number; // 0.0 to 1.0
  evidenceIds: string[];
  updatedAt: string;
}

export interface CompetencyLifecycleSummary {
  competencyId: string;
  state: CompetencyLifecycleState;
  masteryScore: number; // 0.0 to 1.0
  firstAttemptAccuracy: number; // 0.0 to 1.0 (unassisted first attempts)
  scaffoldedAccuracy: number; // 0.0 to 1.0 (all attempts including retries/hints)
  totalAttempts: number;
  firstAttemptCount: number;
  hintsUsedTotal: number;
  evidenceIds: string[];
  lastObservedAt: string;
}

export interface EnrichedCefrInsightData {
  kind: "cefr_estimate";
  level: CefrLevel;
  confidence?: number;
  overallScorePercent?: number;
  isProvisional?: boolean;
  skillBreakdown?: Partial<Record<SevenEnglishSkill, number>>;
  evidenceIds?: string[];
}

export interface EnrichedLearningTargetsInsightData {
  kind: "learning_targets";
  domain: Extract<LearnerDomain, "grammar" | "vocabulary" | "pronunciation" | "fluency">;
  targets: string[];
  priority?: "high" | "medium" | "low";
  skillBreakdown?: Partial<Record<SevenEnglishSkill, number>>;
  competencyStates?: CompetencyLifecycleSummary[];
}

export interface LinguisticTransferPattern {
  phonemeOrPattern: string; // e.g., "final-consonants", "past-tense-ed", "th-stopping", "vowel-epenthesis"
  domain: Extract<LearnerDomain, "pronunciation" | "grammar" | "vocabulary" | "fluency">;
  intelligibilityScore: number; // 0.0 to 1.0 (Intelligibility > Accent Erasure)
  frequency: number;
  lastObserved: string;
  firstObserved?: string;
  contextExamples?: string[];
}

export interface LinguisticTransferProfile {
  sourceLanguage: "es-DO" | "es" | string; // Dominican Spanish as primary L1 specialization
  targetLanguage: "en-US" | "en-GB" | string;
  knownDifficulties: LinguisticTransferPattern[];
  fluencyWpm: number;
  pauseRatio?: number;
  articulationRate?: number;
  overallIntelligibility: number; // 0.0 to 1.0
  updatedAt: string;
}

export interface CompetencyMasteryRecord {
  competencyId: string;
  masteryScore: number; // 0.0 to 1.0
  demonstratedCount: number;
  firstAttemptSuccessRate: number;
  lastAssessedAt: string;
  confidence: number;
  state?: CompetencyLifecycleState;
  hintsUsedTotal?: number;
  evidenceIds?: string[];
}

export interface RetrievalScheduleItem {
  competencyId: string;
  nextReviewDue: string;
  intervalDays: number;
  repetitionCount: number;
  easeFactor: number;
}

export interface ScopedLearnerProficiency {
  cefr?: CefrLevel;
  confidence?: number;
  overallScorePercent?: number;
  isProvisional?: boolean;
  skillEstimates?: Partial<Record<SevenEnglishSkill, SkillProficiencyEstimate>>;
  updatedAt?: string;
}

export interface EnrichedLearnerContext extends LearnerContext {
  proficiency?: ScopedLearnerProficiency;
  competencyStates?: Record<string, CompetencyLifecycleSummary>;
  l1TransferPatterns?: LinguisticTransferPattern[];
  /** Minimized per-skill source evidence identifiers (never raw learner responses). */
  evidenceRefsBySkill?: Partial<Record<SevenEnglishSkill, string[]>>;
  adaptationGuidance?: string[];
}

export interface EnrichedLearnerContextResponse extends LearnerContextResponse {
  context: EnrichedLearnerContext;
}

export interface LearnerModel {
  learnerId: string;
  organizationId: string;
  cefrLevel: CefrLevel;
  cefrConfidence: number; // 0.0 to 1.0
  competencyMastery: Record<string, number>; // Competency ID -> Mastery Level (0-1)
  detailedCompetencies?: Record<string, CompetencyMasteryRecord>;
  linguisticProfile: LinguisticTransferProfile;
  retrievalSchedule: RetrievalScheduleItem[];
  activeGoals: string[];
  recentStrengths: string[];
  priorityInterventions: LearnerRecommendationAction[];
  uiLocale?: LearnerUiLocale;
  uiLocaleOverride?: boolean;
  preferences?: LearnerUiPreferences;
  placementMode?: PlacementMode;
  createdAt: string;
  updatedAt: string;
}
