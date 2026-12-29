import type { CefrLevel, LearnerContext, LearnerRecommendationAction } from "./learner";
import type { ProductBridgeV1 } from "./signature-experience";

export interface CoachSessionFocus {
  cefr?: CefrLevel;
  courseId?: string;
  lessonId?: string;
  packId?: string;
  packTitle?: string;
  scenarioRole?: string;
  learnerGoal?: string;
  starterPhrases?: string[];
  suggestedTurns?: number;
  learnModuleLink?: string;
  returnPath?: string;
  l1Profile?: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  accentLocale?: string;
  accentLabel?: string;
  speakingRate?: number;
  twistPrompt?: string;
  goals?: string[];
  pronunciationTargets?: string[];
  fluencyTargets?: string[];
  recommendedActions?: LearnerRecommendationAction[];
}

export interface CoachTranscriptMessage {
  sender: "coach" | "learner";
  text: string;
  timestamp: string;
}

export interface CoachSession {
  id: string;
  learnerId: string;
  mode?: "learner" | "educator_professional";
  status: "active" | "completed";
  focus: CoachSessionFocus;
  transcript: CoachTranscriptMessage[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  expiresAt?: string;
}

export interface CoachSessionStartResult {
  session: CoachSession;
  learnerContext: LearnerContext;
}

export interface CoachSessionEndResult {
  session: CoachSession;
  returnBridge: ProductBridgeV1;
}

export type SpeechSynthesisVoiceId =
  | "en-US-Neural2-F"
  | "en-US-WaveNet-D"
  | "en-US-Standard-C"
  | "en-US-Journey-F"
  | "en-GB-Neural2-A"
  | "en-AU-Neural2-A"
  | "en-IN-Neural2-A";

export interface SpeechSynthesisConfig {
  voiceId: SpeechSynthesisVoiceId;
  speakingRate: number; // 0.8 to 1.2
  pitch: number;
  audioEncoding: "MP3" | "OGG_OPUS" | "LINEAR16";
}

export interface PhonemicAlignmentSegment {
  word: string;
  expectedIpa: string;
  observedIpa?: string;
  isStressed: boolean;
  isTransferPoint: boolean;
  transferCategory?: string;
  score: number; // 0 to 1
  startTimeMs: number;
  endTimeMs: number;
}

export interface TurnSpeechMetrics {
  speechOnsetLatencyMs: number;
  durationMs: number;
  wpm: number;
  articulationRate: number;
  pauseCount: number;
}

export interface TurnDiagnosticReport {
  turnId: string;
  intelligibilityScore: number;
  fluencyScore: number;
  alignmentSegments: PhonemicAlignmentSegment[];
  metrics: TurnSpeechMetrics;
  transferFlags: string[];
  remediationSuggestions: string[];
}

export interface CascadedDialogueTurn {
  id: string;
  sessionId: string;
  learnerTranscript: string;
  coachResponseText: string;
  coachingCue?: string;
  recastSuggestion?: string;
  goalAchieved?: boolean;
  twistTriggered?: boolean;
  evaluationSource?: "multimodal_audio" | "transcript_ai" | "deterministic_fallback";
  audioUrl?: string;
  audioBase64?: string;
  audioContentType?: string;
  synthesizedVoice: SpeechSynthesisVoiceId;
  latencyMs: number;
  diagnostics?: TurnDiagnosticReport;
  timestamp: string;
}

export interface CoachStreamingTokenRequest {
  sessionId: string;
  targetCefr?: CefrLevel;
}

export interface CoachStreamingTokenResponse {
  token: string;
  expiresAt: string;
  wsUrl: string;
  model: string;
  audioSampleRateHz: number;
  systemInstruction: string;
  fallbackAvailable: boolean;
  mode?: "live_gemini" | "cascaded_hd";
  softGatedReason?: string;
}

export interface SelectivePhonemeEvidence {
  phoneme: string;
  category: string; // e.g. "coda_weakening", "s_cluster_epenthesis", "liquid_neutralization"
  observedIpa?: string;
  expectedIpa: string;
  score: number; // 0 to 1
  sampleWord: string;
  targetWord: string;
}

export interface CoachSelectiveEvidenceSubmission {
  sessionId: string;
  turnId: string;
  spokenText?: string;
  intelligibilityScore: number;
  fluencyScore?: number;
  phonemeEvidences: SelectivePhonemeEvidence[];
  backgroundNoiseDetected?: boolean;
}


