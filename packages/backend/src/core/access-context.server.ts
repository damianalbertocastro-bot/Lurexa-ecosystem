import type {
  CoreActorAccessContextV1,
  CoreActorOrganizationRoleV1,
  CorePlatformRole,
} from "@lurexa/types";
import type { AuthenticatedActor } from "../course-platform.server";
import { getServerFirestore } from "../firebase-admin.server";

export interface AccessContextDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface AccessContextFirestoreLike {
  collection(name: string): {
    doc(id: string): {
      get(): Promise<AccessContextDocSnapshot>;
      collection(sub: string): {
        doc(subId: string): {
          get(): Promise<AccessContextDocSnapshot>;
        };
        get(): Promise<{
          docs: Array<{ id: string; data(): Record<string, unknown> }>;
        }>;
      };
    };
  };
}

const INACTIVE_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
  "deleted",
]);

const PLATFORM_ROLES = new Set<CorePlatformRole>([
  "super_admin",
  "admin",
  "teacher",
  "educator",
  "author",
  "curriculum_author",
  "reviewer",
  "assessor",
  "student",
]);

const TEACHER_ORG_ROLES = new Set(["owner", "admin", "teacher", "educator"]);
const INSIGHT_ORG_ROLES = new Set([
  "owner",
  "admin",
  "teacher",
  "educator",
  "director",
  "analyst",
  "insight_viewer",
]);
const PLATFORM_AUTHOR_ROLES = new Set(["super_admin", "admin", "author", "curriculum_author"]);
const ALLOWED_AUTHOR_ROLES = new Set([
  "super_admin",
  "admin",
  "author",
  "curriculum_author",
  "owner",
  "teacher",
  "educator",
]);

const NON_INSTITUTIONAL_ORGS = new Set(["lurexa-self-paced", "individual", "org_default"]);

function isSafeOrgId(value: string): boolean {
  const trimmed = value.trim();
  return Boolean(trimmed) && !trimmed.includes("/") && !trimmed.includes("..");
}

function normalizeStatus(data: Record<string, unknown> | undefined): string {
  return typeof data?.status === "string" ? data.status.trim().toLowerCase() : "active";
}

function isRecordActive(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  return !INACTIVE_STATUSES.has(normalizeStatus(data));
}

function normalizeRole(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function pickPlatformRole(claimRole: string, userDocRole: string): CorePlatformRole {
  const precedence: CorePlatformRole[] = [
    "super_admin",
    "admin",
    "author",
    "curriculum_author",
    "teacher",
    "educator",
    "reviewer",
    "assessor",
    "student",
  ];
  for (const candidate of precedence) {
    if (claimRole === candidate || userDocRole === candidate) {
      return candidate;
    }
  }
  if (PLATFORM_ROLES.has(claimRole as CorePlatformRole)) return claimRole as CorePlatformRole;
  if (PLATFORM_ROLES.has(userDocRole as CorePlatformRole)) return userDocRole as CorePlatformRole;
  return "student";
}

/**
 * Layer 1 Core workspace & role access resolver.
 * Cross-verifies every organization membership against authoritative
 * `organizations/{orgId}/members/{uid}` (never trusting uncorroborated `user-memberships`).
 */
export async function resolveCoreActorAccessContext(
  actor: AuthenticatedActor,
  databaseOverride?: AccessContextFirestoreLike,
): Promise<CoreActorAccessContextV1> {
  const database = (databaseOverride ?? getServerFirestore()) as unknown as AccessContextFirestoreLike;
  const claimRole = normalizeRole(actor.role);

  const [userSnap, membershipsSnap] = await Promise.all([
    database.collection("users").doc(actor.uid).get(),
    database.collection("user-memberships").doc(actor.uid).collection("organizations").get(),
  ]);

  const userData = userSnap.exists ? userSnap.data() : undefined;
  // An authenticated Firebase identity without a Core user profile is not yet an active platform account.
  const userInactive = !userSnap.exists || INACTIVE_STATUSES.has(normalizeStatus(userData));
  const userDocRole = normalizeRole(userData?.role);
  // A Firestore profile is never an authority for the platform super-admin role.
  const trustedClaimRole = userInactive ? "" : claimRole;
  const trustedUserDocRole = userDocRole === "super_admin" ? "" : userDocRole;
  const platformRole = pickPlatformRole(trustedClaimRole, userInactive ? "" : trustedUserDocRole);

  // Strictly require an active account and verified Firebase custom claim for platform super_admin.
  const isPlatformSuperAdmin = !userInactive && claimRole === "super_admin";
  const isPlatformAdmin = !userInactive && (
    isPlatformSuperAdmin || claimRole === "admin" || userDocRole === "admin"
  );

  const isTeachReviewer = !userInactive && (
    isPlatformAdmin || claimRole === "reviewer" || actor.teachReviewer === true
  );
  const isTeachAssessor = !userInactive && (
    isPlatformAdmin || claimRole === "assessor" || actor.teachAssessor === true
  );

  const candidateOrgIds = new Set<string>();
  for (const doc of membershipsSnap.docs) {
    if (isSafeOrgId(doc.id)) candidateOrgIds.add(doc.id.trim());
  }
  const userOrgId = typeof userData?.organizationId === "string" ? userData.organizationId.trim() : "";
  if (userOrgId && isSafeOrgId(userOrgId) && !NON_INSTITUTIONAL_ORGS.has(userOrgId)) {
    candidateOrgIds.add(userOrgId);
  }

  const teacherOrganizations: Array<{ organizationId: string; role: "owner" | "admin" | "teacher" | "educator" }> = [];
  const studentOrganizations: Array<{ organizationId: string }> = [];
  const insightOrganizations: CoreActorOrganizationRoleV1[] = [];

  if (!userInactive && candidateOrgIds.size > 0) {
    const memberResults = await Promise.all(
      Array.from(candidateOrgIds).map(async (orgId) => {
        const [organizationSnap, memberSnap] = await Promise.all([
          database.collection("organizations").doc(orgId).get(),
          database
            .collection("organizations")
            .doc(orgId)
            .collection("members")
            .doc(actor.uid)
            .get(),
        ]);
        return { orgId, organizationSnap, memberSnap };
      }),
    );

    for (const { orgId, organizationSnap, memberSnap } of memberResults) {
      if (!organizationSnap.exists || !isRecordActive(organizationSnap.data()) || !memberSnap.exists) continue;
      const organizationData = organizationSnap.data();
      const memberData = memberSnap.data();
      if (!isRecordActive(memberData)) continue;
      const memberRole = normalizeRole(memberData?.role);
      if (!memberRole) continue;

      const canonicalOwnerId = typeof organizationData?.ownerId === "string" ? organizationData.ownerId : "";
      if ((memberRole === "owner" && canonicalOwnerId !== actor.uid)
        || (canonicalOwnerId === actor.uid && memberRole !== "owner")) {
        continue;
      }

      if (TEACHER_ORG_ROLES.has(memberRole)) {
        teacherOrganizations.push({
          organizationId: orgId,
          role: memberRole as "owner" | "admin" | "teacher" | "educator",
        });
      }
      if (memberRole === "student") {
        studentOrganizations.push({ organizationId: orgId });
      }
      if (INSIGHT_ORG_ROLES.has(memberRole)) {
        insightOrganizations.push({
          organizationId: orgId,
          role: memberRole as CoreActorOrganizationRoleV1["role"],
        });
      }
    }
  }

  const hasUserTeacherFlag =
    !userInactive && (userData?.isTeacher === true || userData?.isEducator === true);

  const canAccessLearnTeacherWorkspace =
    !userInactive && (
      teacherOrganizations.length > 0
      || isPlatformAdmin
      || platformRole === "teacher"
      || platformRole === "educator"
      || hasUserTeacherFlag
    );

  const needsTeacherOrganizationBootstrap =
    canAccessLearnTeacherWorkspace
    && teacherOrganizations.length === 0
    && !isPlatformAdmin;

  const isPlatformStudioAuthor = !userInactive && (
    isPlatformSuperAdmin
    || PLATFORM_AUTHOR_ROLES.has(claimRole)
    || (userDocRole !== "super_admin" && PLATFORM_AUTHOR_ROLES.has(userDocRole))
  );

  const canAuthorStudio =
    !userInactive && (
      isPlatformStudioAuthor
      || teacherOrganizations.length > 0
      || ALLOWED_AUTHOR_ROLES.has(platformRole)
      || hasUserTeacherFlag
    );

  const canViewInsight =
    isPlatformSuperAdmin
    || isPlatformAdmin
    || (!userInactive && insightOrganizations.length > 0);

  const primaryOrganizationId = !userInactive
    ? (
      teacherOrganizations[0]?.organizationId
      ?? insightOrganizations[0]?.organizationId
      ?? studentOrganizations[0]?.organizationId
      ?? (userOrgId && !NON_INSTITUTIONAL_ORGS.has(userOrgId) ? userOrgId : null)
    )
    : null;

  return {
    contractVersion: "1",
    uid: actor.uid,
    email: actor.email ?? null,
    platformRole,
    isPlatformSuperAdmin,
    isPlatformAdmin,
    isTeachReviewer,
    isTeachAssessor,
    teacherOrganizations,
    studentOrganizations,
    insightOrganizations,
    primaryOrganizationId,
    canAccessLearnTeacherWorkspace,
    needsTeacherOrganizationBootstrap,
    canAuthorStudio,
    isPlatformStudioAuthor,
    canViewInsight,
    primaryLearnRoute: canAccessLearnTeacherWorkspace ? "/teacher/dashboard" : "/dashboard",
  };
}
