import type {
  BusinessContract,
  CanonicalSubscriptionTier,
  CommercialEntitlementSnapshot,
  CommercialEntitlementSource,
  CommercialPlanKey,
  EntitlementCapability,
  ProductEntryPoint,
  ResolvedEntitlements,
} from "@lurexa/types";
import { CAPABILITY_REGISTRY, type CapabilityRegistryEntry } from "@lurexa/types";
import { SubscriptionService } from "./subscription.service";
import { getServerFirestore } from "./firebase-admin.server";
import { getEducatorBenefitEntitlements } from "./educator-access.server";

export interface AuthorizedCapabilityResolution {
  capability: CapabilityRegistryEntry;
  entitlements: ResolvedEntitlements;
}

export interface CanonicalEntitlementDocSnapshot {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface CanonicalEntitlementQuerySnapshot {
  empty: boolean;
  docs: Array<{ id?: string; data(): Record<string, unknown> }>;
}

export interface CanonicalEntitlementDocRef {
  get(): Promise<CanonicalEntitlementDocSnapshot>;
  collection?(subCollection: string): {
    doc(id: string): { get(): Promise<CanonicalEntitlementDocSnapshot> };
  };
}

export interface CanonicalEntitlementDbLike {
  collection(name: string): {
    doc(id: string): CanonicalEntitlementDocRef;
    where(field: string, op: string, value: unknown): {
      get(): Promise<CanonicalEntitlementQuerySnapshot>;
    };
  };
}

export interface ResolveCanonicalEntitlementsInput {
  learnerId: string;
  product: ProductEntryPoint;
  organizationId?: string;
  now?: Date;
  enforceOrgMembership?: boolean;
  databaseOverride?: CanonicalEntitlementDbLike;
}

export interface CanonicalCommercialEntitlements extends ResolvedEntitlements {
  effectiveTier: CanonicalSubscriptionTier;
  planKey: CommercialPlanKey;
  subscribedProduct?: ProductEntryPoint;
  canonicalSource: CommercialEntitlementSource | "individual_tier" | "business_contract";
  hasBusinessAccess: boolean;
  educatorBenefits: {
    coachFull: boolean;
    teachGrant: boolean;
  };
  activeEntitlementId?: string;
  expiresAt?: string;
}

const CROSS_PRODUCT_PLAN_KEYS: ReadonlySet<CommercialPlanKey> = new Set<CommercialPlanKey>([
  "ultra",
  "guided_pod",
  "guided_1on1_tactical",
  "guided_1on1_intensive",
  "school_student_upgrade",
]);

const PLAN_PRIORITY: Record<CommercialPlanKey, number> = {
  business: 100,
  guided_1on1_intensive: 95,
  guided_1on1_tactical: 90,
  guided_pod: 85,
  ultra: 80,
  school_student_upgrade: 70,
  coach_plus: 55,
  learn_plus: 55,
  teach_pro: 55,
  basic: 10,
  teach_starter: 10,
};

function isTimestampEffective(entry: Partial<CommercialEntitlementSnapshot>, nowMs: number): boolean {
  if (typeof entry.effectiveAt === "string" && entry.effectiveAt.trim()) {
    const effMs = Date.parse(entry.effectiveAt);
    if (Number.isFinite(effMs) && effMs > nowMs) return false;
  }
  if (typeof entry.expiresAt === "string" && entry.expiresAt.trim()) {
    const expMs = Date.parse(entry.expiresAt);
    if (Number.isFinite(expMs) && expMs <= nowMs) return false;
  }
  return true;
}

function isEntitlementExpiredByClock(entry: Partial<CommercialEntitlementSnapshot>, nowMs: number): boolean {
  if (typeof entry.expiresAt !== "string" || !entry.expiresAt.trim()) return false;
  const expMs = Date.parse(entry.expiresAt);
  return Number.isFinite(expMs) && expMs <= nowMs;
}

function inferPlanKeyFromSnapshot(
  entry: Partial<CommercialEntitlementSnapshot>,
  product: ProductEntryPoint,
): CommercialPlanKey {
  if (entry.planKey) return entry.planKey;
  if (entry.source === "school_student_upgrade") return "school_student_upgrade";
  if (entry.source === "business_contract" || entry.source === "org_contract") return "business";
  const tier = typeof entry.tier === "string" ? entry.tier.trim().toLowerCase() : "";
  if (tier === "ultra") return "ultra";
  if (tier === "plus") {
    if ((entry.product ?? product) === "COACH") return "coach_plus";
    if ((entry.product ?? product) === "TEACH") return "teach_pro";
    return "learn_plus";
  }
  if (entry.streamingAudioEnabled && (entry.monthlyLiveVoiceMinutes ?? 0) > 0) return "ultra";
  if (entry.allowCrossProductSync && (entry.monthlyVoiceMinutes ?? 0) >= 150) {
    return (entry.monthlyVoiceMinutes ?? 0) >= 300 ? "ultra" : "school_student_upgrade";
  }
  if (entry.capabilities?.includes("teach_pro_access") || entry.capabilities?.includes("educator_teach_grant")) {
    return "teach_pro";
  }
  if (entry.product === "COACH" && (entry.monthlyVoiceMinutes ?? 0) >= 120) return "coach_plus";
  if (entry.product === "LEARN" && (entry.monthlyAiTurns ?? 0) >= 200) return "learn_plus";
  return product === "TEACH" ? "teach_starter" : "basic";
}

function tierFromPlanKey(planKey: CommercialPlanKey): CanonicalSubscriptionTier {
  if (
    planKey === "ultra"
    || planKey === "guided_pod"
    || planKey === "guided_1on1_tactical"
    || planKey === "guided_1on1_intensive"
  ) {
    return "ultra";
  }
  if (
    planKey === "learn_plus"
    || planKey === "coach_plus"
    || planKey === "teach_pro"
    || planKey === "school_student_upgrade"
  ) {
    return "plus";
  }
  return "basic";
}

function snapshotMatchesProduct(
  entry: Partial<CommercialEntitlementSnapshot>,
  product: ProductEntryPoint,
): boolean {
  if (entry.product === product) return true;
  if (product === "LEARN" || product === "COACH") {
    if (entry.planKey && CROSS_PRODUCT_PLAN_KEYS.has(entry.planKey)) return true;
    if (entry.source === "school_student_upgrade") return true;
    if (typeof entry.tier === "string" && entry.tier.trim().toLowerCase() === "ultra") return true;
  }
  return false;
}

/**
 * Canonical Core entitlement resolver reading `billing_entitlements`, organization
 * `businessContract` grants, and verified Educator benefits.
 *
 * Never trusts stale `users.subscriptionTier` projections when `billing_entitlements`
 * contains only revoked/expired records or records scoped to a different product.
 */
export async function resolveCanonicalCommercialEntitlements(
  input: ResolveCanonicalEntitlementsInput,
): Promise<CanonicalCommercialEntitlements> {
  const database: CanonicalEntitlementDbLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as CanonicalEntitlementDbLike);
  const nowMs = (input.now ?? new Date()).getTime();

  const userSnapshot = await database.collection("users").doc(input.learnerId).get();
  const user: Record<string, unknown> = userSnapshot.exists
    ? (userSnapshot.data() ?? {})
    : {
        role: "student",
        subscriptionTier: "basic",
      };

  const INACTIVE_ACCOUNT_STATUSES = new Set([
    "suspended",
    "revoked",
    "inactive",
    "removed",
    "disabled",
    "deleted",
    "pending_guardian_consent",
  ]);
  const userStatus = typeof user.status === "string" ? user.status.trim().toLowerCase() : "active";
  if (userSnapshot.exists && INACTIVE_ACCOUNT_STATUSES.has(userStatus) && input.enforceOrgMembership !== false) {
    throw new Error("Forbidden: account is suspended or inactive.");
  }

  const requestedOrganizationId = (input.organizationId ?? "").trim();
  const userOrganizationId =
    typeof user.organizationId === "string" && user.organizationId.trim()
      ? user.organizationId.trim()
      : undefined;

  let businessContract: BusinessContract | undefined;
  let effectiveOrgId: string | undefined =
    userOrganizationId && userOrganizationId !== "individual" && userOrganizationId !== "lurexa-self-paced"
      ? userOrganizationId
      : undefined;

  if (requestedOrganizationId && requestedOrganizationId !== "individual" && requestedOrganizationId !== "lurexa-self-paced") {
    if (requestedOrganizationId.includes("/") || requestedOrganizationId.includes("..")) {
      throw new Error("Learner is not authorized for the requested organization.");
    }

    const orgDocRef = database.collection("organizations").doc(requestedOrganizationId);
    if (orgDocRef.collection) {
      const memberSnap = await orgDocRef.collection("members").doc(input.learnerId).get();
      const memberStatus = typeof memberSnap.data()?.status === "string"
        ? String(memberSnap.data()?.status).trim().toLowerCase()
        : "";
      const memberIsActive =
        memberSnap.exists
        && !INACTIVE_ACCOUNT_STATUSES.has(memberStatus);
      if (memberIsActive) {
        effectiveOrgId = requestedOrganizationId;
      } else if (input.enforceOrgMembership !== false) {
        throw new Error("Learner is not authorized for the requested organization.");
      } else {
        effectiveOrgId = undefined;
      }
    } else if (userOrganizationId === requestedOrganizationId) {
      effectiveOrgId = requestedOrganizationId;
    } else if (input.enforceOrgMembership !== false) {
      throw new Error("Learner is not authorized for the requested organization.");
    }
  }

  if (effectiveOrgId && !effectiveOrgId.includes("/") && !effectiveOrgId.includes("..")) {
    const orgDocRef = database.collection("organizations").doc(effectiveOrgId);
    let memberExplicitlyInactive = false;
    if (orgDocRef.collection) {
      const effectiveMemberSnap = await orgDocRef.collection("members").doc(input.learnerId).get();
      if (effectiveMemberSnap.exists) {
        const effectiveMemberStatus = typeof effectiveMemberSnap.data()?.status === "string"
          ? String(effectiveMemberSnap.data()?.status).trim().toLowerCase()
          : "";
        if (INACTIVE_ACCOUNT_STATUSES.has(effectiveMemberStatus)) {
          memberExplicitlyInactive = true;
        }
      }
    }

    if (memberExplicitlyInactive) {
      if (requestedOrganizationId === effectiveOrgId && input.enforceOrgMembership !== false) {
        throw new Error("Learner is not authorized for the requested organization.");
      }
      effectiveOrgId = undefined;
    } else {
      const organizationSnapshot = await orgDocRef.get();
      const organization = organizationSnapshot.exists ? organizationSnapshot.data() : undefined;
      const orgStatus = typeof organization?.status === "string"
        ? organization.status.trim().toLowerCase()
        : "active";
      const orgIsActive = !INACTIVE_ACCOUNT_STATUSES.has(orgStatus);
      const rawBillingStatus =
        typeof (organization?.billing as { status?: unknown } | undefined)?.status === "string"
          ? String((organization?.billing as { status: string }).status).trim().toLowerCase()
          : undefined;
      const orgBillingIsActive =
        !rawBillingStatus || rawBillingStatus === "active" || rawBillingStatus === "trialing";
      businessContract = orgIsActive && orgBillingIsActive
        ? (organization?.businessContract as BusinessContract | undefined)
        : undefined;
    }
  }

  // 1. Organization Business Contract takes precedence when it grants this product
  if (
    businessContract
    && businessContract.model === "organization_contract"
    && Array.isArray(businessContract.productAccess)
    && businessContract.productAccess.includes(input.product as BusinessContract["productAccess"][number])
  ) {
    const resolved = SubscriptionService.resolveEntitlements({
      product: input.product,
      businessContract,
    });
    return {
      ...resolved,
      effectiveTier: "ultra",
      planKey: "business",
      canonicalSource: "business_contract",
      hasBusinessAccess: true,
      educatorBenefits: { coachFull: false, teachGrant: false },
    };
  }

  // 2. Inspect canonical `billing_entitlements` snapshots for this learner
  const entitlementSnap = await database
    .collection("billing_entitlements")
    .where("userId", "==", input.learnerId)
    .get();

  const allDocs: Array<Partial<CommercialEntitlementSnapshot> & { id?: string }> = entitlementSnap.empty
    ? []
    : entitlementSnap.docs.map((doc) => ({
        ...(doc.data() as Partial<CommercialEntitlementSnapshot>),
        id: (doc.data()?.id as string | undefined) ?? doc.id,
      }));

  const matchingDocs = allDocs.filter((entry) => snapshotMatchesProduct(entry, input.product));
  const activeMatchingDocs = matchingDocs
    .filter((entry) => entry.status === "active" && isTimestampEffective(entry, nowMs))
    .sort((a, b) => {
      const planA = inferPlanKeyFromSnapshot(a, input.product);
      const planB = inferPlanKeyFromSnapshot(b, input.product);
      const priorityDiff = (PLAN_PRIORITY[planB] ?? 0) - (PLAN_PRIORITY[planA] ?? 0);
      if (priorityDiff !== 0) return priorityDiff;
      return String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""));
    });

  const inactiveMatchingDocs = matchingDocs.filter(
    (entry) =>
      entry.status === "revoked"
      || entry.status === "expired"
      || isEntitlementExpiredByClock(entry, nowMs),
  );

  let resolved: ResolvedEntitlements;
  let effectiveTier: CanonicalSubscriptionTier = "basic";
  let resolvedPlanKey: CommercialPlanKey = input.product === "TEACH" ? "teach_starter" : "basic";
  let subscribedProduct: ProductEntryPoint | undefined;
  let canonicalSource: CanonicalCommercialEntitlements["canonicalSource"] = "individual_tier";
  let activeEntitlementId: string | undefined;
  let expiresAt: string | undefined;

  if (activeMatchingDocs.length > 0) {
    const winner = activeMatchingDocs[0]!;
    resolvedPlanKey = inferPlanKeyFromSnapshot(winner, input.product);
    effectiveTier = tierFromPlanKey(resolvedPlanKey);
    subscribedProduct = winner.product;
    canonicalSource = winner.source ?? "explicit_entitlement";
    activeEntitlementId = winner.id;
    expiresAt = winner.expiresAt;

    const baseline = SubscriptionService.resolveEntitlements({
      tier: winner.tier ?? effectiveTier,
      planKey: resolvedPlanKey,
      product: input.product,
      subscribedProduct: winner.product,
    });

    const mergedCapabilities = Array.from(
      new Set<EntitlementCapability>([
        ...baseline.capabilities,
        ...(Array.isArray(winner.capabilities) ? winner.capabilities : []),
      ]),
    );

    resolved = {
      product: input.product,
      capabilities: mergedCapabilities,
      monthlyAiTurns:
        typeof winner.monthlyAiTurns === "number" && Number.isFinite(winner.monthlyAiTurns)
          ? winner.monthlyAiTurns
          : baseline.monthlyAiTurns,
      monthlyVoiceMinutes:
        typeof winner.monthlyVoiceMinutes === "number" && Number.isFinite(winner.monthlyVoiceMinutes)
          ? winner.monthlyVoiceMinutes
          : baseline.monthlyVoiceMinutes,
      monthlyLiveVoiceMinutes:
        typeof winner.monthlyLiveVoiceMinutes === "number" && Number.isFinite(winner.monthlyLiveVoiceMinutes)
          ? winner.monthlyLiveVoiceMinutes
          : (baseline.monthlyLiveVoiceMinutes ?? 0),
      chirp3HdVoiceMinutes:
        typeof winner.chirp3HdVoiceMinutes === "number" && Number.isFinite(winner.chirp3HdVoiceMinutes)
          ? winner.chirp3HdVoiceMinutes
          : (baseline.chirp3HdVoiceMinutes ?? 0),
      offlineModulesAllowed:
        typeof winner.offlineModulesAllowed === "number" && Number.isFinite(winner.offlineModulesAllowed)
          ? winner.offlineModulesAllowed
          : baseline.offlineModulesAllowed,
      streamingAudioEnabled:
        typeof winner.streamingAudioEnabled === "boolean"
          ? winner.streamingAudioEnabled
          : baseline.streamingAudioEnabled,
      allowCrossProductSync:
        typeof winner.allowCrossProductSync === "boolean"
          ? winner.allowCrossProductSync
          : (baseline.allowCrossProductSync ?? false),
      planKey: resolvedPlanKey,
      source: "individual_tier",
    };
  } else if (inactiveMatchingDocs.length > 0 || allDocs.length > 0) {
    // Only revoked/expired docs for this product, or entitlements exclusively for another product:
    // strictly downgrade to Basic/Starter (never trust stale users.subscriptionTier).
    resolved = SubscriptionService.resolveEntitlements({
      tier: "basic",
      planKey: input.product === "TEACH" ? "teach_starter" : "basic",
      product: input.product,
    });
    effectiveTier = "basic";
    resolvedPlanKey = input.product === "TEACH" ? "teach_starter" : "basic";
    subscribedProduct = undefined;
    canonicalSource = "individual_tier";
  } else {
    // No billing_entitlements exist yet for this user: fall back to user projection with strict product scoping.
    const rawTier = user.subscriptionTier as string | undefined;
    const rawPlanKey = user.planKey as CommercialPlanKey | string | undefined;
    const rawSubscribedProduct = (user.subscribedProduct ?? user.subscriptionProduct) as ProductEntryPoint | undefined;

    resolved = SubscriptionService.resolveEntitlements({
      tier: rawTier ?? "basic",
      planKey: rawPlanKey,
      product: input.product,
      subscribedProduct: rawSubscribedProduct,
      businessContract: null,
    });
    resolvedPlanKey = resolved.planKey ?? (input.product === "TEACH" ? "teach_starter" : "basic");
    effectiveTier = tierFromPlanKey(resolvedPlanKey);
    subscribedProduct = rawSubscribedProduct;
    canonicalSource = "individual_tier";
  }

  // 3. Honor verified Educator Benefits (educator.coach_full & educator.teach_grant)
  let coachFull = activeMatchingDocs.some(
    (doc) => doc.source === "educator_benefit" && doc.product === "COACH",
  );
  let teachGrant = activeMatchingDocs.some(
    (doc) =>
      doc.source === "educator_benefit"
      && (doc.product === "TEACH" || doc.capabilities?.includes("educator_teach_grant")),
  );

  if (input.product === "COACH" || input.product === "TEACH") {
    try {
      const educatorBenefits = await getEducatorBenefitEntitlements(input.learnerId, {
        email: typeof user.email === "string" ? user.email : null,
      });
      if (educatorBenefits.coachFull) coachFull = true;
      if (educatorBenefits.teach) teachGrant = true;
    } catch {
      // Safe fallback when educator collections are unavailable in minimal unit test mocks
    }
  }

  if (input.product === "COACH" && coachFull) {
    resolved = {
      ...resolved,
      capabilities: Array.from(new Set<EntitlementCapability>([...resolved.capabilities, "coach_access"])),
      monthlyAiTurns: Math.max(resolved.monthlyAiTurns, 300),
      monthlyVoiceMinutes: Math.max(resolved.monthlyVoiceMinutes, 180),
    };
    if (canonicalSource === "individual_tier" && effectiveTier === "basic") {
      canonicalSource = "educator_benefit";
    }
  }

  if (input.product === "TEACH" && teachGrant) {
    resolved = {
      ...resolved,
      capabilities: Array.from(
        new Set<EntitlementCapability>([
          ...resolved.capabilities,
          "teach_starter_access",
          "teach_pro_access",
          "teach_simulator",
          "educator_teach_grant",
        ]),
      ),
      monthlyAiTurns: Math.max(resolved.monthlyAiTurns, 1000),
      monthlyVoiceMinutes: Math.max(resolved.monthlyVoiceMinutes, 60),
      planKey: resolvedPlanKey === "teach_starter" ? "teach_pro" : resolvedPlanKey,
    };
    if (effectiveTier === "basic") {
      effectiveTier = "plus";
      resolvedPlanKey = "teach_pro";
    }
    if (canonicalSource === "individual_tier") {
      canonicalSource = "educator_benefit";
    }
  }

  return {
    ...resolved,
    effectiveTier,
    planKey: resolvedPlanKey,
    subscribedProduct,
    canonicalSource,
    hasBusinessAccess: false,
    educatorBenefits: { coachFull, teachGrant },
    activeEntitlementId,
    expiresAt,
  };
}

/**
 * Resolves a capability from the canonical registry and evaluates it against
 * server-owned Core identity, organization and commercial state.
 *
 * Runtime callers should provide capabilityId, never a caller-constructed
 * capability definition. The registry is the authority for provider,
 * entitlement, quota and scope metadata.
 */
export async function authorizeCommercialCapability(input: {
  actorId: string;
  learnerId: string;
  organizationId: string;
  product: ProductEntryPoint;
  capabilityId: string;
  databaseOverride?: CanonicalEntitlementDbLike;
}): Promise<AuthorizedCapabilityResolution> {
  if (!input.actorId) throw new Error("Authenticated identity is required.");
  if (input.actorId !== input.learnerId) {
    throw new Error("The authenticated identity cannot act on behalf of this learner.");
  }
  const capability = CAPABILITY_REGISTRY.find((entry) => entry.id === input.capabilityId);
  if (!capability || !capability.enabled) {
    throw new Error("The requested capability is not registered or enabled.");
  }
  if (capability.product !== input.product) {
    throw new Error("Capability/product mismatch.");
  }

  const entitlements = await resolveCanonicalCommercialEntitlements({
    learnerId: input.learnerId,
    product: input.product,
    organizationId: input.organizationId,
    enforceOrgMembership: true,
    databaseOverride: input.databaseOverride,
  });

  if (capability.organizationScope === "organization" && !entitlements.hasBusinessAccess) {
    throw new Error("The requested capability requires an authorized organization contract.");
  }

  if (capability.id === "educator.coach_full" && !entitlements.educatorBenefits.coachFull) {
    throw new Error("Verified educator Coach benefit is required for this capability.");
  }

  if (capability.id === "educator.teach_grant" && !entitlements.educatorBenefits.teachGrant) {
    throw new Error("Verified educator Teach grant is required for this capability.");
  }

  const required = capability.entitlementCapability;
  if (required && !entitlements.capabilities.includes(required)) {
    throw new Error("The requested capability is not included in the resolved entitlement.");
  }

  return { capability, entitlements };
}

/**
 * Compatibility projection for existing server callers. New runtime paths
 * should use authorizeCommercialCapability so capability metadata is always
 * resolved from the canonical registry.
 */
export async function resolveAuthorizedCapability(input: {
  actorId: string;
  learnerId: string;
  organizationId: string;
  product: ProductEntryPoint;
  capability: CapabilityRegistryEntry;
  databaseOverride?: CanonicalEntitlementDbLike;
}): Promise<ResolvedEntitlements> {
  const resolution = await authorizeCommercialCapability({
    actorId: input.actorId,
    learnerId: input.learnerId,
    organizationId: input.organizationId,
    product: input.product,
    capabilityId: input.capability.id,
    databaseOverride: input.databaseOverride,
  });
  return resolution.entitlements;
}
