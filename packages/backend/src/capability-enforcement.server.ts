import type { ProductEntryPoint, ResolvedEntitlements } from "@lurexa/types";
import { CAPABILITY_REGISTRY, type CapabilityRegistryEntry } from "@lurexa/types";
import { SubscriptionService } from "./subscription.service";
import { getServerFirestore } from "./firebase-admin.server";
import { getEducatorBenefitEntitlements } from "./educator-access.server";

export interface AuthorizedCapabilityResolution {
  capability: CapabilityRegistryEntry;
  entitlements: ResolvedEntitlements;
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

  const database = getServerFirestore();
  const userSnapshot = await database.collection("users").doc(input.learnerId).get();
  const user: Record<string, unknown> = userSnapshot.exists
    ? (userSnapshot.data() ?? {})
    : {
        role: "student",
        subscriptionTier: "basic",
      };

  const requestedOrganizationId = input.organizationId.trim();
  const userOrganizationId = typeof user.organizationId === "string" && user.organizationId.trim()
    ? user.organizationId.trim()
    : undefined;

  let businessContract: Parameters<typeof SubscriptionService.resolveEntitlements>[0]["businessContract"] | undefined;

  if (requestedOrganizationId && requestedOrganizationId !== "individual") {
    if (requestedOrganizationId.includes("/") || requestedOrganizationId.includes("..")) {
      throw new Error("Learner is not authorized for the requested organization.");
    }

    if (userOrganizationId !== requestedOrganizationId) {
      const orgMemberSnapshot = await database
        .collection("organizations")
        .doc(requestedOrganizationId)
        .collection("members")
        .doc(input.learnerId)
        .get();
      if (!orgMemberSnapshot.exists) {
        throw new Error("Learner is not authorized for the requested organization.");
      }
    }

    const organizationSnapshot = await database.collection("organizations").doc(requestedOrganizationId).get();
    const organization = organizationSnapshot.exists ? organizationSnapshot.data() : undefined;
    businessContract = organization?.businessContract as Parameters<typeof SubscriptionService.resolveEntitlements>[0]["businessContract"] | undefined;
  }

  if (capability.organizationScope === "organization" && !businessContract) {
    throw new Error("The requested capability requires an authorized organization contract.");
  }

  // Consult canonical billing_entitlements snapshots before falling back to user compatibility tier projection.
  let effectiveTier = user?.subscriptionTier as Parameters<typeof SubscriptionService.resolveEntitlements>[0]["tier"];
  let subscribedProduct = (user?.subscribedProduct ?? user?.subscriptionProduct) as ProductEntryPoint | undefined;
  try {
    const entitlementSnapshots = await database
      .collection("billing_entitlements")
      .where("userId", "==", input.learnerId)
      .get();
    if (!entitlementSnapshots.empty) {
      const individualEntitlements = entitlementSnapshots.docs
        .map((doc) => doc.data() as {
          source?: string;
          status?: string;
          product?: ProductEntryPoint;
          updatedAt?: string;
        })
        .filter((entry) => entry.source === "individual_subscription")
        .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));

      const hasActiveIndividual = individualEntitlements.some((entry) => entry.status === "active");
      const latestIndividual = individualEntitlements[0];
      if (latestIndividual && !hasActiveIndividual && latestIndividual.status === "revoked") {
        effectiveTier = "free" as Parameters<typeof SubscriptionService.resolveEntitlements>[0]["tier"];
        subscribedProduct = undefined;
      }
    }
  } catch {
    // Non-fatal fallback to user compatibility projection when billing_entitlements index/collection is absent in unit tests
  }

  let entitlements = SubscriptionService.resolveEntitlements({
    tier: effectiveTier,
    product: input.product,
    subscribedProduct,
    businessContract: businessContract ?? null,
  });

  const required = capability.entitlementCapability;
  const needsEducatorCoachCheck =
    capability.id === "educator.coach_full"
    || (input.product === "COACH" && required === "coach_access" && !entitlements.capabilities.includes("coach_access"));

  if (needsEducatorCoachCheck) {
    const educatorBenefits = await getEducatorBenefitEntitlements(input.learnerId, {
      email: typeof user?.email === "string" ? user.email : null,
    });
    if (capability.id === "educator.coach_full" && !educatorBenefits.coachFull) {
      throw new Error("Verified educator Coach benefit is required for this capability.");
    }
    if (educatorBenefits.coachFull) {
      entitlements = {
        ...entitlements,
        capabilities: Array.from(new Set([...entitlements.capabilities, "coach_access"])),
        monthlyAiTurns: Math.max(entitlements.monthlyAiTurns, 200),
        monthlyVoiceMinutes: Math.max(entitlements.monthlyVoiceMinutes, 120),
      };
    }
  }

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
}): Promise<ResolvedEntitlements> {
  const resolution = await authorizeCommercialCapability({
    actorId: input.actorId,
    learnerId: input.learnerId,
    organizationId: input.organizationId,
    product: input.product,
    capabilityId: input.capability.id,
  });
  return resolution.entitlements;
}
