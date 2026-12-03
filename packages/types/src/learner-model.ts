import type {
  CefrLevel,
  LearnerContext,
  LearnerContextResponse,
  LearnerDomain,
  LearnerRecommendationAction,
} from "./learner";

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
  createdAt: string;
  updatedAt: string;
}
