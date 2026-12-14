import type { PricingPlan } from "./user";

export interface PlatformMetricsSummary {
  activeLearnersMonthly: number;
  totalOrganizations: number;
  totalAITokensRecorded: number;
  monthlyRecurringRevenue: number | null;
  systemErrorRatePercent: number | null;
  generatedAt: string;
  limitations: string[];
}

export interface AdminOrgOverview {
  id: string;
  name: string;
  plan: PricingPlan;
  studentCount: number;
  status: "active" | "suspended";
  createdAt: string;
}

export interface PlatformAdminSnapshot {
  metrics: PlatformMetricsSummary;
  organizations: AdminOrgOverview[];
}

export interface PlatformOrganizationStatusUpdate {
  organizationId: string;
  status: "active" | "suspended";
}

export type PhonemicPatternKey =
  | "coda_weakening"
  | "s_cluster_epenthesis"
  | "dental_fricative_th"
  | "vowel_tense_lax_i"
  | "bilabial_labiodental_bv"
  | "stress_rhythm_intonation";

export type CohortL1VarietyKey = "es-DO" | "es-PR" | "es-MX" | "es-CO" | "other";

export interface CohortPhonemicCell {
  patternKey: PhonemicPatternKey;
  label: string;
  ipaContrast: string;
  affectedLearnerCount: number;
  occurrenceCount: number;
  prevalencePercent: number;
  avgIntelligibilityScore: number;
  severity: "low" | "moderate" | "priority";
  l1Breakdown: Record<"es-DO" | "es-PR" | "es-MX" | "es-CO" | "other", number>;
  recommendedTeacherMove: string;
  exampleWords: string[];
}

export interface CohortPhonemicHeatmapReport {
  organizationId: string;
  courseId?: string;
  cohortLabel: string;
  generatedAt: string;
  privacyMode: "cohort_aggregate" | "teacher_instructional";
  minPrivacyThreshold: number;
  totalLearnersEvaluated: number;
  suppressedForPrivacy: boolean;
  privacyNotice?: string;
  l1Distribution: Record<"es-DO" | "es-PR" | "es-MX" | "es-CO" | "other", number>;
  cells: CohortPhonemicCell[];
  topPriorityPatterns: PhonemicPatternKey[];
}

export type SevenSkillKey =
  | "listening"
  | "speaking"
  | "reading"
  | "writing"
  | "vocabulary"
  | "grammar"
  | "phonetics";

export interface LearnerLiveSkillProfile {
  learnerId: string;
  organizationId: string;
  hasLiveEvidence: boolean;
  cefrLevel: string;
  l1SourceLanguage: string;
  skills: Record<SevenSkillKey, number>;
  evidenceCounts: {
    spokenArtifacts: number;
    completedLessons: number;
    activeOverrides: number;
  };
  observedL1TransferPatterns: Array<{
    patternKey: PhonemicPatternKey;
    label: string;
    occurrences: number;
    avgIntelligibilityScore: number;
    teachingNote: string;
  }>;
  generatedAt: string;
}
