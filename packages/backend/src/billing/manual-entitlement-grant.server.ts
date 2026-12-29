import { randomUUID } from "node:crypto";
import type {
  CanonicalSubscriptionTier,
  CommercialEntitlementSnapshot,
  CommercialEntitlementSource,
  CommercialPlanKey,
  ProductEntryPoint,
} from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";
import { SubscriptionService } from "../subscription.service";

export interface ManualGrantDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface ManualGrantTransactionLike {
  get(ref: unknown): Promise<ManualGrantDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface ManualGrantQueryLike {
  where?(field: string, op: string, value: unknown): ManualGrantQueryLike;
  limit?(count: number): ManualGrantQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface ManualGrantFirestoreLike {
  collection(name: string): ManualGrantQueryLike & {
    doc(id: string): {
      id?: string;
      get(): Promise<ManualGrantDocSnapshot>;
    };
  };
  runTransaction<T>(fn: (tx: ManualGrantTransactionLike) => Promise<T>): Promise<T>;
}

export type ManualEntitlementGrantSource = Extract<
  CommercialEntitlementSource,
  | "manual_bank_transfer"
  | "school_student_upgrade"
  | "educator_benefit"
  | "trial_grant"
  | "explicit_entitlement"
  | "org_contract"
>;

export interface GrantManualEntitlementInput {
  userId: string;
  planKey: CommercialPlanKey;
  source: ManualEntitlementGrantSource;
  durationDays: number;
  referenceCode?: string;
  amountPaid?: number;
  currency?: "USD" | "DOP";
  notes?: string;
  adminActorId: string;
  organizationId?: string;
  now?: Date;
  databaseOverride?: ManualGrantFirestoreLike;
}

export interface GrantManualEntitlementResult {
  grantId: string;
  entitlementIds: string[];
  entitlements: CommercialEntitlementSnapshot[];
  effectiveAt: string;
  expiresAt: string;
  auditId: string;
}

export interface RevokeManualEntitlementInput {
  entitlementId: string;
  adminActorId: string;
  reason: string;
  now?: Date;
  databaseOverride?: ManualGrantFirestoreLike;
}

export interface RevokeManualEntitlementResult {
  entitlementId: string;
  userId?: string;
  revokedAt: string;
  auditId: string;
}

export interface ListManualEntitlementsInput {
  limit?: number;
  userId?: string;
  databaseOverride?: ManualGrantFirestoreLike;
}

const MANUAL_GRANT_SOURCES: ReadonlySet<CommercialEntitlementSource> = new Set([
  "manual_bank_transfer",
  "school_student_upgrade",
  "educator_benefit",
  "trial_grant",
  "explicit_entitlement",
  "org_contract",
]);

function productsForPlanKey(planKey: CommercialPlanKey): ProductEntryPoint[] {
  switch (planKey) {
    case "ultra":
    case "guided_pod":
    case "guided_1on1_tactical":
    case "guided_1on1_intensive":
    case "school_student_upgrade":
      return ["LEARN", "COACH"];
    case "learn_plus":
    case "basic":
      return ["LEARN"];
    case "coach_plus":
      return ["COACH"];
    case "teach_starter":
    case "teach_pro":
      return ["TEACH"];
    case "business":
      return ["LEARN", "COACH", "TEACH"];
  }
}

function tierProjectionForPlanKey(planKey: CommercialPlanKey): CanonicalSubscriptionTier {
  switch (planKey) {
    case "ultra":
    case "guided_pod":
    case "guided_1on1_tactical":
    case "guided_1on1_intensive":
    case "business":
      return "ultra";
    case "learn_plus":
    case "coach_plus":
    case "teach_pro":
    case "school_student_upgrade":
      return "plus";
    case "basic":
    case "teach_starter":
      return "basic";
  }
}

/**
 * Grants a canonical manual commercial entitlement inside a Firestore transaction,
 * updating `billing_entitlements/{id}`, the compatibility projection on `users/{userId}`,
 * and writing an immutable audit entry to `billing_manual_grants_audit/{id}`.
 */
export async function grantManualEntitlement(
  input: GrantManualEntitlementInput,
): Promise<GrantManualEntitlementResult> {
  const userId = input.userId?.trim();
  const adminActorId = input.adminActorId?.trim();
  if (!userId) throw new Error("userId is required to grant a manual entitlement.");
  if (!adminActorId) throw new Error("adminActorId is required to audit a manual entitlement grant.");
  if (typeof input.durationDays !== "number" || !Number.isFinite(input.durationDays) || input.durationDays <= 0) {
    throw new Error("durationDays must be a positive finite number.");
  }
  if (input.planKey === "business") {
    throw new Error("Organization Business contracts must be provisioned through institutional billing, not individual manual grants.");
  }
  if (userId.includes("/") || userId.includes("..")) {
    throw new Error("Invalid userId.");
  }
  if (!MANUAL_GRANT_SOURCES.has(input.source)) {
    throw new Error(`Unsupported manual entitlement source: ${String(input.source)}`);
  }

  const database: ManualGrantFirestoreLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as ManualGrantFirestoreLike);
  const now = input.now ?? new Date();
  const effectiveAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + input.durationDays * 24 * 60 * 60 * 1000).toISOString();

  const grantId = `mgr_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 10)}`;
  const auditId = `audit_${grantId}`;
  const targetProducts = productsForPlanKey(input.planKey);
  const primaryProduct = targetProducts[0]!;
  const tierProjection = tierProjectionForPlanKey(input.planKey);

  const entitlements: CommercialEntitlementSnapshot[] = targetProducts.map((product) => {
    const resolved = SubscriptionService.resolveEntitlements({
      tier: tierProjection,
      planKey: input.planKey,
      product,
      subscribedProduct: product,
    });
    const capabilities =
      input.source === "educator_benefit" && product === "TEACH"
        ? Array.from(new Set([...resolved.capabilities, "educator_teach_grant" as const]))
        : resolved.capabilities;

    const entitlementId = `${grantId}_${product}`;
    return {
      id: entitlementId,
      customerId: `manual_${userId}`,
      userId,
      ...(input.organizationId?.trim() ? { organizationId: input.organizationId.trim() } : {}),
      product,
      tier: tierProjection,
      planKey: input.planKey,
      capabilities,
      monthlyAiTurns: resolved.monthlyAiTurns,
      monthlyVoiceMinutes: resolved.monthlyVoiceMinutes,
      monthlyLiveVoiceMinutes: resolved.monthlyLiveVoiceMinutes ?? 0,
      chirp3HdVoiceMinutes: resolved.chirp3HdVoiceMinutes ?? 0,
      offlineModulesAllowed: resolved.offlineModulesAllowed,
      streamingAudioEnabled: resolved.streamingAudioEnabled,
      allowCrossProductSync: resolved.allowCrossProductSync ?? false,
      effectiveAt,
      expiresAt,
      source: input.source,
      status: "active",
      ...(input.referenceCode?.trim() ? { referenceCode: input.referenceCode.trim() } : {}),
      grantedByAdminId: adminActorId,
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      ...(input.currency ? { currency: input.currency } : {}),
      ...(typeof input.amountPaid === "number" && Number.isFinite(input.amountPaid)
        ? { amountPaid: input.amountPaid }
        : {}),
      updatedAt: effectiveAt,
    };
  });

  const userRef = database.collection("users").doc(userId);
  const auditRef = database.collection("billing_manual_grants_audit").doc(auditId);

  const tierRank: Record<string, number> = {
    basic: 0,
    free: 0,
    plus: 1,
    ultra: 2,
    business: 3,
    enterprise: 3,
  };

  await database.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    const existingUser = userSnap.exists ? (userSnap.data() ?? {}) : {};
    const existingTier =
      typeof existingUser.subscriptionTier === "string"
        ? existingUser.subscriptionTier.trim().toLowerCase()
        : "";
    const existingRank = tierRank[existingTier] ?? -1;
    const incomingRank = tierRank[tierProjection] ?? 0;

    const existingPlanKey =
      typeof existingUser.planKey === "string" ? existingUser.planKey.trim() : "";
    const existingSubscribedProduct =
      typeof existingUser.subscribedProduct === "string"
        ? existingUser.subscribedProduct.trim().toUpperCase()
        : null;

    const keepHigherTier = existingRank > incomingRank;
    const nextTierProjection = keepHigherTier
      ? (existingTier as CanonicalSubscriptionTier)
      : tierProjection;
    const nextPlanKey = keepHigherTier && existingPlanKey ? existingPlanKey : input.planKey;
    const isMultiProduct =
      targetProducts.length > 1
      || (existingSubscribedProduct !== null && !targetProducts.includes(existingSubscribedProduct as ProductEntryPoint))
      || (keepHigherTier && existingSubscribedProduct === null)
      || (existingRank >= 2 && targetProducts.length === 1 && primaryProduct === "TEACH");

    for (const snapshot of entitlements) {
      const entRef = database.collection("billing_entitlements").doc(snapshot.id!);
      tx.set(entRef, snapshot as unknown as Record<string, unknown>, { merge: true });
    }

    tx.set(
      userRef,
      {
        subscriptionTier: nextTierProjection,
        planKey: nextPlanKey,
        subscribedProduct: isMultiProduct ? null : primaryProduct,
        subscriptionProduct: isMultiProduct ? null : primaryProduct,
        subscriptionSource: input.source,
        updatedAt: effectiveAt,
      },
      { merge: true },
    );

    tx.set(
      auditRef,
      {
        id: auditId,
        action: "grant",
        grantId,
        entitlementIds: entitlements.map((e) => e.id!),
        userId,
        planKey: input.planKey,
        tier: tierProjection,
        products: targetProducts,
        source: input.source,
        durationDays: input.durationDays,
        effectiveAt,
        expiresAt,
        referenceCode: input.referenceCode?.trim() ?? null,
        amountPaid:
          typeof input.amountPaid === "number" && Number.isFinite(input.amountPaid)
            ? input.amountPaid
            : null,
        currency: input.currency ?? null,
        notes: input.notes?.trim() ?? null,
        organizationId: input.organizationId?.trim() ?? null,
        adminActorId,
        createdAt: effectiveAt,
      },
      { merge: false },
    );
  });

  const referenceCode = input.referenceCode?.trim();
  if (
    referenceCode
    && (input.source === "manual_bank_transfer" || input.source === "school_student_upgrade")
  ) {
    try {
      const invoicesCol = database.collection("billing_invoices");
      if (invoicesCol.where) {
        let invoiceQuery = invoicesCol.where("referenceCode", "==", referenceCode);
        if (invoiceQuery.limit) {
          invoiceQuery = invoiceQuery.limit(10);
        }
        const invoiceSnap = await invoiceQuery.get();
        if (!invoiceSnap.empty) {
          for (const invoiceDoc of invoiceSnap.docs) {
            const invoiceData = invoiceDoc.data();
            if (invoiceData?.status === "pending_verification") {
              const targetRef = invoicesCol.doc(invoiceDoc.id) as {
                set?: (data: Record<string, unknown>, options?: { merge?: boolean }) => Promise<unknown>;
              };
              if (typeof targetRef.set === "function") {
                await targetRef.set(
                  {
                    status: "paid",
                    paidAt: effectiveAt,
                    approvedGrantId: grantId,
                    approvedByAdminId: adminActorId,
                    updatedAt: effectiveAt,
                  },
                  { merge: true },
                );
              }
            }
          }
        }
      }
    } catch {
      // Non-blocking: manual entitlement grant already committed
    }
  }

  if (!input.databaseOverride && targetProducts.includes("TEACH")) {
    try {
      const { TeachReviewServerService } = await import("../teach-review.server");
      await TeachReviewServerService.reconcileEducatorState(
        userId,
        "system:teach-entitlement-activated",
      );
    } catch {
      // Non-blocking: billing activation already committed
    }
  }

  return {
    grantId,
    entitlementIds: entitlements.map((e) => e.id!),
    entitlements,
    effectiveAt,
    expiresAt,
    auditId,
  };
}

/**
 * Revokes an existing manual entitlement atomically inside a Firestore transaction,
 * revokes sibling product docs created by the same multi-product grant,
 * downgrades the user compatibility projection, and appends an immutable audit log entry.
 */
export async function revokeManualEntitlement(
  input: RevokeManualEntitlementInput,
): Promise<RevokeManualEntitlementResult> {
  const entitlementId = input.entitlementId?.trim();
  const adminActorId = input.adminActorId?.trim();
  const reason = input.reason?.trim();
  if (!entitlementId || entitlementId.includes("/") || entitlementId.includes("..")) {
    throw new Error("Valid entitlementId is required.");
  }
  if (!adminActorId) throw new Error("adminActorId is required.");
  if (!reason) throw new Error("Revocation reason is required.");

  const database: ManualGrantFirestoreLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as ManualGrantFirestoreLike);
  const revokedAt = (input.now ?? new Date()).toISOString();
  const auditId = `audit_revoke_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 8)}`;

  const entitlementRef = database.collection("billing_entitlements").doc(entitlementId);
  const auditRef = database.collection("billing_manual_grants_audit").doc(auditId);

  // Detect sibling product entitlement IDs created by the same multi-product grant (e.g., mgr_..._LEARN + mgr_..._COACH)
  const siblingIds: string[] = [];
  const grantPrefixMatch = entitlementId.match(/^(mgr_[^/]+)_(LEARN|COACH|TEACH)$/);
  if (grantPrefixMatch) {
    const [, prefix, currentProd] = grantPrefixMatch;
    for (const candidateProd of ["LEARN", "COACH", "TEACH"] as const) {
      if (candidateProd !== currentProd) {
        siblingIds.push(`${prefix}_${candidateProd}`);
      }
    }
  }

  const userId = await database.runTransaction(async (tx) => {
    const snap = await tx.get(entitlementRef);
    if (!snap.exists) {
      throw new Error(`Manual entitlement not found: ${entitlementId}`);
    }
    const existing = snap.data() as Partial<CommercialEntitlementSnapshot>;
    const ownerUserId = typeof existing.userId === "string" && existing.userId.trim()
      ? existing.userId.trim()
      : undefined;

    const existingSiblings: Array<{ ref: unknown; id: string }> = [];
    for (const sibId of siblingIds) {
      const sibRef = database.collection("billing_entitlements").doc(sibId);
      const sibSnap = await tx.get(sibRef);
      if (sibSnap.exists) {
        const sibData = sibSnap.data() as Partial<CommercialEntitlementSnapshot>;
        if (!ownerUserId || sibData.userId === ownerUserId) {
          existingSiblings.push({ ref: sibRef, id: sibId });
        }
      }
    }

    const revokePatch = {
      status: "revoked",
      expiresAt: revokedAt,
      notes: reason,
      updatedAt: revokedAt,
    };

    tx.set(entitlementRef, revokePatch, { merge: true });
    for (const sibling of existingSiblings) {
      tx.set(sibling.ref, revokePatch, { merge: true });
    }

    if (ownerUserId) {
      const userRef = database.collection("users").doc(ownerUserId);
      tx.set(
        userRef,
        {
          subscriptionTier: "basic",
          planKey: "basic",
          subscribedProduct: null,
          subscriptionProduct: null,
          updatedAt: revokedAt,
        },
        { merge: true },
      );
    }

    tx.set(
      auditRef,
      {
        id: auditId,
        action: "revoke",
        entitlementId,
        revokedSiblingIds: existingSiblings.map((s) => s.id),
        userId: ownerUserId ?? null,
        previousStatus: existing.status ?? null,
        previousPlanKey: existing.planKey ?? null,
        reason,
        adminActorId,
        createdAt: revokedAt,
      },
      { merge: false },
    );

    return ownerUserId;
  });

  return {
    entitlementId,
    userId,
    revokedAt,
    auditId,
  };
}

/**
 * Lists manual commercial entitlements (optionally filtered by userId), newest first.
 */
export async function listManualEntitlements(
  input?: ListManualEntitlementsInput,
): Promise<CommercialEntitlementSnapshot[]> {
  const database: ManualGrantFirestoreLike =
    input?.databaseOverride ?? (getServerFirestore() as unknown as ManualGrantFirestoreLike);
  const maxItems = Math.max(1, Math.min(200, input?.limit ?? 50));

  let query: ManualGrantQueryLike = database.collection("billing_entitlements");
  if (input?.userId?.trim() && query.where) {
    query = query.where("userId", "==", input.userId.trim());
  }
  if (query.limit) {
    query = query.limit(Math.max(maxItems * 2, 100));
  }

  const snap = await query.get();
  if (snap.empty) return [];

  return snap.docs
    .map((doc) => ({
      ...(doc.data() as unknown as CommercialEntitlementSnapshot),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((entry) => MANUAL_GRANT_SOURCES.has(entry.source))
    .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")))
    .slice(0, maxItems);
}
