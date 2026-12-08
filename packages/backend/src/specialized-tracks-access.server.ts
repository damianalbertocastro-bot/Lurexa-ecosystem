import type { CefrLevel, ProductEntryPoint, StudentProgress, SubscriptionTier } from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { getServerFirestore } from "./firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";
import { SubscriptionService } from "./subscription.service";
import {
  CAREER_TRACK_ROADMAP_PREVIEWS,
  SPECIALIZED_INDUSTRY_TRACKS,
  compareCefrRank,
  getTrackReadinessQuizForClient,
  gradeTrackReadinessQuiz,
  resolveSpecializedTrack,
  type CareerTrackRoadmapPreview,
  type SanitizedTrackReadinessQuestion,
  type SpecializedIndustryTrack,
} from "./curriculum/specialized-tracks";

const SELF_PACED_ORGANIZATION_ID = "lurexa-self-paced";
const DEFAULT_PLUS_TRACK_ID = "track-bpo-call-center";
const ALLOWED_L1_DIALECTS = new Set(["es-DO", "es-PR", "es-MX", "es-CO"] as const);
export type SupportedTrackDialect = "es-DO" | "es-PR" | "es-MX" | "es-CO";

export interface TrackAccessEvaluation {
  isUnlocked: boolean;
  status: "unlocked" | "locked_level" | "locked_tier";
  badgeLabel: string;
  badgeVariant: "success" | "warning" | "info" | "default";
  reason: string;
  actionText: string;
  actionHref: string;
  canTakeReadinessTest: boolean;
  canSelectAsPlusTrack: boolean;
  unlockedViaReadinessTest: boolean;
}

export interface TrackProgressSummary {
  completedModules: number;
  totalModules: number;
  progressPercent: number;
  completedLessonIds: string[];
  nextModuleId: string;
  nextLessonId: string;
}

export interface LearnerTrackAccessProfile {
  cefrLevel: CefrLevel;
  effectiveTier: SubscriptionTier;
  subscribedProduct?: ProductEntryPoint;
  hasBusinessLearnAccess: boolean;
  nativeDialect: SupportedTrackDialect;
  selectedPlusTrackId: string;
  passedReadinessTrackIds: string[];
}

export interface SpecializedTrackCatalogItem {
  track: SpecializedIndustryTrack;
  access: TrackAccessEvaluation;
  progress: TrackProgressSummary;
  readinessQuiz: SanitizedTrackReadinessQuestion[];
  coachPackIds: Record<string, string>;
}

export interface SpecializedTracksCatalogResponse {
  learner: LearnerTrackAccessProfile;
  tracks: SpecializedTrackCatalogItem[];
  roadmapPreviews: CareerTrackRoadmapPreview[];
}

function normalizeTier(raw: unknown): SubscriptionTier {
  const upper = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (upper === "ULTRA" || upper === "PRO") return "ULTRA";
  if (upper === "PLUS") return "PLUS";
  return "BASIC";
}

/**
 * Pure, deterministic Career Track access policy:
 * 1. Pedagogical CEFR prerequisite (with Career Readiness Test-Out bypass) is evaluated first —
 *    subscription tier NEVER redefines learner proficiency.
 * 2. Commercial tier governs breadth of unlocked tracks:
 *    - ULTRA / Business organization contract (Learn): all live Career Tracks unlocked
 *    - PLUS (Learn or unset product): any 1 chosen Career Track unlocked (learner-selectable)
 *    - BASIC: locked with upgrade guidance
 */
export function evaluateSpecializedTrackAccess(input: {
  track: SpecializedIndustryTrack;
  cefrLevel: CefrLevel;
  effectiveTier: SubscriptionTier;
  subscribedProduct?: ProductEntryPoint;
  hasBusinessLearnAccess: boolean;
  selectedPlusTrackId: string;
  passedReadinessTrackIds: string[];
}): TrackAccessEvaluation {
  const meetsCefr = compareCefrRank(input.cefrLevel, input.track.minimumCefrLevel) >= 0;
  const passedReadiness = input.passedReadinessTrackIds.includes(input.track.id);
  const normalizedTier = input.effectiveTier.toUpperCase();

  // 1. Pedagogical CEFR gate (bypassable via verified Career Readiness Test-Out)
  if (!meetsCefr && !passedReadiness) {
    return {
      isUnlocked: false,
      status: "locked_level",
      badgeLabel: `Requires CEFR ${input.track.minimumCefrLevel}`,
      badgeVariant: "warning",
      reason: `Recommended for CEFR ${input.track.minimumCefrLevel}+ (your standing: ${input.cefrLevel}). Already experienced in this field? Pass the 4-question Career Readiness Test-Out to unlock immediately.`,
      actionText: "Take Career Readiness Test-Out →",
      actionHref: `/learn/tracks/${input.track.slug}`,
      canTakeReadinessTest: true,
      canSelectAsPlusTrack: false,
      unlockedViaReadinessTest: false,
    };
  }

  // 2. Full commercial access: ULTRA or Business organization contract with Learn
  if (normalizedTier === "ULTRA" || input.hasBusinessLearnAccess) {
    return {
      isUnlocked: true,
      status: "unlocked",
      badgeLabel: input.hasBusinessLearnAccess ? "✓ Institutional Access" : "✓ Full Ultra Access",
      badgeVariant: "success",
      reason: passedReadiness && !meetsCefr
        ? "Unlocked via Career Readiness Test-Out + full plan access."
        : "All Career & Industry Tracks, SpeechGateway audio, AI roleplays, and Coach packs are included in your plan.",
      actionText: "Open Track & Lessons →",
      actionHref: `/learn/tracks/${input.track.slug}`,
      canTakeReadinessTest: false,
      canSelectAsPlusTrack: false,
      unlockedViaReadinessTest: passedReadiness && !meetsCefr,
    };
  }

  // 3. PLUS tier (Learn or default individual): 1 active track selectable by the learner
  const hasLearnPlus =
    normalizedTier === "PLUS"
    && (!input.subscribedProduct || input.subscribedProduct === "LEARN");

  if (hasLearnPlus) {
    const isSelected = input.track.id === input.selectedPlusTrackId;
    if (isSelected) {
      return {
        isUnlocked: true,
        status: "unlocked",
        badgeLabel: "✓ Active Plus Track (1 of 1)",
        badgeVariant: "success",
        reason: passedReadiness && !meetsCefr
          ? "Unlocked via Career Readiness Test-Out as your active Plus Career Track."
          : `Active in your Plus plan (1 Career Track included; switch anytime or upgrade to Ultra for all ${SPECIALIZED_INDUSTRY_TRACKS.length}).`,
        actionText: "Open Track & Lessons →",
        actionHref: `/learn/tracks/${input.track.slug}`,
        canTakeReadinessTest: false,
        canSelectAsPlusTrack: false,
        unlockedViaReadinessTest: passedReadiness && !meetsCefr,
      };
    }

    return {
      isUnlocked: false,
      status: "locked_tier",
      badgeLabel: "Switch Plus Track or Ultra",
      badgeVariant: "info",
      reason: `Plus includes 1 active Career Track at a time. Select this as your active Plus track or upgrade to Ultra to unlock all ${SPECIALIZED_INDUSTRY_TRACKS.length} simultaneously.`,
      actionText: "Upgrade to Ultra for All Tracks →",
      actionHref: "/billing?recommendedTier=ULTRA",
      canTakeReadinessTest: false,
      canSelectAsPlusTrack: true,
      unlockedViaReadinessTest: false,
    };
  }

  // 4. BASIC tier
  return {
    isUnlocked: false,
    status: "locked_tier",
    badgeLabel: "Plus & Ultra Plan",
    badgeVariant: "warning",
    reason: `Career & Industry Tracks are included with Plus (1 active track) or Ultra (all ${SPECIALIZED_INDUSTRY_TRACKS.length} tracks + unlimited Coach simulations).`,
    actionText: "View Plans & Upgrade →",
    actionHref: "/billing?recommendedTier=PLUS",
    canTakeReadinessTest: false,
    canSelectAsPlusTrack: false,
    unlockedViaReadinessTest: false,
  };
}

export async function resolveLearnerTrackAccessProfile(
  actor: AuthenticatedActor,
): Promise<LearnerTrackAccessProfile> {
  const database = getServerFirestore();
  const [userSnap, learnerSnap, profileSnap, membershipsSnap] = await Promise.all([
    database.collection("users").doc(actor.uid).get(),
    database.collection("learners").doc(actor.uid).get(),
    database.collection("learner-profiles").doc(actor.uid).get(),
    database.collection("user-memberships").doc(actor.uid).collection("organizations").get(),
  ]);

  const user = userSnap.exists ? (userSnap.data() ?? {}) : {};
  const learner = learnerSnap.exists ? (learnerSnap.data() ?? {}) : {};
  const profile = profileSnap.exists ? (profileSnap.data() ?? {}) : {};

  const cefrRaw =
    (learner.proficiency as { cefr?: string } | undefined)?.cefr
    ?? (learner.placement as { estimatedLevel?: string } | undefined)?.estimatedLevel
    ?? (profile.proficiency as { cefr?: string } | undefined)?.cefr
    ?? "A1";
  const cefrLevel = (["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"].includes(cefrRaw)
    ? cefrRaw
    : "A1") as CefrLevel;

  // Consult canonical billing_entitlements snapshots before falling back to user projection
  let rawTier: unknown = user.subscriptionTier ?? "basic";
  let subscribedProduct = (user.subscribedProduct ?? user.subscriptionProduct) as ProductEntryPoint | undefined;

  try {
    const entitlementSnaps = await database
      .collection("billing_entitlements")
      .where("userId", "==", actor.uid)
      .get();
    if (!entitlementSnaps.empty) {
      const individual = entitlementSnaps.docs
        .map((doc) => doc.data() as {
          source?: string;
          status?: string;
          product?: ProductEntryPoint;
          updatedAt?: string;
        })
        .filter((entry) => entry.source === "individual_subscription")
        .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
      const hasActive = individual.some((entry) => entry.status === "active");
      if (individual[0] && !hasActive && individual[0].status === "revoked") {
        rawTier = "basic";
        subscribedProduct = undefined;
      }
    }
  } catch {
    // Non-fatal fallback when billing_entitlements collection is absent in local/test envs
  }

  // Check institutional business contracts across authorized memberships
  let hasBusinessLearnAccess = false;
  const orgIds = membershipsSnap.docs.map((doc) => doc.id).filter(Boolean).slice(0, 10);
  if (typeof user.organizationId === "string" && user.organizationId.trim() && !orgIds.includes(user.organizationId.trim())) {
    orgIds.push(user.organizationId.trim());
  }
  await Promise.all(
    orgIds.map(async (orgId) => {
      try {
        const orgSnap = await database.collection("organizations").doc(orgId).get();
        const contract = orgSnap.data()?.businessContract as Parameters<
          typeof SubscriptionService.resolveEntitlements
        >[0]["businessContract"];
        if (!contract) return;
        const resolved = SubscriptionService.resolveEntitlements({
          tier: "basic",
          product: "LEARN",
          businessContract: contract,
        });
        if (
          contract.model === "organization_contract"
          && Array.isArray(contract.productAccess)
          && contract.productAccess.includes("LEARN")
          && resolved.capabilities.includes("curriculum_access")
        ) {
          hasBusinessLearnAccess = true;
        }
      } catch {
        // Ignore non-business org lookup issues
      }
    }),
  );

  const rawDialect =
    typeof profile.nativeDialect === "string"
      ? profile.nativeDialect
      : typeof user.l1Dialect === "string"
        ? user.l1Dialect
        : "es-DO";
  const nativeDialect: SupportedTrackDialect = ALLOWED_L1_DIALECTS.has(rawDialect as SupportedTrackDialect)
    ? (rawDialect as SupportedTrackDialect)
    : "es-DO";

  const rawSelectedPlus =
    typeof profile.selectedSpecializedTrackId === "string"
      ? resolveSpecializedTrack(profile.selectedSpecializedTrackId)?.id
      : undefined;
  const selectedPlusTrackId = rawSelectedPlus ?? DEFAULT_PLUS_TRACK_ID;

  const passedReadinessTrackIds = Array.isArray(profile.careerReadinessPassedTrackIds)
    ? profile.careerReadinessPassedTrackIds.filter((id): id is string => typeof id === "string")
    : [];

  return {
    cefrLevel,
    effectiveTier: normalizeTier(rawTier),
    subscribedProduct,
    hasBusinessLearnAccess,
    nativeDialect,
    selectedPlusTrackId,
    passedReadinessTrackIds,
  };
}

export async function getLearnerSpecializedTracksCatalog(
  actor: AuthenticatedActor,
  options?: { slug?: string },
): Promise<SpecializedTracksCatalogResponse> {
  const [learnerProfile, progressSnap] = await Promise.all([
    resolveLearnerTrackAccessProfile(actor),
    getServerFirestore()
      .collection("progress")
      .where("studentId", "==", actor.uid)
      .get()
      .catch(() => null),
  ]);

  const completedByCourse = new Map<string, Set<string>>();
  for (const doc of progressSnap?.docs ?? []) {
    const row = doc.data() as Partial<StudentProgress>;
    if (row.completed && typeof row.courseId === "string" && typeof row.lessonId === "string") {
      const set = completedByCourse.get(row.courseId) ?? new Set<string>();
      set.add(row.lessonId);
      completedByCourse.set(row.courseId, set);
    }
  }

  const targetTracks = options?.slug
    ? (() => {
        const matched = resolveSpecializedTrack(options.slug);
        return matched ? [matched] : [];
      })()
    : SPECIALIZED_INDUSTRY_TRACKS;

  const tracks: SpecializedTrackCatalogItem[] = targetTracks.map((track) => {
    const access = evaluateSpecializedTrackAccess({
      track,
      cefrLevel: learnerProfile.cefrLevel,
      effectiveTier: learnerProfile.effectiveTier,
      subscribedProduct: learnerProfile.subscribedProduct,
      hasBusinessLearnAccess: learnerProfile.hasBusinessLearnAccess,
      selectedPlusTrackId: learnerProfile.selectedPlusTrackId,
      passedReadinessTrackIds: learnerProfile.passedReadinessTrackIds,
    });

    const completedSet = completedByCourse.get(track.id) ?? new Set<string>();
    const totalModules = track.modules.length;
    const completedLessonIds = track.modules
      .map((mod) => `${mod.id}-lesson`)
      .filter((lessonId) => completedSet.has(lessonId));
    const completedModules = completedLessonIds.length;
    const progressPercent = totalModules === 0 ? 0 : Math.round((completedModules / totalModules) * 100);
    const nextModule =
      track.modules.find((mod) => !completedSet.has(`${mod.id}-lesson`)) ?? track.modules[0]!;

    const coachPackIds: Record<string, string> = {};
    for (const mod of track.modules) {
      coachPackIds[mod.id] = `coach-track-${mod.id}`;
    }

    return {
      track,
      access,
      progress: {
        completedModules,
        totalModules,
        progressPercent,
        completedLessonIds,
        nextModuleId: nextModule.id,
        nextLessonId: `${nextModule.id}-lesson`,
      },
      readinessQuiz: getTrackReadinessQuizForClient(track),
      coachPackIds,
    };
  });

  return {
    learner: learnerProfile,
    tracks,
    roadmapPreviews: CAREER_TRACK_ROADMAP_PREVIEWS,
  };
}

export async function ensureSelfPacedMembershipForTrack(actorId: string): Promise<void> {
  try {
    const database = getServerFirestore();
    const memberRef = database
      .collection("organizations")
      .doc(SELF_PACED_ORGANIZATION_ID)
      .collection("members")
      .doc(actorId);
    const memberSnap = await memberRef.get();
    if (memberSnap.exists) return;

    const now = new Date().toISOString();
    await Promise.all([
      memberRef.set(
        {
          userId: actorId,
          orgId: SELF_PACED_ORGANIZATION_ID,
          role: "student",
          joinedAt: now,
          source: "career-tracks",
        },
        { merge: true },
      ),
      database
        .collection("user-memberships")
        .doc(actorId)
        .collection("organizations")
        .doc(SELF_PACED_ORGANIZATION_ID)
        .set(
          {
            userId: actorId,
            orgId: SELF_PACED_ORGANIZATION_ID,
            role: "student",
            joinedAt: now,
            source: "career-tracks",
          },
          { merge: true },
        ),
    ]);
  } catch {
    // Non-fatal in unit tests without Firestore credentials
  }
}

/**
 * Authoritative Core gate enforced on lesson load and every write/submission
 * for Career & Industry Tracks.
 */
export async function assertSpecializedTrackAccess(
  actor: AuthenticatedActor,
  courseIdOrSlug: string,
): Promise<SpecializedIndustryTrack> {
  const track = resolveSpecializedTrack(courseIdOrSlug);
  if (!track) {
    throw new Error("Career track not found.");
  }

  const profile = await resolveLearnerTrackAccessProfile(actor);
  const access = evaluateSpecializedTrackAccess({
    track,
    cefrLevel: profile.cefrLevel,
    effectiveTier: profile.effectiveTier,
    subscribedProduct: profile.subscribedProduct,
    hasBusinessLearnAccess: profile.hasBusinessLearnAccess,
    selectedPlusTrackId: profile.selectedPlusTrackId,
    passedReadinessTrackIds: profile.passedReadinessTrackIds,
  });

  if (!access.isUnlocked) {
    if (access.status === "locked_level") {
      throw new Error(
        `You do not have access to this Career Track yet: CEFR ${track.minimumCefrLevel} or passing the Career Readiness Test-Out is required.`,
      );
    }
    throw new Error(
      "You do not have access to this Career Track on your current plan. Select it as your Plus track or upgrade to Ultra.",
    );
  }

  await ensureSelfPacedMembershipForTrack(actor.uid);
  return track;
}

export async function selectPlusSpecializedTrack(
  actor: AuthenticatedActor,
  trackIdOrSlug: string,
): Promise<{ selectedPlusTrackId: string }> {
  const track = resolveSpecializedTrack(trackIdOrSlug);
  if (!track) {
    throw new Error("Career track not found.");
  }

  const profile = await resolveLearnerTrackAccessProfile(actor);
  const hasLearnPlus =
    profile.effectiveTier === "PLUS"
    && (!profile.subscribedProduct || profile.subscribedProduct === "LEARN");
  if (!hasLearnPlus && profile.effectiveTier !== "ULTRA" && !profile.hasBusinessLearnAccess) {
    throw new Error("Selecting an active Career Track requires a Plus or Ultra Learn plan.");
  }

  const now = new Date().toISOString();
  await getServerFirestore()
    .collection("learner-profiles")
    .doc(actor.uid)
    .set(
      {
        learnerId: actor.uid,
        selectedSpecializedTrackId: track.id,
        updatedAt: now,
      },
      { merge: true },
    );

  return { selectedPlusTrackId: track.id };
}

export async function updateLearnerTrackDialect(
  actor: AuthenticatedActor,
  l1Code: string,
): Promise<{ nativeDialect: SupportedTrackDialect }> {
  if (!ALLOWED_L1_DIALECTS.has(l1Code as SupportedTrackDialect)) {
    throw new Error("Unsupported L1 dialect. Choose es-DO, es-PR, es-MX, or es-CO.");
  }
  const nativeDialect = l1Code as SupportedTrackDialect;
  const now = new Date().toISOString();
  const database = getServerFirestore();

  await Promise.all([
    database.collection("learner-profiles").doc(actor.uid).set(
      {
        learnerId: actor.uid,
        nativeDialect,
        updatedAt: now,
      },
      { merge: true },
    ),
    database.collection("users").doc(actor.uid).set(
      {
        l1Dialect: nativeDialect,
        updatedAt: now,
      },
      { merge: true },
    ),
  ]);

  return { nativeDialect };
}

export async function submitTrackReadinessCheck(
  actor: AuthenticatedActor,
  trackIdOrSlug: string,
  answers: Record<string, string>,
): Promise<{
  trackId: string;
  passed: boolean;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  passingPercent: number;
  feedback: Array<{ id: string; correct: boolean; explanation: string }>;
}> {
  const track = resolveSpecializedTrack(trackIdOrSlug);
  if (!track) {
    throw new Error("Career track not found.");
  }

  const graded = gradeTrackReadinessQuiz(track, answers);
  const now = new Date().toISOString();
  const database = getServerFirestore();

  const evidenceRepo = new FirestoreLearningEvidenceRepository();
  await evidenceRepo.append({
    contractVersion: "1",
    id: `career_readiness_${actor.uid}_${track.id}_${Date.now()}`.slice(0, 128),
    learnerId: actor.uid,
    organizationId: SELF_PACED_ORGANIZATION_ID,
    source: {
      product: "learn",
      courseId: track.id,
      activityId: `${track.id}-readiness-check`,
    },
    type: "assessment_result",
    observedAt: now,
    dataClassification: "sensitive",
    payload: {
      event: "career_track.readiness_check",
      trackId: track.id,
      trackSlug: track.slug,
      passed: graded.passed,
      scorePercent: graded.scorePercent,
      correctCount: graded.correctCount,
      totalCount: graded.totalCount,
      competencyIds: track.readinessCheck.map((item) => item.competencyId),
    },
    provenance: {
      method: "system_observed",
      actorId: actor.uid,
      confidence: graded.passed ? 0.85 : 0.6,
    },
  });

  if (graded.passed) {
    const profileRef = database.collection("learner-profiles").doc(actor.uid);
    const snap = await profileRef.get();
    const existing = Array.isArray(snap.data()?.careerReadinessPassedTrackIds)
      ? (snap.data()!.careerReadinessPassedTrackIds as string[])
      : [];
    const updatedIds = Array.from(new Set([...existing, track.id]));
    await profileRef.set(
      {
        learnerId: actor.uid,
        careerReadinessPassedTrackIds: updatedIds,
        updatedAt: now,
      },
      { merge: true },
    );
  }

  try {
    await refreshLearnerIntelligence({
      learnerId: actor.uid,
      organizationId: SELF_PACED_ORGANIZATION_ID,
      requestedDomains: ["proficiency", "recommendation"],
    });
  } catch {
    // Non-blocking Mind refresh
  }

  return {
    trackId: track.id,
    ...graded,
  };
}
