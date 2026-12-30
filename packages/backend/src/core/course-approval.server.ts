import { FieldValue } from "firebase-admin/firestore";
import type { Course, CourseStatus, Lesson, Module, TeachAccessApproverTarget } from "@lurexa/types";
import type { AuthenticatedActor } from "../course-platform.server";
import { getServerFirestore } from "../firebase-admin.server";
import { resolveCoreActorAccessContext, type AccessContextFirestoreLike } from "./access-context.server";
import {
  resolveAdminPortalAccess,
  resolveAssignedApproverForUser,
  type ApprovalsFirestoreLike,
} from "./approvals-authz.server";

function isSafeCourseId(value: string): boolean {
  const trimmed = value.trim();
  return Boolean(trimmed) && trimmed.length <= 128 && !trimmed.includes("/") && !trimmed.includes("..");
}

export interface CourseApprovalQueueItem {
  course: Course;
  organizationName: string;
  moduleCount: number;
  lessonCount: number;
  lessonTitles: string[];
}

export interface CourseApprovalQueuePayload {
  scope: "super_admin" | "institution_admin";
  organizations: Array<{ id: string; name: string }>;
  pending: CourseApprovalQueueItem[];
  changesRequested: CourseApprovalQueueItem[];
  published: CourseApprovalQueueItem[];
}

export interface CourseApproverPreviewPayload {
  organizationId: string | null;
  approverTarget: TeachAccessApproverTarget;
  studioAccess: {
    canAuthor: boolean;
    authorUrl: string;
  };
}

function asCourse(data: Record<string, unknown>, id: string): Course {
  return {
    ...(data as unknown as Course),
    id: typeof data.id === "string" ? data.id : id,
  };
}

async function isActiveTeacherInOrg(
  database: ApprovalsFirestoreLike,
  userId: string,
  orgId: string,
): Promise<boolean> {
  const memberSnap = await database
    .collection("organizations")
    .doc(orgId)
    .collection("members")
    .doc(userId)
    .get();
  if (!memberSnap.exists) return false;
  const data = memberSnap.data();
  const status = typeof data?.status === "string" ? data.status.trim().toLowerCase() : "active";
  if (["suspended", "revoked", "inactive", "removed", "disabled"].includes(status)) return false;
  const role = typeof data?.role === "string" ? data.role.trim().toLowerCase() : "";
  return role === "owner" || role === "admin" || role === "teacher" || role === "educator";
}

export const CourseApprovalService = {
  async getApproverPreview(
    actor: AuthenticatedActor,
    orgId?: string | null,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<CourseApproverPreviewPayload> {
    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const accessContext = await resolveCoreActorAccessContext(
      actor,
      database as unknown as AccessContextFirestoreLike,
    );
    const resolvedOrgId = orgId?.trim() || accessContext.teacherOrganizations[0]?.organizationId || accessContext.primaryOrganizationId;
    const approverTarget = await resolveAssignedApproverForUser(actor.uid, resolvedOrgId, database);
    const studioOrigin = (process.env.NEXT_PUBLIC_LUREXA_STUDIO_URL || "https://studio.lurexa.org").replace(/\/+$/, "");

    return {
      organizationId: resolvedOrgId ?? null,
      approverTarget,
      studioAccess: {
        canAuthor: accessContext.canAuthorStudio,
        authorUrl: `${studioOrigin}/author`,
      },
    };
  },

  async submitForApproval(
    actor: AuthenticatedActor,
    courseId: string,
    submissionNotes?: string,
    studioObjectIds?: string[],
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<{ course: Course; approverTarget: TeachAccessApproverTarget }> {
    if (!isSafeCourseId(courseId)) throw new Error("Invalid courseId.");
    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const courseRef = database.collection("courses").doc(courseId);
    const courseSnap = await courseRef.get();
    if (!courseSnap.exists) throw new Error("Course not found.");

    const course = asCourse(courseSnap.data() ?? {}, courseSnap.id);
    const hasAccess = await isActiveTeacherInOrg(database, actor.uid, course.orgId);
    if (!hasAccess) {
      throw new Error("You do not have access to submit this course.");
    }

    if (course.status === "archived" || course.status === "published") {
      throw new Error("Only draft or changes-requested courses can be submitted for approval.");
    }

    // Verify the course has at least 1 module and 1 lesson
    const modulesSnap = await database.collection("modules").get();
    const courseModules = modulesSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() ?? {}) }) as unknown as Module)
      .filter((m) => m.courseId === courseId);

    if (courseModules.length === 0) {
      throw new Error("Add at least one module and one lesson before submitting this course for approval.");
    }

    const lessonsSnap = await database.collection("lessons").get();
    const moduleIds = new Set(courseModules.map((m) => m.id));
    const courseLessons = lessonsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() ?? {}) }) as unknown as Lesson)
      .filter((l) => moduleIds.has(l.moduleId));

    if (courseLessons.length === 0) {
      throw new Error("Add at least one lesson before submitting this course for approval.");
    }

    const approverTarget = await resolveAssignedApproverForUser(actor.uid, course.orgId, database);
    const userSnap = await database.collection("users").doc(actor.uid).get();
    const userData = userSnap.exists ? userSnap.data() : undefined;
    const submittedByName =
      typeof userData?.displayName === "string" && userData.displayName.trim()
        ? userData.displayName.trim().slice(0, 120)
        : actor.email?.split("@")[0] || "Educator";

    const now = new Date().toISOString();
    const cleanNotes = typeof submissionNotes === "string" ? submissionNotes.trim().slice(0, 1000) : "";
    const cleanStudioIds = Array.isArray(studioObjectIds)
      ? Array.from(new Set(studioObjectIds.filter((id): id is string => typeof id === "string" && isSafeCourseId(id)))).slice(0, 50)
      : course.studioObjectIds;

    const patch: Partial<Course> = {
      status: "pending_approval",
      submittedForApprovalAt: now,
      submittedBy: actor.uid,
      submittedByEmail: actor.email ?? null,
      submittedByName,
      ...(cleanNotes ? { submissionNotes: cleanNotes } : {}),
      approvalTargetType: approverTarget.approverType,
      approvalTargetOrgName: approverTarget.organizationName,
      approvalTargetLabel: approverTarget.approverDisplayLabel,
      ...(cleanStudioIds && cleanStudioIds.length > 0 ? { studioObjectIds: cleanStudioIds } : {}),
      updatedAt: now,
    };

    const writePayload: Record<string, unknown> = {
      ...patch,
      ...(databaseOverride
        ? {}
        : {
            reviewedBy: FieldValue.delete(),
            reviewedAt: FieldValue.delete(),
            reviewNotes: FieldValue.delete(),
          }),
    };

    if (courseRef.update) {
      await courseRef.update(writePayload);
    } else if (courseRef.set) {
      await courseRef.set(writePayload, { merge: true });
    }

    const nextCourse: Course = { ...course, ...patch };
    delete nextCourse.reviewedBy;
    delete nextCourse.reviewedAt;
    delete nextCourse.reviewNotes;

    return {
      course: nextCourse,
      approverTarget,
    };
  },

  async listApprovalQueue(
    actor: AuthenticatedActor,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<CourseApprovalQueuePayload> {
    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const access = await resolveAdminPortalAccess(actor, database);
    if (!access.canAccessApprovals) {
      throw new Error("Forbidden: administrator access is required to view course approvals.");
    }

    const [coursesSnap, modulesSnap, lessonsSnap, orgsSnap] = await Promise.all([
      database.collection("courses").get(),
      database.collection("modules").get(),
      database.collection("lessons").get(),
      database.collection("organizations").get(),
    ]);

    const orgNames = new Map<string, string>();
    for (const orgDoc of orgsSnap.docs) {
      const name = orgDoc.data()?.name;
      orgNames.set(orgDoc.id, typeof name === "string" && name.trim() ? name.trim() : orgDoc.id);
    }

    const modulesByCourse = new Map<string, Module[]>();
    for (const modDoc of modulesSnap.docs) {
      const mod = { id: modDoc.id, ...(modDoc.data() ?? {}) } as unknown as Module;
      if (!mod.courseId) continue;
      const list = modulesByCourse.get(mod.courseId) ?? [];
      list.push(mod);
      modulesByCourse.set(mod.courseId, list);
    }

    const lessonsByModule = new Map<string, Lesson[]>();
    for (const lesDoc of lessonsSnap.docs) {
      const les = { id: lesDoc.id, ...(lesDoc.data() ?? {}) } as unknown as Lesson;
      if (!les.moduleId) continue;
      const list = lessonsByModule.get(les.moduleId) ?? [];
      list.push(les);
      lessonsByModule.set(les.moduleId, list);
    }

    const allowedOrgSet = new Set(access.institutionAdminOrgIds);
    const pending: CourseApprovalQueueItem[] = [];
    const changesRequested: CourseApprovalQueueItem[] = [];
    const published: CourseApprovalQueueItem[] = [];

    for (const courseDoc of coursesSnap.docs) {
      const course = asCourse(courseDoc.data() ?? {}, courseDoc.id);
      if (course.isTemplate || course.id.startsWith("track-")) continue;

      if (!access.isSuperAdmin && !access.isPlatformAdmin) {
        if (!allowedOrgSet.has(course.orgId)) continue;
      }
      // Hide a non-super-admin's own authored courses from their approval queue
      if (!access.isSuperAdmin && (course.authorId === actor.uid || course.submittedBy === actor.uid)) {
        continue;
      }

      const mods = modulesByCourse.get(course.id) ?? [];
      const lessons = mods.flatMap((m) => lessonsByModule.get(m.id) ?? []);
      const item: CourseApprovalQueueItem = {
        course,
        organizationName: orgNames.get(course.orgId) ?? course.orgId,
        moduleCount: mods.length,
        lessonCount: lessons.length,
        lessonTitles: lessons.map((l) => l.title).slice(0, 12),
      };

      if (course.status === "pending_approval") {
        pending.push(item);
      } else if (course.status === "changes_requested") {
        changesRequested.push(item);
      } else if (course.status === "published") {
        published.push(item);
      }
    }

    const byUpdatedDesc = (a: CourseApprovalQueueItem, b: CourseApprovalQueueItem) =>
      String(b.course.updatedAt ?? "").localeCompare(String(a.course.updatedAt ?? ""));

    return {
      scope: access.isSuperAdmin ? "super_admin" : "institution_admin",
      organizations: access.institutionAdminOrgs.map((o) => ({ id: o.id, name: o.name })),
      pending: pending.sort(byUpdatedDesc),
      changesRequested: changesRequested.sort(byUpdatedDesc),
      published: published.sort(byUpdatedDesc).slice(0, 50),
    };
  },

  async reviewCourse(
    actor: AuthenticatedActor,
    courseId: string,
    decision: "approve" | "request_changes",
    reviewNotes?: string,
    databaseOverride?: ApprovalsFirestoreLike,
  ): Promise<Course> {
    if (!isSafeCourseId(courseId)) throw new Error("Invalid courseId.");
    const database = (databaseOverride ?? getServerFirestore()) as unknown as ApprovalsFirestoreLike;
    const access = await resolveAdminPortalAccess(actor, database);
    if (!access.canAccessApprovals) {
      throw new Error("Forbidden: only an Institution Admin or Lurexa Super Admin can approve or publish courses.");
    }

    const courseRef = database.collection("courses").doc(courseId);
    const courseSnap = await courseRef.get();
    if (!courseSnap.exists) throw new Error("Course not found.");
    const course = asCourse(courseSnap.data() ?? {}, courseSnap.id);

    if (course.status !== "pending_approval") {
      throw new Error("Only courses pending approval can be approved or returned for changes.");
    }

    if (!access.isSuperAdmin && !access.isPlatformAdmin) {
      if (!access.institutionAdminOrgIds.includes(course.orgId)) {
        throw new Error("Forbidden: you can only review courses belonging to your own institution.");
      }
    }

    if (!access.isSuperAdmin && (course.authorId === actor.uid || course.submittedBy === actor.uid)) {
      throw new Error("Forbidden: self-approval is not permitted. Another Institution Admin or Lurexa Super Admin must approve this course.");
    }

    const cleanNotes = typeof reviewNotes === "string" ? reviewNotes.trim().slice(0, 1000) : "";
    if (decision === "request_changes" && cleanNotes.length < 5) {
      throw new Error("Please include actionable feedback (at least 5 characters) when requesting changes.");
    }

    const now = new Date().toISOString();
    const nextStatus: CourseStatus = decision === "approve" ? "published" : "changes_requested";
    const patch: Partial<Course> = {
      status: nextStatus,
      reviewedBy: actor.uid,
      reviewedAt: now,
      reviewNotes: cleanNotes || (decision === "approve" ? "Approved for publication." : ""),
      updatedAt: now,
    };

    if (courseRef.update) {
      await courseRef.update(patch as Record<string, unknown>);
    } else if (courseRef.set) {
      await courseRef.set(patch as Record<string, unknown>, { merge: true });
    }

    return { ...course, ...patch };
  },
};
