import type { CefrLevel } from "./learner";
import type { LearningActivity } from "./course";
import type { LearningCapability } from "./learning-experience";

export type KnowledgeObjectStatus = "draft" | "in_review" | "approved" | "published" | "archived";

export interface KnowledgeObjectValidationError {
  field: string;
  message: string;
}

export type EnglishSkill =
  | "listening"
  | "speaking"
  | "reading"
  | "writing"
  | "vocabulary"
  | "grammar"
  | "phonetics";

export type StudioCefrCompanionMode = "MED" | "ONLINE" | "PLURI";
export type StudioL1ProfileCode = "es-DO" | "es-PR" | "es-MX" | "es-CO";

export interface StudioKnowledgeObjectDraftV1 {
  contractVersion: "1";
  id: string;
  name: string;
  version: number;
  status: KnowledgeObjectStatus;
  domain: "phonology" | "grammar" | "lexicon" | "pragmatics" | "discourse";
  cefrLevel: CefrLevel;
  skills: EnglishSkill[];
  culturalContext: "dominican" | "caribbean" | "latin_american" | "global";
  pedagogicalObjective: string;
  activityConfig: {
    type: "minimal_pairs" | "dialogue_roleplay" | "gap_fill" | "phoneme_shadowing" | "create_and_apply";
    modelAudioUrl?: string;
    promptText: string;
    targetPhonemes?: string[];
    expectedResponses: string[];
  };
  l1InterferenceRule?: {
    dialectCode: string;
    phonologicalRule: string;
    articulatoryRemediation: string;
  };
  authorId: string;
  reviewerId?: string;
  reviewNotes?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Canonical Studio V2 Knowledge Object contract.
 * Wraps playable Learn `LearningActivity` (all 10 types) and/or `LearningCapability` (all 3 kinds),
 * multi-L1 contrastive metadata, CEFR Companion Volume modes, and AGENTS.md AI-content declarations.
 */
export type StudioVisibilityScope = "organization" | "platform_global";

export interface StudioKnowledgeObjectV2 {
  contractVersion: "2";
  id: string;
  organizationId: string;
  visibilityScope?: StudioVisibilityScope;
  name: string;
  version: string;
  status: KnowledgeObjectStatus;
  cefrLevel: CefrLevel;
  domain: "phonology" | "grammar" | "lexicon" | "pragmatics" | "discourse";
  skills: EnglishSkill[];
  competencyIds: string[];
  canDoStatement: string;
  pacingMode: "core" | "extended" | "both";
  coreEstimatedMinutes: number;
  culturalContext: "dominican" | "caribbean" | "latin_american" | "global";
  l1ProfileIds: StudioL1ProfileCode[];
  cefrModes: StudioCefrCompanionMode[];
  // Mandatory AGENTS.md AI-content / pedagogical declarations
  pedagogicalObjective: string;
  expectedLearnerAction: string;
  feedbackBehavior: string;
  evidencePurpose: "diagnostic" | "practice" | "mastery_check" | "remediation";
  // Playable payload consumed directly by Learn & Coach
  activity?: LearningActivity;
  capability?: LearningCapability;
  promptPreview: string;
  l1TransferNotes?: string;
  authorUid: string;
  reviewerUid?: string;
  reviewNotes?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CefrLinguisticValidationReportV1 {
  totalWords: number;
  targetCefr: CefrLevel;
  calculatedCefrScore: CefrLevel;
  vocabularyBandPercentages: {
    A1: number;
    A2: number;
    B1: number;
    B2: number;
    C1_C2: number;
  };
  outOfLevelWords: string[];
  syntacticComplexityScore: number; // 0.0 - 1.0
  averageWordsPerSentence?: number;
  detectedL1Risks?: string[];
  accentErasureFlags?: string[];
  answerIntegrityIssues?: string[];
  isApproved: boolean;
  recommendations: string[];
}
