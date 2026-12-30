import { randomBytes } from "node:crypto";
import { getServerFirebaseAuth, getServerFirestore } from "../firebase-admin.server";
import type { AuthenticatedActor } from "../course-platform.server";
import type { Invitation, MemberRole, Organization, OrganizationMember } from "@lurexa/types";
import { resolveCoreActorAccessContext } from "./access-context.server";

type InstitutionalCohort = {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

function requiredString(value: unknown, field: string, max = 160): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max || value.includes("/")) {
    throw new Error(`Invalid ${field}.`);
  }
  return value.trim();
}

function assertRole(role: unknown, allowed: readonly string[]): void {
  if (typeof role !== "string" || !allowed.includes(role)) {
    throw new Error("You are not authorized to manage this institution.");
  }
}

const INACTIVE_STATUSES = new Set(["suspended", "revoked", "inactive", "removed", "disabled", "deleted"]);

async function getMembership(actor: AuthenticatedActor, organizationId: string) {
  const accessContext = await resolveCoreActorAccessContext(actor);
  const database = getServerFirestore();
  const organizationRef = database.collection("organizations").doc(organizationId);
  const memberRef = organizationRef.collection("members").doc(actor.uid);
  const userRef = database.collection("users").doc(actor.uid);
  const [organizationSnapshot, memberSnapshot, userSnapshot] = await Promise.all([
    organizationRef.get(),
    memberRef.get(),
    userRef.get(),
  ]);
  const organizationData = organizationSnapshot.exists ? organizationSnapshot.data() ?? {} : {};
  const memberData = memberSnapshot.exists ? memberSnapshot.data() ?? {} : {};
  const userStatus = String(userSnapshot.data()?.status ?? "active").trim().toLowerCase();

  if (!organizationSnapshot.exists || INACTIVE_STATUSES.has(String(organizationData.status ?? "active").toLowerCase())) {
    throw new Error("This institution is not active.");
  }
  if ((userSnapshot.exists && INACTIVE_STATUSES.has(userStatus))
    || !memberSnapshot.exists
    || INACTIVE_STATUSES.has(String(memberData.status ?? "active").toLowerCase())) {
    throw new Error("You are not an active member of this institution.");
  }

  const role = String(memberData.role ?? "");
  const canonicalOwnerId = typeof organizationData.ownerId === "string" ? organizationData.ownerId : "";
  if ((role === "owner" && canonicalOwnerId !== actor.uid) || (canonicalOwnerId === actor.uid && role !== "owner")) {
    throw new Error("Organization ownership records are inconsistent.");
  }

  const resolvedMembership = accessContext.teacherOrganizations.find((item) => item.organizationId === organizationId);
  if (!resolvedMembership || resolvedMembership.role !== role) {
    throw new Error("You are not an active member of this institution.");
  }

  return { ref: memberRef, data: memberData as OrganizationMember };
}

async function assertOrganizationManager(actor: AuthenticatedActor, organizationId: string, allowed: readonly string[] = ["owner", "admin", "teacher"]) {
  const membership = await getMembership(actor, organizationId);
  assertRole(membership.data.role, allowed);
  return membership;
}

async function assertTransactionOrganizationRole(
  transaction: FirebaseFirestore.Transaction,
  database: FirebaseFirestore.Firestore,
  actor: AuthenticatedActor,
  organizationId: string,
  allowed: readonly string[],
): Promise<FirebaseFirestore.DocumentData> {
  const organizationRef = database.collection("organizations").doc(organizationId);
  const memberRef = organizationRef.collection("members").doc(actor.uid);
  const userRef = database.collection("users").doc(actor.uid);
  const [organizationSnapshot, memberSnapshot, userSnapshot] = await Promise.all([
    transaction.get(organizationRef),
    transaction.get(memberRef),
    transaction.get(userRef),
  ]);
  const organizationData = organizationSnapshot.data() ?? {};
  const memberData = memberSnapshot.data() ?? {};
  const userStatus = String(userSnapshot.data()?.status ?? "active").trim().toLowerCase();
  const memberStatus = String(memberData.status ?? "active").trim().toLowerCase();
  const organizationStatus = String(organizationData.status ?? "active").trim().toLowerCase();

  if (!organizationSnapshot.exists || INACTIVE_STATUSES.has(organizationStatus)) {
    throw new Error("This institution is not active.");
  }
  if (!userSnapshot.exists || INACTIVE_STATUSES.has(userStatus)
    || !memberSnapshot.exists || INACTIVE_STATUSES.has(memberStatus)) {
    throw new Error("You are not an active member of this institution.");
  }

  const role = String(memberData.role ?? "");
  assertRole(role, allowed);
  const canonicalOwnerId = typeof organizationData.ownerId === "string" ? organizationData.ownerId : "";
  if ((role === "owner" && canonicalOwnerId !== actor.uid)
    || (canonicalOwnerId === actor.uid && role !== "owner")) {
    throw new Error("Organization ownership records are inconsistent.");
  }
  return memberData;
}

export class CoreInstitutionalManagementService {
  static async createOrganization(actor: AuthenticatedActor, input: { name: unknown; slug: unknown }): Promise<Organization> {
    const name = requiredString(input.name, "organization name", 120);
    const slug = requiredString(input.slug, "organization slug", 120).toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Invalid organization slug.");
    const database = getServerFirestore();
    const userSnapshot = await database.collection("users").doc(actor.uid).get();
    const userStatus = String(userSnapshot.data()?.status ?? "active").trim().toLowerCase();
    if (!userSnapshot.exists || INACTIVE_STATUSES.has(userStatus)) {
      throw new Error("Forbidden: an active initialized account is required to create an organization.");
    }
    const organizationRef = database.collection("organizations").doc();
    const slugRef = database.collection("organization-slugs").doc(slug);
    const userRef = database.collection("users").doc(actor.uid);
    const legacySlugMatches = await database.collection("organizations").where("slug", "==", slug).limit(1).get();
    if (!legacySlugMatches.empty) throw new Error("That organization URL is already in use.");
    const now = new Date().toISOString();
    const organization: Organization = {
      id: organizationRef.id,
      ownerId: actor.uid,
      name,
      slug,
      plan: "free",
      settings: { allowSelfRegistration: true, aiQueryLimitPerStudent: 10, offlineSyncEnabled: false },
      createdAt: now,
      updatedAt: now,
    };
    const member: OrganizationMember = { id: actor.uid, orgId: organizationRef.id, userId: actor.uid, role: "owner", joinedAt: now };
    await database.runTransaction(async (transaction) => {
      const [slugSnapshot, transactionUserSnapshot] = await Promise.all([
        transaction.get(slugRef),
        transaction.get(userRef),
      ]);
      const transactionUserStatus = String(transactionUserSnapshot.data()?.status ?? "active").trim().toLowerCase();
      if (!transactionUserSnapshot.exists || INACTIVE_STATUSES.has(transactionUserStatus)) {
        throw new Error("Forbidden: an active initialized account is required to create an organization.");
      }
      if (slugSnapshot.exists) throw new Error("That organization URL is already in use.");
      transaction.create(organizationRef, organization);
      transaction.create(slugRef, { organizationId: organizationRef.id, createdAt: now });
      transaction.create(organizationRef.collection("members").doc(actor.uid), member);
      transaction.create(database.collection("user-memberships").doc(actor.uid).collection("organizations").doc(organizationRef.id), member);
      transaction.create(organizationRef.collection("audit-events").doc(), {
        eventType: "organization.created", actorId: actor.uid, organizationId: organizationRef.id,
        targetId: organizationRef.id, occurredAt: now, source: "core_api",
      });
    });
    return organization;
  }

  static async createInvitation(actor: AuthenticatedActor, organizationId: string, input: { email: unknown; role?: unknown }): Promise<Invitation> {
    const email = requiredString(input.email, "invitation email", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid invitation email.");
    const role = input.role === undefined ? "student" : input.role;
    if (role !== "student" && role !== "teacher") throw new Error("Only student and teacher invitations are supported.");
    const database = getServerFirestore();
    const invitationRef = database.collection("invitations").doc(randomBytes(5).toString("hex").toUpperCase());
    const auditRef = database.collection("organizations").doc(organizationId).collection("audit-events").doc();
    const expiresAtMillis = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const invitation: Invitation = {
      id: invitationRef.id,
      orgId: organizationId,
      email,
      role: role as MemberRole,
      code: invitationRef.id,
      expiresAt: new Date(expiresAtMillis).toISOString(),
      expiresAtMillis,
      usedAt: null,
    };
    await database.runTransaction(async (transaction) => {
      const membership = await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin", "teacher"]);
      if (membership.role === "teacher" && role !== "student") throw new Error("Teachers may invite students only.");
      transaction.create(invitationRef, invitation);
      transaction.create(auditRef, {
        eventType: "organization.invitation_created", actorId: actor.uid, organizationId,
        targetId: invitationRef.id, occurredAt: new Date().toISOString(), source: "core_api",
        metadata: { role },
      });
    });
    return invitation;
  }

  static async previewOrganizationRosterImport(
    actor: AuthenticatedActor,
    organizationId: string,
    rowsValue: unknown,
  ): Promise<{ rows: Array<{ rowNumber: number; email: string; role: "student" | "teacher"; status: "ready" | "invalid" | "duplicate_in_file" | "already_member" | "pending_invitation"; message: string }>; canCommit: boolean; readyCount: number }> {
    await assertOrganizationManager(actor, organizationId, ["owner", "admin"]);
    if (!Array.isArray(rowsValue) || rowsValue.length === 0 || rowsValue.length > 100) {
      throw new Error("Roster import must contain between 1 and 100 rows.");
    }
    const database = getServerFirestore();
    const seen = new Set<string>();
    const rows: Array<{ rowNumber: number; email: string; role: "student" | "teacher"; status: "ready" | "invalid" | "duplicate_in_file" | "already_member" | "pending_invitation"; message: string }> = [];
    for (let index = 0; index < rowsValue.length; index += 1) {
      const value = rowsValue[index];
      const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
      const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
      const roleValue = record.role === undefined || record.role === "" ? "student" : record.role;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
        || (roleValue !== "student" && roleValue !== "teacher")) {
        rows.push({ rowNumber: index + 1, email, role: "student", status: "invalid", message: "Enter a valid email and a student or teacher role." });
        continue;
      }
      if (seen.has(email)) {
        rows.push({ rowNumber: index + 1, email, role: roleValue, status: "duplicate_in_file", message: "This email appears more than once in the import." });
        continue;
      }
      seen.add(email);
      const role = roleValue as "student" | "teacher";
      try {
        const authUser = await getServerFirebaseAuth().getUserByEmail(email);
        const [memberSnapshot, profileSnapshot, pendingSnapshot] = await Promise.all([
          database.collection("organizations").doc(organizationId).collection("members").doc(authUser.uid).get(),
          database.collection("users").doc(authUser.uid).get(),
          database.collection("invitations").where("orgId", "==", organizationId).where("email", "==", email).limit(10).get(),
        ]);
        if (profileSnapshot.exists && INACTIVE_STATUSES.has(String(profileSnapshot.data()?.status ?? "active").trim().toLowerCase())) {
          rows.push({ rowNumber: index + 1, email, role, status: "invalid", message: "This account is inactive and must be reactivated before invitation." });
          continue;
        }
        if (memberSnapshot.exists) {
          rows.push({ rowNumber: index + 1, email, role, status: "already_member", message: "This account is already a member of the institution." });
          continue;
        }
        const hasPending = pendingSnapshot.docs.some((document) => {
          const invitation = document.data();
          return !invitation.usedAt && Number(invitation.expiresAtMillis) > Date.now();
        });
        if (hasPending) {
          rows.push({ rowNumber: index + 1, email, role, status: "pending_invitation", message: "A valid invitation already exists for this email." });
          continue;
        }
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "";
        if (code !== "auth/user-not-found") throw error;
      }
      rows.push({ rowNumber: index + 1, email, role, status: "ready", message: "Ready to create an invitation." });
    }
    const readyCount = rows.filter((row) => row.status === "ready").length;
    return { rows, canCommit: readyCount > 0 && rows.every((row) => row.status === "ready"), readyCount };
  }

  static async commitOrganizationRosterImport(
    actor: AuthenticatedActor,
    organizationId: string,
    rowsValue: unknown,
  ): Promise<{ createdCount: number; invitations: Invitation[] }> {
    const preview = await this.previewOrganizationRosterImport(actor, organizationId, rowsValue);
    if (!preview.canCommit) throw new Error("Roster import contains invalid or conflicting rows. Review the preview and resolve every issue before committing.");
    const database = getServerFirestore();
    const auth = getServerFirebaseAuth();
    const targets = await Promise.all(preview.rows.map(async (row) => {
      try {
        const user = await auth.getUserByEmail(row.email);
        return { ...row, userId: user.uid };
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "";
        if (code === "auth/user-not-found") return { ...row, userId: null };
        throw error;
      }
    }));
    const nowMillis = Date.now();
    const now = new Date(nowMillis).toISOString();
    const invitations: Invitation[] = targets.map((row) => {
      const id = randomBytes(5).toString("hex").toUpperCase();
      const expiresAtMillis = nowMillis + 7 * 24 * 60 * 60 * 1000;
      return { id, orgId: organizationId, email: row.email, role: row.role, code: id, expiresAt: new Date(expiresAtMillis).toISOString(), expiresAtMillis, usedAt: null };
    });
    const organizationRef = database.collection("organizations").doc(organizationId);
    const auditRef = organizationRef.collection("audit-events").doc();
    const invitationRefs = invitations.map((invitation) => database.collection("invitations").doc(invitation.id));
    await database.runTransaction(async (transaction) => {
      await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin"]);
      const reads = await Promise.all(targets.map(async (row) => {
        const memberRef = row.userId ? organizationRef.collection("members").doc(row.userId) : null;
        const userRef = row.userId ? database.collection("users").doc(row.userId) : null;
        const [memberSnapshot, userSnapshot, pendingSnapshot] = await Promise.all([
          memberRef ? transaction.get(memberRef) : Promise.resolve(null),
          userRef ? transaction.get(userRef) : Promise.resolve(null),
          transaction.get(database.collection("invitations").where("orgId", "==", organizationId).where("email", "==", row.email).limit(10)),
        ]);
        const pending = pendingSnapshot.docs.some((document) => {
          const invitation = document.data();
          return !invitation.usedAt && Number(invitation.expiresAtMillis) > nowMillis;
        });
        if (memberSnapshot?.exists || pending) throw new Error("Roster changed after preview. Refresh the preview and resolve existing memberships or invitations.");
        if (userSnapshot?.exists && INACTIVE_STATUSES.has(String(userSnapshot.data()?.status ?? "active").trim().toLowerCase())) {
          throw new Error("Roster contains an inactive account. Resolve the account before importing.");
        }
        return true;
      }));
      void reads;
      for (let index = 0; index < invitations.length; index += 1) transaction.create(invitationRefs[index]!, invitations[index]!);
      transaction.create(auditRef, {
        eventType: "organization.roster_imported",
        actorId: actor.uid,
        organizationId,
        targetId: auditRef.id,
        occurredAt: now,
        source: "core_api",
        metadata: { createdCount: invitations.length, roles: { student: invitations.filter((item) => item.role === "student").length, teacher: invitations.filter((item) => item.role === "teacher").length } },
      });
    });
    return { createdCount: invitations.length, invitations };
  }

  static async redeemInvitation(actor: AuthenticatedActor, codeValue: unknown): Promise<OrganizationMember> {
    const code = requiredString(codeValue, "invitation code", 32).toUpperCase();
    const actorEmail = (actor.email ?? "").trim().toLowerCase();
    if (!actorEmail) throw new Error("A verified account email is required to redeem this invitation.");

    const authUser = await getServerFirebaseAuth().getUser(actor.uid);
    if (!authUser.emailVerified || (authUser.email ?? "").trim().toLowerCase() !== actorEmail) {
      throw new Error("A verified account email matching the invitation is required.");
    }

    const database = getServerFirestore();
    const userSnapshot = await database.collection("users").doc(actor.uid).get();
    const userStatus = String(userSnapshot.data()?.status ?? "active").trim().toLowerCase();
    if (!userSnapshot.exists) {
      throw new Error("Forbidden: an active initialized account is required to redeem an invitation.");
    }
    if (INACTIVE_STATUSES.has(userStatus)) {
      throw new Error("Forbidden: account is suspended or inactive.");
    }

    const userRef = database.collection("users").doc(actor.uid);
    const matchingInvitations = await database.collection("invitations").where("code", "==", code).limit(1).get();
    const invitationRef = matchingInvitations.empty
      ? database.collection("invitations").doc(code)
      : matchingInvitations.docs[0]!.ref;
    const now = new Date().toISOString();

    return database.runTransaction(async (transaction) => {
      const invitationSnapshot = await transaction.get(invitationRef);
      if (!invitationSnapshot.exists) throw new Error("Invalid invitation code.");
      const invitation = invitationSnapshot.data() as Invitation;
      const invitationEmail = typeof invitation.email === "string" ? invitation.email.trim().toLowerCase() : "";
      if (!invitationEmail || invitationEmail !== actorEmail) throw new Error("Invalid invitation code.");
      if (invitation.usedAt) throw new Error("Invitation is expired or already used.");
      if (!Number.isFinite(invitation.expiresAtMillis) || invitation.expiresAtMillis <= Date.now()) {
        throw new Error("Invitation is expired or already used.");
      }
      if (!invitation.orgId || invitation.orgId.includes("/") || invitation.orgId.includes("..")) {
        throw new Error("Invitation is missing a valid organization.");
      }
      if (invitation.role !== "student" && invitation.role !== "teacher") {
        throw new Error("Invitation contains an unsupported organization role.");
      }

      const organizationRef = database.collection("organizations").doc(invitation.orgId);
      const memberRef = organizationRef.collection("members").doc(actor.uid);
      const indexRef = database.collection("user-memberships").doc(actor.uid).collection("organizations").doc(invitation.orgId);
      const [organizationSnapshot, existingMember, existingIndex, transactionUserSnapshot] = await Promise.all([
        transaction.get(organizationRef),
        transaction.get(memberRef),
        transaction.get(indexRef),
        transaction.get(userRef),
      ]);
      const organizationStatus = String(organizationSnapshot.data()?.status ?? "active").trim().toLowerCase();
      const transactionUserStatus = String(transactionUserSnapshot.data()?.status ?? "active").trim().toLowerCase();
      if (!transactionUserSnapshot.exists || INACTIVE_STATUSES.has(transactionUserStatus)) {
        throw new Error("Forbidden: an active initialized account is required to redeem an invitation.");
      }
      if (!organizationSnapshot.exists || INACTIVE_STATUSES.has(organizationStatus)) {
        throw new Error("This institution is not active.");
      }
      if (existingMember.exists || existingIndex.exists) {
        throw new Error("You are already a member of this institution.");
      }

      const teacherEntitlementRef = invitation.role === "teacher"
        ? database.collection("user-entitlements").doc(actor.uid).collection("products").doc("learn_teacher")
        : null;
      if (teacherEntitlementRef) {
        const entitlementSnapshot = await transaction.get(teacherEntitlementRef);
        const entitlementStatus = String(entitlementSnapshot.data()?.status ?? "active").trim().toLowerCase();
        if (entitlementSnapshot.exists && INACTIVE_STATUSES.has(entitlementStatus)) {
          throw new Error("A suspended teacher entitlement requires a dedicated reactivation workflow.");
        }
      }

      const member: OrganizationMember = {
        id: actor.uid,
        orgId: invitation.orgId,
        userId: actor.uid,
        role: invitation.role,
        invitationId: invitation.id,
        joinedAt: now,
      };
      transaction.create(memberRef, member);
      transaction.create(indexRef, member);

      if (teacherEntitlementRef) {
        transaction.set(teacherEntitlementRef, {
          contractVersion: "1",
          userId: actor.uid,
          product: "learn_teacher",
          status: "active",
          source: "institution",
          grantedAt: now,
        }, { merge: true });
      }

      transaction.update(invitationRef, { usedAt: now, redeemedBy: actor.uid });
      transaction.create(organizationRef.collection("audit-events").doc(), {
        eventType: "organization.invitation_redeemed", actorId: actor.uid, organizationId: invitation.orgId,
        targetId: actor.uid, occurredAt: now, source: "core_api",
      });
      return member;
    });
  }

  static async revokeInvitation(actor: AuthenticatedActor, invitationIdValue: unknown): Promise<void> {
    const invitationId = requiredString(invitationIdValue, "invitation identifier", 128);
    const database = getServerFirestore();
    const invitationRef = database.collection("invitations").doc(invitationId);
    const snapshot = await invitationRef.get();
    if (!snapshot.exists) return;
    const invitation = snapshot.data() as Invitation;
    const organizationId = requiredString(invitation.orgId, "invitation organization identifier", 128);
    const auditRef = database.collection("organizations").doc(organizationId).collection("audit-events").doc();
    await database.runTransaction(async (transaction) => {
      const currentInvitation = await transaction.get(invitationRef);
      if (!currentInvitation.exists) return;
      const current = currentInvitation.data() as Invitation;
      if (current.orgId !== organizationId) throw new Error("Invitation organization changed; retry the operation.");
      const membership = await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin", "teacher"]);
      if (current.usedAt) throw new Error("A redeemed invitation cannot be revoked.");
      if (membership.role === "teacher" && current.role !== "student") {
        throw new Error("Teachers may revoke student invitations only.");
      }
      transaction.delete(invitationRef);
      transaction.create(auditRef, {
        eventType: "organization.invitation_revoked", actorId: actor.uid, organizationId,
        targetId: invitationId, occurredAt: new Date().toISOString(), source: "core_api",
      });
    });
  }

  static async changeMemberRole(actor: AuthenticatedActor, organizationId: string, input: { userId: unknown; role: unknown }): Promise<void> {
    const userId = requiredString(input.userId, "member identifier", 128);
    const role = input.role;
    if (!["admin", "teacher", "student"].includes(String(role))) throw new Error("Invalid member role.");
    await assertOrganizationManager(actor, organizationId, ["owner", "admin"]);
    const database = getServerFirestore();
    const organizationRef = database.collection("organizations").doc(organizationId);
    const actorMemberRef = organizationRef.collection("members").doc(actor.uid);
    const actorUserRef = database.collection("users").doc(actor.uid);
    const memberRef = organizationRef.collection("members").doc(userId);
    const indexRef = database.collection("user-memberships").doc(userId).collection("organizations").doc(organizationId);
    const targetUserRef = database.collection("users").doc(userId);
    await database.runTransaction(async (transaction) => {
      const [organizationSnapshot, actorMemberSnapshot, actorUserSnapshot, memberSnapshot, indexSnapshot, targetUserSnapshot] = await Promise.all([
        transaction.get(organizationRef),
        transaction.get(actorMemberRef),
        transaction.get(actorUserRef),
        transaction.get(memberRef),
        transaction.get(indexRef),
        transaction.get(targetUserRef),
      ]);
      if (!organizationSnapshot.exists) throw new Error("Organization not found.");
      const organizationData = organizationSnapshot.data() ?? {};
      if (INACTIVE_STATUSES.has(String(organizationData.status ?? "active").trim().toLowerCase())) {
        throw new Error("This institution is not active.");
      }
      const actorRole = String(actorMemberSnapshot.data()?.role ?? "");
      const actorStatus = String(actorMemberSnapshot.data()?.status ?? "active").trim().toLowerCase();
      const actorAccountStatus = String(actorUserSnapshot.data()?.status ?? "active").trim().toLowerCase();
      if (!actorMemberSnapshot.exists || !actorUserSnapshot.exists
        || INACTIVE_STATUSES.has(actorStatus) || INACTIVE_STATUSES.has(actorAccountStatus)) {
        throw new Error("You are not an active member of this institution.");
      }
      if (!["owner", "admin"].includes(actorRole)) throw new Error("You are not authorized to manage this institution.");
      if (indexSnapshot.exists && !memberSnapshot.exists) {
        throw new Error("Organization membership index is inconsistent; reconcile it before changing roles.");
      }
      const canonicalOwnerId = typeof organizationData.ownerId === "string" ? organizationData.ownerId : "";
      if ((actorRole === "owner" && canonicalOwnerId !== actor.uid) || (canonicalOwnerId === actor.uid && actorRole !== "owner")) {
        throw new Error("Organization ownership records are inconsistent.");
      }
      if (role === "admin" && actorRole !== "owner") throw new Error("Only the organization owner can grant administrator access.");
      if (!memberSnapshot.exists) throw new Error("Organization member not found.");
      const currentData = memberSnapshot.data() ?? {};
      const current = currentData as OrganizationMember;
      const targetStatus = String(currentData.status ?? "active").trim().toLowerCase();
      const targetAccountStatus = String(targetUserSnapshot.data()?.status ?? "active").trim().toLowerCase();
      if (!targetUserSnapshot.exists || INACTIVE_STATUSES.has(targetStatus) || INACTIVE_STATUSES.has(targetAccountStatus)) {
        throw new Error("Inactive or uninitialized membership requires a dedicated reactivation workflow.");
      }
      if (current.role === "owner" || canonicalOwnerId === userId || indexSnapshot.data()?.role === "owner") {
        throw new Error("Organization owner membership can only be changed through a dedicated audited Core workflow.");
      }
      transaction.update(memberRef, { role, updatedAt: new Date().toISOString() });
      transaction.set(indexRef, { ...current, role, updatedAt: new Date().toISOString() });
      transaction.create(database.collection("organizations").doc(organizationId).collection("audit-events").doc(), {
        eventType: "organization.member_role_changed", actorId: actor.uid, organizationId,
        targetId: userId, occurredAt: new Date().toISOString(), source: "core_api",
        metadata: { previousRole: current.role, nextRole: role },
      });
    });
  }

  static async transferOrganizationOwnership(
    actor: AuthenticatedActor,
    organizationId: string,
    newOwnerIdValue: unknown,
  ): Promise<void> {
    const newOwnerId = requiredString(newOwnerIdValue, "new owner identifier", 128);
    if (newOwnerId === actor.uid) throw new Error("The current owner already owns this institution.");
    const database = getServerFirestore();
    const organizationRef = database.collection("organizations").doc(organizationId);
    const oldOwnerRef = organizationRef.collection("members").doc(actor.uid);
    const newOwnerRef = organizationRef.collection("members").doc(newOwnerId);
    const oldOwnerUserRef = database.collection("users").doc(actor.uid);
    const newOwnerUserRef = database.collection("users").doc(newOwnerId);
    const oldOwnerIndexRef = database.collection("user-memberships").doc(actor.uid).collection("organizations").doc(organizationId);
    const newOwnerIndexRef = database.collection("user-memberships").doc(newOwnerId).collection("organizations").doc(organizationId);
    const auditRef = organizationRef.collection("audit-events").doc();
    const now = new Date().toISOString();

    await database.runTransaction(async (transaction) => {
      const [
        organizationSnapshot,
        oldOwnerSnapshot,
        newOwnerSnapshot,
        oldOwnerUserSnapshot,
        newOwnerUserSnapshot,
        oldOwnerIndexSnapshot,
        newOwnerIndexSnapshot,
      ] = await Promise.all([
        transaction.get(organizationRef),
        transaction.get(oldOwnerRef),
        transaction.get(newOwnerRef),
        transaction.get(oldOwnerUserRef),
        transaction.get(newOwnerUserRef),
        transaction.get(oldOwnerIndexRef),
        transaction.get(newOwnerIndexRef),
      ]);
      if (!organizationSnapshot.exists || INACTIVE_STATUSES.has(String(organizationSnapshot.data()?.status ?? "active").toLowerCase())) {
        throw new Error("This institution is not active.");
      }
      const organizationData = organizationSnapshot.data() ?? {};
      const oldOwner = oldOwnerSnapshot.data() ?? {};
      const newOwner = newOwnerSnapshot.data() ?? {};
      const oldOwnerStatus = String(oldOwner.status ?? "active").trim().toLowerCase();
      const newOwnerStatus = String(newOwner.status ?? "active").trim().toLowerCase();
      const oldAccountStatus = String(oldOwnerUserSnapshot.data()?.status ?? "active").trim().toLowerCase();
      const newAccountStatus = String(newOwnerUserSnapshot.data()?.status ?? "active").trim().toLowerCase();

      if (!oldOwnerSnapshot.exists || !oldOwnerUserSnapshot.exists
        || INACTIVE_STATUSES.has(oldOwnerStatus) || INACTIVE_STATUSES.has(oldAccountStatus)
        || oldOwner.role !== "owner" || organizationData.ownerId !== actor.uid) {
        throw new Error("Only the canonical active organization owner can transfer ownership.");
      }
      if (!newOwnerSnapshot.exists || !newOwnerUserSnapshot.exists
        || INACTIVE_STATUSES.has(newOwnerStatus) || INACTIVE_STATUSES.has(newAccountStatus)
        || newOwner.role !== "admin") {
        throw new Error("The new owner must be an active initialized organization administrator.");
      }
      const oldOwnerIndex = oldOwnerIndexSnapshot.data() ?? {};
      const newOwnerIndex = newOwnerIndexSnapshot.data() ?? {};
      const oldIndexStatus = String(oldOwnerIndex.status ?? "active").trim().toLowerCase();
      const newIndexStatus = String(newOwnerIndex.status ?? "active").trim().toLowerCase();
      if (!oldOwnerIndexSnapshot.exists || oldOwnerIndex.role !== "owner"
        || oldOwnerIndex.userId !== actor.uid || oldOwnerIndex.orgId !== organizationId
        || INACTIVE_STATUSES.has(oldIndexStatus)
        || !newOwnerIndexSnapshot.exists || newOwnerIndex.role !== "admin"
        || newOwnerIndex.userId !== newOwnerId || newOwnerIndex.orgId !== organizationId
        || INACTIVE_STATUSES.has(newIndexStatus)) {
        throw new Error("Organization membership indexes are inconsistent; reconcile them before transferring ownership.");
      }

      transaction.update(organizationRef, { ownerId: newOwnerId, updatedAt: now });
      transaction.update(oldOwnerRef, { role: "admin", updatedAt: now });
      transaction.update(newOwnerRef, { role: "owner", updatedAt: now });
      transaction.update(oldOwnerIndexRef, { role: "admin", updatedAt: now });
      transaction.update(newOwnerIndexRef, { role: "owner", updatedAt: now });
      transaction.create(auditRef, {
        eventType: "organization.owner_transferred",
        actorId: actor.uid,
        organizationId,
        targetId: newOwnerId,
        occurredAt: now,
        source: "core_api",
        metadata: { previousOwnerId: actor.uid, newOwnerId },
      });
    });
  }

  static async createOrganizationCohort(actor: AuthenticatedActor, organizationId: string, input: { name: unknown; description?: unknown }): Promise<InstitutionalCohort> {
    const name = requiredString(input.name, "cohort name", 120);
    const description = typeof input.description === "string" ? input.description.trim().slice(0, 1000) : undefined;
    const database = getServerFirestore();
    const cohortRef = database.collection("organizations").doc(organizationId).collection("cohorts").doc();
    const auditRef = database.collection("organizations").doc(organizationId).collection("audit-events").doc();
    const now = new Date().toISOString();
    const cohort: InstitutionalCohort = {
      id: cohortRef.id, organizationId, name, ...(description ? { description } : {}),
      status: "active", createdBy: actor.uid, createdAt: now, updatedAt: now,
    };
    await database.runTransaction(async (transaction) => {
      await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin"]);
      transaction.create(cohortRef, { ...cohort, domain: "core_admin_organization_cohort" });
      transaction.create(auditRef, {
        eventType: "organization.cohort_created", actorId: actor.uid, organizationId,
        targetId: cohortRef.id, occurredAt: now, source: "core_api",
      });
    });
    return cohort;
  }

  static async updateOrganizationCohort(actor: AuthenticatedActor, organizationId: string, cohortIdValue: unknown, input: { name?: unknown; description?: unknown; status?: unknown }): Promise<void> {
    const cohortId = requiredString(cohortIdValue, "cohort identifier", 128);
    const database = getServerFirestore();
    const cohortRef = database.collection("organizations").doc(organizationId).collection("cohorts").doc(cohortId);
    const auditRef = database.collection("organizations").doc(organizationId).collection("audit-events").doc();
    const now = new Date().toISOString();
    const updates: Record<string, unknown> = { updatedAt: now };
    if (input.name !== undefined) updates.name = requiredString(input.name, "cohort name", 120);
    if (input.description !== undefined) updates.description = typeof input.description === "string" ? input.description.trim().slice(0, 1000) : "";
    if (input.status !== undefined) {
      if (input.status !== "active" && input.status !== "archived") throw new Error("Invalid cohort status.");
      updates.status = input.status;
    }
    await database.runTransaction(async (transaction) => {
      await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin"]);
      const cohortSnapshot = await transaction.get(cohortRef);
      if (!cohortSnapshot.exists) throw new Error("Organization cohort not found.");
      transaction.update(cohortRef, updates);
      transaction.create(auditRef, {
        eventType: "organization.cohort_updated", actorId: actor.uid, organizationId,
        targetId: cohortId, occurredAt: now, source: "core_api", metadata: {
          changedFields: Object.keys(updates).filter((field) => field !== "updatedAt"),
        },
      });
    });
  }

  static async addLearnerToOrganizationCohort(actor: AuthenticatedActor, organizationId: string, cohortIdValue: unknown, learnerIdValue: unknown): Promise<void> {
    const cohortId = requiredString(cohortIdValue, "cohort identifier", 128);
    const learnerId = requiredString(learnerIdValue, "learner identifier", 128);
    const database = getServerFirestore();
    const organizationRef = database.collection("organizations").doc(organizationId);
    const memberRef = organizationRef.collection("members").doc(learnerId);
    const learnerUserRef = database.collection("users").doc(learnerId);
    const cohortRef = organizationRef.collection("cohorts").doc(cohortId);
    const cohortMemberRef = cohortRef.collection("members").doc(learnerId);
    const auditRef = organizationRef.collection("audit-events").doc();
    const now = new Date().toISOString();

    await database.runTransaction(async (transaction) => {
      await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin", "teacher"]);
      const [organizationSnapshot, memberSnapshot, learnerUserSnapshot, cohortSnapshot, cohortMemberSnapshot] = await Promise.all([
        transaction.get(organizationRef),
        transaction.get(memberRef),
        transaction.get(learnerUserRef),
        transaction.get(cohortRef),
        transaction.get(cohortMemberRef),
      ]);
      const organizationStatus = String(organizationSnapshot.data()?.status ?? "active").trim().toLowerCase();
      const memberStatus = String(memberSnapshot.data()?.status ?? "active").trim().toLowerCase();
      const learnerStatus = String(learnerUserSnapshot.data()?.status ?? "active").trim().toLowerCase();

      if (!organizationSnapshot.exists || INACTIVE_STATUSES.has(organizationStatus)) {
        throw new Error("This institution is not active.");
      }
      if (!memberSnapshot.exists || memberSnapshot.data()?.role !== "student"
        || INACTIVE_STATUSES.has(memberStatus)
        || !learnerUserSnapshot.exists
        || INACTIVE_STATUSES.has(learnerStatus)) {
        throw new Error("Only active student members can be added to an organization cohort.");
      }
      if (!cohortSnapshot.exists || cohortSnapshot.data()?.status === "archived") {
        throw new Error("Active organization cohort not found.");
      }
      if (cohortMemberSnapshot.exists) {
        throw new Error("This learner is already in the organization cohort.");
      }

      transaction.create(cohortMemberRef, {
        userId: learnerId, organizationId, cohortId, domain: "core_admin_organization_cohort",
        addedBy: actor.uid, joinedAt: now,
      });
      transaction.create(auditRef, {
        eventType: "organization.cohort_member_added", actorId: actor.uid, organizationId,
        targetId: learnerId, occurredAt: now, source: "core_api", metadata: { cohortId },
      });
    });
  }

  static async removeLearnerFromOrganizationCohort(actor: AuthenticatedActor, organizationId: string, cohortIdValue: unknown, learnerIdValue: unknown): Promise<void> {
    const cohortId = requiredString(cohortIdValue, "cohort identifier", 128);
    const learnerId = requiredString(learnerIdValue, "learner identifier", 128);
    const database = getServerFirestore();
    const organizationRef = database.collection("organizations").doc(organizationId);
    const cohortRef = organizationRef.collection("cohorts").doc(cohortId);
    const cohortMemberRef = cohortRef.collection("members").doc(learnerId);
    const auditRef = organizationRef.collection("audit-events").doc();
    const now = new Date().toISOString();

    await database.runTransaction(async (transaction) => {
      await assertTransactionOrganizationRole(transaction, database, actor, organizationId, ["owner", "admin", "teacher"]);
      const [cohortSnapshot, cohortMemberSnapshot] = await Promise.all([
        transaction.get(cohortRef),
        transaction.get(cohortMemberRef),
      ]);
      if (!cohortSnapshot.exists || cohortSnapshot.data()?.status === "archived") {
        throw new Error("Active organization cohort not found.");
      }
      if (!cohortMemberSnapshot.exists) {
        throw new Error("Learner is not a member of this organization cohort.");
      }
      transaction.delete(cohortMemberRef);
      transaction.create(auditRef, {
        eventType: "organization.cohort_member_removed", actorId: actor.uid, organizationId,
        targetId: learnerId, occurredAt: now, source: "core_api", metadata: { cohortId },
      });
    });
  }
  static async getOrganizationAuditEvents(
    actor: AuthenticatedActor,
    organizationId: string,
    input: { limit?: number; cursor?: string },
  ) {
    await assertOrganizationManager(actor, organizationId, ["owner", "admin"]);
    const database = getServerFirestore();
    const eventsRef = database.collection("organizations").doc(organizationId).collection("audit-events");
    const requestedLimit = input.limit ?? 25;
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      throw new Error("Audit page size must be between 1 and 100.");
    }

    let cursorSnapshot: FirebaseFirestore.DocumentSnapshot | undefined;
    if (input.cursor) {
      const cursorId = requiredString(input.cursor, "audit cursor", 150);
      cursorSnapshot = await eventsRef.doc(cursorId).get();
      if (!cursorSnapshot.exists) throw new Error("Audit cursor is invalid or expired.");
    }

    let query: FirebaseFirestore.Query = eventsRef.orderBy("occurredAt", "desc");
    if (cursorSnapshot) query = query.startAfter(cursorSnapshot);
    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const page = snapshot.docs.slice(0, requestedLimit);
    return {
      events: page.map((document) => {
        const data = document.data();
        return {
          id: document.id,
          eventType: String(data.eventType ?? "unknown"),
          actorId: String(data.actorId ?? ""),
          targetId: String(data.targetId ?? ""),
          occurredAt: String(data.occurredAt ?? ""),
          source: String(data.source ?? ""),
          metadata: data.metadata && typeof data.metadata === "object" ? data.metadata : {},
        };
      }),
      hasMore,
      nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    };
  }

  static async getOrganizationMembersPage(
    actor: AuthenticatedActor,
    organizationId: string,
    input: { limit?: number; cursor?: string; role?: string; status?: string; search?: string },
  ) {
    await assertOrganizationManager(actor, organizationId, ["owner", "admin"]);
    const database = getServerFirestore();
    const requestedLimit = input.limit ?? 25;
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      throw new Error("Member page size must be between 1 and 100.");
    }
    const role = input.role?.trim() ?? "";
    const status = input.status?.trim() ?? "";
    if (role && !["owner", "admin", "teacher", "student"].includes(role)) throw new Error("Invalid member role filter.");
    if (status && !["active", "suspended", "inactive", "removed", "disabled", "deleted", "revoked"].includes(status)) throw new Error("Invalid member status filter.");
    const search = input.search?.trim() ?? "";
    if (search.length > 128 || search.includes("/")) throw new Error("Invalid member search.");
    const membersRef = database.collection("organizations").doc(organizationId).collection("members");
    let query: FirebaseFirestore.Query = membersRef.orderBy("userId", "asc");
    if (role) query = query.where("role", "==", role);
    if (search) query = query.where("userId", ">=", search).where("userId", "<=", search + "\uf8ff");
    let cursorSnapshot: FirebaseFirestore.DocumentSnapshot | undefined;
    if (input.cursor) {
      const cursorId = requiredString(input.cursor, "member cursor", 128);
      cursorSnapshot = await membersRef.doc(cursorId).get();
      if (!cursorSnapshot.exists) throw new Error("Member cursor is invalid or expired.");
    }

    const matchingDocuments: FirebaseFirestore.QueryDocumentSnapshot[] = [];
    let scanCursor = cursorSnapshot;
    let scannedCount = 0;
    let lastBatchSize = 0;
    const scanBatchSize = 100;
    const scanLimit = 500;
    while (matchingDocuments.length <= requestedLimit && scannedCount < scanLimit) {
      let scanQuery = query;
      if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);
      const batch = await scanQuery.limit(scanBatchSize).get();
      lastBatchSize = batch.docs.length;
      if (batch.empty) break;
      for (const document of batch.docs) {
        const membershipStatus = String(document.data().status ?? "active").trim().toLowerCase();
        if (!status || membershipStatus === status) matchingDocuments.push(document);
        if (matchingDocuments.length > requestedLimit) break;
      }
      scanCursor = batch.docs[batch.docs.length - 1];
      scannedCount += batch.docs.length;
      if (batch.docs.length < scanBatchSize || matchingDocuments.length > requestedLimit) break;
    }

    const hasExtraMatch = matchingDocuments.length > requestedLimit;
    const page = matchingDocuments.slice(0, requestedLimit);
    const scanLimitReached = scannedCount >= scanLimit && lastBatchSize === scanBatchSize && !hasExtraMatch;
    const hasMore = hasExtraMatch || scanLimitReached;
    const nextCursor = hasExtraMatch
      ? page[page.length - 1]?.id ?? null
      : scanLimitReached ? scanCursor?.id ?? null : null;
    const userRefs = page.map((document) => database.collection("users").doc(document.id));
    const userSnapshots = userRefs.length ? await database.getAll(...userRefs) : [];
    const profiles = new Map(userSnapshots.map((snapshot) => [snapshot.id, snapshot.data() ?? {}]));
    return {
      members: page.map((document) => {
        const membership = document.data();
        const profile = profiles.get(document.id) ?? {};
        const displayName = [profile.displayName, profile.fullName, profile.name]
          .find((value) => typeof value === "string" && value.trim()) as string | undefined;
        const composedName = [profile.firstName, profile.lastName]
          .filter((value) => typeof value === "string" && value.trim())
          .join(" ");
        return {
          userId: document.id,
          displayName: displayName?.trim() ?? composedName,
          email: typeof profile.email === "string" ? profile.email : "",
          role: String(membership.role ?? "student"),
          status: String(membership.status ?? "active"),
          joinedAt: String(membership.joinedAt ?? ""),
        };
      }),
      hasMore,
      nextCursor,
    };
  }

  static async getOrganizationManagementSnapshot(actor: AuthenticatedActor, organizationId: string) {
    const membership = await assertOrganizationManager(actor, organizationId, ["owner", "admin"]);
    const database = getServerFirestore();
    const organizationRef = database.collection("organizations").doc(organizationId);
    const [organizationSnapshot, invitationsSnapshot, cohortsSnapshot] = await Promise.all([
      organizationRef.get(),
      database.collection("invitations").where("orgId", "==", organizationId).get(),
      organizationRef.collection("cohorts").get(),
    ]);
    if (!organizationSnapshot.exists) throw new Error("Institution not found.");
    const organizationData = organizationSnapshot.data() ?? {};
    const cohorts = await Promise.all(cohortsSnapshot.docs.map(async (cohortDocument) => {
      const cohortMembers = await cohortDocument.ref.collection("members").get();
      const data = cohortDocument.data();
      return {
        id: cohortDocument.id,
        name: String(data.name ?? "Unnamed cohort"),
        description: typeof data.description === "string" ? data.description : "",
        status: data.status === "archived" ? "archived" as const : "active" as const,
        createdAt: String(data.createdAt ?? ""),
        members: cohortMembers.docs.map((memberDocument) => ({
          userId: memberDocument.id,
          joinedAt: String(memberDocument.data().joinedAt ?? ""),
        })),
      };
    }));
    return {
      organization: {
        id: organizationId,
        name: String(organizationData.name ?? organizationId),
        slug: String(organizationData.slug ?? ""),
        status: String(organizationData.status ?? "active"),
      },
      actorRole: membership.data.role,
      invitations: invitationsSnapshot.docs.map((invitationDocument) => {
        const data = invitationDocument.data() as Invitation;
        return {
          id: invitationDocument.id,
          email: data.email,
          role: data.role,
          expiresAt: data.expiresAt,
          expiresAtMillis: data.expiresAtMillis,
          usedAt: data.usedAt,
        };
      }).sort((a, b) => a.expiresAtMillis - b.expiresAtMillis),
      cohorts,
    };
  }


}
