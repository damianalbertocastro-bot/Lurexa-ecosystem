export type TeachCefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type TeachEvidenceStatus = "draft" | "submitted" | "verified" | "rejected";
export type TeachEvidenceReviewDecision = "verified" | "rejected";
export type TeachEnrollmentStatus = "active" | "completed" | "paused";
export type TeachRecommendationStatus = "active" | "dismissed" | "completed";
export type TeachAssessmentStatus = "requested" | "in_review" | "completed" | "rejected" | "cancelled";
export type TeachAssessmentDomain = "cefr" | "teaching-competency";

export interface EducatorCompetency {
  id: string;
  name: string;
  level: number;
  targetLevel?: number;
  updatedAt: string;
}

export interface VerifiedEducatorCompetency {
  id: string;
  name: string;
  level: number;
  assessorId: string;
  assessmentId: string;
  verifiedAt: string;
}

export type EducatorApprovalStatus = "pending_approval" | "approved" | "rejected";

export interface EducatorProfile {
  userId: string;
  displayName: string;
  status?: EducatorApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  headline?: string;
  cefrLevel?: TeachCefrLevel;
  verifiedCefrLevel?: TeachCefrLevel;
  targetCefrLevel?: TeachCefrLevel;
  teachingExperienceYears?: number;
  interests: string[];
  goals: string[];
  competencies: EducatorCompetency[];
  verifiedCompetencies?: VerifiedEducatorCompetency[];
  communityContributionScore?: number;
  createdAt: string;
  updatedAt: string;
}

export type TeachCoursePathway = "formation" | "practicing" | "both";

export interface TeachSupportModel {
  aiGuided: boolean;
  humanMentorReview: boolean;
}

export type TeachModuleInteractiveBlock =
  | {
      id: string;
      type: "concept_brief";
      title: string;
      summary: string;
      keyTakeaways: string[];
      cefrCompanionFocus?: "MED" | "ONLINE" | "PLURI" | "INTERACTION";
    }
  | {
      id: string;
      type: "classroom_audio_model";
      title: string;
      speakerRole: string;
      accentLocale: "en-US" | "en-GB" | "en-AU" | "en-IN";
      transcript: string;
      noticePrompt: string;
    }
  | {
      id: string;
      type: "error_diagnosis_drill";
      title: string;
      learnerProfile: "es-DO" | "es-PR" | "es-MX" | "es-CO";
      learnerUtterance: string;
      prompt: string;
      options: Array<{ id: string; label: string; isCorrect: boolean; rationale: string }>;
    }
  | {
      id: string;
      type: "l1_contrastive_lab";
      title: string;
      l1Code: "es-DO" | "es-PR" | "es-MX" | "es-CO";
      featureName: string;
      wordA: string;
      wordB: string;
      ipaA: string;
      ipaB: string;
      teachingCue: string;
    }
  | {
      id: string;
      type: "lesson_stage_builder";
      title: string;
      scenario: string;
      targetCefr: TeachCefrLevel;
      requiredStages: string[];
      exampleCcq: string;
    }
  | {
      id: string;
      type: "micro_teaching_sim";
      title: string;
      scenarioId: string;
      learnerPersona: string;
      learnerL1: "es-DO" | "es-PR" | "es-MX" | "es-CO";
      targetCefr: TeachCefrLevel;
      openingLearnerUtterance: string;
      teacherGoal: string;
    }
  | {
      id: string;
      type: "reflection_check";
      title: string;
      prompt: string;
      minChars: number;
      competencyId: string;
    };

export interface ClassroomSimulationRubric {
  tttRatioPercent: number;
  sttRatioPercent: number;
  icqCcqScore: number;
  recastQualityScore: number;
  l1AwarenessScore: number;
  intelligibilityFirstScore: number;
  overallScore: number;
  strengths: string[];
  nextMoves: string[];
  evaluationSource: "mind_ai" | "deterministic_fallback";
}

export interface ClassroomSimulationTurn {
  sender: "teacher" | "student";
  speakerName: string;
  text: string;
  timestamp: string;
  audioBase64?: string;
  audioContentType?: string;
}

export interface TeachCourseModule {
  id: string;
  title: string;
  description?: string;
  order: number;
  competencyIds: string[];
  evidenceRequired?: boolean;
  blocks?: TeachModuleInteractiveBlock[];
}

export interface TeachCourse {
  id: string;
  title: string;
  description: string;
  track: "english-proficiency" | "teaching-practice" | "assessment" | "ai-digital" | "course-design";
  pathway?: TeachCoursePathway;
  epgDomain?: string;
  supportModel?: TeachSupportModel;
  cefrTarget?: TeachCefrLevel;
  competencyIds: string[];
  modules: TeachCourseModule[];
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeachEnrollment {
  id: string;
  userId: string;
  courseId: string;
  status: TeachEnrollmentStatus;
  completedModuleIds: string[];
  progressPercent: number;
  enrolledAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface TeachCommunityReply {
  id: string;
  userId: string;
  authorName: string;
  glow: string;
  grow: string;
  nextMove: string;
  createdAt: string;
}

export interface TeachCommunityPost {
  id: string;
  userId: string;
  authorName: string;
  circleId?: string;
  title: string;
  body: string;
  tags: string[];
  evidenceEligible?: boolean;
  replies?: TeachCommunityReply[];
  createdAt: string;
  updatedAt: string;
}

export interface TeachEvidenceSubmission {
  id: string;
  userId: string;
  title: string;
  description: string;
  type: "artifact" | "reflection" | "practice" | "peer-contribution" | "teaching-simulation";
  competencyIds: string[];
  courseId?: string;
  moduleId?: string;
  resourceUrl?: string;
  status: TeachEvidenceStatus;
  reviewerId?: string;
  reviewerNote?: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  verifiedAt?: string;
  educatorDisplayName?: string;
  educatorEmail?: string;
}

export interface TeachAssessmentRequest {
  id: string;
  userId: string;
  domains: TeachAssessmentDomain[];
  requestedCompetencyIds: string[];
  status: TeachAssessmentStatus;
  educatorNote?: string;
  rejectionReason?: string;
  paidTransactionId?: string;
  educatorDisplayName?: string;
  educatorEmail?: string;
  requestedAt: string;
  updatedAt: string;
  assessorId?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface TeachAssessmentResult {
  id: string;
  assessmentId: string;
  userId: string;
  assessorId: string;
  verifiedCefrLevel?: TeachCefrLevel;
  verifiedCompetencies: VerifiedEducatorCompetency[];
  summary: string;
  rubricVersion: string;
  completedAt: string;
}

export interface TeachCredentialRequirement {
  id: string;
  type: "course-completion" | "verified-evidence" | "competency-level" | "cefr-level";
  courseId?: string;
  competencyId?: string;
  minimumLevel?: number;
  cefrLevel?: TeachCefrLevel;
  minimumCount?: number;
}

export type TeachCredentialTrack =
  | "pedagogy_micro_credential"
  | "english_teaching_certification";

export interface TeachCredentialDefinition {
  id: string;
  name: string;
  description: string;
  requirements: TeachCredentialRequirement[];
  active: boolean;
  credentialTrack?: TeachCredentialTrack;
  guidedRosterEligible?: boolean;
}

export interface TeachDualAxisReadiness {
  verifiedCefrLevel: TeachCefrLevel | null;
  pedagogyMicroCredentials: {
    minimumCefr: "B1";
    eligibleForT1T2: boolean;
    earnedCredentialIds: string[];
  };
  englishTeachingAndGuidedRoster: {
    minimumCefr: "B2";
    verifiedCefrMet: boolean;
    eligibleForEnglishTeachingCertification: boolean;
    eligibleForGuidedRoster: boolean;
    earnedCredentialIds: string[];
  };
}

export interface TeachCredentialAward {
  id: string;
  credentialId: string;
  userId: string;
  awardedAt: string;
  awardedBy: string;
  evidenceIds: string[];
  verificationCode?: string;
}

export interface TeachPublicCredentialRecord {
  verificationCode: string;
  credentialId: string;
  credentialName: string;
  credentialDescription: string;
  educatorDisplayName: string;
  issuer: "Lurexa Learning Technologies";
  awardedAt: string;
  status: "valid" | "revoked";
}

export interface TeachRecommendation {
  id: string;
  userId: string;
  title: string;
  rationale: string;
  actionLabel: string;
  actionHref: string;
  priority: "low" | "medium" | "high";
  status: TeachRecommendationStatus;
  sourceEvidenceIds: string[];
  createdAt: string;
}

export interface TeachEvidenceReviewResult {
  evidence: TeachEvidenceSubmission;
  newlyAwardedCredentials: TeachCredentialAward[];
  recommendation: TeachRecommendation | null;
  blockedByCommercialTier?: boolean;
  blockedCredentialIds?: string[];
  commercialGateNote?: string;
}

export interface TeachAssessmentReviewResult {
  assessment: TeachAssessmentRequest;
  result: TeachAssessmentResult;
  newlyAwardedCredentials: TeachCredentialAward[];
  recommendation: TeachRecommendation | null;
  blockedByCommercialTier?: boolean;
  blockedCredentialIds?: string[];
  commercialGateNote?: string;
}

export type TeachCompetencyLevel = "T1" | "T2" | "T3" | "T4" | "T5";

export interface T1LessonPlanStage {
  stage: "warmup" | "presentation" | "guided_practice" | "independent_practice" | "assessment_closure";
  allocatedMinutes: number;
  teacherActions: string;
  studentActions: string;
  formativeCheckStrategy: string;
}

export interface T1CompetencyMatrix {
  lessonStructure: {
    warmUpPresence: boolean;
    explicitObjectiveStated: boolean;
    guidedPracticeIncluded: boolean;
    independentProductionIncluded: boolean;
    closurePresent: boolean;
  };
  objectiveAlignment: {
    bloomTaxonomyLevel: "remember" | "understand" | "apply" | "analyze" | "evaluate" | "create";
    cefrTargetLevel: TeachCefrLevel;
    measurableOutcomeDefined: boolean;
  };
  formativeChecks: {
    checkFrequencyPerLesson: number;
    feedbackStrategy: "immediate_corrective" | "delayed_peer" | "self_reflection";
    scaffoldingNotesProvided: boolean;
  };
  instructionalPacing: {
    totalDurationMinutes: number;
    teacherTalkTimeRatio: number;
    studentPracticeRatio: number;
  };
}

export interface T1CapstoneSubmission {
  id: string;
  educatorId: string;
  moduleCode: "T1_COHERENT_LESSON";
  title: string;
  targetCefr: TeachCefrLevel;
  lessonPlanArtifact: T1LessonPlanStage[];
  reflectiveRationale: {
    whyThisObjective: string;
    howL1TransferIsAddressed: string;
    differentiationStrategy: string;
  };
  recordedMicroTeachingUrl?: string;
  status: TeachEvidenceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface T1EvaluationDimension {
  score: number;
  maxScore: number;
  feedback: string;
}

export interface T1EvaluationRubric {
  rubricId: "T1_RUBRIC_V1";
  rubricVersion?: string;
  reviewStatus?: "pending_human_review" | "human_verified";
  authority?: "mind_provisional" | "human_teacher";
  dimensionScores: {
    coherenceAndStructure: T1EvaluationDimension;
    objectiveMeasurability: T1EvaluationDimension;
    studentCenteredPacing: T1EvaluationDimension;
    formativeFeedbackScaffolding: T1EvaluationDimension;
  };
  totalScore: number;
  passed: boolean;
  recommendationsForT2: string[];
  evaluatedAt: string;
  evaluatorType: "mind_automated" | "peer_mentor" | "master_trainer";
}

