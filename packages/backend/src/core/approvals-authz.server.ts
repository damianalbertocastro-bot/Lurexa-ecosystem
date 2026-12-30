import type {
  TeachAccessApproverTarget,
  TeachSelectableInstitution,
} from "@lurexa/types";
import type { AuthenticatedActor } from "../course-platform.server";
import { getServerFirestore } from "../firebase-admin.server";
import {
  resolveCoreActorAccessContext,
  type AccessContextFirestoreLike,
} from "./access-context.server";

export const PREAPPROVED_TEACH_EMAILS = new Set([
  "teacher1@lurexa.org",
  "teacher2@lurexa.org",
]);

const INACTIVE_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

const NON_INSTITUTIONAL_ORGS = new Set([
  "lurexa-self-paced",
  "individual",
  "org_default",
  "org-lurexa-global",
]);

export interface InstitutionAdminOrgSummary {
  id: string;
  name: string;
  slug: string | null;
  role: "admin" | "owner";
}

export interface AdminPortalAccessContext {
  scope: "super_admin" | "institution_admin" | "denied";
  isSuperAdmin: boolean;
  isPlatformAdmin: boolean;
  canAccessPlatformOps: boolean;
  canAccessApprovals: boolean;
  institutionAdminOrgIds: string[];
  institutionAdminOrgs: InstitutionAdminOrgSummary[];
}

export interface ApprovalsDocSnapshot {
  exists: boolean;
  id: string;
  data(): Record<string, unknown> | undefined;
}

export interface ApprovalsFirestoreLike {
  collection(name: string): {
    doc(id: string): {
      get(): Promise<ApprovalsDocSnapshot>;
      set?(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<unknown>;
      update?(data: Record<string, unknown>): Promise<unknown>;
      collection(sub: string): {
        doc(subId: string): {
          get(): Promise<ApprovalsDocSnapshot>;
        };
        get(): Promise<{ docs: ApprovalsDocSnapshot[] }>;
      };
    };
    get(): Promise<{ docs: ApprovalsDocSnapshot[] }>;
    where?(field: string, op: string, value: unknown): {
      get(): Promise<{ docs: ApprovalsDocSnapshot[] }>;
      limit?(n: number): { get(): Promise<{ docs: ApprovalsDocSnapshot[] }> };
    };
  };
}

function normalizeEmail(email?: string | null): string {
  return (email ?? "").trim().toLowerCase();
}

function normalizeRole(role?: unknown): string {
  return typeof role === "string" ? role.trim().toLowerCase() : "";
}

function normalizeStatus(data: Record<string, unknown> | undefined): string {
  return typeof data?.status === "string" ? data.status.trim().toLowerCase() : "active";
}

function isActiveRecord(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  return !INACTIVE_STATUSES.has(normalizeStatus(data));
}

function isSafeOrgSegment(value: string): boolean {
  const trimmed = value.trim();
  return Boolean(trimmed) && trimmed.length <= 128 && !trimmed.includes("/") && !trimmed.includes("..");
}

export function isPreapprovedSeedTeacherEmail(email?: string | null): boolean {
  return PREAPPROVED_TEACH_EMAILS.has(normalizeEmail(email));
}

const INSTITUTIONAL_PLANS = new Set([
  "business",
  "enterprise",
  "institution",
  "school",
  "campus",
  "district",
]);

export function isVerifiedInstitutionOrg(orgData: Record<string, unknown> | undefined): boolean {
  if (!orgData || !isActiveRecord(orgData)) return false;
  if (orgData.verifiedInstitution === true) return true;
  if (orgData.isInstitution === true) return true;
  if (orgData.type === "institution") return true;
  const contract = orgData.businessContract;
  if (
    typeof contract === "object" &&
    contract !== null &&
    (contract as { model?: unknown }).model === "organization_contract"
  ) {
    return true;
  }
  if (typeof orgData.plan === "string" && INSTITUTIONAL_PLANS.has(orgData.plan.trim().toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * Resolves Admin Portal access strictly from verified Core records and claims.
 * - `super_admin` (verified Firebase claim `super_admin`): full platform ops + all approvals.
 * - Verified platform `admin` claim (never Firestore doc role) -> platform-level approvals only (no platform ops).
 * - Verified active Institution Admin/Owner of a server-verified institution (locked institutional markers):
 *   strictly scoped to `/approvals` for their own institution(s).
 */
export async function resolveAdminPortalAccess(
  actor: AuthenticatedActor,
  databaseOverride?: ApprovalsFirestoreLike,
): Promise<AdminPortalAccessContext> {
  const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
  const coreContext = await resolveCoreActorAccessContext(
    actor,
    database as unknown as AccessContextFirestoreLike,
  );

  const claimRole = normalizeRole(actor.role);
  const isSuperAdmin = coreContext.isPlatformSuperAdmin;
  // Strictly require verified Firebase custom claim for cross-tenant platform admin approvals.
  const hasPlatformAdminClaim = isSuperAdmin || claimRole === "admin";

  const candidateAdminOrgs = coreContext.teacherOrganizations.filter(
    (org) =>
      (org.role === "admin" || org.role === "owner") &&
      isSafeOrgSegment(org.organizationId) &&
      !NON_INSTITUTIONAL_ORGS.has(org.organizationId),
  );

  const institutionAdminOrgs: InstitutionAdminOrgSummary[] = [];

  for (const orgMembership of candidateAdminOrgs) {
    const orgSnap = await database.collection("organizations").doc(orgMembership.organizationId).get();
    if (!orgSnap.exists) continue;
    const orgData = orgSnap.data();
    // Only organizations explicitly marked verifiedInstitution by platform governance qualify.
    if (!isVerifiedInstitutionOrg(orgData)) continue;

    institutionAdminOrgs.push({
      id: orgMembership.organizationId,
      name:
        typeof orgData?.name === "string" && orgData.name.trim()
          ? orgData.name.trim()
          : orgMembership.organizationId,
      slug: typeof orgData?.slug === "string" && orgData.slug.trim() ? orgData.slug.trim() : null,
      role: orgMembership.role === "admin" ? "admin" : "owner",
    });
  }

  const institutionAdminOrgIds = institutionAdminOrgs.map((org) => org.id);
  const scope: AdminPortalAccessContext["scope"] = isSuperAdmin
    ? "super_admin"
    : institutionAdminOrgs.length > 0
      ? "institution_admin"
      : "denied";

  return {
    scope,
    isSuperAdmin,
    isPlatformAdmin: hasPlatformAdminClaim,
    canAccessPlatformOps: isSuperAdmin,
    canAccessApprovals: isSuperAdmin || hasPlatformAdminClaim || institutionAdminOrgs.length > 0,
    institutionAdminOrgIds,
    institutionAdminOrgs,
  };
}

async function resolveVerifiedOrgForApplicant(
  database: ApprovalsFirestoreLike,
  userId: string,
  rawIdOrCode: string,
): Promise<{ orgSnap: ApprovalsDocSnapshot; verifiedByMembership: boolean } | null> {
  const cleaned = rawIdOrCode.trim();
  if (!cleaned || !isSafeOrgSegment(cleaned)) return null;

  // 1. Direct lookup is allowed only if the user is an active member of that verified institution.
  const direct = await database.collection("organizations").doc(cleaned).get();
  if (direct.exists && !NON_INSTITUTIONAL_ORGS.has(direct.id) && isVerifiedInstitutionOrg(direct.data())) {
    const memberSnap = await database
      .collection("organizations")
      .doc(direct.id)
      .collection("members")
      .doc(userId)
      .get();
    if (memberSnap.exists && isActiveRecord(memberSnap.data())) {
      return { orgSnap: direct, verifiedByMembership: true };
    }
  }

  // 2. Non-members may resolve only via an explicit institution invite/join code (never by org name/slug enumeration).
  const normalized = cleaned.toLowerCase();
  const allOrgs = await database.collection("organizations").get();
  const matched = allOrgs.docs.find((doc) => {
    if (NON_INSTITUTIONAL_ORGS.has(doc.id)) return false;
    const data = doc.data();
    if (!isVerifiedInstitutionOrg(data)) return false;
    const inviteCode = typeof data?.institutionCode === "string" ? data.institutionCode.trim().toLowerCase() : "";
    const joinCode = typeof data?.code === "string" ? data.code.trim().toLowerCase() : "";
    return (inviteCode.length >= 4 && inviteCode === normalized) || (joinCode.length >= 4 && joinCode === normalized);
  });
  return matched ? { orgSnap: matched, verifiedByMembership: false } : null;
}

/**
 * Resolves the authoritative distinct approver (Institution Admin or Lurexa Super Admin)
 * for a Teach access request or Learn course approval. Never routes a user to self-approve
 * and never exposes raw admin email addresses to applicants.
 */
export async function resolveAssignedApproverForUser(
  userId: string,
  requestedOrgIdOrCode?: string | null,
  databaseOverride?: ApprovalsFirestoreLike,
): Promise<TeachAccessApproverTarget> {
  const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
  const superAdminFallback: TeachAccessApproverTarget = {
    approverType: "super_admin",
    organizationId: null,
    organizationName: null,
    approverDisplayLabel: "Lurexa Super Admin",
    approverEmails: [],
  };

  let targetOrgSnap: ApprovalsDocSnapshot | null = null;

  if (requestedOrgIdOrCode && requestedOrgIdOrCode.trim()) {
    const explicit = await resolveVerifiedOrgForApplicant(database, userId, requestedOrgIdOrCode);
    if (explicit) {
      targetOrgSnap = explicit.orgSnap;
    }
  }

  if (!targetOrgSnap) {
    const membershipsSnap = await database
      .collection("user-memberships")
      .doc(userId)
      .collection("organizations")
      .get();

    let fallbackMemberOrg: ApprovalsDocSnapshot | null = null;
    for (const memDoc of membershipsSnap.docs) {
      if (!isSafeOrgSegment(memDoc.id) || NON_INSTITUTIONAL_ORGS.has(memDoc.id)) continue;
      if (!isActiveRecord(memDoc.data())) continue;
      const memberSnap = await database
        .collection("organizations")
        .doc(memDoc.id)
        .collection("members")
        .doc(userId)
        .get();
      if (!memberSnap.exists || !isActiveRecord(memberSnap.data())) continue;
      const orgSnap = await database.collection("organizations").doc(memDoc.id).get();
      if (!orgSnap.exists || !isVerifiedInstitutionOrg(orgSnap.data())) continue;

      const orgMembersSnap = await database
        .collection("organizations")
        .doc(orgSnap.id)
        .collection("members")
        .get();
      const hasDistinctAdmin = orgMembersSnap.docs.some((doc) => {
        if (doc.id === userId) return false;
        const data = doc.data();
        if (!isActiveRecord(data)) return false;
        const role = normalizeRole(data?.role);
        return role === "admin" || role === "owner";
      });
      if (hasDistinctAdmin) {
        targetOrgSnap = orgSnap;
        break;
      }
      if (!fallbackMemberOrg) fallbackMemberOrg = orgSnap;
    }
    if (!targetOrgSnap && fallbackMemberOrg) {
      targetOrgSnap = fallbackMemberOrg;
    }
  }

  if (!targetOrgSnap) {
    return superAdminFallback;
  }

  const orgData = targetOrgSnap.data();
  const orgName =
    typeof orgData?.name === "string" && orgData.name.trim()
      ? orgData.name.trim()
      : targetOrgSnap.id;

  const membersSnap = await database
    .collection("organizations")
    .doc(targetOrgSnap.id)
    .collection("members")
    .get();

  const distinctAdmins = membersSnap.docs.filter((doc) => {
    if (doc.id === userId) return false;
    const data = doc.data();
    if (!isActiveRecord(data)) return false;
    const role = normalizeRole(data?.role);
    return role === "admin" || role === "owner";
  });

  if (distinctAdmins.length === 0) {
    return {
      approverType: "super_admin",
      organizationId: targetOrgSnap.id,
      organizationName: orgName,
      approverDisplayLabel: `Lurexa Super Admin (${orgName})`,
      approverEmails: [],
    };
  }

  // Return role/institution label without leaking personal admin email addresses.
  return {
    approverType: "institution_admin",
    organizationId: targetOrgSnap.id,
    organizationName: orgName,
    approverDisplayLabel: `${orgName} Institution Admin`,
    approverEmails: [],
  };
}

/**
 * Lists active verified institutions the applicant belongs to (plus verified public directory institutions)
 * without exposing private tenant names or admin PII.
 */
export async function listSelectableInstitutionsForApplicant(
  userId: string,
  databaseOverride?: ApprovalsFirestoreLike,
): Promise<TeachSelectableInstitution[]> {
  const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
  const [orgsSnap, membershipsSnap] = await Promise.all([
    database.collection("organizations").get(),
    database.collection("user-memberships").doc(userId).collection("organizations").get(),
  ]);

  const userOrgSet = new Set(
    membershipsSnap.docs.filter((d) => isActiveRecord(d.data())).map((d) => d.id),
  );

  const selectable: TeachSelectableInstitution[] = [];
  for (const orgDoc of orgsSnap.docs.slice(0, 50)) {
    if (NON_INSTITUTIONAL_ORGS.has(orgDoc.id)) continue;
    const orgData = orgDoc.data();
    if (!isVerifiedInstitutionOrg(orgData)) continue;

    const isUserMember = userOrgSet.has(orgDoc.id);
    if (!isUserMember && orgData?.isPublicDirectory !== true) continue;

    const membersSnap = await database
      .collection("organizations")
      .doc(orgDoc.id)
      .collection("members")
      .get();

    const distinctAdminCount = membersSnap.docs.filter((memberDoc) => {
      if (memberDoc.id === userId) return false;
      const data = memberDoc.data();
      if (!isActiveRecord(data)) return false;
      const role = normalizeRole(data?.role);
      return role === "admin" || role === "owner";
    }).length;

    if (distinctAdminCount === 0 && !isUserMember) continue;

    const orgName =
      typeof orgData?.name === "string" && orgData.name.trim()
        ? orgData.name.trim()
        : orgDoc.id;
    const slug =
      typeof orgData?.slug === "string" && orgData.slug.trim()
        ? orgData.slug.trim()
        : orgDoc.id;

    selectable.push({
      id: orgDoc.id,
      name: orgName,
      slug,
      isUserMember,
      approverPreview:
        distinctAdminCount > 0
          ? `${orgName} Institution Admin`
          : "Lurexa Super Admin",
    });
  }

  return selectable.sort((a, b) => Number(b.isUserMember) - Number(a.isUserMember) || a.name.localeCompare(b.name));
}
