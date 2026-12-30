export type CourseStatus = "draft" | "pending_approval" | "changes_requested" | "published" | "archived";

export interface GrammarSectionData {
  conceptTitle: string;
  formula: string;
  explanation: string;
  forms: {
    affirmative: string;
    negative: string;
    question: string;
  };
  l1TransferTip: string;
  examples: string[];
}

export interface Course {
  id: string;
  orgId: string;
  authorId: string;
  title: string;
  description: string;
  subject: "english" | "math" | "science" | "other";
  level?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  status: CourseStatus;
  isTemplate: boolean;
  moduleIds: string[];
  submittedForApprovalAt?: string;
  submittedBy?: string;
  submittedByEmail?: string | null;
  submittedByName?: string;
  submissionNotes?: string;
  approvalTargetType?: "institution_admin" | "super_admin";
  approvalTargetOrgName?: string | null;
  approvalTargetLabel?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  studioObjectIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Module {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  order: number;
  lessonIds: string[];
}

export type ContentBlockType =
  | "text"
  | "video"
  | "image"
  | "interactive"
  | "quiz_embed";

export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  data: Record<string, unknown>;
  order: number;
}

export type LessonCefrLevel = "PRE_A1" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  summary?: string;
  contentBlocks: ContentBlock[];
  order: number;
  estimatedMinutes: number;
  cefrLevel?: LessonCefrLevel;
  unitId?: string;
  competencyIds?: string[];
  prerequisiteCompetencyIds?: string[];
  canDoStatement?: string;
  pacingMode?: "hybrid_micro" | "full";
  coreEstimatedMinutes?: number;
  extensionBlockIds?: string[];
}

export type QuestionType =
  | "multiple_choice"
  | "single_choice"
  | "fill_in_blank"
  | "matching";

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctAnswer: string | string[];
  explanation?: string;
}

export interface QuestionBank {
  id: string;
  orgId: string;
  name: string;
  questions: Question[];
}

export interface QuizContentBlockData extends Record<string, unknown> {
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
}

export interface LearnerQuizContentBlockData extends Record<string, unknown> {
  prompt: string;
  options: string[];
}

export type LessonStage =
  | "HOOK"
  | "MISSION"
  | "VOCABULARY_BUILDER"
  | "CONTEXTUAL_INPUT"
  | "COMPREHENSION"
  | "LANGUAGE_NOTICING"
  | "GRAMMAR_FOCUS"
  | "PHONETICS_FOCUS"
  | "GUIDED_PRACTICE"
  | "CONVERSATION"
  | "CREATE_APPLY"
  | "REVIEW"
  | "QUIZ"
  | "REFLECTION";

export type LearningActivityType =
  | "single_choice"
  | "multiple_selection"
  | "sentence_builder"
  | "short_response"
  | "minimal_pair_discrimination"
  | "cloze_dialogue"
  | "error_spotting"
  | "mediation_relay"
  | "online_interaction"
  | "timed_fluency";

export interface MinimalPairContrastMeta {
  targetWord: string;
  contrastWord: string;
  ipaTarget?: string;
  ipaContrast?: string;
  l1ProfileId?: string;
  articulatoryTip?: string;
}

export interface DialogueClozeLine {
  speaker: string;
  text: string;
  blankIndex?: number;
}

export interface LearningActivity extends Record<string, unknown> {
  schemaVersion: "1";
  type: LearningActivityType;
  stage: LessonStage;
  title: string;
  instructions: string;
  prompt: string;
  options?: string[];
  correctAnswers?: string[];
  explanation?: string;
  hint?: string;
  competencyIds: string[];
  estimatedMinutes: number;
  required: boolean;
  isExtension?: boolean;
  audioPromptText?: string;
  audioLocale?: string;
  minimalPairContrast?: MinimalPairContrastMeta;
  dialogueLines?: DialogueClozeLine[];
  flawedText?: string;
  sourceLanguageText?: string;
  targetAudience?: string;
  channel?: "chat" | "email" | "voice_note" | "video_call_chat";
  timeLimitSeconds?: number;
  minimumWordCount?: number;
}

export interface LearnerLearningActivity extends Record<string, unknown> {
  schemaVersion: "1";
  type: LearningActivityType;
  stage: LessonStage;
  title: string;
  instructions: string;
  prompt: string;
  options?: string[];
  explanation?: string;
  hint?: string;
  competencyIds: string[];
  estimatedMinutes: number;
  required: boolean;
  isExtension?: boolean;
  audioPromptText?: string;
  audioLocale?: string;
  minimalPairContrast?: MinimalPairContrastMeta;
  dialogueLines?: DialogueClozeLine[];
  flawedText?: string;
  sourceLanguageText?: string;
  targetAudience?: string;
  channel?: "chat" | "email" | "voice_note" | "video_call_chat";
  timeLimitSeconds?: number;
  minimumWordCount?: number;
}

export interface LearningActivityContentBlockData extends Record<string, unknown> {
  activity: LearningActivity;
}

export interface LearnerLearningActivityContentBlockData extends Record<string, unknown> {
  activity: LearnerLearningActivity;
}

export interface ChallengeCheckpointQuestion {
  id: string;
  prompt: string;
  options: string[];
  competencyId: string;
  skill: "listening" | "speaking" | "reading" | "writing" | "vocabulary" | "grammar" | "phonetics" | "mediation";
  audioPromptText?: string;
}

export interface ChallengeCheckpointSpec {
  id: string;
  courseId: string;
  moduleId?: string;
  cefrLevel: LessonCefrLevel;
  title: string;
  description: string;
  passingPercent: number;
  competencyIds: string[];
  questions: ChallengeCheckpointQuestion[];
}

export interface ChallengeCheckpointResult {
  checkpointId: string;
  courseId: string;
  cefrLevel: LessonCefrLevel;
  scorePercent: number;
  passed: boolean;
  demonstratedCompetencyIds: string[];
  recommendedNextCourseId: string;
  recommendedNextLessonId: string;
  summary: string;
  evaluatedAt: string;
}

export interface CanDoMilestone {
  id: string;
  cefrLevel: LessonCefrLevel;
  category: "reception" | "production" | "interaction" | "mediation" | "online_interaction" | "pluricultural";
  statement: string;
  competencyIds: string[];
  status: "NOT_SEEN" | "IN_PROGRESS" | "DEMONSTRATED" | "MASTERED";
  evidenceCount: number;
}
