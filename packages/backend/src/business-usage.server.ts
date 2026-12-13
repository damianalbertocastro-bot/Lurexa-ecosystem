import type { BusinessContract, BusinessUsageRecord, ProductEntryPoint } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";

const USAGE_COLLECTION = "business-usage";
const SEAT_USAGE_COLLECTION = "business-usage-seats";
const CONTRACT_FIELD = "businessContract";

const INACTIVE_MEMBER_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

const ACTIVE_BILLING_STATUSES = new Set([
  "active",
  "trialing",
]);

export interface BusinessUsageDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface BusinessUsageQuerySnapshotLike {
  empty?: boolean;
  size?: number;
  docs: Array<{ id: string; data(): Record<string, unknown> }>;
}

export interface BusinessUsageQueryLike {
  where?(field: string, op: string, value: unknown): BusinessUsageQueryLike;
  limit?(count: number): BusinessUsageQueryLike;
  get(): Promise<BusinessUsageQuerySnapshotLike>;
}

export interface BusinessUsageDocRefLike {
  id: string;
  get(): Promise<BusinessUsageDocSnapshot>;
  collection?(name: string): BusinessUsageCollectionLike;
}

export interface BusinessUsageCollectionLike extends BusinessUsageQueryLike {
  doc(id: string): BusinessUsageDocRefLike;
}

export interface BusinessUsageTransactionLike {
  get(ref: unknown): Promise<BusinessUsageDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface BusinessUsageFirestoreLike {
  collection(name: string): BusinessUsageCollectionLike;
  runTransaction<T>(fn: (tx: BusinessUsageTransactionLike) => Promise<T>): Promise<T>;
}

function resolveDatabase(databaseOverride?: BusinessUsageFirestoreLike): BusinessUsageFirestoreLike {
  return databaseOverride ?? (getServerFirestore() as unknown as BusinessUsageFirestoreLike);
}

function assertSafeIdentifier(value: string, label: string): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new Error(`Invalid ${label}.`);
  }
  return trimmed;
}

function assertNonNegativeFiniteUsage(value: number | undefined, fieldName: string): number {
  if (value === undefined) return 0;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid ${fieldName}: must be a non-negative finite number.`);
  }
  return value;
}

function finiteNonNegativeOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function optionalFiniteCap(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function monthWindow(now = new Date()): { periodStart: string; periodEnd: string; key: string } {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 1));
  const key = `${year}-${String(month + 1).padStart(2, "0")}`;
  return { periodStart: start.toISOString(), periodEnd: end.toISOString(), key };
}

function extractBillingStatus(orgData: Record<string, unknown> | undefined): string | null {
  if (!orgData) return null;
  const billing =
    typeof orgData.billing === "object" && orgData.billing !== null
      ? (orgData.billing as Record<string, unknown>)
      : null;
  if (typeof billing?.status === "string" && billing.status.trim()) {
    return billing.status.trim().toLowerCase();
  }
  return null;
}

export interface BusinessUsageSnapshot extends BusinessUsageRecord {
  id: string;
  liveVoiceMinutesUsed?: number;
  monthKey?: string;
  updatedAt?: string;
}

export interface BusinessSeatUsageSnapshot extends BusinessUsageRecord {
  id: string;
  learnerId: string;
  liveVoiceMinutesUsed: number;
  monthKey: string;
  updatedAt?: string;
}

export interface BusinessPoolSummary {
  organizationId: string;
  monthKey: string;
  periodStart: string;
  periodEnd: string;
  billingStatus: string;
  seatAllowance: number | null;
  pooledUsage: {
    aiTurnsUsed: number;
    aiTurnsLimit: number | null;
    aiTurnsRemaining: number | null;
    voiceMinutesUsed: number;
    voiceMinutesLimit: number | null;
    voiceMinutesRemaining: number | null;
  };
  perSeatCaps: {
    aiTurns: number | null;
    voiceMinutes: number | null;
    liveVoiceMinutes: number | null;
  };
  activeSeatCount: number;
}

export class BusinessUsageService {
  static async getContract(
    organizationId: string,
    databaseOverride?: BusinessUsageFirestoreLike,
  ): Promise<BusinessContract | null> {
    const safeOrgId = assertSafeIdentifier(organizationId, "organizationId");
    const database = resolveDatabase(databaseOverride);
    const snapshot = await database.collection("organizations").doc(safeOrgId).get();
    if (!snapshot.exists) return null;
    const data = snapshot.data() ?? {};
    return (data[CONTRACT_FIELD] as BusinessContract | undefined) ?? null;
  }

  /**
   * Resolves the learner's organization contract without making individual
   * product runtimes depend on a commercial plan name.
   */
  static async getLearnerOrganizationId(
    learnerId: string,
    databaseOverride?: BusinessUsageFirestoreLike,
  ): Promise<string | null> {
    const safeLearnerId = assertSafeIdentifier(learnerId, "learnerId");
    const database = resolveDatabase(databaseOverride);
    const snapshot = await database.collection("users").doc(safeLearnerId).get();
    const organizationId = snapshot.data()?.organizationId;
    if (typeof organizationId !== "string" || !organizationId.trim()) {
      return null;
    }
    const trimmed = organizationId.trim();
    if (trimmed.includes("/") || trimmed.includes("..")) {
      return null;
    }
    return trimmed;
  }

  /**
   * Verifies that `learnerId` is an active member of `organizationId` before
   * allowing any pooled Business quota consumption.
   */
  static async isActiveOrganizationMember(
    learnerId: string,
    organizationId: string,
    databaseOverride?: BusinessUsageFirestoreLike,
  ): Promise<boolean> {
    const safeLearnerId = assertSafeIdentifier(learnerId, "learnerId");
    const safeOrgId = assertSafeIdentifier(organizationId, "organizationId");
    const database = resolveDatabase(databaseOverride);

    const orgDocRef = database.collection("organizations").doc(safeOrgId);
    const membersCollection = orgDocRef.collection?.("members");

    const [userSnapshot, memberSnapshot] = await Promise.all([
      database.collection("users").doc(safeLearnerId).get(),
      membersCollection ? membersCollection.doc(safeLearnerId).get() : Promise.resolve(null),
    ]);

    if (memberSnapshot?.exists) {
      const memberData = memberSnapshot.data() ?? {};
      const memberStatus =
        typeof memberData.status === "string" ? memberData.status.trim().toLowerCase() : "active";
      if (memberStatus && INACTIVE_MEMBER_STATUSES.has(memberStatus)) {
        return false;
      }
      return true;
    }

    if (userSnapshot.exists) {
      const userData = userSnapshot.data() ?? {};
      const userStatus =
        typeof userData.status === "string" ? userData.status.trim().toLowerCase() : "active";
      if (userStatus && INACTIVE_MEMBER_STATUSES.has(userStatus)) {
        return false;
      }
      const userOrgId =
        typeof userData.organizationId === "string" ? userData.organizationId.trim() : "";
      if (userOrgId === safeOrgId) {
        return true;
      }
    }

    return false;
  }

  /**
   * Enforces pooled Business usage (plus optional per-seat caps) when the learner
   * is an active member of a Business organization. Returns true when Business
   * accounting was applied so callers can skip the individual-tier ledger.
   */
  static async consumeIfBusiness(input: {
    learnerId: string;
    organizationId?: string;
    aiTurns?: number;
    voiceMinutes?: number;
    liveVoiceMinutes?: number;
    product?: ProductEntryPoint;
    now?: Date;
    databaseOverride?: BusinessUsageFirestoreLike;
  }): Promise<boolean> {
    const safeLearnerId = assertSafeIdentifier(input.learnerId, "learnerId");
    assertNonNegativeFiniteUsage(input.aiTurns, "aiTurns");
    assertNonNegativeFiniteUsage(input.voiceMinutes, "voiceMinutes");
    assertNonNegativeFiniteUsage(input.liveVoiceMinutes, "liveVoiceMinutes");

    const database = resolveDatabase(input.databaseOverride);

    let organizationId: string | null = null;
    if (input.organizationId !== undefined) {
      if (
        typeof input.organizationId === "string" &&
        (input.organizationId.includes("/") || input.organizationId.includes(".."))
      ) {
        throw new Error("Invalid organizationId.");
      }
      const trimmedExplicitOrgId =
        typeof input.organizationId === "string" ? input.organizationId.trim() : "";
      if (trimmedExplicitOrgId) {
        const safeExplicitOrgId = assertSafeIdentifier(trimmedExplicitOrgId, "organizationId");
        const isActiveMember = await this.isActiveOrganizationMember(
          safeLearnerId,
          safeExplicitOrgId,
          database,
        );
        if (!isActiveMember) {
          throw new Error("Learner is not an active member of the requested organization.");
        }
        organizationId = safeExplicitOrgId;
      }
    }

    if (!organizationId) {
      const resolvedOrgId = await this.getLearnerOrganizationId(safeLearnerId, database);
      if (!resolvedOrgId) return false;
      const isActiveMember = await this.isActiveOrganizationMember(
        safeLearnerId,
        resolvedOrgId,
        database,
      );
      if (!isActiveMember) return false;
      organizationId = resolvedOrgId;
    }

    const contract = await this.getContract(organizationId, database);
    if (!contract) return false;
    if (
      input.product &&
      !contract.productAccess.includes(input.product as BusinessContract["productAccess"][number])
    ) {
      throw new Error(`Business contract does not grant access to ${input.product}.`);
    }

    await this.consumeCurrentUsage({
      organizationId,
      learnerId: safeLearnerId,
      aiTurns: input.aiTurns,
      voiceMinutes: input.voiceMinutes,
      liveVoiceMinutes: input.liveVoiceMinutes,
      now: input.now,
      databaseOverride: database,
    });
    return true;
  }

  static async getCurrentUsage(
    organizationId: string,
    now = new Date(),
    databaseOverride?: BusinessUsageFirestoreLike,
  ): Promise<BusinessUsageSnapshot> {
    const safeOrgId = assertSafeIdentifier(organizationId, "organizationId");
    const database = resolveDatabase(databaseOverride);
    const { periodStart, periodEnd, key } = monthWindow(now);
    const id = `${safeOrgId}_${key}`;
    const snapshot = await database.collection(USAGE_COLLECTION).doc(id).get();
    const data = snapshot.data() ?? {};
    return {
      id,
      organizationId: safeOrgId,
      monthKey: key,
      periodStart,
      periodEnd,
      aiTurnsUsed: finiteNonNegativeOrZero(data.aiTurnsUsed),
      voiceMinutesUsed: finiteNonNegativeOrZero(data.voiceMinutesUsed),
      liveVoiceMinutesUsed: finiteNonNegativeOrZero(data.liveVoiceMinutesUsed),
      ...(typeof data.updatedAt === "string" ? { updatedAt: data.updatedAt } : {}),
    };
  }

  static async getSeatUsage(
    organizationId: string,
    learnerId: string,
    now = new Date(),
    databaseOverride?: BusinessUsageFirestoreLike,
  ): Promise<BusinessSeatUsageSnapshot> {
    const safeOrgId = assertSafeIdentifier(organizationId, "organizationId");
    const safeLearnerId = assertSafeIdentifier(learnerId, "learnerId");
    const database = resolveDatabase(databaseOverride);
    const { periodStart, periodEnd, key } = monthWindow(now);
    const id = `${safeOrgId}_${key}_${safeLearnerId}`;
    const snapshot = await database.collection(SEAT_USAGE_COLLECTION).doc(id).get();
    const data = snapshot.data() ?? {};
    return {
      id,
      organizationId: safeOrgId,
      learnerId: safeLearnerId,
      monthKey: key,
      periodStart,
      periodEnd,
      aiTurnsUsed: finiteNonNegativeOrZero(data.aiTurnsUsed),
      voiceMinutesUsed: finiteNonNegativeOrZero(data.voiceMinutesUsed),
      liveVoiceMinutesUsed: finiteNonNegativeOrZero(data.liveVoiceMinutesUsed),
      ...(typeof data.updatedAt === "string" ? { updatedAt: data.updatedAt } : {}),
    };
  }

  static async consumeCurrentUsage(input: {
    organizationId: string;
    aiTurns?: number;
    voiceMinutes?: number;
    liveVoiceMinutes?: number;
    learnerId?: string;
    now?: Date;
    databaseOverride?: BusinessUsageFirestoreLike;
  }): Promise<BusinessUsageSnapshot> {
    const safeOrgId = assertSafeIdentifier(input.organizationId, "organizationId");
    const safeLearnerId =
      input.learnerId !== undefined ? assertSafeIdentifier(input.learnerId, "learnerId") : undefined;

    const aiTurns = assertNonNegativeFiniteUsage(input.aiTurns, "aiTurns");
    const voiceMinutes = assertNonNegativeFiniteUsage(input.voiceMinutes, "voiceMinutes");
    const liveVoiceMinutes = assertNonNegativeFiniteUsage(
      input.liveVoiceMinutes,
      "liveVoiceMinutes",
    );

    const database = resolveDatabase(input.databaseOverride);
    const now = input.now ?? new Date();
    const { periodStart, periodEnd, key } = monthWindow(now);
    const usageRef = database.collection(USAGE_COLLECTION).doc(`${safeOrgId}_${key}`);
    const orgRef = database.collection("organizations").doc(safeOrgId);
    const seatUsageRef = safeLearnerId
      ? database.collection(SEAT_USAGE_COLLECTION).doc(`${safeOrgId}_${key}_${safeLearnerId}`)
      : null;

    const result = await database.runTransaction(async (transaction) => {
      // Perform all Firestore reads strictly before any writes inside the transaction.
      const orgSnapshot = await transaction.get(orgRef);
      const usageSnapshot = await transaction.get(usageRef);
      const seatSnapshot = seatUsageRef ? await transaction.get(seatUsageRef) : null;

      if (!orgSnapshot.exists) throw new Error("Organization not found.");

      const orgData = orgSnapshot.data() ?? {};
      const billingStatus = extractBillingStatus(orgData);
      if (billingStatus && !ACTIVE_BILLING_STATUSES.has(billingStatus)) {
        throw new Error("Organization billing contract is not active.");
      }

      const contract = (orgData[CONTRACT_FIELD] as BusinessContract | undefined) ?? null;
      if (!contract) throw new Error("Business contract not configured for organization.");

      const usageData = usageSnapshot.data() ?? {};
      const currentAiTurnsUsed = finiteNonNegativeOrZero(usageData.aiTurnsUsed);
      const currentVoiceMinutesUsed = finiteNonNegativeOrZero(usageData.voiceMinutesUsed);
      const currentLiveVoiceMinutesUsed = finiteNonNegativeOrZero(usageData.liveVoiceMinutesUsed);

      const seatData = seatSnapshot?.data() ?? {};
      const seatAiTurnsUsed = finiteNonNegativeOrZero(seatData.aiTurnsUsed);
      const seatVoiceMinutesUsed = finiteNonNegativeOrZero(seatData.voiceMinutesUsed);
      const seatLiveVoiceMinutesUsed = finiteNonNegativeOrZero(seatData.liveVoiceMinutesUsed);

      const allowance = contract.usageAllowance;
      if (allowance) {
        if (currentAiTurnsUsed + aiTurns > allowance.monthlyAiTurns) {
          throw new Error("Business monthly AI usage allowance exceeded.");
        }
        if (currentVoiceMinutesUsed + voiceMinutes > allowance.monthlyVoiceMinutes) {
          throw new Error("Business monthly voice allowance exceeded.");
        }
        const monthlyLiveCap = optionalFiniteCap(allowance.monthlyLiveVoiceMinutes);
        if (
          monthlyLiveCap !== null &&
          liveVoiceMinutes > 0 &&
          currentLiveVoiceMinutesUsed + liveVoiceMinutes > monthlyLiveCap
        ) {
          throw new Error("Business monthly live voice allowance exceeded.");
        }

        if (safeLearnerId) {
          const perSeatAiCap = optionalFiniteCap(allowance.perSeatMonthlyAiTurns);
          if (perSeatAiCap !== null && seatAiTurnsUsed + aiTurns > perSeatAiCap) {
            throw new Error("Per-seat monthly AI/voice allowance reached for this organization.");
          }
          const perSeatVoiceCap = optionalFiniteCap(allowance.perSeatMonthlyVoiceMinutes);
          if (perSeatVoiceCap !== null && seatVoiceMinutesUsed + voiceMinutes > perSeatVoiceCap) {
            throw new Error("Per-seat monthly AI/voice allowance reached for this organization.");
          }
          const perSeatLiveVoiceCap = optionalFiniteCap(allowance.perSeatMonthlyLiveVoiceMinutes);
          if (
            perSeatLiveVoiceCap !== null &&
            seatLiveVoiceMinutesUsed + liveVoiceMinutes > perSeatLiveVoiceCap
          ) {
            throw new Error("Per-seat monthly AI/voice allowance reached for this organization.");
          }
        }
      }

      const updatedAt = now.toISOString();
      const next = {
        organizationId: safeOrgId,
        monthKey: key,
        periodStart,
        periodEnd,
        aiTurnsUsed: currentAiTurnsUsed + aiTurns,
        voiceMinutesUsed: currentVoiceMinutesUsed + voiceMinutes,
        liveVoiceMinutesUsed: currentLiveVoiceMinutesUsed + liveVoiceMinutes,
        updatedAt,
      };
      transaction.set(usageRef, next, { merge: true });

      if (seatUsageRef && safeLearnerId) {
        const nextSeat = {
          organizationId: safeOrgId,
          learnerId: safeLearnerId,
          monthKey: key,
          periodStart,
          periodEnd,
          aiTurnsUsed: seatAiTurnsUsed + aiTurns,
          voiceMinutesUsed: seatVoiceMinutesUsed + voiceMinutes,
          liveVoiceMinutesUsed: seatLiveVoiceMinutesUsed + liveVoiceMinutes,
          updatedAt,
        };
        transaction.set(seatUsageRef, nextSeat, { merge: true });
      }

      return next;
    });

    return { id: usageRef.id, ...result };
  }

  static async getRemainingAllowance(
    organizationId: string,
    now = new Date(),
    databaseOverride?: BusinessUsageFirestoreLike,
  ) {
    const safeOrgId = assertSafeIdentifier(organizationId, "organizationId");
    const database = resolveDatabase(databaseOverride);
    const contract = await this.getContract(safeOrgId, database);
    if (!contract?.usageAllowance) {
      return { aiTurns: Number.POSITIVE_INFINITY, voiceMinutes: Number.POSITIVE_INFINITY };
    }
    const usage = await this.getCurrentUsage(safeOrgId, now, database);
    return {
      aiTurns: Math.max(0, contract.usageAllowance.monthlyAiTurns - usage.aiTurnsUsed),
      voiceMinutes: Math.max(0, contract.usageAllowance.monthlyVoiceMinutes - usage.voiceMinutesUsed),
    };
  }

  static async getBusinessPoolSummary(input: {
    organizationId: string;
    now?: Date;
    databaseOverride?: BusinessUsageFirestoreLike;
  }): Promise<BusinessPoolSummary> {
    const safeOrgId = assertSafeIdentifier(input.organizationId, "organizationId");
    const database = resolveDatabase(input.databaseOverride);
    const now = input.now ?? new Date();
    const { periodStart, periodEnd, key: monthKey } = monthWindow(now);

    const orgRef = database.collection("organizations").doc(safeOrgId);
    const usageRef = database.collection(USAGE_COLLECTION).doc(`${safeOrgId}_${monthKey}`);
    const seatCollection = database.collection(SEAT_USAGE_COLLECTION);

    const [orgSnapshot, usageSnapshot, seatSnapshot] = await Promise.all([
      orgRef.get(),
      usageRef.get(),
      seatCollection.where
        ? seatCollection.where("organizationId", "==", safeOrgId).get()
        : Promise.resolve({ empty: true, docs: [] }),
    ]);

    const orgData = orgSnapshot.exists ? (orgSnapshot.data() ?? {}) : {};
    const contract = (orgData[CONTRACT_FIELD] as BusinessContract | undefined) ?? null;
    const allowance = contract?.usageAllowance;

    const billingStatus =
      extractBillingStatus(orgData) ?? (contract ? "active" : "unconfigured");

    const usageData = usageSnapshot.exists ? (usageSnapshot.data() ?? {}) : {};
    const aiTurnsUsed = finiteNonNegativeOrZero(usageData.aiTurnsUsed);
    const voiceMinutesUsed = finiteNonNegativeOrZero(usageData.voiceMinutesUsed);

    const aiTurnsLimit = allowance ? optionalFiniteCap(allowance.monthlyAiTurns) : null;
    const voiceMinutesLimit = allowance ? optionalFiniteCap(allowance.monthlyVoiceMinutes) : null;

    const seatAllowance =
      optionalFiniteCap(allowance?.learnerOrSeatAllowance) ??
      optionalFiniteCap(contract?.learnerOrSeatAllowance);

    const activeSeatIds = new Set<string>();
    const seatPrefix = `${safeOrgId}_${monthKey}_`;
    for (const doc of seatSnapshot.docs) {
      const data = doc.data();
      const docMonthKey = typeof data.monthKey === "string" ? data.monthKey : null;
      const matchesMonth = docMonthKey === monthKey || doc.id.startsWith(seatPrefix);
      if (!matchesMonth) continue;
      const seatKey =
        typeof data.learnerId === "string" && data.learnerId.trim() ? data.learnerId.trim() : doc.id;
      activeSeatIds.add(seatKey);
    }

    return {
      organizationId: safeOrgId,
      monthKey,
      periodStart,
      periodEnd,
      billingStatus,
      seatAllowance,
      pooledUsage: {
        aiTurnsUsed,
        aiTurnsLimit,
        aiTurnsRemaining: aiTurnsLimit !== null ? Math.max(0, aiTurnsLimit - aiTurnsUsed) : null,
        voiceMinutesUsed,
        voiceMinutesLimit,
        voiceMinutesRemaining:
          voiceMinutesLimit !== null ? Math.max(0, voiceMinutesLimit - voiceMinutesUsed) : null,
      },
      perSeatCaps: {
        aiTurns: optionalFiniteCap(allowance?.perSeatMonthlyAiTurns),
        voiceMinutes: optionalFiniteCap(allowance?.perSeatMonthlyVoiceMinutes),
        liveVoiceMinutes: optionalFiniteCap(allowance?.perSeatMonthlyLiveVoiceMinutes),
      },
      activeSeatCount: activeSeatIds.size,
    };
  }
}
