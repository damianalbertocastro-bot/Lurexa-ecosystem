import { randomBytes } from "node:crypto";
import type { CoreActorAccessContextV1 } from "@lurexa/types";
import type { AuthenticatedActor } from "../course-platform.server";
import { getServerFirebaseAuth, getServerFirestore } from "../firebase-admin.server";
import { resolveCoreActorAccessContext } from "./access-context.server";
import { CoreInstitutionalManagementService } from "./institutional-management.server";

export interface BootstrapAccountInput {
  intent: "student" | "educator";
  firstName?: string;
  lastName?: string;
  phone?: string;
  orgName?: string;
  inviteCode?: string;
}

export interface BootstrapAccountResult {
  context: CoreActorAccessContextV1;
  claimsUpdated: boolean;
  organizationId: string | null;
}

const ELEVATED_NON_ADMIN_ROLES = new Set(["teacher", "educator", "author", "curriculum_author"]);
const INACTIVE_STATUSES = new Set(["suspended", "revoked", "inactive", "removed", "disabled", "deleted"]);

function slugifyOrgName(raw: string): string {
  const slug = raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "educator-workspace";
}

/**
 * Server-owned Core account & workspace bootstrap (Firebase Admin SDK).
 * Keeps client `firestore.rules` strict while provisioning complete records for:
 * 1) self-signup educators (email or Google) -> org + membership + users doc + claim + learn_teacher entitlement;
 * 2) self-signup students joining via class invite code (verified email required).
 */
export async function bootstrapCoreAccount(
  actor: AuthenticatedActor,
  input: BootstrapAccountInput,
): Promise<BootstrapAccountResult> {
  const database = getServerFirestore();
  const auth = getServerFirebaseAuth();
  const nowIso = new Date().toISOString();

  const userRef = database.collection("users").doc(actor.uid);
  const existingUserSnap = await userRef.get();
  const existingUser = existingUserSnap.exists ? (existingUserSnap.data() ?? {}) : {};

  const existingStatus =
    typeof existingUser.status === "string"
      ? existingUser.status.trim().toLowerCase()
      : "active";
  if (existingUserSnap.exists && INACTIVE_STATUSES.has(existingStatus)) {
    throw new Error("Forbidden: account is suspended or inactive.");
  }

  const existingAuthUser = await auth.getUser(actor.uid).catch(() => null);
  const existingClaims = (existingAuthUser?.customClaims ?? {}) as Record<string, unknown>;
  const existingClaimRole = typeof existingClaims.role === "string" ? existingClaims.role.trim().toLowerCase() : "";
  const existingDocRole = typeof existingUser.role === "string" ? existingUser.role.trim().toLowerCase() : "";

  const firstName = input.firstName?.trim() || (typeof existingUser.firstName === "string" ? existingUser.firstName : "");
  const lastName = input.lastName?.trim() || (typeof existingUser.lastName === "string" ? existingUser.lastName : "");
  const phone = input.phone?.trim() || (typeof existingUser.phone === "string" ? existingUser.phone : "");
  const composedDisplayName =
    [firstName, lastName].filter(Boolean).join(" ").trim()
    || (typeof existingUser.displayName === "string" && existingUser.displayName.trim())
    || existingAuthUser?.displayName?.trim()
    || actor.email?.split("@")[0]
    || "Lurexa User";

  const existingTier = typeof existingUser.subscriptionTier === "string" && existingUser.subscriptionTier.trim()
    ? existingUser.subscriptionTier.trim()
    : "basic";

  let claimsUpdated = false;
  let assignedOrgId: string | null = null;
  let effectiveClaimRole = existingClaimRole || actor.role || null;

  if (input.intent === "educator") {
    const currentContext = await resolveCoreActorAccessContext(actor);
    const existingTeacherOrgId = currentContext.teacherOrganizations[0]?.organizationId ?? null;
    assignedOrgId = existingTeacherOrgId;

    if (!assignedOrgId) {
      const resolvedOrgName = input.orgName?.trim() || `${firstName || composedDisplayName}'s Workspace`;
      const slug = slugifyOrgName(resolvedOrgName);
      const suffix = randomBytes(4).toString("hex");
      assignedOrgId = `org_${slug.slice(0, 24)}_${suffix}`;

      const orgRef = database.collection("organizations").doc(assignedOrgId);
      const memberRef = orgRef.collection("members").doc(actor.uid);
      const userMembershipRef = database
        .collection("user-memberships")
        .doc(actor.uid)
        .collection("organizations")
        .doc(assignedOrgId);

      const batch = database.batch();
      batch.set(orgRef, {
        id: assignedOrgId,
        name: resolvedOrgName,
        slug: `${slug}-${suffix}`,
        ownerId: actor.uid,
        plan: "free",
        status: "active",
        createdAt: nowIso,
        updatedAt: nowIso,
      }, { merge: true });
      batch.set(memberRef, {
        userId: actor.uid,
        orgId: assignedOrgId,
        role: "owner",
        status: "active",
        joinedAt: nowIso,
        updatedAt: nowIso,
      }, { merge: true });
      batch.set(userMembershipRef, {
        userId: actor.uid,
        orgId: assignedOrgId,
        role: "owner",
        status: "active",
        joinedAt: nowIso,
        updatedAt: nowIso,
      }, { merge: true });
      await batch.commit();
    }

    // Never mint super_admin or admin custom claims from an untrusted Firestore users doc.
    const nextRole =
      existingClaimRole === "super_admin"
        ? "super_admin"
        : existingClaimRole === "admin"
          ? "admin"
          : "teacher";

    await Promise.all([
      userRef.set({
        id: actor.uid,
        uid: actor.uid,
        email: actor.email ?? existingUser.email ?? null,
        displayName: composedDisplayName,
        ...(firstName ? { firstName } : {}),
        ...(lastName ? { lastName } : {}),
        ...(phone ? { phone } : {}),
        role: nextRole,
        isTeacher: true,
        isEducator: true,
        organizationId: assignedOrgId,
        subscriptionTier: existingTier,
        status: "active",
        ...(!existingUserSnap.exists ? { createdAt: nowIso } : {}),
        updatedAt: nowIso,
      }, { merge: true }),
      database
        .collection("user-entitlements")
        .doc(actor.uid)
        .collection("products")
        .doc("learn_teacher")
        .set({
          contractVersion: "1",
          userId: actor.uid,
          product: "learn_teacher",
          status: "active",
          source: "direct",
          grantedAt: nowIso,
        }, { merge: true }),
    ]);

    if (existingClaims.role !== nextRole || existingClaims.organizationId !== assignedOrgId) {
      if (existingAuthUser) {
        await auth.setCustomUserClaims(actor.uid, {
          ...existingClaims,
          role: nextRole,
          organizationId: assignedOrgId,
        });
        claimsUpdated = true;
      }
      effectiveClaimRole = nextRole;
    }
  } else {
    // Student invitation redemption delegates to the single authoritative Core workflow.
    const rawInviteCode = input.inviteCode?.trim();
    let redeemedTeacherInvite = false;

    if (rawInviteCode) {
      const redemptionAuthUser = await auth.getUser(actor.uid);
      const actorEmail = (actor.email ?? "").trim().toLowerCase();
      if (!redemptionAuthUser.emailVerified
        || !actorEmail
        || (redemptionAuthUser.email ?? "").trim().toLowerCase() !== actorEmail) {
        throw new Error("A verified account email matching the invitation is required.");
      }

      // Initialize a least-privilege Core profile before the single authoritative
      // invitation workflow checks account status. This avoids treating a missing
      // profile as an active account while preserving verified-email signup.
      if (!existingUserSnap.exists) {
        await userRef.create({
          id: actor.uid,
          uid: actor.uid,
          email: redemptionAuthUser.email ?? actor.email,
          displayName: composedDisplayName,
          ...(firstName ? { firstName } : {}),
          ...(lastName ? { lastName } : {}),
          ...(phone ? { phone } : {}),
          role: "student",
          subscriptionTier: existingTier,
          status: "active",
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      const redemption = await CoreInstitutionalManagementService.redeemInvitation(actor, rawInviteCode);
      assignedOrgId = redemption.orgId;
      redeemedTeacherInvite = redemption.role === "teacher";
    }

    const preservedRole =
      existingClaimRole === "super_admin"
        ? "super_admin"
        : existingClaimRole === "admin"
          ? "admin"
          : redeemedTeacherInvite
            ? "teacher"
            : ELEVATED_NON_ADMIN_ROLES.has(existingClaimRole)
              ? existingClaimRole
              : ELEVATED_NON_ADMIN_ROLES.has(existingDocRole)
                ? existingDocRole
                : "student";

    await userRef.set({
      id: actor.uid,
      uid: actor.uid,
      email: actor.email ?? existingUser.email ?? null,
      displayName: composedDisplayName,
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(phone ? { phone } : {}),
      role: preservedRole,
      ...(redeemedTeacherInvite ? { isTeacher: true, isEducator: true } : {}),
      ...(assignedOrgId ? { organizationId: assignedOrgId } : {}),
      subscriptionTier: existingTier,
      status: "active",
      ...(!existingUserSnap.exists ? { createdAt: nowIso } : {}),
      updatedAt: nowIso,
    }, { merge: true });

    if (redeemedTeacherInvite && assignedOrgId) {
      if (existingClaims.role !== preservedRole || existingClaims.organizationId !== assignedOrgId) {
        if (existingAuthUser) {
          await auth.setCustomUserClaims(actor.uid, {
            ...existingClaims,
            role: preservedRole,
            organizationId: assignedOrgId,
          });
          claimsUpdated = true;
        }
        effectiveClaimRole = preservedRole;
      }
    }
  }

  const context = await resolveCoreActorAccessContext({
    ...actor,
    role: effectiveClaimRole,
  });

  return {
    context,
    claimsUpdated,
    organizationId: assignedOrgId ?? context.primaryOrganizationId,
  };
}
