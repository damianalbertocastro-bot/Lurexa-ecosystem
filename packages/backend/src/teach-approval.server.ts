import { FieldValue } from "firebase-admin/firestore";
import type {
  EducatorApprovalStatus,
  EducatorProfile,
  TeachAccessApproverTarget,
  TeachAccessRequestMetadata,
  TeachEntryPathway,
  TeachSelectableInstitution,
} from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { getServerFirestore } from "./firebase-admin.server";
import {
  isPreapprovedSeedTeacherEmail,
  listSelectableInstitutionsForApplicant,
  resolveAdminPortalAccess,
  resolveAssignedApproverForUser,
  type ApprovalsFirestoreLike,
} from "./core/approvals-authz.server";
import { evaluateTeachActorCapabilities } from "./core/teach-authz.server";

export interface TeachAccessRequestInput {
  displayName?: string;
  applicantType?: "learn_teacher" | "learn_student" | "institutional_educator";
  organizationId?: string | null;
  institutionCode?: string | null;
  teachingContext: string;
  classesSummary?: string;
  motivation: string;
}

export interface TeachAccessStatusPayload {
  profile: EducatorProfile;
  canAccessTeach: boolean;
  entryPathway: TeachEntryPathway;
  requiresApprovalForm: boolean;
  requiresPlacementExam: boolean;
  isApprover: boolean;
  canReviewEvidence: boolean;
  canAssessEducators: boolean;
  approverPreview: TeachAccessApproverTarget | null;
  selectableInstitutions: TeachSelectableInstitution[];
}

const INACTIVE_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

function normalizeStatus(data: Record<string, unknown> | undefined): string {
  return typeof data?.status === "string" ? data.status.trim().toLowerCase() : "active";
}

function isActiveRecord(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  return !INACTIVE_STATUSES.has(normalizeStatus(data));
}

function isSafeSegment(value: string): boolean {
  const trimmed = value.trim();
  return Boolean(trimmed) && !trimmed.includes("/") && !trimmed.includes("..");
}

function isPlatformAdminRole(role?: string | null): boolean {
  const normalized = typeof role === "string" ? role.trim().toLowerCase() : "";
  return normalized === "super_admin" || normalized === "admin" || normalized === "superuser";
}

export class TeachApprovalService {
  /**
   * Pure claim-based check for platform-wide Teach approvers.
   * Institutional admin scoping is evaluated via `resolveAdminPortalAccess`.
   */
  public static async isAuthorizedApprover(actor: AuthenticatedActor): Promise<boolean> {
    const role = typeof actor.role === "string" ? actor.role.trim().toLowerCase() : "";
    return role === "super_admin" || role === "admin" || role === "superuser";
  }

  /**
   * Classifies which Teach entry pathway governs the signed-in user:
   * 1. Platform admin/super_admin -> `platform_admin` (exempt)
   * 2. Pre-approved seed teachers (`teacher1@lurexa.org`, `teacher2@lurexa.org`) -> `preapproved_teacher` (exempt)
   * 3. Any existing Learn user (student, learner, teacher, educator, active Learn membership, or enrollment) -> `learn_approval_required`
   * 4. External Teach-only new user -> `teach_only_placement` (B1+ 5-skill placement exam; no admin approval required)
   */
  public static async classifyTeachEntryPathway(
    actor: Pick<AuthenticatedActor, "uid" | "email" | "role">,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<TeachEntryPathway> {
    if (isPlatformAdminRole(actor.role)) {
      return "platform_admin";
    }
    if (isPreapprovedSeedTeacherEmail(actor.email)) {
      return "preapproved_teacher";
    }

    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const userSnap = await database.collection("users").doc(actor.uid).get();
    const userData = userSnap.exists ? userSnap.data() : undefined;
    const userRole = typeof userData?.role === "string" ? userData.role.trim().toLowerCase() : "";

    if (isPlatformAdminRole(userRole)) {
      return "platform_admin";
    }

    const hasLearnUserRecord =
      userSnap.exists &&
      (userRole === "student" ||
        userRole === "learner" ||
        userRole === "teacher" ||
        userRole === "educator" ||
        userData?.isTeacher === true ||
        userData?.isEducator === true ||
        (typeof userData?.organizationId === "string" && userData.organizationId.trim().length > 0));

    if (hasLearnUserRecord) {
      return "learn_approval_required";
    }

    const membershipsSnap = await database
      .collection("user-memberships")
      .doc(actor.uid)
      .collection("organizations")
      .get();
    for (const memDoc of membershipsSnap.docs) {
      if (!isSafeSegment(memDoc.id) || !isActiveRecord(memDoc.data())) continue;
      const memberSnap = await database
        .collection("organizations")
        .doc(memDoc.id)
        .collection("members")
        .doc(actor.uid)
        .get();
      if (memberSnap.exists && isActiveRecord(memberSnap.data())) {
        return "learn_approval_required";
      }
    }

    const enrollmentsCol = database.collection("enrollments");
    if (enrollmentsCol.where) {
      const query = enrollmentsCol.where("userId", "==", actor.uid);
      const enrollmentSnap = query.limit ? await query.limit(1).get() : await query.get();
      if (enrollmentSnap.docs.length > 0) {
        return "learn_approval_required";
      }
    }

    return "teach_only_placement";
  }

  /**
   * Returns the educator profile and entry-gate instructions without auto-submitting
   * a pending approval request before the user completes the submission form.
   */
  public static async getEducatorAccessStatus(
    actor: AuthenticatedActor,
    requestedOrgIdOrCode?: string | null,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<TeachAccessStatusPayload> {
    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const capabilities = evaluateTeachActorCapabilities(actor);
    const adminAccess = await resolveAdminPortalAccess(actor, database).catch(() => null);
    const isAnyApprover = Boolean(capabilities.isApprover || adminAccess?.canAccessApprovals);
    const timestamp = new Date().toISOString();

    try {
      const entryPathway = await this.classifyTeachEntryPathway(actor, database);
      const profileRef = database.collection("educatorProfiles").doc(actor.uid);
      const snap = await profileRef.get();
      const existingData = snap.exists ? (snap.data() as Partial<EducatorProfile>) : null;
      const baseDisplayName =
        existingData?.displayName?.trim() || actor.email?.split("@")[0] || "Educator";

      // 1. Platform admin or pre-approved seed teacher -> auto-approved (distinct approvedBy, never "system_auto")
      if (entryPathway === "platform_admin" || entryPathway === "preapproved_teacher") {
        const approverTag = entryPathway === "platform_admin" ? "platform_admin" : "preapproved_seed_teacher";
        const profile: EducatorProfile = {
          interests: [],
          goals: [],
          competencies: [],
          createdAt: existingData?.createdAt ?? timestamp,
          ...(existingData ?? {}),
          userId: actor.uid,
          displayName: baseDisplayName,
          email: actor.email ?? existingData?.email ?? null,
          entryPathway,
          status: "approved",
          approvedBy: existingData?.approvedBy && existingData.approvedBy !== "system_auto"
            ? existingData.approvedBy
            : approverTag,
          approvedAt: existingData?.approvedAt ?? timestamp,
          updatedAt: timestamp,
        };
        if (profileRef.set && (!snap.exists || existingData?.status !== "approved" || existingData?.approvedBy === "system_auto")) {
          await profileRef.set(profile as unknown as Record<string, unknown>, { merge: true });
        }
        return {
          profile,
          canAccessTeach: true,
          entryPathway,
          requiresApprovalForm: false,
          requiresPlacementExam: false,
          isApprover: isAnyApprover,
          canReviewEvidence: capabilities.canReviewEvidence,
          canAssessEducators: capabilities.canAssessEducators,
          approverPreview: null,
          selectableInstitutions: [],
        };
      }

      // 2. External Teach-only new user -> B1+ multi-skill placement exam (no admin approval required)
      if (entryPathway === "teach_only_placement") {
        const adminOrPlacementApproved =
          existingData?.status === "approved" && existingData?.approvedBy !== "system_auto";
        const passedPlacement = existingData?.entryPlacement?.meetsB1Requirement === true;
        const canEnter = adminOrPlacementApproved || passedPlacement;

        const profile: EducatorProfile = {
          interests: [],
          goals: [],
          competencies: [],
          createdAt: existingData?.createdAt ?? timestamp,
          ...(existingData ?? {}),
          userId: actor.uid,
          displayName: baseDisplayName,
          email: actor.email ?? existingData?.email ?? null,
          entryPathway,
          status: canEnter ? "approved" : "placement_required",
          ...(canEnter
            ? {
                approvedBy: adminOrPlacementApproved ? existingData?.approvedBy : "placement_b1_gate",
                approvedAt: existingData?.approvedAt ?? existingData?.entryPlacement?.evaluatedAt ?? timestamp,
              }
            : {}),
          updatedAt: existingData?.updatedAt ?? timestamp,
        };

        return {
          profile,
          canAccessTeach: canEnter,
          entryPathway,
          requiresApprovalForm: false,
          requiresPlacementExam: !canEnter,
          isApprover: isAnyApprover,
          canReviewEvidence: capabilities.canReviewEvidence,
          canAssessEducators: capabilities.canAssessEducators,
          approverPreview: null,
          selectableInstitutions: [],
        };
      }

      // 3. Existing Learn student or Learn teacher (except pre-approved seeds) -> Approval form required
      // Strictly reject placement_b1_gate and system_auto on Learn accounts.
      const adminApproved =
        existingData?.status === "approved" &&
        existingData?.approvedBy !== "system_auto" &&
        existingData?.approvedBy !== "placement_b1_gate";

      if (adminApproved) {
        const profile: EducatorProfile = {
          interests: [],
          goals: [],
          competencies: [],
          createdAt: existingData?.createdAt ?? timestamp,
          ...(existingData ?? {}),
          userId: actor.uid,
          displayName: baseDisplayName,
          email: actor.email ?? existingData?.email ?? null,
          entryPathway,
          status: "approved",
          updatedAt: existingData?.updatedAt ?? timestamp,
        };
        return {
          profile,
          canAccessTeach: true,
          entryPathway,
          requiresApprovalForm: false,
          requiresPlacementExam: false,
          isApprover: isAnyApprover,
          canReviewEvidence: capabilities.canReviewEvidence,
          canAssessEducators: capabilities.canAssessEducators,
          approverPreview: null,
          selectableInstitutions: [],
        };
      }

      const [approverPreview, selectableInstitutions] = await Promise.all([
        resolveAssignedApproverForUser(actor.uid, requestedOrgIdOrCode, database),
        listSelectableInstitutionsForApplicant(actor.uid, database),
      ]);

      const isExplicitlySubmitted =
        existingData?.status === "pending_approval" &&
        (existingData?.requestSubmitted === true || Boolean(existingData?.accessRequest?.submittedAt));
      const isRejected = existingData?.status === "rejected";

      const resolvedStatus: EducatorApprovalStatus = isRejected
        ? "rejected"
        : isExplicitlySubmitted
          ? "pending_approval"
          : "not_requested";

      const profile: EducatorProfile = {
        interests: [],
        goals: [],
        competencies: [],
        createdAt: existingData?.createdAt ?? timestamp,
        ...(existingData ?? {}),
        userId: actor.uid,
        displayName: baseDisplayName,
        email: actor.email ?? existingData?.email ?? null,
        entryPathway,
        status: resolvedStatus,
        requestSubmitted: isExplicitlySubmitted,
        updatedAt: existingData?.updatedAt ?? timestamp,
      };

      return {
        profile,
        canAccessTeach: false,
        entryPathway,
        requiresApprovalForm: resolvedStatus === "not_requested" || resolvedStatus === "rejected",
        requiresPlacementExam: false,
        isApprover: isAnyApprover,
        canReviewEvidence: capabilities.canReviewEvidence,
        canAssessEducators: capabilities.canAssessEducators,
        approverPreview,
        selectableInstitutions,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (process.env.NODE_ENV !== "production" && (msg.includes("credentials") || msg.includes("default credentials"))) {
        return {
          profile: {
            userId: actor.uid,
            displayName: actor.email?.split("@")[0] || "Educator",
            email: actor.email ?? null,
            status: "approved",
            entryPathway: "preapproved_teacher",
            interests: [],
            goals: [],
            competencies: [],
            createdAt: timestamp,
            updatedAt: timestamp,
          },
          canAccessTeach: true,
          entryPathway: "preapproved_teacher",
          requiresApprovalForm: false,
          requiresPlacementExam: false,
          isApprover: isAnyApprover,
          canReviewEvidence: capabilities.canReviewEvidence,
          canAssessEducators: capabilities.canAssessEducators,
          approverPreview: null,
          selectableInstitutions: [],
        };
      }

      // Fail closed in production on approval lookup errors
      return {
        profile: {
          userId: actor.uid,
          displayName: actor.email?.split("@")[0] || "Educator",
          email: actor.email ?? null,
          status: "pending_approval",
          entryPathway: "learn_approval_required",
          interests: [],
          goals: [],
          competencies: [],
          createdAt: timestamp,
          updatedAt: timestamp,
        },
        canAccessTeach: false,
        entryPathway: "learn_approval_required",
        requiresApprovalForm: false,
        requiresPlacementExam: false,
        isApprover: isAnyApprover,
        canReviewEvidence: capabilities.canReviewEvidence,
        canAssessEducators: capabilities.canAssessEducators,
        approverPreview: null,
        selectableInstitutions: [],
      };
    }
  }

  /**
   * Backward-compatible wrapper preserving the existing method signature.
   */
  public static async getOrRequestEducatorProfile(
    userId: string,
    displayName: string,
    email?: string | null,
    actorRole?: string | null,
  ): Promise<EducatorProfile> {
    const result = await this.getEducatorAccessStatus({
      uid: userId,
      email: email ?? null,
      role: actorRole ?? null,
    } as AuthenticatedActor);
    return {
      ...result.profile,
      displayName: result.profile.displayName || displayName || email?.split("@")[0] || "Educator",
    };
  }

  /**
   * Persists an explicit Educator Access Request routed to the assigned
   * Institution Admin (or Lurexa Super Admin for independent applicants).
   */
  public static async submitAccessRequest(
    actor: AuthenticatedActor,
    input: TeachAccessRequestInput,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<{ profile: EducatorProfile; approverTarget: TeachAccessApproverTarget }> {
    const teachingContext = (input.teachingContext ?? "").trim();
    const motivation = (input.motivation ?? "").trim();
    const allowedApplicantTypes = new Set(["learn_teacher", "learn_student", "institutional_educator"]);
    const applicantType = allowedApplicantTypes.has(input.applicantType ?? "")
      ? input.applicantType!
      : "learn_teacher";

    if (teachingContext.length < 10) {
      throw new Error("Please describe your current teaching role or classroom context (at least 10 characters).");
    }
    if (motivation.length < 15) {
      throw new Error("Please explain why you are requesting access to Lurexa Teach (at least 15 characters).");
    }

    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const approverTarget = await resolveAssignedApproverForUser(
      actor.uid,
      input.organizationId || input.institutionCode,
      database,
    );

    const now = new Date().toISOString();
    const profileRef = database.collection("educatorProfiles").doc(actor.uid);
    const existingSnap = await profileRef.get();
    const existingData = existingSnap.exists ? (existingSnap.data() as Partial<EducatorProfile>) : null;

    if (
      existingData?.status === "approved" &&
      existingData.approvedBy !== "system_auto" &&
      existingData.approvedBy !== "placement_b1_gate"
    ) {
      return {
        profile: { ...(existingData as EducatorProfile), userId: actor.uid },
        approverTarget,
      };
    }

    const displayName = (
      input.displayName?.trim() ||
      existingData?.displayName?.trim() ||
      actor.email?.split("@")[0] ||
      "Educator"
    ).slice(0, 120);

    const accessRequest: TeachAccessRequestMetadata = {
      submittedAt: now,
      applicantType,
      targetApproverType: approverTarget.approverType,
      targetOrganizationId: approverTarget.organizationId,
      targetOrganizationName: approverTarget.organizationName,
      targetApproverLabel: approverTarget.approverDisplayLabel,
      ...(input.institutionCode?.trim() ? { institutionCode: input.institutionCode.trim().slice(0, 80) } : {}),
      teachingContext: teachingContext.slice(0, 600),
      ...(input.classesSummary?.trim() ? { classesSummary: input.classesSummary.trim().slice(0, 400) } : {}),
      motivation: motivation.slice(0, 1200),
    };

    const profile: EducatorProfile = {
      interests: [],
      goals: [],
      competencies: [],
      createdAt: existingData?.createdAt ?? now,
      ...(existingData ?? {}),
      userId: actor.uid,
      displayName,
      email: actor.email ?? existingData?.email ?? null,
      entryPathway: "learn_approval_required",
      status: "pending_approval",
      requestSubmitted: true,
      accessRequest,
      updatedAt: now,
    };

    const writePayload: Record<string, unknown> = {
      ...profile,
      rejectionReason: databaseOverride ? undefined : FieldValue.delete(),
    };
    if (databaseOverride) {
      delete writePayload.rejectionReason;
    }

    if (profileRef.set) {
      await profileRef.set(writePayload, { merge: true });
    }

    return { profile, approverTarget };
  }

  /**
   * Approves an educator access request. Allowed for Super Admins globally,
   * or Institution Admins strictly for pending requests targeting their own institution.
   * Self-approval is always forbidden.
   */
  public static async approveEducator(
    approver: AuthenticatedActor,
    targetUserId: string,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<void> {
    if (!isSafeSegment(targetUserId) || targetUserId.length > 128) {
      throw new Error("Invalid targetUserId.");
    }
    if (targetUserId === approver.uid) {
      throw new Error("Self-approval is not permitted. Another administrator must review your request.");
    }

    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const access = await resolveAdminPortalAccess(approver, database);
    if (!access.canAccessApprovals) {
      throw new Error("Only superusers, platform admins, or campus admins can approve educator access.");
    }

    const profileRef = database.collection("educatorProfiles").doc(targetUserId);
    const snap = await profileRef.get();
    if (!snap.exists) {
      throw new Error("Educator access request not found.");
    }
    const targetData = snap.data() as Partial<EducatorProfile>;
    if (targetData.status !== "pending_approval") {
      throw new Error("Only pending educator access requests can be approved.");
    }

    if (!access.isSuperAdmin && !access.isPlatformAdmin) {
      const targetOrgId = targetData?.accessRequest?.targetOrganizationId ?? null;
      if (!targetOrgId || !access.institutionAdminOrgIds.includes(targetOrgId)) {
        throw new Error("Forbidden: you can only approve educator requests assigned to your institution.");
      }
    }

    const timestamp = new Date().toISOString();
    if (profileRef.set) {
      await profileRef.set(
        {
          status: "approved" as EducatorApprovalStatus,
          approvedBy: approver.uid,
          approvedAt: timestamp,
          updatedAt: timestamp,
        },
        { merge: true },
      );
    }
  }

  /**
   * Rejects a pending educator access request. Scoped identically to `approveEducator`.
   */
  public static async rejectEducator(
    approver: AuthenticatedActor,
    targetUserId: string,
    reason?: string,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<void> {
    if (!isSafeSegment(targetUserId) || targetUserId.length > 128) {
      throw new Error("Invalid targetUserId.");
    }
    if (targetUserId === approver.uid) {
      throw new Error("Self-approval is not permitted. Another administrator must review your request.");
    }

    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const access = await resolveAdminPortalAccess(approver, database);
    if (!access.canAccessApprovals) {
      throw new Error("Only superusers, platform admins, or campus admins can reject educator access.");
    }

    const profileRef = database.collection("educatorProfiles").doc(targetUserId);
    const snap = await profileRef.get();
    if (!snap.exists) {
      throw new Error("Educator access request not found.");
    }
    const targetData = snap.data() as Partial<EducatorProfile>;
    if (targetData.status !== "pending_approval") {
      throw new Error("Only pending educator access requests can be rejected.");
    }

    if (!access.isSuperAdmin && !access.isPlatformAdmin) {
      const targetOrgId = targetData?.accessRequest?.targetOrganizationId ?? null;
      if (!targetOrgId || !access.institutionAdminOrgIds.includes(targetOrgId)) {
        throw new Error("Forbidden: you can only reject educator requests assigned to your institution.");
      }
    }

    const cleanReason = reason?.trim().slice(0, 1000) || "Educator access request was not approved.";
    const timestamp = new Date().toISOString();
    if (profileRef.set) {
      await profileRef.set(
        {
          status: "rejected" as EducatorApprovalStatus,
          rejectionReason: cleanReason,
          approvedBy: approver.uid,
          updatedAt: timestamp,
        },
        { merge: true },
      );
    }
  }

  /**
   * Lists educator requests for Super Admins (all requests) or
   * Institution Admins (minimized review projection strictly for their own institution(s), excluding self).
   */
  public static async listEducatorRequests(
    actor: AuthenticatedActor,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<{
    scope: "super_admin" | "institution_admin";
    organizations: Array<{ id: string; name: string }>;
    pending: EducatorProfile[];
    approved: EducatorProfile[];
    rejected: EducatorProfile[];
  }> {
    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const access = await resolveAdminPortalAccess(actor, database);
    if (!access.canAccessApprovals) {
      throw new Error("Only superusers, platform admins, or campus admins can view educator approval requests.");
    }

    const snap = await database.collection("educatorProfiles").get();
    const allowedOrgSet = new Set(access.institutionAdminOrgIds);

    const pending: EducatorProfile[] = [];
    const approved: EducatorProfile[] = [];
    const rejected: EducatorProfile[] = [];

    for (const d of snap.docs) {
      const data = d.data() as unknown as EducatorProfile;
      const status = data.status || "pending_approval";

      if (!access.isSuperAdmin && !access.isPlatformAdmin) {
        if (d.id === actor.uid) continue;
        const targetOrgId = data.accessRequest?.targetOrganizationId ?? null;
        if (!targetOrgId || !allowedOrgSet.has(targetOrgId)) continue;
      }

      const item: EducatorProfile =
        access.isSuperAdmin || access.isPlatformAdmin
          ? {
              ...data,
              userId: d.id,
              status,
            }
          : {
              userId: d.id,
              displayName: data.displayName || "Educator",
              email: data.email ?? null,
              status,
              entryPathway: data.entryPathway,
              requestSubmitted: data.requestSubmitted,
              accessRequest: data.accessRequest,
              approvedBy: data.approvedBy,
              approvedAt: data.approvedAt,
              rejectionReason: data.rejectionReason,
              interests: [],
              goals: [],
              competencies: [],
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };

      if (item.status === "approved") {
        approved.push(item);
      } else if (item.status === "rejected") {
        rejected.push(item);
      } else if (item.status === "pending_approval") {
        pending.push(item);
      }
    }

    const byUpdatedDesc = (a: EducatorProfile, b: EducatorProfile) =>
      String(b.accessRequest?.submittedAt ?? b.updatedAt ?? "").localeCompare(
        String(a.accessRequest?.submittedAt ?? a.updatedAt ?? ""),
      );

    return {
      scope: access.isSuperAdmin ? "super_admin" : "institution_admin",
      organizations: access.institutionAdminOrgs.map((o) => ({ id: o.id, name: o.name })),
      pending: pending.sort(byUpdatedDesc),
      approved: approved.sort(byUpdatedDesc),
      rejected: rejected.sort(byUpdatedDesc),
    };
  }
}
