import type { LearnerRecommendationAction } from "./learner";

export type LearningCapabilityKind =
  | "model_listening"
  | "recorded_speaking"
  | "ai_roleplay";

export interface LearningCapabilityBase {
  schemaVersion: "1";
  id: string;
  kind: LearningCapabilityKind;
  stage:
    | "CONTEXTUAL_INPUT"
    | "PHONETICS_FOCUS"
    | "CONVERSATION"
    | "CREATE_APPLY"
    | "REVIEW";
  title: string;
  instructions: string;
  competencyIds: string[];
  estimatedMinutes: number;
  required: boolean;
}

export interface DialogueSpeakerTurn {
  name: string;
  text: string;
  locale?: string;
  voice?: string;
}

export interface ModelListeningCapability extends LearningCapabilityBase {
  kind: "model_listening";
  modelText: string;
  audioUrl?: string;
  locale: string;
  playbackGoal: "meaning" | "noticing" | "pronunciation_model";
  /** Visible for instruction by default. Hidden mode is reserved for assessment/listening evidence where showing the script would reveal the answer. */
  transcriptVisibility?: "visible" | "hidden";
  cefr?: "PRE_A1" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  accentLabel?: string;
  speakingRate?: number;
  preListeningPrompt?: string;
  gistQuestion?: string;
  speakers?: DialogueSpeakerTurn[];
}

export interface RecordedSpeakingCapability extends LearningCapabilityBase {
  kind: "recorded_speaking";
  prompt: string;
  targetText?: string;
  locale: string;
  minimumSeconds: number;
  maximumSeconds: number;
  evidencePurpose: "rehearsal" | "performance";
  cefr?: "PRE_A1" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  shadowingMode?: boolean;
  ipaHint?: string;
  l1TransferFocus?: string;
}

export interface AIRoleplayScenario {
  role: string;
  situation: string;
  learnerGoal: string;
  openingLine: string;
  minimumTurns: number;
  maximumTurns: number;
  scaffoldingChips?: string[];
  goalCriteria?: string[];
  twistPrompt?: string;
}

export interface AIRoleplayCapability extends LearningCapabilityBase {
  kind: "ai_roleplay";
  cefr: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  language: string;
  scenario: AIRoleplayScenario;
  correctionPolicy: "post_turn_salient" | "balanced" | "direct_precision";
  autoPlayPartnerAudio?: boolean;
  voiceLocale?: string;
}

export type LearningCapability =
  | ModelListeningCapability
  | RecordedSpeakingCapability
  | AIRoleplayCapability;

export interface LearnTutorTurn {
  sender: "learner" | "tutor";
  text: string;
  timestamp: string;
  isAudio?: boolean;
  transcription?: string;
  hintUsed?: boolean;
  hintLevel?: 0 | 1 | 2 | 3;
  audioFeedback?: {
    intelligibilityScore?: number;
    feedback?: string;
    detectedPatterns?: string[];
  };
}

export interface LearnTutorGraduatedHint {
  level: 1 | 2 | 3;
  cue: string;
  exampleStarter?: string;
  remainingLevels: number;
}

export interface LearnTutorSession {
  id: string;
  learnerId: string;
  organizationId: string;
  courseId: string;
  lessonId: string;
  activityId: string;
  status: "active" | "completed";
  transcript: LearnTutorTurn[];
  provider: "openrouter" | "gemini" | "deterministic_fallback" | null;
  promptVersion?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * The learner client submits only stable identifiers, optional trusted session
 * identity, and the new learner-authored message. Prior roleplay turns are
 * owned by the server and cannot be rewritten by the browser.
 */
export interface LearnTutorTurnRequest {
  courseId: string;
  lessonId: string;
  activityId: string;
  sessionId?: string;
  learnerMessage?: string;
  audioBase64?: string;
  audioMimeType?: string;
  audioDurationMs?: number;
  hintUsed?: boolean;
  hintLevel?: 0 | 1 | 2 | 3;
  requestHint?: boolean;
}

export interface LearnTutorTurnResult {
  sessionId: string;
  reply: LearnTutorTurn;
  transcript: LearnTutorTurn[];
  transcribedText?: string;
  pronunciationEvaluation?: {
    score?: number;
    feedback?: string;
    detectedPatterns?: string[];
  };
  goalAchieved?: boolean;
  goalProgressSummary?: string;
  communicativeRecast?: string;
  graduatedHint?: LearnTutorGraduatedHint;
  maximumTurnsReachedWithoutGoal?: boolean;
  learnerContextUsed: {
    cefr: string | null;
    activeTargetCount: number;
    recurringPatternCount: number;
  };
  provider: "openrouter" | "gemini" | "deterministic_fallback";
}

export interface SpokenEvidenceRecord {
  id: string;
  learnerId: string;
  courseId: string;
  lessonId: string;
  activityId: string;
  storagePath: string;
  contentType: string;
  durationMs: number;
  byteLength: number;
  evidencePurpose: "rehearsal" | "performance";
  competencyIds: string[];
  observedAt: string;
}

export interface RetrievalSchedule {
  id: string;
  learnerId: string;
  organizationId: string;
  courseId: string;
  lessonId: string;
  dueAt: string;
  intervalDays: number;
  status: "scheduled" | "due" | "completed" | "superseded";
  createdAt: string;
  completedAt?: string;
}

/**
 * Every learner-facing next step uses the same recommendation contract.
 * `kind` only expresses routing priority/source; the actual educational action
 * remains a LearnerRecommendationAction whether it came from retrieval,
 * a teacher, Lurexa Mind, or ordinary curriculum continuation.
 */
export type NextLearningAction =
  | {
      kind: "retrieval";
      recommendation: LearnerRecommendationAction;
      scheduleId: string;
      dueAt: string;
    }
  | {
      kind: "teacher_recommendation";
      recommendation: LearnerRecommendationAction;
      interventionId: string;
    }
  | {
      kind: "mind_recommendation";
      recommendation: LearnerRecommendationAction;
    }
  | {
      kind: "continue";
      recommendation: LearnerRecommendationAction;
    };

export interface TeacherInterventionBrief {
  id: string;
  learnerId: string;
  teacherId: string;
  organizationId: string;
  courseId: string;
  status: "open" | "responded" | "closed";
  recentLessonId: string | null;
  evidenceSummary: {
    recentEvidenceTypes: string[];
    recentActivityIds: string[];
    latestEvidenceAt: string | null;
  };
  learningSignals: {
    recommendations: string[];
    activeTargets: string[];
  };
  createdAt: string;
  response?: TeacherInterventionResponse;
  /** Human-Overrides-AI authority fields (backward-compatible optional extensions). */
  authority?: "human_teacher";
  overrideStatus?: "active" | "resolved";
  expiresAfterSessions?: number;
  sessionsElapsed?: number;
  teacherInterventionNote?: string;
  targetPhonemesOrPatterns?: string[];
  pinnedUnitOrModuleId?: string;
  resolvedAt?: string;
}

export interface TeacherInterventionResponse {
  priority: "confidence" | "communication" | "accuracy" | "fluency" | "pronunciation" | "strategy";
  teacherNote: string;
  recommendedAction: string;
  recommendedActivityId?: string;
  expertEscalationRequested: boolean;
  expertEscalationReason?: string;
  respondedAt: string;
}

export type MindSuggestionSourceType =
  | "homework"
  | "spoken_evidence"
  | "pre_class_brief"
  | "intervention";

export type MindSuggestionStatus =
  | "pending"
  | "accepted"
  | "edited_and_pinned"
  | "dismissed";

export interface MindSuggestion {
  id: string;
  learnerId: string;
  organizationId: string;
  courseId?: string;
  sourceType: MindSuggestionSourceType;
  sourceRecordId?: string;
  title: string;
  diagnosticSummary: string;
  suggestedTeacherNote: string;
  suggestedActionLabel: string;
  targetSkill?: string;
  l1TransferPattern?: string;
  confidence: "low" | "medium" | "high";
  visibility: "teacher_only";
  status: MindSuggestionStatus;
  createdAt: string;
  resolvedAt?: string;
  resolvedByTeacherId?: string;
  editedNote?: string;
  linkedInterventionId?: string;
}

export interface MindSuggestionCalibrationRecord {
  id: string;
  suggestionId: string;
  learnerId: string;
  organizationId: string;
  teacherActorId: string;
  action: "accept" | "edit" | "dismiss";
  wasEdited: boolean;
  targetSkill?: string;
  l1TransferPattern?: string;
  createdAt: string;
}
