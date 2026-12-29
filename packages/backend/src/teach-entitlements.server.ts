import type { CommercialPlanKey } from "@lurexa/types";
import {
  resolveCanonicalCommercialEntitlements,
  type CanonicalEntitlementDbLike,
} from "./capability-enforcement.server";
import { getServerFirestore } from "./firebase-admin.server";

export const TEACH_STARTER_PREVIEW_COURSE_ID = "t1-the-first-coherent-lesson";
export const TEACH_STARTER_MAX_PREVIEW_MODULES = 1;
export const TEACH_PRO_ULTRA_DISCOUNT_PERCENT = 25;

export type TeachCommercialAccessTier =
  | "teach_starter"
  | "teach_pro"
  | "teach_for_schools"
  | "educator_teach_grant";

export interface TeachProPricing {
  drMonthlyUsd: number;
  drMonthlyDop: number;
  drQuarterlyUsd: number;
  drAnnualUsd: number;
  usMonthlyUsd: number;
  usAnnualUsd: number;
  capstoneReviewUsdRange: string;
}

export interface TeachCommercialAccessSnapshot {
  userId: string;
  tier: TeachCommercialAccessTier;
  canAccessAllCourses: boolean;
  canIssueCredentials: boolean;
  monthlySimulatorTurns: number;
  monthlySimulatorVoiceMinutes: number;
  ultraBridgeDiscountEligible: boolean;
  ultraBridgeDiscountPercent: 0 | 25;
  pricing: TeachProPricing;
  source: string;
  expiresAt?: string;
}

export interface EvaluateTeachModuleAccessInput {
  tier: TeachCommercialAccessTier;
  courseId: string;
  moduleId: string;
  courseModules: ReadonlyArray<{ id: string; order?: number }>;
}

export interface TeachModuleAccessDecision {
  allowed: boolean;
  requiredPlan?: "teach_pro";
  reason?: string;
}

export interface ResolveTeachCommercialAccessInput {
  userId: string;
  email?: string | null;
  organizationId?: string;
  databaseOverride?: CanonicalEntitlementDbLike;
}

const TEACH_STARTER_MAX_TURNS = 25;
const TEACH_PRO_DEFAULT_TURNS = 1000;
const TEACH_PRO_DEFAULT_VOICE_MINUTES = 60;

const ULTRA_OR_GUIDED_PLAN_KEYS: ReadonlySet<CommercialPlanKey> = new Set<CommercialPlanKey>([
  "ultra",
  "guided_pod",
  "guided_1on1_tactical",
  "guided_1on1_intensive",
]);

const CEFR_B1_OR_HIGHER: ReadonlySet<string> = new Set(["B1", "B2", "C1", "C2"]);

/**
 * Pure pricing calculator for Lurexa Teach Pro, applying the 25% Ultra/Guided
 * bridge discount when the candidate holds an active Ultra/Guided Learn plan
 * and B1+ verified or profile CEFR proficiency.
 */
export function calculateTeachProPricing(ultraBridgeDiscountEligible: boolean): TeachProPricing {
  if (ultraBridgeDiscountEligible) {
    return {
      drMonthlyUsd: 6.71,
      drMonthlyDop: 415,
      drQuarterlyUsd: 18.74,
      drAnnualUsd: 59.25,
      usMonthlyUsd: 11.24,
      usAnnualUsd: 112.41,
      capstoneReviewUsdRange: "$19–$39",
    };
  }

  return {
    drMonthlyUsd: 8.95,
    drMonthlyDop: 550,
    drQuarterlyUsd: 24.99,
    drAnnualUsd: 79,
    usMonthlyUsd: 14.99,
    usAnnualUsd: 149.88,
    capstoneReviewUsdRange: "$19–$39",
  };
}

/**
 * Pure evaluator enforcing the Teach Starter T1 Module 1 preview gate while
 * allowing Teach Pro, Teach for Schools, and verified educator grant holders
 * full access across all courses and modules.
 */
export function evaluateTeachModuleAccess(
  input: EvaluateTeachModuleAccessInput,
): TeachModuleAccessDecision {
  if (input.tier !== "teach_starter") {
    return { allowed: true };
  }

  const orderedModules = [...input.courseModules].sort((a, b) => {
    if (typeof a.order === "number" && typeof b.order === "number") {
      return a.order - b.order;
    }
    return 0;
  });

  const moduleIndex = orderedModules.findIndex((mod) => mod.id === input.moduleId);
  if (
    input.courseId === TEACH_STARTER_PREVIEW_COURSE_ID
    && moduleIndex >= 0
    && moduleIndex < TEACH_STARTER_MAX_PREVIEW_MODULES
  ) {
    return { allowed: true };
  }

  return {
    allowed: false,
    requiredPlan: "teach_pro",
    reason:
      "Upgrade to Lurexa Teach Pro (or verify an educator grant) to unlock all 6 PD courses and full T1–T5 modules.",
  };
}

/**
 * Returns true when a CEFR level string is B1, B2, C1, or C2.
 */
export function isCefrB1OrHigher(cefr?: string | null): boolean {
  if (typeof cefr !== "string") return false;
  return CEFR_B1_OR_HIGHER.has(cefr.trim().toUpperCase());
}

function readNestedString(
  record: Record<string, unknown> | undefined,
  ...path: string[]
): string | null {
  let cursor: unknown = record;
  for (const segment of path) {
    if (typeof cursor !== "object" || cursor === null || Array.isArray(cursor)) {
      return null;
    }
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return typeof cursor === "string" && cursor.trim() ? cursor.trim() : null;
}

/**
 * Reads only the user's own CEFR level from `educatorProfiles/{userId}` or
 * `learner-profiles/{userId}` to evaluate Ultra-to-Teach bridge discount
 * eligibility. Never reads or exposes Learn student recordings, transcripts,
 * or student grades (Learn / Teach boundary guardrail).
 */
async function readUserCefrForBridgeEligibility(
  userId: string,
  database: CanonicalEntitlementDbLike,
): Promise<boolean> {
  const [educatorSnap, learnerSnap] = await Promise.all([
    database.collection("educatorProfiles").doc(userId).get().catch(() => null),
    database.collection("learner-profiles").doc(userId).get().catch(() => null),
  ]);

  const educatorData = educatorSnap?.exists ? educatorSnap.data() : undefined;
  const learnerData = learnerSnap?.exists ? learnerSnap.data() : undefined;

  const candidates: Array<string | null> = [
    readNestedString(educatorData, "verifiedCefrLevel"),
    readNestedString(learnerData, "proficiency", "cefr"),
    readNestedString(learnerData, "placement", "estimatedLevel"),
    readNestedString(learnerData, "cefrLevel"),
    readNestedString(learnerData, "cefr"),
  ];

  return candidates.some((level) => isCefrB1OrHigher(level));
}

/**
 * Canonical Core resolver for Lurexa Teach commercial access, credential
 * issuance authority, simulator quotas, and the 25% Ultra/Guided bridge
 * discount.
 */
export async function resolveTeachCommercialAccess(
  input: ResolveTeachCommercialAccessInput,
): Promise<TeachCommercialAccessSnapshot> {
  const { userId, organizationId, databaseOverride } = input;
  const sanitizedOrgId =
    organizationId && organizationId !== "org-teach" ? organizationId : undefined;
  const database: CanonicalEntitlementDbLike =
    databaseOverride ?? (getServerFirestore() as unknown as CanonicalEntitlementDbLike);

  const [resolved, learnResolved, hasB1OrHigherCefr] = await Promise.all([
    resolveCanonicalCommercialEntitlements({
      learnerId: userId,
      product: "TEACH",
      organizationId: sanitizedOrgId,
      enforceOrgMembership: false,
      databaseOverride: database,
    }),
    resolveCanonicalCommercialEntitlements({
      learnerId: userId,
      product: "LEARN",
      organizationId: sanitizedOrgId,
      enforceOrgMembership: false,
      databaseOverride: database,
    }),
    readUserCefrForBridgeEligibility(userId, database),
  ]);

  let tier: TeachCommercialAccessTier;
  let canAccessAllCourses: boolean;
  let canIssueCredentials: boolean;
  let monthlySimulatorTurns: number;
  let monthlySimulatorVoiceMinutes: number;

  if (resolved.hasBusinessAccess) {
    tier = "teach_for_schools";
    canAccessAllCourses = true;
    canIssueCredentials = true;
    monthlySimulatorTurns = resolved.monthlyAiTurns;
    monthlySimulatorVoiceMinutes = resolved.monthlyVoiceMinutes;
  } else if (
    resolved.capabilities.includes("educator_teach_grant")
    || resolved.educatorBenefits?.teachGrant === true
  ) {
    tier = "educator_teach_grant";
    canAccessAllCourses = true;
    canIssueCredentials = true;
    monthlySimulatorTurns = Math.max(resolved.monthlyAiTurns, TEACH_PRO_DEFAULT_TURNS);
    monthlySimulatorVoiceMinutes = Math.max(
      resolved.monthlyVoiceMinutes,
      TEACH_PRO_DEFAULT_VOICE_MINUTES,
    );
  } else if (
    resolved.planKey === "teach_pro"
    || resolved.capabilities.includes("teach_pro_access")
  ) {
    tier = "teach_pro";
    canAccessAllCourses = true;
    canIssueCredentials = true;
    monthlySimulatorTurns = Math.max(resolved.monthlyAiTurns, TEACH_PRO_DEFAULT_TURNS);
    monthlySimulatorVoiceMinutes = Math.max(
      resolved.monthlyVoiceMinutes,
      TEACH_PRO_DEFAULT_VOICE_MINUTES,
    );
  } else {
    tier = "teach_starter";
    canAccessAllCourses = false;
    canIssueCredentials = false;
    monthlySimulatorTurns = Math.min(
      resolved.monthlyAiTurns > 0 ? resolved.monthlyAiTurns : TEACH_STARTER_MAX_TURNS,
      TEACH_STARTER_MAX_TURNS,
    );
    monthlySimulatorVoiceMinutes = 0;
  }

  const hasActiveUltraOrGuidedLearn =
    !learnResolved.hasBusinessAccess && ULTRA_OR_GUIDED_PLAN_KEYS.has(learnResolved.planKey);
  const ultraBridgeDiscountEligible = hasActiveUltraOrGuidedLearn && hasB1OrHigherCefr;
  const ultraBridgeDiscountPercent: 0 | 25 = ultraBridgeDiscountEligible
    ? TEACH_PRO_ULTRA_DISCOUNT_PERCENT
    : 0;
  const pricing = calculateTeachProPricing(ultraBridgeDiscountEligible);

  return {
    userId,
    tier,
    canAccessAllCourses,
    canIssueCredentials,
    monthlySimulatorTurns,
    monthlySimulatorVoiceMinutes,
    ultraBridgeDiscountEligible,
    ultraBridgeDiscountPercent,
    pricing,
    source: resolved.canonicalSource,
    ...(resolved.expiresAt ? { expiresAt: resolved.expiresAt } : {}),
  };
}
