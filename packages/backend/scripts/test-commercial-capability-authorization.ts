import assert from "node:assert/strict";
import {
  authorizeCommercialCapability,
  type CanonicalEntitlementDbLike,
} from "../src/capability-enforcement.server";

function createFakeDb(docs: Record<string, Record<string, unknown>>): CanonicalEntitlementDbLike {
  const getDoc = (path: string) => ({
    exists: path in docs,
    id: path.split("/").pop(),
    data: () => docs[path],
  });

  return {
    collection(name: string) {
      return {
        doc(id: string) {
          return {
            async get() {
              return getDoc(`${name}/${id}`);
            },
            collection(sub: string) {
              return {
                doc(subId: string) {
                  return {
                    async get() {
                      return getDoc(`${name}/${id}/${sub}/${subId}`);
                    },
                  };
                },
              };
            },
          };
        },
        where(field: string, _op: string, value: unknown) {
          return {
            async get() {
              const prefix = `${name}/`;
              const matched = Object.entries(docs)
                .filter(([key, doc]) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/") && doc[field] === value)
                .map(([key, doc]) => ({ id: key.slice(prefix.length), data: () => doc }));
              return { empty: matched.length === 0, docs: matched };
            },
          };
        },
      };
    },
  };
}

async function expectRejected(
  label: string,
  input: Parameters<typeof authorizeCommercialCapability>[0],
  expected: string,
): Promise<void> {
  try {
    await authorizeCommercialCapability(input);
    throw new Error(`[${label}] expected rejection but authorization succeeded`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(expected)) {
      throw new Error(`[${label}] unexpected error: ${message}`);
    }
  }
}

async function main(): Promise<void> {
  // 1. Authenticated-subject binding
  await expectRejected(
    "cross-learner substitution",
    {
      actorId: "authenticated-user-a",
      learnerId: "learner-b",
      organizationId: "org-b",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
    },
    "cannot act on behalf of this learner",
  );

  await expectRejected(
    "missing authenticated subject",
    {
      actorId: "",
      learnerId: "learner-a",
      organizationId: "org-a",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
    },
    "Authenticated identity is required",
  );

  // 2. Cross-org authorization & inactive status matrix
  const activeContract = {
    model: "organization_contract",
    productAccess: ["LEARN"],
    capabilities: ["ai_tutor", "curriculum_access"],
    usageAllowance: {
      monthlyAiTurns: 1000,
      monthlyVoiceMinutes: 120,
    },
    offlineModulesAllowed: 10,
    streamingAudioEnabled: true,
  };

  const db = createFakeDb({
    "users/u-outsider": { role: "student", status: "active", subscriptionTier: "basic" },
    "users/u-stale": { role: "student", status: "active", organizationId: "org-school", subscriptionTier: "basic" },
    "users/u-susp-mem": { role: "student", status: "active", organizationId: "org-school", subscriptionTier: "basic" },
    "users/u-susp-user": { role: "student", status: "suspended", organizationId: "org-school", subscriptionTier: "ultra" },
    "users/u-pending-minor": { role: "student", status: "pending_guardian_consent", organizationId: "org-school", subscriptionTier: "basic" },
    "users/u-active": { role: "student", status: "active", organizationId: "org-school", subscriptionTier: "basic" },
    "users/u-susp-org-member": { role: "student", status: "active", organizationId: "org-suspended", subscriptionTier: "basic" },
    "organizations/org-school": { status: "active", billing: { status: "active" }, businessContract: activeContract },
    "organizations/org-suspended": { status: "suspended", billing: { status: "active" }, businessContract: activeContract },
    "organizations/org-school/members/u-susp-mem": { userId: "u-susp-mem", role: "student", status: "suspended" },
    "organizations/org-school/members/u-active": { userId: "u-active", role: "student", status: "active" },
    "organizations/org-suspended/members/u-susp-org-member": { userId: "u-susp-org-member", role: "student", status: "active" },
  });

  await expectRejected(
    "outsider org denial",
    {
      actorId: "u-outsider",
      learnerId: "u-outsider",
      organizationId: "org-school",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
      databaseOverride: db,
    },
    "not authorized for the requested organization",
  );

  await expectRejected(
    "stale user.organizationId without member doc",
    {
      actorId: "u-stale",
      learnerId: "u-stale",
      organizationId: "org-school",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
      databaseOverride: db,
    },
    "not authorized for the requested organization",
  );

  await expectRejected(
    "suspended member denial",
    {
      actorId: "u-susp-mem",
      learnerId: "u-susp-mem",
      organizationId: "org-school",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
      databaseOverride: db,
    },
    "not authorized for the requested organization",
  );

  await expectRejected(
    "path traversal orgId denial",
    {
      actorId: "u-active",
      learnerId: "u-active",
      organizationId: "../org-school",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
      databaseOverride: db,
    },
    "not authorized for the requested organization",
  );

  await expectRejected(
    "suspended user account denial",
    {
      actorId: "u-susp-user",
      learnerId: "u-susp-user",
      organizationId: "org-school",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
      databaseOverride: db,
    },
    "account is suspended or inactive",
  );

  await expectRejected(
    "pending_guardian_consent user denial",
    {
      actorId: "u-pending-minor",
      learnerId: "u-pending-minor",
      organizationId: "org-school",
      product: "LEARN",
      capabilityId: "mind.conversational_roleplay",
      databaseOverride: db,
    },
    "account is suspended or inactive",
  );

  // Suspended organization must NOT grant businessContract access
  const suspendedOrgRes = await authorizeCommercialCapability({
    actorId: "u-susp-org-member",
    learnerId: "u-susp-org-member",
    organizationId: "org-suspended",
    product: "LEARN",
    capabilityId: "mind.conversational_roleplay",
    databaseOverride: db,
  });
  assert.equal(suspendedOrgRes.entitlements.hasBusinessAccess, false);
  assert.equal(suspendedOrgRes.entitlements.effectiveTier, "basic");

  // Positive control: active org member receives businessContract access
  const activeRes = await authorizeCommercialCapability({
    actorId: "u-active",
    learnerId: "u-active",
    organizationId: "org-school",
    product: "LEARN",
    capabilityId: "mind.conversational_roleplay",
    databaseOverride: db,
  });
  assert.equal(activeRes.entitlements.hasBusinessAccess, true);
  assert.equal(activeRes.entitlements.canonicalSource, "business_contract");

  console.log("[commercial-capability-authorization] authenticated-subject binding & cross-org denials passed.");
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
