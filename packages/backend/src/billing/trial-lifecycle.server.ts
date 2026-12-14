import type {
  CommercialEntitlementSnapshot,
  CommercialEntitlementSource,
  EntitlementCapability,
  PlusTrialPlanKey,
  PlusTrialRecord,
} from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";

export const TRIAL_DURATION_DAYS = 7;
export const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;

export interface TrialCapConfig {
  planKey: PlusTrialPlanKey;
  product: "LEARN" | "COACH";
  capabilities: EntitlementCapability[];
  monthlyAiTurns: number;
  monthlyVoiceMinutes: number;
  monthlyLiveVoiceMinutes: 0;
  chirp3HdVoiceMinutes: number;
  offlineModulesAllowed: number;
  allowCrossProductSync: false;
  streamingAudioEnabled: false;
}

/**
 * Authoritative v2.0 7-day no-card Plus trial server caps.
 * Never permits Ultra, Guided, Teach, or cross-product sync during a free trial.
 */
export const PLUS_TRIAL_CAPS: Readonly<Record<PlusTrialPlanKey, TrialCapConfig>> = {
  learn_plus: {
    planKey: "learn_plus",
    product: "LEARN",
    capabilities: ["curriculum_access", "offline_learning"],
    monthlyAiTurns: 150,
    monthlyVoiceMinutes: 20,
    monthlyLiveVoiceMinutes: 0,
    chirp3HdVoiceMinutes: 0,
    offlineModulesAllowed: 1,
    allowCrossProductSync: false,
    streamingAudioEnabled: false,
  },
  coach_plus: {
    planKey: "coach_plus",
    product: "COACH",
    capabilities: ["coach_access", "career_tracks_coach_bpo_hospitality", "premium_voice"],
    monthlyAiTurns: 150,
    monthlyVoiceMinutes: 35,
    monthlyLiveVoiceMinutes: 0,
    chirp3HdVoiceMinutes: 35,
    offlineModulesAllowed: 0,
    allowCrossProductSync: false,
    streamingAudioEnabled: false,
  },
};

const PAID_ENTITLEMENT_SOURCES: ReadonlySet<CommercialEntitlementSource> = new Set([
  "paddle_subscription",
  "manual_bank_transfer",
  "org_contract",
  "school_student_upgrade",
  "individual_subscription",
  "business_contract",
  "explicit_entitlement",
  "educator_benefit",
]);

export type TrialErrorCode =
  | "INVALID_USER_ID"
  | "INVALID_TRIAL_PLAN"
  | "TRIAL_ALREADY_USED"
  | "ACTIVE_PAID_ENTITLEMENT";

export class TrialLifecycleError extends Error {
  readonly statusCode: number;
  readonly code: TrialErrorCode;

  constructor(code: TrialErrorCode, message: string, statusCode: number) {
    super(message);
    this.name = "TrialLifecycleError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface TrialDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface TrialTransactionLike {
  get(ref: unknown): Promise<TrialDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface TrialQueryLike {
  where?(field: string, op: string, value: unknown): TrialQueryLike;
  limit?(count: number): TrialQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface TrialFirestoreLike {
  collection(name: string): TrialQueryLike & {
    doc(id: string): {
      id?: string;
      get(): Promise<TrialDocSnapshot>;
    };
  };
  runTransaction<T>(fn: (tx: TrialTransactionLike) => Promise<T>): Promise<T>;
}

export interface StartSevenDayPlusTrialInput {
  userId: string;
  planKey: PlusTrialPlanKey | string;
  now?: Date;
  databaseOverride?: TrialFirestoreLike;
}

export interface StartSevenDayPlusTrialResult {
  trial: PlusTrialRecord;
  entitlement: CommercialEntitlementSnapshot;
}

export interface GetUserTrialStatusInput {
  userId: string;
  now?: Date;
  databaseOverride?: TrialFirestoreLike;
}

export interface UserTrialStatus {
  eligible: boolean;
  hasUsedTrial: boolean;
  active: boolean;
  daysRemaining: number;
  trial: PlusTrialRecord | null;
}

export interface ExpireElapsedTrialsInput {
  now?: Date;
  limit?: number;
  databaseOverride?: TrialFirestoreLike;
}

export interface ExpireElapsedTrialsResult {
  checked: number;
  expiredCount: number;
  expiredTrialIds: string[];
}

function assertValidUserId(userId: unknown): string {
  const trimmed = typeof userId === "string" ? userId.trim() : "";
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new TrialLifecycleError(
      "INVALID_USER_ID",
      "A valid userId is required to start or inspect a 7-day Plus trial.",
      400,
    );
  }
  return trimmed;
}

function assertEligibleTrialPlanKey(planKey: unknown): PlusTrialPlanKey {
  const normalized = typeof planKey === "string" ? planKey.trim().toLowerCase() : "";
  if (normalized === "learn_plus" || normalized === "coach_plus") {
    return normalized;
  }
  throw new TrialLifecycleError(
    "INVALID_TRIAL_PLAN",
    `Plan "${String(planKey)}" is not eligible for a 7-day no-card trial. Only "learn_plus" or "coach_plus" are permitted.`,
    400,
  );
}

function isEntitlementActivePaid(
  entry: Partial<CommercialEntitlementSnapshot>,
  nowMs: number,
): boolean {
  if (entry.status !== "active") return false;
  if (entry.source === "trial_grant") return false;
  if (entry.planKey === "basic" || entry.planKey === "teach_starter") return false;
  if (entry.expiresAt) {
    const expMs = Date.parse(entry.expiresAt);
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      return false;
    }
  }
  return entry.source ? PAID_ENTITLEMENT_SOURCES.has(entry.source) : true;
}

function hasActivePaidUserProjection(userData: Record<string, unknown> | undefined): boolean {
  if (!userData) return false;
  const source = typeof userData.subscriptionSource === "string"
    ? (userData.subscriptionSource as CommercialEntitlementSource)
    : undefined;
  const tier = typeof userData.subscriptionTier === "string"
    ? userData.subscriptionTier.trim().toLowerCase()
    : "";
  if (!source || source === "trial_grant") return false;
  if (!PAID_ENTITLEMENT_SOURCES.has(source)) return false;
  return tier === "plus" || tier === "ultra";
}

/**
 * Starts a 7-day no-card Plus trial (`learn_plus` or `coach_plus` ONLY) inside a
 * Firestore transaction. Enforces one trial per account and rejects accounts with
 * an active paid entitlement.
 */
export async function startSevenDayPlusTrial(
  input: StartSevenDayPlusTrialInput,
): Promise<StartSevenDayPlusTrialResult> {
  const userId = assertValidUserId(input.userId);
  const planKey = assertEligibleTrialPlanKey(input.planKey);
  const caps = PLUS_TRIAL_CAPS[planKey];

  const database: TrialFirestoreLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as TrialFirestoreLike);
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const startedAt = now.toISOString();
  const expiresAt = new Date(nowMs + TRIAL_DURATION_MS).toISOString();
  const entitlementId = `trial_${userId}_${caps.product}`;

  // Inspect existing canonical entitlements for this user before opening the transaction.
  const entitlementCollection = database.collection("billing_entitlements");
  const entitlementQuery = entitlementCollection.where
    ? entitlementCollection.where("userId", "==", userId)
    : entitlementCollection;
  const entitlementSnap = await entitlementQuery.get();
  const hasActivePaidEntitlement = !entitlementSnap.empty
    && entitlementSnap.docs.some((doc) => {
      const data = doc.data() as Partial<CommercialEntitlementSnapshot>;
      if (data.userId && data.userId !== userId) return false;
      return isEntitlementActivePaid(data, nowMs);
    });

  if (hasActivePaidEntitlement) {
    throw new TrialLifecycleError(
      "ACTIVE_PAID_ENTITLEMENT",
      "An active paid subscription or entitlement already exists for this account.",
      409,
    );
  }

  const trialRef = database.collection("billing_trials").doc(userId);
  const entitlementRef = database.collection("billing_entitlements").doc(entitlementId);
  const userRef = database.collection("users").doc(userId);

  const trial: PlusTrialRecord = {
    id: userId,
    userId,
    planKey,
    product: caps.product,
    entitlementId,
    status: "active",
    startedAt,
    expiresAt,
    aiTurnsCap: caps.monthlyAiTurns,
    voiceMinutesCap: caps.monthlyVoiceMinutes,
  };

  const entitlement: CommercialEntitlementSnapshot = {
    id: entitlementId,
    customerId: `trial_${userId}`,
    userId,
    product: caps.product,
    tier: "plus",
    planKey,
    capabilities: [...caps.capabilities],
    monthlyAiTurns: caps.monthlyAiTurns,
    monthlyVoiceMinutes: caps.monthlyVoiceMinutes,
    monthlyLiveVoiceMinutes: caps.monthlyLiveVoiceMinutes,
    chirp3HdVoiceMinutes: caps.chirp3HdVoiceMinutes,
    offlineModulesAllowed: caps.offlineModulesAllowed,
    streamingAudioEnabled: caps.streamingAudioEnabled,
    allowCrossProductSync: caps.allowCrossProductSync,
    effectiveAt: startedAt,
    expiresAt,
    source: "trial_grant",
    status: "active",
    updatedAt: startedAt,
  };

  await database.runTransaction(async (transaction) => {
    const existingTrial = await transaction.get(trialRef);
    const existingUser = await transaction.get(userRef);

    if (existingTrial.exists) {
      throw new TrialLifecycleError(
        "TRIAL_ALREADY_USED",
        "Your 7-day Plus trial has already been used.",
        409,
      );
    }

    if (existingUser.exists && hasActivePaidUserProjection(existingUser.data())) {
      throw new TrialLifecycleError(
        "ACTIVE_PAID_ENTITLEMENT",
        "An active paid subscription or entitlement already exists for this account.",
        409,
      );
    }

    transaction.set(
      entitlementRef,
      entitlement as unknown as Record<string, unknown>,
      { merge: true },
    );

    transaction.set(
      trialRef,
      trial as unknown as Record<string, unknown>,
      { merge: false },
    );

    transaction.set(
      userRef,
      {
        subscriptionTier: "plus",
        planKey,
        subscribedProduct: caps.product,
        subscriptionProduct: caps.product,
        subscriptionSource: "trial_grant",
        trialExpiresAt: expiresAt,
        updatedAt: startedAt,
      },
      { merge: true },
    );
  });

  return { trial, entitlement };
}

/**
 * Returns the learner's current 7-day Plus trial status and eligibility.
 */
export async function getUserTrialStatus(
  input: GetUserTrialStatusInput,
): Promise<UserTrialStatus> {
  const userId = assertValidUserId(input.userId);
  const database: TrialFirestoreLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as TrialFirestoreLike);
  const nowMs = (input.now ?? new Date()).getTime();

  const trialSnap = await database.collection("billing_trials").doc(userId).get();
  if (!trialSnap.exists) {
    const entitlementCollection = database.collection("billing_entitlements");
    const entitlementQuery = entitlementCollection.where
      ? entitlementCollection.where("userId", "==", userId)
      : entitlementCollection;
    const entitlementSnap = await entitlementQuery.get();
    const hasPaid = !entitlementSnap.empty
      && entitlementSnap.docs.some((doc) => {
        const data = doc.data() as Partial<CommercialEntitlementSnapshot>;
        if (data.userId && data.userId !== userId) return false;
        return isEntitlementActivePaid(data, nowMs);
      });

    return {
      eligible: !hasPaid,
      hasUsedTrial: false,
      active: false,
      daysRemaining: 0,
      trial: null,
    };
  }

  const raw = trialSnap.data() as unknown as PlusTrialRecord;
  const expiresMs = Date.parse(raw.expiresAt);
  const isElapsed = Number.isFinite(expiresMs) && expiresMs <= nowMs;
  const effectiveStatus: PlusTrialRecord["status"] =
    raw.status === "active" && isElapsed ? "expired" : raw.status;
  const active = effectiveStatus === "active";
  const remainingMs = active && Number.isFinite(expiresMs) ? Math.max(0, expiresMs - nowMs) : 0;
  const daysRemaining = active ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;

  return {
    eligible: false,
    hasUsedTrial: true,
    active,
    daysRemaining,
    trial: {
      ...raw,
      status: effectiveStatus,
    },
  };
}

/**
 * Expires active 7-day Plus trials whose `expiresAt` timestamp has elapsed,
 * marking both `billing_trials/{userId}` and `billing_entitlements/{entitlementId}`
 * expired and downgrading `users/{userId}` only if still sourced from `"trial_grant"`.
 */
export async function expireElapsedTrials(
  input?: ExpireElapsedTrialsInput,
): Promise<ExpireElapsedTrialsResult> {
  const database: TrialFirestoreLike =
    input?.databaseOverride ?? (getServerFirestore() as unknown as TrialFirestoreLike);
  const now = input?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const maxItems = Math.max(1, Math.min(500, input?.limit ?? 100));

  let query: TrialQueryLike = database.collection("billing_trials");
  if (query.where) {
    query = query.where("status", "==", "active");
  }
  if (query.limit) {
    query = query.limit(maxItems);
  }

  const snapshot = await query.get();
  if (snapshot.empty) {
    return { checked: 0, expiredCount: 0, expiredTrialIds: [] };
  }

  const expiredTrialIds: string[] = [];
  let checked = 0;

  for (const doc of snapshot.docs) {
    checked += 1;
    const record = doc.data() as Partial<PlusTrialRecord>;
    if (record.status !== "active") continue;
    if (!record.expiresAt) continue;

    const expiresMs = Date.parse(record.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs > nowMs) continue;

    const trialId = doc.id;
    const userId = record.userId ?? trialId;
    const entitlementId = record.entitlementId;

    const trialRef = database.collection("billing_trials").doc(trialId);
    const entitlementRef = entitlementId
      ? database.collection("billing_entitlements").doc(entitlementId)
      : null;
    const userRef = database.collection("users").doc(userId);

    const expired = await database.runTransaction(async (transaction) => {
      const freshTrial = await transaction.get(trialRef);
      const freshUser = await transaction.get(userRef);
      if (!freshTrial.exists) return false;
      const freshData = freshTrial.data() as Partial<PlusTrialRecord>;
      if (freshData.status !== "active") return false;
      const freshExpMs = freshData.expiresAt ? Date.parse(freshData.expiresAt) : Number.NaN;
      if (!Number.isFinite(freshExpMs) || freshExpMs > nowMs) return false;

      transaction.set(
        trialRef,
        { status: "expired", expiredAt: nowIso },
        { merge: true },
      );

      if (entitlementRef) {
        transaction.set(
          entitlementRef,
          { status: "expired", updatedAt: nowIso },
          { merge: true },
        );
      }

      if (freshUser.exists && freshUser.data()?.subscriptionSource === "trial_grant") {
        transaction.set(
          userRef,
          {
            subscriptionTier: "basic",
            planKey: "basic",
            subscribedProduct: null,
            subscriptionProduct: null,
            updatedAt: nowIso,
          },
          { merge: true },
        );
      }

      return true;
    });

    if (expired) {
      expiredTrialIds.push(trialId);
    }
  }

  return {
    checked,
    expiredCount: expiredTrialIds.length,
    expiredTrialIds,
  };
}
