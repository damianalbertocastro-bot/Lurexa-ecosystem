import type {
  CohortL1VarietyKey,
  CohortPhonemicCell,
  CohortPhonemicHeatmapReport,
  LearnerLiveSkillProfile,
  PhonemicPatternKey,
  SevenSkillKey,
} from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";

export interface CohortPhonemicPatternDefinition {
  patternKey: PhonemicPatternKey;
  label: string;
  ipaContrast: string;
  recommendedTeacherMove: string;
  exampleWords: string[];
}

/**
 * Contrastive Multi-L1 -> Global English phonemic pattern catalog.
 * Strictly prioritizes communicative intelligibility and clarity — never accent erasure.
 */
export const COHORT_PHONEMIC_PATTERNS: readonly CohortPhonemicPatternDefinition[] = [
  {
    patternKey: "coda_weakening",
    label: "Final Consonant & Morpheme Clarity",
    ipaContrast: "/-t, -d, -s, -ed/",
    recommendedTeacherMove:
      "Model crisp word-final stops and regular past/plural endings in functional phrases so listeners clearly distinguish tense and number.",
    exampleWords: ["worked", "asked", "next", "guests", "cards"],
  },
  {
    patternKey: "s_cluster_epenthesis",
    label: "Initial /s/ Consonant Clusters",
    ipaContrast: "/sp-, st-, sk-/ (direct /s/ onset)",
    recommendedTeacherMove:
      "Cue a continuous breathy /s/ onset before /p, t, k/ (e.g., 'sss-tudent') to prevent an extra leading vowel while preserving speaker identity.",
    exampleWords: ["school", "student", "speak", "start", "schedule"],
  },
  {
    patternKey: "dental_fricative_th",
    label: "Dental Fricatives (/θ/ & /ð/)",
    ipaContrast: "/θ, ð/ vs /t, d, s/",
    recommendedTeacherMove:
      "Practice gentle tongue-tip airflow on high-frequency meaning-bearing contrasts ('think/tink', 'three/tree', 'this/dis') for clear comprehension.",
    exampleWords: ["think", "thank", "three", "this", "weather"],
  },
  {
    patternKey: "vowel_tense_lax_i",
    label: "Tense vs. Lax High Front Vowels",
    ipaContrast: "/iː/ vs /ɪ/",
    recommendedTeacherMove:
      "Contrast tense /iː/ and relaxed /ɪ/ in everyday and workplace minimal pairs so meaning stays unambiguous in fast conversation.",
    exampleWords: ["ship / sheep", "live / leave", "sit / seat", "fill / feel", "bit / beat"],
  },
  {
    patternKey: "bilabial_labiodental_bv",
    label: "Bilabial /b/ vs. Labiodental /v/",
    ipaContrast: "/b/ vs /v/",
    recommendedTeacherMove:
      "Use light upper-teeth-to-lower-lip vibration cues on meaning-bearing /v/ words ('very', 'vote', 'verify') to support clear listener comprehension.",
    exampleWords: ["very / berry", "vote / boat", "verify", "value", "visit"],
  },
  {
    patternKey: "stress_rhythm_intonation",
    label: "Word Stress, Rhythm & Intonation",
    ipaContrast: "Primary stress & thought-group pacing",
    recommendedTeacherMove:
      "Coach stressed-syllable lengthening and thought-group pausing so key information stands out naturally across Global English varieties.",
    exampleWords: ["REcord / reCORD", "PREsent / preSENT", "comMUnicate", "schedULE", "hospitality"],
  },
] as const;

const PATTERN_BY_KEY: Record<PhonemicPatternKey, CohortPhonemicPatternDefinition> = {
  coda_weakening: COHORT_PHONEMIC_PATTERNS[0],
  s_cluster_epenthesis: COHORT_PHONEMIC_PATTERNS[1],
  dental_fricative_th: COHORT_PHONEMIC_PATTERNS[2],
  vowel_tense_lax_i: COHORT_PHONEMIC_PATTERNS[3],
  bilabial_labiodental_bv: COHORT_PHONEMIC_PATTERNS[4],
  stress_rhythm_intonation: COHORT_PHONEMIC_PATTERNS[5],
};

const SEVEN_SKILLS: readonly SevenSkillKey[] = [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "phonetics",
] as const;

const DEFAULT_MIN_PRIVACY_THRESHOLD = 3;

const INACTIVE_MEMBER_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

const INSTRUCTIONAL_ACTOR_ROLES = new Set([
  "owner",
  "admin",
  "teacher",
  "educator",
  "director",
  "superadmin",
  "super_admin",
]);

const AGGREGATE_ANALYST_ROLES = new Set([
  ...INSTRUCTIONAL_ACTOR_ROLES,
  "analyst",
  "insight_viewer",
]);

export type CohortAnalyticsAuthErrorCode =
  | "INVALID_IDENTIFIER"
  | "UNAUTHORIZED_ACTOR"
  | "CROSS_TENANT_LEARNER"
  | "COURSE_ORG_MISMATCH";

export class CohortAnalyticsAuthorizationError extends Error {
  public readonly code: CohortAnalyticsAuthErrorCode;

  constructor(code: CohortAnalyticsAuthErrorCode, message: string) {
    super(message);
    this.name = "CohortAnalyticsAuthorizationError";
    this.code = code;
  }
}

export interface CohortAnalyticsDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface CohortAnalyticsQuerySnapshot {
  empty?: boolean;
  docs: Array<{ id: string; data(): Record<string, unknown> }>;
}

export interface CohortAnalyticsQueryLike {
  where?(field: string, op: string, value: unknown): CohortAnalyticsQueryLike;
  limit?(count: number): CohortAnalyticsQueryLike;
  get(): Promise<CohortAnalyticsQuerySnapshot>;
}

export interface CohortAnalyticsCollectionLike extends CohortAnalyticsQueryLike {
  doc(id: string): {
    id?: string;
    get(): Promise<CohortAnalyticsDocSnapshot>;
    collection?(name: string): CohortAnalyticsCollectionLike;
  };
}

export interface CohortAnalyticsFirestoreLike {
  collection(name: string): CohortAnalyticsCollectionLike;
}

export interface CohortLearnerProfileInput {
  learnerId: string;
  organizationId?: string;
  courseId?: string;
  cefrLevel?: string;
  l1SourceLanguage?: string;
  l1Variety?: string;
  linguisticProfile?: {
    sourceLanguage?: string;
    knownDifficulties?: Array<{
      phonemeOrPattern: string;
      intelligibilityScore?: number;
      frequency?: number;
    }>;
  };
  linguisticTransferProfile?: {
    sourceLanguage?: string;
    knownDifficulties?: Array<{
      phonemeOrPattern: string;
      intelligibilityScore?: number;
      frequency?: number;
    }>;
  };
  identifiedDominicanTransfers?: string[];
  skillEstimates?: Record<string, number | { score?: number }>;
}

export interface CohortSpokenEvidenceInput {
  id?: string;
  learnerId: string;
  organizationId?: string;
  courseId?: string;
  intelligibilityScore?: number;
  score?: number;
  detectedPatterns?: string[];
  l1TransferPatternsDetected?: string[];
  evaluation?: {
    intelligibilityScore?: number;
    score?: number;
    detectedPatterns?: string[];
  };
  phonemeEvaluations?: Array<{
    phoneme: string;
    intelligibilityScore?: number;
    isIntelligible?: boolean;
    errorType?: string;
  }>;
  observedAt?: string;
}

export interface LearnerProgressRecordInput {
  lessonId?: string;
  courseId?: string;
  organizationId?: string;
  completed?: boolean;
  bestScore?: number;
  attempts?: Array<{
    score?: number;
    maxScore?: number;
    passed?: boolean;
    activityType?: string;
    competencyIds?: string[];
  }>;
}

export interface BuildCohortPhonemicHeatmapInput {
  organizationId: string;
  courseId?: string;
  cohortLabel?: string;
  l1Filter?: CohortL1VarietyKey | "all";
  privacyMode: "cohort_aggregate" | "teacher_instructional";
  minPrivacyThreshold?: number;
  learnerProfiles: readonly CohortLearnerProfileInput[];
  spokenEvidence: readonly CohortSpokenEvidenceInput[];
  now?: Date;
}

export interface BuildLearnerLiveSkillProfileInput {
  learnerId: string;
  organizationId: string;
  learnerProfile?: CohortLearnerProfileInput | null;
  spokenEvidence: readonly CohortSpokenEvidenceInput[];
  progressRecords: readonly LearnerProgressRecordInput[];
  activeOverridesCount?: number;
  now?: Date;
}

function createEmptyL1Map(): Record<CohortL1VarietyKey, number> {
  return {
    "es-DO": 0,
    "es-PR": 0,
    "es-MX": 0,
    "es-CO": 0,
    other: 0,
  };
}

function createEmptySkillRecord(): Record<SevenSkillKey, number> {
  return {
    listening: 0,
    speaking: 0,
    reading: 0,
    writing: 0,
    vocabulary: 0,
    grammar: 0,
    phonetics: 0,
  };
}

function assertSafeIdentifier(value: string, label: string): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new CohortAnalyticsAuthorizationError("INVALID_IDENTIFIER", `Invalid ${label}.`);
  }
  return trimmed;
}

function normalizeScoreTo100(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return null;
  const scaled = raw > 0 && raw <= 1 ? raw * 100 : raw;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

export function normalizeL1Variety(raw?: string | null): CohortL1VarietyKey {
  if (typeof raw !== "string" || !raw.trim()) return "other";
  const normalized = raw.trim().toLowerCase().replace(/_/g, "-");
  if (normalized === "es-do" || normalized.startsWith("es-do-") || normalized.includes("dominican")) {
    return "es-DO";
  }
  if (normalized === "es-pr" || normalized.startsWith("es-pr-") || normalized.includes("puerto")) {
    return "es-PR";
  }
  if (normalized === "es-mx" || normalized.startsWith("es-mx-") || normalized.includes("mexic")) {
    return "es-MX";
  }
  if (normalized === "es-co" || normalized.startsWith("es-co-") || normalized.includes("colomb")) {
    return "es-CO";
  }
  return "other";
}

/**
 * Maps Dominican Spanish & Multi-L1 transfer pattern labels into one of the
 * six canonical `PhonemicPatternKey` identifiers.
 */
export function normalizePhonemicPatternKey(rawPattern: string): PhonemicPatternKey | null {
  if (typeof rawPattern !== "string") return null;
  const trimmed = rawPattern.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  const slug = lower.replace(/[^a-z0-9θðɪː]+/g, "_").replace(/^_+|_+$/g, "");

  // Positive verification markers are not transfer breakdowns.
  if (lower.includes("control verified") || lower.includes("mastered")) {
    return null;
  }

  // Direct canonical keys
  if (slug === "coda_weakening") return "coda_weakening";
  if (slug === "s_cluster_epenthesis") return "s_cluster_epenthesis";
  if (slug === "dental_fricative_th") return "dental_fricative_th";
  if (slug === "vowel_tense_lax_i") return "vowel_tense_lax_i";
  if (slug === "bilabial_labiodental_bv") return "bilabial_labiodental_bv";
  if (slug === "stress_rhythm_intonation") return "stress_rhythm_intonation";

  // 1. Coda weakening / final consonant deletion / uninflected -ed endings
  if (
    slug.includes("coda") ||
    slug.includes("final_consonant") ||
    slug.includes("final_stop") ||
    slug.includes("past_tense_ed") ||
    slug.includes("uninflected") ||
    slug.includes("ed_deletion") ||
    slug.includes("do_eng_pro_001") ||
    slug.includes("do_eng_pro_006") ||
    lower === "-d" ||
    lower === "/-d/" ||
    lower === "-t" ||
    lower === "/-t/"
  ) {
    return "coda_weakening";
  }

  // 2. Initial /s/ cluster epenthesis
  if (
    slug.includes("epenthesis") ||
    slug.includes("s_cluster") ||
    slug.includes("initial_s") ||
    slug.includes("do_eng_pro_002") ||
    lower.includes("/st-/") ||
    lower.includes("/sp-/") ||
    lower.includes("/sk-/") ||
    lower === "st-" ||
    lower === "sp-" ||
    lower === "sk-" ||
    slug.includes("eschool") ||
    slug.includes("estudent")
  ) {
    return "s_cluster_epenthesis";
  }

  // 3. Dental fricatives /θ/ and /ð/
  if (
    slug.includes("dental_fricative") ||
    slug.includes("th_stopping") ||
    slug.includes("th_fronting") ||
    slug.includes("interdental") ||
    slug.includes("do_eng_pro_003") ||
    lower.includes("θ") ||
    lower.includes("ð") ||
    slug === "th"
  ) {
    return "dental_fricative_th";
  }

  // 4. Tense vs. lax high front vowels /iː/ vs /ɪ/
  if (
    slug.includes("vowel_tense_lax") ||
    slug.includes("tense_lax") ||
    slug.includes("ship_sheep") ||
    slug.includes("live_leave") ||
    slug.includes("sit_seat") ||
    slug.includes("high_front_vowel") ||
    slug.includes("short_i") ||
    slug.includes("long_e") ||
    slug.includes("do_eng_pro_004") ||
    lower.includes("ɪ") ||
    lower.includes("iː")
  ) {
    return "vowel_tense_lax_i";
  }

  // 5. Bilabial /b/ vs. labiodental /v/
  if (
    slug.includes("bilabial") ||
    slug.includes("labiodental") ||
    slug.includes("b_v") ||
    slug.includes("v_b") ||
    slug.includes("bv_confusion") ||
    slug.includes("do_eng_pro_005") ||
    lower === "v" ||
    lower === "/v/" ||
    lower === "/b/ vs /v/"
  ) {
    return "bilabial_labiodental_bv";
  }

  // 6. Stress, rhythm, intonation, prosody
  if (
    slug.includes("stress") ||
    slug.includes("rhythm") ||
    slug.includes("intonation") ||
    slug.includes("prosody") ||
    slug.includes("connected_speech") ||
    slug.includes("do_eng_pro_007")
  ) {
    return "stress_rhythm_intonation";
  }

  return null;
}

function extractProfileL1Raw(profile: CohortLearnerProfileInput | null | undefined): string | undefined {
  if (!profile) return undefined;
  return (
    profile.l1Variety ??
    profile.l1SourceLanguage ??
    profile.linguisticProfile?.sourceLanguage ??
    profile.linguisticTransferProfile?.sourceLanguage
  );
}

function extractEvidenceIntelligibilityScore(evidence: CohortSpokenEvidenceInput): number | null {
  return (
    normalizeScoreTo100(evidence.evaluation?.intelligibilityScore) ??
    normalizeScoreTo100(evidence.intelligibilityScore) ??
    normalizeScoreTo100(evidence.evaluation?.score) ??
    normalizeScoreTo100(evidence.score)
  );
}

function extractEvidenceSpeakingScore(evidence: CohortSpokenEvidenceInput): number | null {
  return (
    normalizeScoreTo100(evidence.evaluation?.score) ??
    normalizeScoreTo100(evidence.score) ??
    normalizeScoreTo100(evidence.evaluation?.intelligibilityScore) ??
    normalizeScoreTo100(evidence.intelligibilityScore)
  );
}

function extractEvidencePatternKeys(evidence: CohortSpokenEvidenceInput): PhonemicPatternKey[] {
  const keys: PhonemicPatternKey[] = [];
  const rawSources: string[] = [
    ...(Array.isArray(evidence.evaluation?.detectedPatterns)
      ? evidence.evaluation!.detectedPatterns
      : []),
    ...(Array.isArray(evidence.detectedPatterns) ? evidence.detectedPatterns : []),
    ...(Array.isArray(evidence.l1TransferPatternsDetected)
      ? evidence.l1TransferPatternsDetected
      : []),
  ];

  for (const raw of rawSources) {
    const normalized = normalizePhonemicPatternKey(raw);
    if (normalized) {
      keys.push(normalized);
    }
  }

  if (Array.isArray(evidence.phonemeEvaluations)) {
    for (const evaluation of evidence.phonemeEvaluations) {
      const score = normalizeScoreTo100(evaluation.intelligibilityScore);
      const isBreakdown =
        evaluation.isIntelligible === false ||
        (score !== null && score < 80) ||
        Boolean(evaluation.errorType);
      if (!isBreakdown) continue;
      const fromPhoneme = normalizePhonemicPatternKey(evaluation.phoneme);
      const fromErrorType = evaluation.errorType
        ? normalizePhonemicPatternKey(evaluation.errorType)
        : null;
      const resolved = fromPhoneme ?? fromErrorType;
      if (resolved) {
        keys.push(resolved);
      }
    }
  }

  return keys;
}

function extractProfilePatterns(
  profile: CohortLearnerProfileInput | null | undefined,
): Array<{ patternKey: PhonemicPatternKey; occurrences: number; intelligibilityScore: number | null }> {
  if (!profile) return [];
  const entries: Array<{
    patternKey: PhonemicPatternKey;
    occurrences: number;
    intelligibilityScore: number | null;
  }> = [];

  const difficulties = [
    ...(profile.linguisticProfile?.knownDifficulties ?? []),
    ...(profile.linguisticTransferProfile?.knownDifficulties ?? []),
  ];
  for (const diff of difficulties) {
    const key = normalizePhonemicPatternKey(diff.phonemeOrPattern);
    if (!key) continue;
    const freq =
      typeof diff.frequency === "number" && Number.isFinite(diff.frequency) && diff.frequency >= 1
        ? Math.floor(diff.frequency)
        : 1;
    entries.push({
      patternKey: key,
      occurrences: freq,
      intelligibilityScore: normalizeScoreTo100(diff.intelligibilityScore),
    });
  }

  if (Array.isArray(profile.identifiedDominicanTransfers)) {
    for (const raw of profile.identifiedDominicanTransfers) {
      const key = normalizePhonemicPatternKey(raw);
      if (!key) continue;
      entries.push({
        patternKey: key,
        occurrences: 1,
        intelligibilityScore: null,
      });
    }
  }

  return entries;
}

function computeCellSeverity(
  affectedLearnerCount: number,
  occurrenceCount: number,
  prevalencePercent: number,
  avgIntelligibilityScore: number,
  hasScore: boolean,
): "low" | "moderate" | "priority" {
  if (affectedLearnerCount === 0 && occurrenceCount === 0) {
    return "low";
  }
  if (prevalencePercent >= 40 || (hasScore && avgIntelligibilityScore < 65)) {
    return "priority";
  }
  if (prevalencePercent >= 20 || (hasScore && avgIntelligibilityScore < 78)) {
    return "moderate";
  }
  return "low";
}

function severityRank(severity: "low" | "moderate" | "priority"): number {
  if (severity === "priority") return 3;
  if (severity === "moderate") return 2;
  return 1;
}

/**
 * Pure cohort phonemic heatmap builder with strict k-anonymity suppression
 * when `privacyMode === "cohort_aggregate"` and cohort size is below threshold.
 */
export function buildCohortPhonemicHeatmap(
  input: BuildCohortPhonemicHeatmapInput,
): CohortPhonemicHeatmapReport {
  const generatedAt = (input.now ?? new Date()).toISOString();
  const minPrivacyThreshold =
    typeof input.minPrivacyThreshold === "number" &&
    Number.isFinite(input.minPrivacyThreshold) &&
    input.minPrivacyThreshold >= 1
      ? Math.floor(input.minPrivacyThreshold)
      : DEFAULT_MIN_PRIVACY_THRESHOLD;

  const cohortLabel =
    typeof input.cohortLabel === "string" && input.cohortLabel.trim()
      ? input.cohortLabel.trim()
      : input.courseId
        ? `Course ${input.courseId}`
        : `Organization ${input.organizationId}`;

  const profileByLearner = new Map<string, CohortLearnerProfileInput>();
  for (const profile of input.learnerProfiles) {
    if (!profile.learnerId?.trim()) continue;
    if (profile.organizationId && profile.organizationId !== input.organizationId) continue;
    if (input.courseId && profile.courseId && profile.courseId !== input.courseId) continue;
    profileByLearner.set(profile.learnerId, profile);
  }

  const scopedEvidence = input.spokenEvidence.filter((ev) => {
    if (!ev.learnerId?.trim()) return false;
    if (ev.organizationId && ev.organizationId !== input.organizationId) return false;
    if (input.courseId && ev.courseId && ev.courseId !== input.courseId) return false;
    return true;
  });

  // Collect all distinct learners in this cohort (from profiles + spoken evidence).
  const learnerL1Map = new Map<string, CohortL1VarietyKey>();
  for (const [learnerId, profile] of profileByLearner.entries()) {
    learnerL1Map.set(learnerId, normalizeL1Variety(extractProfileL1Raw(profile)));
  }
  for (const ev of scopedEvidence) {
    if (!learnerL1Map.has(ev.learnerId)) {
      learnerL1Map.set(ev.learnerId, "other");
    }
  }

  // Apply optional L1 filter.
  const activeL1Filter =
    input.l1Filter && input.l1Filter !== "all" ? input.l1Filter : null;
  const evaluatedLearnerIds = new Set<string>();
  const l1Distribution = createEmptyL1Map();

  for (const [learnerId, l1Variety] of learnerL1Map.entries()) {
    if (activeL1Filter && l1Variety !== activeL1Filter) continue;
    evaluatedLearnerIds.add(learnerId);
    l1Distribution[l1Variety] += 1;
  }

  const totalLearnersEvaluated = evaluatedLearnerIds.size;

  // Enforce k-anonymity suppression for aggregate institutional dashboards (insight.lurexa.org).
  if (
    input.privacyMode === "cohort_aggregate" &&
    totalLearnersEvaluated < minPrivacyThreshold
  ) {
    const suppressedCells: CohortPhonemicCell[] = COHORT_PHONEMIC_PATTERNS.map((pattern) => ({
      patternKey: pattern.patternKey,
      label: pattern.label,
      ipaContrast: pattern.ipaContrast,
      affectedLearnerCount: 0,
      occurrenceCount: 0,
      prevalencePercent: 0,
      avgIntelligibilityScore: 0,
      severity: "low",
      l1Breakdown: createEmptyL1Map(),
      recommendedTeacherMove: pattern.recommendedTeacherMove,
      exampleWords: [...pattern.exampleWords],
    }));

    return {
      organizationId: input.organizationId,
      ...(input.courseId ? { courseId: input.courseId } : {}),
      cohortLabel,
      generatedAt,
      privacyMode: input.privacyMode,
      minPrivacyThreshold,
      totalLearnersEvaluated,
      suppressedForPrivacy: true,
      privacyNotice: `Cohort size (${totalLearnersEvaluated}) is below the minimum k-anonymity privacy threshold (${minPrivacyThreshold}). Phonemic breakdown cells and subgroup counts are suppressed to prevent learner re-identification in insight.lurexa.org.`,
      l1Distribution: createEmptyL1Map(),
      cells: suppressedCells,
      topPriorityPatterns: [],
    };
  }

  // Accumulate metrics across the 6 canonical patterns.
  type PatternBucket = {
    affectedLearners: Set<string>;
    evidencePatternLearners: Set<string>;
    occurrenceCount: number;
    scores: number[];
    l1Affected: Record<CohortL1VarietyKey, number>;
  };

  const buckets = new Map<PhonemicPatternKey, PatternBucket>();
  for (const pattern of COHORT_PHONEMIC_PATTERNS) {
    buckets.set(pattern.patternKey, {
      affectedLearners: new Set<string>(),
      evidencePatternLearners: new Set<string>(),
      occurrenceCount: 0,
      scores: [],
      l1Affected: createEmptyL1Map(),
    });
  }

  // 1. Accumulate from spoken evidence (primary live acoustic/diagnostic evidence).
  for (const ev of scopedEvidence) {
    if (!evaluatedLearnerIds.has(ev.learnerId)) continue;
    const learnerL1 = learnerL1Map.get(ev.learnerId) ?? "other";
    const score = extractEvidenceIntelligibilityScore(ev);
    const patternKeys = extractEvidencePatternKeys(ev);

    for (const patternKey of patternKeys) {
      const bucket = buckets.get(patternKey);
      if (!bucket) continue;
      if (!bucket.affectedLearners.has(ev.learnerId)) {
        bucket.affectedLearners.add(ev.learnerId);
        bucket.l1Affected[learnerL1] += 1;
      }
      bucket.evidencePatternLearners.add(ev.learnerId);
      bucket.occurrenceCount += 1;
      if (score !== null) {
        bucket.scores.push(score);
      }
    }
  }

  // 2. Supplement from learner profiles for learners without spoken evidence for that pattern.
  for (const learnerId of evaluatedLearnerIds) {
    const profile = profileByLearner.get(learnerId);
    if (!profile) continue;
    const learnerL1 = learnerL1Map.get(learnerId) ?? "other";
    const profilePatterns = extractProfilePatterns(profile);

    for (const entry of profilePatterns) {
      const bucket = buckets.get(entry.patternKey);
      if (!bucket) continue;
      if (bucket.evidencePatternLearners.has(learnerId)) {
        // Already observed in live spoken evidence for this learner; avoid double counting.
        continue;
      }
      if (!bucket.affectedLearners.has(learnerId)) {
        bucket.affectedLearners.add(learnerId);
        bucket.l1Affected[learnerL1] += 1;
      }
      bucket.occurrenceCount += entry.occurrences;
      if (entry.intelligibilityScore !== null) {
        bucket.scores.push(entry.intelligibilityScore);
      }
    }
  }

  const cells: CohortPhonemicCell[] = COHORT_PHONEMIC_PATTERNS.map((pattern) => {
    const bucket = buckets.get(pattern.patternKey)!;
    const affectedLearnerCount = bucket.affectedLearners.size;
    const occurrenceCount = bucket.occurrenceCount;
    const prevalencePercent =
      totalLearnersEvaluated > 0
        ? Math.round((affectedLearnerCount / totalLearnersEvaluated) * 100)
        : 0;
    const hasScore = bucket.scores.length > 0;
    const avgIntelligibilityScore = hasScore
      ? Math.round(bucket.scores.reduce((sum, val) => sum + val, 0) / bucket.scores.length)
      : 0;
    const severity = computeCellSeverity(
      affectedLearnerCount,
      occurrenceCount,
      prevalencePercent,
      avgIntelligibilityScore,
      hasScore,
    );

    return {
      patternKey: pattern.patternKey,
      label: pattern.label,
      ipaContrast: pattern.ipaContrast,
      affectedLearnerCount,
      occurrenceCount,
      prevalencePercent,
      avgIntelligibilityScore,
      severity,
      l1Breakdown: { ...bucket.l1Affected },
      recommendedTeacherMove: pattern.recommendedTeacherMove,
      exampleWords: [...pattern.exampleWords],
    };
  });

  const sortedForPriority = cells.slice().sort((a, b) => {
    const severityDiff = severityRank(b.severity) - severityRank(a.severity);
    if (severityDiff !== 0) return severityDiff;
    if (b.prevalencePercent !== a.prevalencePercent) {
      return b.prevalencePercent - a.prevalencePercent;
    }
    if (b.occurrenceCount !== a.occurrenceCount) {
      return b.occurrenceCount - a.occurrenceCount;
    }
    return a.avgIntelligibilityScore - b.avgIntelligibilityScore;
  });

  const priorityCells = sortedForPriority.filter((cell) => cell.severity === "priority");
  const topPriorityPatterns: PhonemicPatternKey[] =
    priorityCells.length > 0
      ? priorityCells.map((cell) => cell.patternKey)
      : sortedForPriority
          .filter((cell) => cell.severity === "moderate" && cell.occurrenceCount > 0)
          .slice(0, 3)
          .map((cell) => cell.patternKey);

  return {
    organizationId: input.organizationId,
    ...(input.courseId ? { courseId: input.courseId } : {}),
    cohortLabel,
    generatedAt,
    privacyMode: input.privacyMode,
    minPrivacyThreshold,
    totalLearnersEvaluated,
    suppressedForPrivacy: false,
    l1Distribution,
    cells,
    topPriorityPatterns,
  };
}

function mapAttemptToSkill(attempt: {
  activityType?: string;
  competencyIds?: string[];
}): SevenSkillKey | null {
  const hints: string[] = [];
  if (typeof attempt.activityType === "string") hints.push(attempt.activityType);
  if (Array.isArray(attempt.competencyIds)) hints.push(...attempt.competencyIds);
  const combined = hints.join(" ").toLowerCase();
  if (!combined) return null;

  if (combined.includes("phonet") || combined.includes("pronun") || combined.includes("minimal_pair") || combined.includes("phn") || combined.includes("pro-")) {
    return "phonetics";
  }
  if (combined.includes("listen") || combined.includes("audio_comp") || combined.includes("lis")) {
    return "listening";
  }
  if (combined.includes("speak") || combined.includes("oral") || combined.includes("convers") || combined.includes("spk")) {
    return "speaking";
  }
  if (combined.includes("writ") || combined.includes("essay") || combined.includes("compose") || combined.includes("wrt")) {
    return "writing";
  }
  if (combined.includes("vocab") || combined.includes("lexical") || combined.includes("voc")) {
    return "vocabulary";
  }
  if (combined.includes("grammar") || combined.includes("syntax") || combined.includes("tense") || combined.includes("grm")) {
    return "grammar";
  }
  if (combined.includes("read") || combined.includes("rdg") || combined.includes("comprehension")) {
    return "reading";
  }
  return null;
}

/**
 * Pure builder deriving a learner's truthful 7-skill live profile from Core evidence
 * (`learnerProfile.skillEstimates`, `progressRecords`, and `spokenEvidence`).
 * Never returns fabricated placeholder scores — returns `hasLiveEvidence: false` and `0`s
 * when no live evidence exists yet.
 */
export function buildLearnerLiveSkillProfile(
  input: BuildLearnerLiveSkillProfileInput,
): LearnerLiveSkillProfile {
  const generatedAt = (input.now ?? new Date()).toISOString();
  const skills = createEmptySkillRecord();
  const profileSkillPopulated = new Set<SevenSkillKey>();

  // 1. Read explicit skillEstimates from learnerProfile if present.
  const rawEstimates = input.learnerProfile?.skillEstimates;
  if (rawEstimates && typeof rawEstimates === "object") {
    for (const skill of SEVEN_SKILLS) {
      const entry = rawEstimates[skill];
      const score =
        typeof entry === "number"
          ? normalizeScoreTo100(entry)
          : typeof entry === "object" && entry !== null
            ? normalizeScoreTo100(entry.score)
            : null;
      if (score !== null && score > 0) {
        skills[skill] = score;
        profileSkillPopulated.add(skill);
      }
    }
  }

  // 2. Extract progress record completions and skill-mapped quiz attempts.
  const completedLessonIds = new Set<string>();
  const progressSkillScores = new Map<SevenSkillKey, number[]>();
  const unmappedAttemptScores: number[] = [];
  let totalAttemptCount = 0;

  for (let index = 0; index < input.progressRecords.length; index++) {
    const record = input.progressRecords[index]!;
    if (record.completed) {
      completedLessonIds.add(record.lessonId?.trim() || `lesson_${index}`);
    }
    if (Array.isArray(record.attempts)) {
      for (const attempt of record.attempts) {
        if (
          typeof attempt.score !== "number" ||
          !Number.isFinite(attempt.score) ||
          attempt.score < 0
        ) {
          continue;
        }
        const maxScore =
          typeof attempt.maxScore === "number" && Number.isFinite(attempt.maxScore) && attempt.maxScore > 0
            ? attempt.maxScore
            : 100;
        const pct = Math.max(0, Math.min(100, Math.round((attempt.score / maxScore) * 100)));
        totalAttemptCount += 1;

        const mappedSkill = mapAttemptToSkill(attempt);
        if (mappedSkill) {
          const list = progressSkillScores.get(mappedSkill) ?? [];
          list.push(pct);
          progressSkillScores.set(mappedSkill, list);
        } else {
          unmappedAttemptScores.push(pct);
        }
      }
    } else if (typeof record.bestScore === "number" && Number.isFinite(record.bestScore) && record.bestScore > 0) {
      const pct = normalizeScoreTo100(record.bestScore);
      if (pct !== null) {
        totalAttemptCount += 1;
        unmappedAttemptScores.push(pct);
      }
    }
  }

  for (const [skill, scoreList] of progressSkillScores.entries()) {
    if (!profileSkillPopulated.has(skill) && scoreList.length > 0) {
      skills[skill] = Math.round(
        scoreList.reduce((sum, val) => sum + val, 0) / scoreList.length,
      );
    }
  }

  // If only untagged curriculum quiz attempts exist, reflect them on reading/vocabulary/grammar when unpopulated.
  if (unmappedAttemptScores.length > 0) {
    const avgGeneral = Math.round(
      unmappedAttemptScores.reduce((sum, val) => sum + val, 0) / unmappedAttemptScores.length,
    );
    for (const fallbackSkill of ["reading", "vocabulary", "grammar"] as const) {
      if (!profileSkillPopulated.has(fallbackSkill) && skills[fallbackSkill] === 0) {
        skills[fallbackSkill] = avgGeneral;
      }
    }
  }

  // 3. Extract speaking & phonetics scores and L1 transfer patterns from spokenEvidence.
  const speakingScores: number[] = [];
  const phoneticsScores: number[] = [];

  type LearnerPatternAccumulator = {
    occurrences: number;
    scores: number[];
    fromSpokenEvidence: boolean;
  };
  const patternMap = new Map<PhonemicPatternKey, LearnerPatternAccumulator>();

  for (const ev of input.spokenEvidence) {
    const speakScore = extractEvidenceSpeakingScore(ev);
    const intelScore = extractEvidenceIntelligibilityScore(ev);
    if (speakScore !== null) speakingScores.push(speakScore);
    if (intelScore !== null) phoneticsScores.push(intelScore);

    const patterns = extractEvidencePatternKeys(ev);
    for (const patternKey of patterns) {
      const existing = patternMap.get(patternKey) ?? {
        occurrences: 0,
        scores: [],
        fromSpokenEvidence: true,
      };
      existing.occurrences += 1;
      existing.fromSpokenEvidence = true;
      if (intelScore !== null) {
        existing.scores.push(intelScore);
      }
      patternMap.set(patternKey, existing);
    }
  }

  // Supplement with profile transfer patterns when not already captured in spoken evidence.
  for (const entry of extractProfilePatterns(input.learnerProfile)) {
    const existing = patternMap.get(entry.patternKey);
    if (existing?.fromSpokenEvidence) continue;
    const next = existing ?? { occurrences: 0, scores: [], fromSpokenEvidence: false };
    next.occurrences += entry.occurrences;
    if (entry.intelligibilityScore !== null) {
      next.scores.push(entry.intelligibilityScore);
    }
    patternMap.set(entry.patternKey, next);
  }

  if (!profileSkillPopulated.has("speaking") && speakingScores.length > 0) {
    skills.speaking = Math.round(
      speakingScores.reduce((sum, val) => sum + val, 0) / speakingScores.length,
    );
  }
  if (!profileSkillPopulated.has("phonetics") && phoneticsScores.length > 0) {
    skills.phonetics = Math.round(
      phoneticsScores.reduce((sum, val) => sum + val, 0) / phoneticsScores.length,
    );
  }

  const observedL1TransferPatterns = Array.from(patternMap.entries())
    .map(([patternKey, acc]) => {
      const def = PATTERN_BY_KEY[patternKey];
      const avgIntelligibilityScore =
        acc.scores.length > 0
          ? Math.round(acc.scores.reduce((sum, val) => sum + val, 0) / acc.scores.length)
          : 0;
      return {
        patternKey,
        label: def.label,
        occurrences: acc.occurrences,
        avgIntelligibilityScore,
        teachingNote: def.recommendedTeacherMove,
      };
    })
    .sort((a, b) => {
      if (b.occurrences !== a.occurrences) return b.occurrences - a.occurrences;
      return a.avgIntelligibilityScore - b.avgIntelligibilityScore;
    });

  const completedLessons = completedLessonIds.size;
  const activeOverrides =
    typeof input.activeOverridesCount === "number" &&
    Number.isFinite(input.activeOverridesCount) &&
    input.activeOverridesCount > 0
      ? Math.floor(input.activeOverridesCount)
      : 0;

  const hasLiveEvidence =
    input.spokenEvidence.length > 0 ||
    completedLessons > 0 ||
    totalAttemptCount > 0 ||
    profileSkillPopulated.size > 0 ||
    observedL1TransferPatterns.length > 0;

  const rawCefr = input.learnerProfile?.cefrLevel?.trim();
  const rawL1 = extractProfileL1Raw(input.learnerProfile)?.trim();

  return {
    learnerId: input.learnerId,
    organizationId: input.organizationId,
    hasLiveEvidence,
    cefrLevel: rawCefr || "unassessed",
    l1SourceLanguage: rawL1 || "unknown",
    skills: hasLiveEvidence ? skills : createEmptySkillRecord(),
    evidenceCounts: {
      spokenArtifacts: input.spokenEvidence.length,
      completedLessons,
      activeOverrides,
    },
    observedL1TransferPatterns,
    generatedAt,
  };
}

function resolveDatabase(
  databaseOverride?: CohortAnalyticsFirestoreLike,
): CohortAnalyticsFirestoreLike {
  return databaseOverride ?? (getServerFirestore() as unknown as CohortAnalyticsFirestoreLike);
}

function isMemberActive(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const status =
    typeof data.status === "string" ? data.status.trim().toLowerCase() : "active";
  return !INACTIVE_MEMBER_STATUSES.has(status);
}

async function assertAuthorizedOrgActor(input: {
  actorId: string;
  organizationId: string;
  allowedRoles: ReadonlySet<string>;
  database: CohortAnalyticsFirestoreLike;
}): Promise<void> {
  const orgDoc = input.database.collection("organizations").doc(input.organizationId);
  const membersCollection = orgDoc.collection?.("members");
  if (!membersCollection) {
    throw new CohortAnalyticsAuthorizationError(
      "UNAUTHORIZED_ACTOR",
      "Actor organization membership could not be verified.",
    );
  }
  const memberSnap = await membersCollection.doc(input.actorId).get();
  if (!memberSnap.exists) {
    throw new CohortAnalyticsAuthorizationError(
      "UNAUTHORIZED_ACTOR",
      "Actor is not an authorized member of this organization.",
    );
  }
  const memberData = memberSnap.data();
  const role =
    typeof memberData?.role === "string" ? memberData.role.trim().toLowerCase() : "";
  if (!isMemberActive(memberData) || !input.allowedRoles.has(role)) {
    throw new CohortAnalyticsAuthorizationError(
      "UNAUTHORIZED_ACTOR",
      "Actor does not hold an active authorized role in this organization.",
    );
  }
}

async function assertLearnerInOrganization(input: {
  learnerId: string;
  organizationId: string;
  database: CohortAnalyticsFirestoreLike;
}): Promise<void> {
  const orgDoc = input.database.collection("organizations").doc(input.organizationId);
  const membersCollection = orgDoc.collection?.("members");

  const [memberSnap, userSnap] = await Promise.all([
    membersCollection ? membersCollection.doc(input.learnerId).get() : Promise.resolve(null),
    input.database.collection("users").doc(input.learnerId).get(),
  ]);

  if (memberSnap?.exists) {
    if (!isMemberActive(memberSnap.data())) {
      throw new CohortAnalyticsAuthorizationError(
        "CROSS_TENANT_LEARNER",
        "Learner membership in this organization is not active.",
      );
    }
    return;
  }

  if (userSnap.exists) {
    const userData = userSnap.data() ?? {};
    const userOrgId =
      typeof userData.organizationId === "string" ? userData.organizationId.trim() : "";
    if (userOrgId === input.organizationId && isMemberActive(userData)) {
      return;
    }
  }

  throw new CohortAnalyticsAuthorizationError(
    "CROSS_TENANT_LEARNER",
    "Learner does not belong to the authorized organization.",
  );
}

function parseLearnerProfileDoc(
  learnerId: string,
  data: Record<string, unknown>,
): CohortLearnerProfileInput {
  const lp =
    typeof data.linguisticProfile === "object" && data.linguisticProfile !== null
      ? (data.linguisticProfile as Record<string, unknown>)
      : null;
  const ltp =
    typeof data.linguisticTransferProfile === "object" && data.linguisticTransferProfile !== null
      ? (data.linguisticTransferProfile as Record<string, unknown>)
      : null;

  const mapDifficulties = (raw: unknown) =>
    Array.isArray(raw)
      ? (raw as Array<Record<string, unknown>>)
          .filter((item) => typeof item?.phonemeOrPattern === "string")
          .map((item) => ({
            phonemeOrPattern: String(item.phonemeOrPattern),
            intelligibilityScore:
              typeof item.intelligibilityScore === "number"
                ? item.intelligibilityScore
                : undefined,
            frequency: typeof item.frequency === "number" ? item.frequency : undefined,
          }))
      : undefined;

  const skillEstimatesRaw =
    typeof data.skillEstimates === "object" && data.skillEstimates !== null
      ? (data.skillEstimates as Record<string, number | { score?: number }>)
      : undefined;

  return {
    learnerId,
    organizationId: typeof data.organizationId === "string" ? data.organizationId : undefined,
    courseId: typeof data.courseId === "string" ? data.courseId : undefined,
    cefrLevel:
      typeof data.cefrLevel === "string"
        ? data.cefrLevel
        : typeof data.cefr === "string"
          ? data.cefr
          : undefined,
    l1SourceLanguage:
      typeof data.l1SourceLanguage === "string" ? data.l1SourceLanguage : undefined,
    l1Variety: typeof data.l1Variety === "string" ? data.l1Variety : undefined,
    linguisticProfile: lp
      ? {
          sourceLanguage:
            typeof lp.sourceLanguage === "string" ? lp.sourceLanguage : undefined,
          knownDifficulties: mapDifficulties(lp.knownDifficulties),
        }
      : undefined,
    linguisticTransferProfile: ltp
      ? {
          sourceLanguage:
            typeof ltp.sourceLanguage === "string" ? ltp.sourceLanguage : undefined,
          knownDifficulties: mapDifficulties(ltp.knownDifficulties),
        }
      : undefined,
    identifiedDominicanTransfers: Array.isArray(data.identifiedDominicanTransfers)
      ? data.identifiedDominicanTransfers.filter((v): v is string => typeof v === "string")
      : undefined,
    skillEstimates: skillEstimatesRaw,
  };
}

function parseSpokenEvidenceDoc(
  id: string,
  data: Record<string, unknown>,
): CohortSpokenEvidenceInput | null {
  const learnerId = typeof data.learnerId === "string" ? data.learnerId.trim() : "";
  if (!learnerId) return null;

  const evaluationRaw =
    typeof data.evaluation === "object" && data.evaluation !== null
      ? (data.evaluation as Record<string, unknown>)
      : null;

  return {
    id,
    learnerId,
    organizationId: typeof data.organizationId === "string" ? data.organizationId : undefined,
    courseId: typeof data.courseId === "string" ? data.courseId : undefined,
    intelligibilityScore:
      typeof data.intelligibilityScore === "number" ? data.intelligibilityScore : undefined,
    score: typeof data.score === "number" ? data.score : undefined,
    detectedPatterns: Array.isArray(data.detectedPatterns)
      ? data.detectedPatterns.filter((v): v is string => typeof v === "string")
      : undefined,
    l1TransferPatternsDetected: Array.isArray(data.l1TransferPatternsDetected)
      ? data.l1TransferPatternsDetected.filter((v): v is string => typeof v === "string")
      : undefined,
    evaluation: evaluationRaw
      ? {
          intelligibilityScore:
            typeof evaluationRaw.intelligibilityScore === "number"
              ? evaluationRaw.intelligibilityScore
              : undefined,
          score: typeof evaluationRaw.score === "number" ? evaluationRaw.score : undefined,
          detectedPatterns: Array.isArray(evaluationRaw.detectedPatterns)
            ? evaluationRaw.detectedPatterns.filter((v): v is string => typeof v === "string")
            : undefined,
        }
      : undefined,
    phonemeEvaluations: Array.isArray(data.phonemeEvaluations)
      ? (data.phonemeEvaluations as Array<Record<string, unknown>>)
          .filter((item) => typeof item?.phoneme === "string")
          .map((item) => ({
            phoneme: String(item.phoneme),
            intelligibilityScore:
              typeof item.intelligibilityScore === "number"
                ? item.intelligibilityScore
                : undefined,
            isIntelligible:
              typeof item.isIntelligible === "boolean" ? item.isIntelligible : undefined,
            errorType: typeof item.errorType === "string" ? item.errorType : undefined,
          }))
      : undefined,
    observedAt: typeof data.observedAt === "string" ? data.observedAt : undefined,
  };
}

async function queryCollectionSafe(
  collection: CohortAnalyticsCollectionLike,
  field: string,
  value: unknown,
): Promise<CohortAnalyticsQuerySnapshot> {
  if (collection.where) {
    return collection.where(field, "==", value).get();
  }
  return collection.get();
}

/**
 * Authorized server entrypoint for institutional / teacher cohort phonemic heatmaps.
 * Verifies authoritative membership in `organizations/{organizationId}/members/{actorId}`
 * and enforces strict single-tenant scoping.
 */
export async function getAuthorizedCohortPhonemicHeatmap(input: {
  actorId: string;
  organizationId: string;
  courseId?: string;
  l1Filter?: CohortL1VarietyKey | "all";
  privacyMode: "cohort_aggregate" | "teacher_instructional";
  minPrivacyThreshold?: number;
  now?: Date;
  databaseOverride?: CohortAnalyticsFirestoreLike;
}): Promise<CohortPhonemicHeatmapReport> {
  const actorId = assertSafeIdentifier(input.actorId, "actorId");
  const organizationId = assertSafeIdentifier(input.organizationId, "organizationId");
  const courseId =
    input.courseId !== undefined && input.courseId.trim().length > 0
      ? assertSafeIdentifier(input.courseId, "courseId")
      : undefined;

  const database = resolveDatabase(input.databaseOverride);
  const allowedRoles =
    input.privacyMode === "teacher_instructional"
      ? INSTRUCTIONAL_ACTOR_ROLES
      : AGGREGATE_ANALYST_ROLES;

  await assertAuthorizedOrgActor({
    actorId,
    organizationId,
    allowedRoles,
    database,
  });

  const orgDocRef = database.collection("organizations").doc(organizationId);
  const [orgSnap, courseSnap] = await Promise.all([
    orgDocRef.get(),
    courseId ? database.collection("courses").doc(courseId).get() : Promise.resolve(null),
  ]);

  if (courseId && courseSnap?.exists) {
    const courseOrgId = courseSnap.data()?.orgId;
    if (typeof courseOrgId === "string" && courseOrgId.trim() && courseOrgId !== organizationId) {
      throw new CohortAnalyticsAuthorizationError(
        "COURSE_ORG_MISMATCH",
        "Requested course does not belong to the authorized organization.",
      );
    }
  }

  const orgName =
    typeof orgSnap.data()?.name === "string" && orgSnap.data()!.name
      ? String(orgSnap.data()!.name)
      : organizationId;
  const courseTitle =
    courseSnap?.exists && typeof courseSnap.data()?.title === "string"
      ? String(courseSnap.data()!.title)
      : undefined;
  const cohortLabel = courseTitle ? `${orgName} — ${courseTitle}` : orgName;

  const membersCollection = orgDocRef.collection?.("members");
  const [membersSnap, profilesQuerySnap, spokenQuerySnap] = await Promise.all([
    membersCollection ? membersCollection.get() : Promise.resolve({ docs: [] }),
    queryCollectionSafe(database.collection("learner-profiles"), "organizationId", organizationId),
    queryCollectionSafe(database.collection("spoken-evidence"), "organizationId", organizationId),
  ]);

  const orgLearnerMemberIds = new Set<string>();
  const inactiveOrStaffIds = new Set<string>();
  for (const doc of membersSnap.docs) {
    const data = doc.data();
    const role = typeof data.role === "string" ? data.role.trim().toLowerCase() : "student";
    if (!isMemberActive(data)) {
      inactiveOrStaffIds.add(doc.id);
      continue;
    }
    if (role === "student" || role === "learner") {
      orgLearnerMemberIds.add(doc.id);
    } else if (AGGREGATE_ANALYST_ROLES.has(role)) {
      inactiveOrStaffIds.add(doc.id);
    }
  }

  const spokenEvidence: CohortSpokenEvidenceInput[] = [];
  for (const doc of spokenQuerySnap.docs) {
    const data = doc.data();
    if (data.organizationId !== organizationId) continue;
    const parsed = parseSpokenEvidenceDoc(doc.id, data);
    if (!parsed) continue;
    if (courseId && parsed.courseId !== courseId) continue;
    spokenEvidence.push(parsed);
  }

  const profileMap = new Map<string, CohortLearnerProfileInput>();
  for (const doc of profilesQuerySnap.docs) {
    const data = doc.data();
    if (data.organizationId !== organizationId) continue;
    if (inactiveOrStaffIds.has(doc.id)) continue;
    profileMap.set(doc.id, parseLearnerProfileDoc(doc.id, data));
  }

  // Hydrate profiles for active student members (or spoken-evidence learners) not returned by org query.
  const candidateIds = new Set<string>([
    ...orgLearnerMemberIds,
    ...spokenEvidence.map((ev) => ev.learnerId),
  ]);
  const missingProfileIds = Array.from(candidateIds).filter((id) => !profileMap.has(id));
  if (missingProfileIds.length > 0) {
    const fetched = await Promise.all(
      missingProfileIds.map(async (learnerId) => {
        const snap = await database.collection("learner-profiles").doc(learnerId).get();
        if (!snap.exists) {
          return { learnerId, organizationId } as CohortLearnerProfileInput;
        }
        const data = snap.data() ?? {};
        if (typeof data.organizationId === "string" && data.organizationId !== organizationId) {
          return null;
        }
        return parseLearnerProfileDoc(learnerId, { ...data, organizationId });
      }),
    );
    for (const profile of fetched) {
      if (profile) {
        profileMap.set(profile.learnerId, profile);
      }
    }
  }

  // If courseId is specified, narrow learnerProfiles to learners participating in that course.
  let learnerProfiles = Array.from(profileMap.values());
  if (courseId) {
    const courseEvidenceLearnerIds = new Set(spokenEvidence.map((ev) => ev.learnerId));
    const filtered = learnerProfiles.filter(
      (profile) =>
        profile.courseId === courseId || courseEvidenceLearnerIds.has(profile.learnerId),
    );
    learnerProfiles = filtered;
  }

  return buildCohortPhonemicHeatmap({
    organizationId,
    courseId,
    cohortLabel,
    l1Filter: input.l1Filter,
    privacyMode: input.privacyMode,
    minPrivacyThreshold: input.minPrivacyThreshold,
    learnerProfiles,
    spokenEvidence,
    now: input.now,
  });
}

/**
 * Authorized server entrypoint returning a single learner's truthful 7-skill live
 * profile for teacher instructional support. Verifies authoritative teacher membership
 * AND verifies the target learner belongs to the same organization.
 */
export async function getAuthorizedLearnerSkillProfile(input: {
  teacherActorId: string;
  learnerId: string;
  organizationId: string;
  now?: Date;
  databaseOverride?: CohortAnalyticsFirestoreLike;
}): Promise<LearnerLiveSkillProfile> {
  const teacherActorId = assertSafeIdentifier(input.teacherActorId, "teacherActorId");
  const learnerId = assertSafeIdentifier(input.learnerId, "learnerId");
  const organizationId = assertSafeIdentifier(input.organizationId, "organizationId");

  const database = resolveDatabase(input.databaseOverride);

  await assertAuthorizedOrgActor({
    actorId: teacherActorId,
    organizationId,
    allowedRoles: INSTRUCTIONAL_ACTOR_ROLES,
    database,
  });

  await assertLearnerInOrganization({
    learnerId,
    organizationId,
    database,
  });

  const [profileSnap, spokenSnap, progressSnap, interventionsSnap, coursesSnap] = await Promise.all([
    database.collection("learner-profiles").doc(learnerId).get(),
    queryCollectionSafe(database.collection("spoken-evidence"), "learnerId", learnerId),
    queryCollectionSafe(database.collection("progress"), "studentId", learnerId),
    queryCollectionSafe(database.collection("teacher-interventions"), "learnerId", learnerId),
    queryCollectionSafe(database.collection("courses"), "orgId", organizationId),
  ]);

  let learnerProfile: CohortLearnerProfileInput | null = null;
  if (profileSnap.exists) {
    const data = profileSnap.data() ?? {};
    if (!data.organizationId || data.organizationId === organizationId) {
      learnerProfile = parseLearnerProfileDoc(learnerId, data);
    }
  }

  const orgCourseIds = new Set<string>(
    coursesSnap.docs
      .filter((doc) => doc.data().orgId === organizationId)
      .map((doc) => doc.id),
  );

  const spokenEvidence: CohortSpokenEvidenceInput[] = [];
  for (const doc of spokenSnap.docs) {
    const data = doc.data();
    if (data.learnerId !== learnerId) continue;
    if (typeof data.organizationId === "string" && data.organizationId !== organizationId) continue;
    const parsed = parseSpokenEvidenceDoc(doc.id, data);
    if (parsed) spokenEvidence.push(parsed);
  }

  const progressRecords: LearnerProgressRecordInput[] = [];
  for (const doc of progressSnap.docs) {
    const data = doc.data();
    if (data.studentId !== learnerId) continue;
    if (typeof data.organizationId === "string" && data.organizationId !== organizationId) {
      continue;
    }
    const recordCourseId = typeof data.courseId === "string" ? data.courseId : undefined;
    if (orgCourseIds.size > 0 && recordCourseId && !orgCourseIds.has(recordCourseId)) {
      continue;
    }
    progressRecords.push({
      lessonId: typeof data.lessonId === "string" ? data.lessonId : doc.id,
      courseId: recordCourseId,
      organizationId: typeof data.organizationId === "string" ? data.organizationId : undefined,
      completed: Boolean(data.completed),
      bestScore: typeof data.bestScore === "number" ? data.bestScore : undefined,
      attempts: Array.isArray(data.attempts)
        ? (data.attempts as LearnerProgressRecordInput["attempts"])
        : undefined,
    });
  }

  let activeOverridesCount = 0;
  for (const doc of interventionsSnap.docs) {
    const data = doc.data();
    if (data.learnerId !== learnerId) continue;
    if (data.organizationId !== organizationId) continue;
    if (data.authority !== "human_teacher") continue;
    if (data.overrideStatus !== "active") continue;
    const elapsed = typeof data.sessionsElapsed === "number" ? data.sessionsElapsed : 0;
    const limit = typeof data.expiresAfterSessions === "number" ? data.expiresAfterSessions : 3;
    if (elapsed < limit) {
      activeOverridesCount += 1;
    }
  }

  return buildLearnerLiveSkillProfile({
    learnerId,
    organizationId,
    learnerProfile,
    spokenEvidence,
    progressRecords,
    activeOverridesCount,
    now: input.now,
  });
}
