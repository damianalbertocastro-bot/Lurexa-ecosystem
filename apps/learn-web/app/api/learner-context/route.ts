import {
  resolveDefaultLearnerUiLocale,
  type CefrLevel,
  type LearnerContextPurpose,
  type LearnerDomain,
  type LearnerPulseDimensionId,
  type LearnerUiLocale,
  type LearningEvidence,
  type PlacementMode,
  type StudentProgress,
  type SubscriptionTier,
} from "@lurexa/types";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import { getScopedLearnerContext } from "@lurexa/backend/learner-context.server";
import { FirestoreLearningEvidenceRepository } from "@lurexa/backend/learner-firestore.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedPurposes: LearnerContextPurpose[] = [
  "learn_adaptive_practice",
];

const allowedDomains: LearnerDomain[] = [
  "proficiency",
  "curriculum",
  "grammar",
  "vocabulary",
  "pronunciation",
  "fluency",
  "goal",
  "preference",
  "recommendation",
];

const VALID_CEFR_LEVELS: readonly CefrLevel[] = [
  "PRE_A1",
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
];

const VALID_TIERS: readonly SubscriptionTier[] = [
  "basic",
  "plus",
  "ultra",
  "BASIC",
  "PLUS",
  "ULTRA",
];

const SEVEN_SKILLS: readonly LearnerPulseDimensionId[] = [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "phonetics",
];

const PRACTICE_EVIDENCE_TYPES = new Set<LearningEvidence["type"]>([
  "assessment_result",
  "activity_result",
  "curriculum_progress",
  "language_error",
  "pronunciation_observation",
  "fluency_observation",
  "correction_outcome",
]);

interface ObservedTransferFocusItem {
  id: string;
  label: string;
  note?: string;
  source: "mind_pattern" | "placement_diagnostic" | "active_target";
}

interface PlacementSkillSnapshot {
  score: number;
  maxScore: number;
  level?: string;
}

interface LearnerSummaryPayload {
  activeGoals: string[];
  l1Profile: {
    language: string | null;
    variety: string | null;
    label: string | null;
    isDominicanSpanish: boolean;
  };
  dailyTimeBudgetMinutes: number | null;
  activeTier: SubscriptionTier | null;
  observedTransferFocus: ObservedTransferFocusItem[];
  skillEvidenceCounts: Partial<Record<LearnerPulseDimensionId, number>>;
  placementSkillStates: Partial<Record<LearnerPulseDimensionId, PlacementSkillSnapshot>>;
  practiceActivityDates: string[];
  totalEvidenceCount: number;
  placementCompleted: boolean;
  placementMode: PlacementMode | null;
  uiLocale: LearnerUiLocale | null;
  uiLocaleOverride: boolean;
  recommendedUiLocale: LearnerUiLocale;
  proficiencyEstimate: {
    cefr: CefrLevel;
    source: "mind_insight" | "placement";
  } | null;
}

function privateJson(value: unknown, status = 200): Response {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asCefrLevel(value: unknown): CefrLevel | null {
  return typeof value === "string" && VALID_CEFR_LEVELS.includes(value as CefrLevel)
    ? (value as CefrLevel)
    : null;
}

function asSubscriptionTier(value: unknown): SubscriptionTier | null {
  return typeof value === "string" && VALID_TIERS.includes(value as SubscriptionTier)
    ? (value as SubscriptionTier)
    : null;
}

function asPositiveNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && Number.isFinite(Date.parse(value));
}

function formatL1Label(language: string | null, variety: string | null): string | null {
  const code = (variety || language || "").trim();
  if (!code) return null;
  const normalized = code.toLowerCase();
  if (normalized === "es-do" || normalized === "do" || normalized.includes("dominican")) {
    return "Dominican Spanish (es-DO)";
  }
  if (normalized === "es-pr" || normalized === "pr") return "Puerto Rican Spanish (es-PR)";
  if (normalized === "es-mx" || normalized === "mx") return "Mexican Spanish (es-MX)";
  if (normalized === "es-co" || normalized === "co") return "Colombian Spanish (es-CO)";
  if (normalized === "es-la") return "Latin American Spanish (es-LA)";
  if (normalized === "es") return "Spanish (es)";
  return code;
}

function resolveL1Profile(
  profile: Record<string, unknown> | null,
  user: Record<string, unknown> | null,
): LearnerSummaryPayload["l1Profile"] {
  let language: string | null = null;
  let variety: string | null = null;

  if (profile) {
    if (isRecord(profile.l1Profile)) {
      if (typeof profile.l1Profile.language === "string") language = profile.l1Profile.language;
      if (typeof profile.l1Profile.variety === "string") {
        variety = language && !profile.l1Profile.variety.includes("-")
          ? `${language}-${profile.l1Profile.variety}`
          : profile.l1Profile.variety;
      } else if (typeof profile.l1Profile.dialect === "string") {
        variety = profile.l1Profile.dialect;
      }
    } else if (typeof profile.l1Profile === "string") {
      variety = profile.l1Profile;
    }

    if (!variety && typeof profile.nativeDialect === "string") {
      variety = profile.nativeDialect;
    }
    if (!language && typeof profile.nativeLanguage === "string") {
      language = profile.nativeLanguage;
    }
  }

  if (!language && user && typeof user.nativeLanguage === "string") {
    language = user.nativeLanguage;
  }

  const label = formatL1Label(language, variety);
  const checkCode = `${variety ?? ""} ${language ?? ""} ${label ?? ""}`.toLowerCase();
  const isDominicanSpanish = checkCode.includes("es-do") || checkCode.includes("dominican");

  return {
    language,
    variety,
    label,
    isDominicanSpanish,
  };
}

function inferSkillFromEvidence(entry: LearningEvidence): LearnerPulseDimensionId | null {
  if (entry.type === "pronunciation_observation") return "phonetics";
  if (entry.type === "fluency_observation") return "speaking";
  if (entry.type === "language_error") return "grammar";

  const tags = [
    entry.source.activityId ?? "",
    ...(entry.source.knowledgeObjectIds ?? []),
  ]
    .join(" ")
    .toLowerCase();

  if (tags.includes("phonetic") || tags.includes("pronun") || tags.includes("-pro-")) return "phonetics";
  if (tags.includes("speak") || tags.includes("fluenc") || tags.includes("oral") || tags.includes("conversation")) return "speaking";
  if (tags.includes("listen") || tags.includes("audio")) return "listening";
  if (tags.includes("read")) return "reading";
  if (tags.includes("writ") || tags.includes("create")) return "writing";
  if (tags.includes("vocab") || tags.includes("lexic")) return "vocabulary";
  if (tags.includes("gramm") || tags.includes("syntax") || tags.includes("verb")) return "grammar";
  return null;
}

function formatTransferCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    s_cluster_epenthesis: "Initial /s/-cluster onset clarity",
    coda_weakening: "Final consonant (/s/, /t/, /d/) clarity",
    third_person_inflection: "Third-person & past inflection markers",
    interdental_stopping: "Interdental /θ/ and /ð/ contrast",
    liquid_neutralization: "Liquid /l/ vs /r/ intelligibility",
    vowel_duration_gap: "Vowel length & stress-timed rhythm",
  };
  return labels[category] ?? category.replace(/[_-]+/g, " ");
}

async function buildSelfServiceSummary(
  learnerId: string,
  scoped: Awaited<ReturnType<typeof getScopedLearnerContext>>,
): Promise<LearnerSummaryPayload | null> {
  try {
    const database = getServerFirestore();
    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    const [profileSnap, userSnap, progressSnap, allEvidence] = await Promise.all([
      database.collection("learner-profiles").doc(learnerId).get(),
      database.collection("users").doc(learnerId).get(),
      database.collection("progress").where("studentId", "==", learnerId).get(),
      evidenceRepository.listByLearner(learnerId),
    ]);

    const profile = profileSnap.exists ? (profileSnap.data() as Record<string, unknown>) : null;
    const user = userSnap.exists ? (userSnap.data() as Record<string, unknown>) : null;
    const activeOrgId = scoped.context.organizationId ?? null;

    const scopedEvidence = allEvidence.filter((entry) =>
      activeOrgId ? entry.organizationId === activeOrgId : !entry.organizationId,
    );

    // 1. Active goals (strictly from real profile/context)
    const activeGoals: string[] = [];
    const pushGoal = (value: unknown) => {
      if (typeof value === "string" && value.trim().length > 0 && !activeGoals.includes(value.trim())) {
        activeGoals.push(value.trim());
      }
    };
    for (const goal of scoped.context.goals ?? []) pushGoal(goal);
    if (profile && Array.isArray(profile.goals)) {
      for (const goal of profile.goals) pushGoal(goal);
    }
    if (user) pushGoal(user.primaryGoal);

    // 2. L1 Profile
    const l1Profile = resolveL1Profile(profile, user);

    // 3. Daily time budget (5 / 15 / 30 min or custom configured positive number)
    const preferences = profile && isRecord(profile.preferences) ? profile.preferences : null;
    const dailyTimeBudgetMinutes =
      asPositiveNumber(profile?.dailyTimeBudgetMinutes)
      ?? asPositiveNumber(profile?.dailyMinutes)
      ?? asPositiveNumber(preferences?.dailyTimeBudgetMinutes)
      ?? asPositiveNumber(preferences?.dailyMinutes)
      ?? asPositiveNumber(user?.dailyTargetMinutes)
      ?? null;

    // 4. Subscription tier (only if present on user record)
    const activeTier = asSubscriptionTier(user?.subscriptionTier);

    // 5. Placement breakdown & transfer highlights (never fabricated)
    const placement = profile && isRecord(profile.placement) ? profile.placement : null;
    const placementSkillStates: Partial<Record<LearnerPulseDimensionId, PlacementSkillSnapshot>> = {};
    const skillEvidenceCounts: Partial<Record<LearnerPulseDimensionId, number>> = {};

    if (placement && isRecord(placement.skillBreakdown)) {
      for (const skill of SEVEN_SKILLS) {
        const entry = placement.skillBreakdown[skill];
        if (isRecord(entry) && typeof entry.maxScore === "number" && entry.maxScore > 0) {
          const score = typeof entry.score === "number" ? entry.score : 0;
          placementSkillStates[skill] = {
            score,
            maxScore: entry.maxScore,
            ...(typeof entry.level === "string" ? { level: entry.level } : {}),
          };
          skillEvidenceCounts[skill] = (skillEvidenceCounts[skill] ?? 0) + entry.maxScore;
        }
      }
    }

    for (const entry of scopedEvidence) {
      if (!PRACTICE_EVIDENCE_TYPES.has(entry.type)) continue;
      const inferred = inferSkillFromEvidence(entry);
      if (inferred) {
        skillEvidenceCounts[inferred] = (skillEvidenceCounts[inferred] ?? 0) + 1;
      }
    }

    // 6. Observed L1 transfer focus areas (strictly observed patterns/highlights/targets)
    const observedTransferFocus: ObservedTransferFocusItem[] = [];
    const seenTransferKeys = new Set<string>();

    const enrichedContext = scoped.context as typeof scoped.context & {
      l1TransferPatterns?: Array<{
        phonemeOrPattern: string;
        intelligibilityScore?: number;
        frequency?: number;
      }>;
    };

    for (const transfer of enrichedContext.l1TransferPatterns ?? []) {
      const label = formatTransferCategoryLabel(transfer.phonemeOrPattern);
      const key = label.toLowerCase();
      if (seenTransferKeys.has(key)) continue;
      seenTransferKeys.add(key);
      const freqNote =
        typeof transfer.frequency === "number" && transfer.frequency > 0
          ? `Observed ${transfer.frequency} ${transfer.frequency === 1 ? "time" : "times"} — focus on clarity & intelligibility.`
          : undefined;
      observedTransferFocus.push({
        id: `l1-pattern-${transfer.phonemeOrPattern}`,
        label,
        ...(freqNote ? { note: freqNote } : {}),
        source: "mind_pattern",
      });
    }

    for (const pattern of scoped.context.recurringPatterns ?? []) {
      if (!["pronunciation", "fluency", "grammar"].includes(pattern.domain)) continue;
      const key = pattern.summary.toLowerCase();
      if (seenTransferKeys.has(key)) continue;
      seenTransferKeys.add(key);
      observedTransferFocus.push({
        id: pattern.id,
        label: pattern.summary,
        source: "mind_pattern",
      });
    }

    if (placement && Array.isArray(placement.transferHighlights)) {
      placement.transferHighlights.forEach((item, idx) => {
        if (typeof item === "string" && item.trim().length > 0) {
          const key = item.trim().toLowerCase();
          if (!seenTransferKeys.has(key)) {
            seenTransferKeys.add(key);
            observedTransferFocus.push({
              id: `placement-transfer-${idx}`,
              label: item.trim(),
              source: "placement_diagnostic",
            });
          }
        } else if (isRecord(item)) {
          const rawLabel =
            typeof item.detectedPattern === "string" && item.detectedPattern.trim()
              ? item.detectedPattern.trim()
              : typeof item.category === "string" && item.category.trim()
                ? formatTransferCategoryLabel(item.category.trim())
                : null;
          if (rawLabel) {
            const key = rawLabel.toLowerCase();
            if (!seenTransferKeys.has(key)) {
              seenTransferKeys.add(key);
              observedTransferFocus.push({
                id: `placement-transfer-${idx}`,
                label: rawLabel,
                ...(typeof item.pedagogicalNote === "string" && item.pedagogicalNote.trim()
                  ? { note: item.pedagogicalNote.trim() }
                  : {}),
                source: "placement_diagnostic",
              });
            }
          }
        }
      });
    }

    for (const target of scoped.context.activeTargets?.pronunciation ?? []) {
      const key = target.toLowerCase();
      if (seenTransferKeys.has(key)) continue;
      seenTransferKeys.add(key);
      observedTransferFocus.push({
        id: `target-${observedTransferFocus.length}`,
        label: target,
        source: "active_target",
      });
    }

    // 7. Real practice activity timestamps (progress + governed practice evidence, never raw payloads)
    const activityTimestampSet = new Set<string>();
    for (const doc of progressSnap.docs) {
      const record = doc.data() as StudentProgress;
      if (record.completed) {
        if (isValidIsoTimestamp(record.completedAt)) {
          activityTimestampSet.add(record.completedAt);
        } else if (isValidIsoTimestamp(record.lastAccessedAt)) {
          activityTimestampSet.add(record.lastAccessedAt);
        }
      } else if (Array.isArray(record.attempts) && record.attempts.length > 0) {
        if (isValidIsoTimestamp(record.lastAccessedAt)) {
          activityTimestampSet.add(record.lastAccessedAt);
        }
      }
    }

    for (const entry of scopedEvidence) {
      if (PRACTICE_EVIDENCE_TYPES.has(entry.type) && isValidIsoTimestamp(entry.observedAt)) {
        activityTimestampSet.add(entry.observedAt);
      }
    }

    const practiceActivityDates = [...activityTimestampSet]
      .sort((a, b) => Date.parse(b) - Date.parse(a))
      .slice(0, 60);

    // 8. Honest proficiency estimate
    const profileProficiency = profile && isRecord(profile.proficiency) ? profile.proficiency : null;
    const mindCefr = asCefrLevel(scoped.context.proficiency?.cefr);
    const placementCefr =
      asCefrLevel(profileProficiency?.cefr)
      ?? asCefrLevel(placement?.estimatedLevel);

    const proficiencyEstimate: LearnerSummaryPayload["proficiencyEstimate"] = mindCefr
      ? { cefr: mindCefr, source: "mind_insight" }
      : placementCefr
        ? { cefr: placementCefr, source: "placement" }
        : null;

    const placementCompleted = Boolean(
      placement && (placement.completedAt || placement.estimatedLevel),
    );
    const rawPlacementMode = placement?.placementMode ?? user?.placementMode ?? null;
    const placementMode: PlacementMode | null =
      rawPlacementMode === "diagnostic" || rawPlacementMode === "zero_beginner_bypass"
        ? rawPlacementMode
        : null;
    const rawUiLocale = preferences?.uiLocale ?? profile?.uiLocale ?? user?.uiLocale ?? null;
    const uiLocale: LearnerUiLocale | null =
      rawUiLocale === "es" || rawUiLocale === "en" ? rawUiLocale : null;
    const uiLocaleOverride =
      preferences?.uiLocaleOverride === true
      || profile?.uiLocaleOverride === true
      || user?.uiLocaleOverride === true;
    const recommendedUiLocale = resolveDefaultLearnerUiLocale({
      cefrLevel: proficiencyEstimate?.cefr ?? null,
      sourceLanguage: l1Profile.variety ?? l1Profile.language ?? null,
      uiLocale,
      uiLocaleOverride,
    });

    return {
      activeGoals,
      l1Profile,
      dailyTimeBudgetMinutes,
      activeTier,
      observedTransferFocus: observedTransferFocus.slice(0, 4),
      skillEvidenceCounts,
      placementSkillStates,
      practiceActivityDates,
      totalEvidenceCount: scopedEvidence.filter((e) => PRACTICE_EVIDENCE_TYPES.has(e.type)).length,
      placementCompleted,
      placementMode,
      uiLocale,
      uiLocaleOverride,
      recommendedUiLocale,
      proficiencyEstimate,
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const url = new URL(request.url);
    const learnerId = url.searchParams.get("learnerId") ?? actor.uid;
    const requestedPurpose = url.searchParams.get("purpose");
    const purpose = allowedPurposes.includes(requestedPurpose as LearnerContextPurpose)
      ? (requestedPurpose as LearnerContextPurpose)
      : "learn_adaptive_practice";
    const domains = url.searchParams
      .getAll("domain")
      .filter((domain): domain is LearnerDomain => allowedDomains.includes(domain as LearnerDomain));
    const includeSummary = url.searchParams.get("includeSummary") === "1";

    const scoped = await getScopedLearnerContext({
      actorId: actor.uid,
      request: {
        contractVersion: "1",
        learnerId,
        requestingProduct: "learn",
        purpose,
        domains: domains.length ? domains : ["curriculum", "recommendation"],
      },
    });

    if (includeSummary && actor.uid === learnerId) {
      const summary = await buildSelfServiceSummary(learnerId, scoped);
      return privateJson({ ...scoped, summary });
    }

    return privateJson(scoped);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load learner context.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("only request") || message.toLowerCase().includes("not authorized")
          ? 403
          : 400;
    return privateJson({ error: message }, status);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const rawBody: unknown = await request.json();
    if (!isRecord(rawBody)) {
      return privateJson({ error: "Invalid learner preference payload." }, 400);
    }

    const uiLocale = rawBody.uiLocale;
    if (uiLocale !== "es" && uiLocale !== "en") {
      return privateJson({ error: 'uiLocale must be "es" or "en".' }, 400);
    }

    const uiLocaleOverride =
      typeof rawBody.uiLocaleOverride === "boolean" ? rawBody.uiLocaleOverride : true;
    const now = new Date().toISOString();
    const database = getServerFirestore();

    await Promise.all([
      database.collection("learner-profiles").doc(actor.uid).set(
        {
          uiLocale,
          uiLocaleOverride,
          preferredLocale: uiLocale,
          preferences: {
            uiLocale,
            uiLocaleOverride,
          },
          updatedAt: now,
        },
        { merge: true },
      ),
      database.collection("users").doc(actor.uid).set(
        {
          uiLocale,
          uiLocaleOverride,
          preferredLocale: uiLocale,
          updatedAt: now,
        },
        { merge: true },
      ),
    ]);

    return privateJson({
      uiLocale,
      uiLocaleOverride,
      updatedAt: now,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update learner preferences.";
    const status = message === "Authentication is required." ? 401 : 400;
    return privateJson({ error: message }, status);
  }
}
