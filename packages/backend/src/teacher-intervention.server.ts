import type {
  Course,
  TeacherInterventionBrief,
  TeacherInterventionResponse,
} from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { getEducatorCourseAccessDecision } from "./educator-access.server";
import { getServerFirestore } from "./firebase-admin.server";
import { FirestoreLearnerInsightRepository, FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";

export const DEFAULT_HUMAN_OVERRIDE_SESSIONS = 3;
const MAX_HUMAN_OVERRIDE_SESSIONS = 20;

const AUTHORITATIVE_TEACHER_ROLES = new Set([
  "owner",
  "admin",
  "teacher",
  "educator",
  "superadmin",
  "super_admin",
]);

const INACTIVE_MEMBER_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

const interventionPriorities: TeacherInterventionResponse["priority"][] = [
  "confidence",
  "communication",
  "accuracy",
  "fluency",
  "pronunciation",
  "strategy",
];

function sanitizeText(value: string, maxLength: number): string {
  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeExpiresAfterSessions(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_HUMAN_OVERRIDE_SESSIONS;
  }
  const rounded = Math.floor(value);
  return Math.min(MAX_HUMAN_OVERRIDE_SESSIONS, Math.max(1, rounded));
}

function normalizeStringList(values: unknown, maxItems = 8, maxLength = 120): string[] | undefined {
  if (!Array.isArray(values)) return undefined;
  const cleaned = values
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => sanitizeText(entry, maxLength))
    .filter(Boolean)
    .filter((entry, index, list) => list.indexOf(entry) === index)
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function isAuthoritativeTeacherRole(role: unknown): boolean {
  return typeof role === "string" && AUTHORITATIVE_TEACHER_ROLES.has(role.trim().toLowerCase());
}

export function isMemberRecordActive(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const status = typeof data.status === "string" ? data.status.trim().toLowerCase() : "active";
  if (status && INACTIVE_MEMBER_STATUSES.has(status)) return false;
  return isAuthoritativeTeacherRole(data.role);
}

/**
 * Verifies authoritative teacher/educator/admin/superadmin membership in
 * `organizations/{organizationId}/members/{actorId}`. Never relies on
 * client-projected `user-memberships` alone.
 */
export async function verifyAuthoritativeTeacherOrgAccess(
  actorId: string,
  organizationId: string,
): Promise<{ allowed: boolean; role: string | null }> {
  if (!actorId?.trim() || !organizationId?.trim()) {
    return { allowed: false, role: null };
  }
  const database = getServerFirestore();
  const memberSnapshot = await database
    .collection("organizations")
    .doc(organizationId)
    .collection("members")
    .doc(actorId)
    .get();
  if (!memberSnapshot.exists) {
    return { allowed: false, role: null };
  }
  const memberData = memberSnapshot.data() as Record<string, unknown> | undefined;
  if (!isMemberRecordActive(memberData)) {
    return { allowed: false, role: typeof memberData?.role === "string" ? memberData.role : null };
  }
  return {
    allowed: true,
    role: typeof memberData?.role === "string" ? memberData.role : null,
  };
}

async function mirrorOrganizationIntervention(intervention: TeacherInterventionBrief): Promise<void> {
  if (!intervention.organizationId?.trim()) return;
  const database = getServerFirestore();
  await database
    .collection("organizations")
    .doc(intervention.organizationId)
    .collection("interventions")
    .doc(intervention.id)
    .set(stripUndefined(intervention), { merge: true });
}

async function requireTeacherCourseAccess(actor: AuthenticatedActor, courseId: string): Promise<string> {
  const database = getServerFirestore();
  const courseSnapshot = await database.collection("courses").doc(courseId).get();
  if (!courseSnapshot.exists) throw new Error("Course not found.");
  const courseData = courseSnapshot.data() as Record<string, unknown> | undefined;
  const organizationId = courseData?.orgId;
  if (typeof organizationId !== "string" || !organizationId) {
    throw new Error("Course organization is unavailable.");
  }

  // Primary check: authoritative organizations/{orgId}/members/{uid} record
  const orgAccess = await verifyAuthoritativeTeacherOrgAccess(actor.uid, organizationId);
  if (orgAccess.allowed) {
    return organizationId;
  }

  // Secondary check: governed educator course authorization via Core entitlements & grants
  const courseRecord = { ...courseData, id: courseSnapshot.id, orgId: organizationId } as Course;
  const decision = await getEducatorCourseAccessDecision({
    userId: actor.uid,
    course: courseRecord,
  }).catch(() => null);

  if (decision?.allowed) {
    return organizationId;
  }

  throw new Error("A teacher organization membership is required.");
}

async function requireLearnerMembership(learnerId: string, organizationId: string): Promise<void> {
  const database = getServerFirestore();
  const [orgMember, userMembership] = await Promise.all([
    database.collection("organizations").doc(organizationId).collection("members").doc(learnerId).get(),
    database.collection("user-memberships").doc(learnerId).collection("organizations").doc(organizationId).get(),
  ]);
  if (!orgMember.exists && !userMembership.exists) {
    throw new Error("Learner is not part of this organization.");
  }
}

async function validateRecommendedActivityTarget(
  courseId: string,
  lessonId: string | null,
  activityId: string | undefined,
): Promise<string | undefined> {
  if (!activityId) return undefined;
  if (!lessonId) throw new Error("A teacher recommendation cannot target an activity without a recent course lesson.");
  const cleanedActivityId = sanitizeText(activityId, 160);
  if (!cleanedActivityId) throw new Error("Recommended activity ID is invalid.");

  const database = getServerFirestore();
  const lessonSnapshot = await database.collection("lessons").doc(lessonId).get();
  if (!lessonSnapshot.exists) throw new Error("Recommended lesson no longer exists.");
  const lesson = lessonSnapshot.data() as { moduleId?: unknown; contentBlocks?: unknown };
  if (typeof lesson.moduleId !== "string" || !Array.isArray(lesson.contentBlocks)) {
    throw new Error("Recommended lesson is invalid.");
  }
  const moduleSnapshot = await database.collection("modules").doc(lesson.moduleId).get();
  if (!moduleSnapshot.exists || moduleSnapshot.data()?.courseId !== courseId) {
    throw new Error("Recommended activity is not part of this course.");
  }

  const activityExists = lesson.contentBlocks.some((value) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
    const block = value as { id?: unknown; data?: unknown };
    if (block.id === cleanedActivityId) return true;
    if (typeof block.data !== "object" || block.data === null || Array.isArray(block.data)) return false;
    const data = block.data as Record<string, unknown>;
    for (const key of ["activity", "capability"]) {
      const nested = data[key];
      if (typeof nested === "object" && nested !== null && !Array.isArray(nested) && (nested as { id?: unknown }).id === cleanedActivityId) {
        return true;
      }
    }
    return false;
  });
  if (!activityExists) throw new Error("Recommended activity is not part of the learner's recent lesson.");
  return cleanedActivityId;
}

function activeTargetSummaries(insights: Awaited<ReturnType<FirestoreLearnerInsightRepository["listActiveByLearner"]>>): string[] {
  return insights
    .flatMap((insight) => {
      const data = insight.data;
      if (data?.kind !== "learning_targets") return [];
      return data.targets.map((target) => `${data.domain}: ${target}`);
    })
    .slice(0, 12);
}

function recommendationSummaries(insights: Awaited<ReturnType<FirestoreLearnerInsightRepository["listActiveByLearner"]>>): string[] {
  return insights
    .filter((insight) => insight.data?.kind === "recommendation")
    .sort((first, second) => second.generatedAt.localeCompare(first.generatedAt))
    .map((insight) => insight.summary)
    .slice(0, 8);
}

/**
 * Pure filter selecting active Human-Overrides-AI teacher interventions whose
 * session window has not yet expired.
 */
export function filterActiveHumanTeacherOverrides(
  interventions: readonly TeacherInterventionBrief[],
): TeacherInterventionBrief[] {
  return interventions
    .filter((item) => {
      if (item.authority !== "human_teacher") return false;
      if (item.overrideStatus !== "active") return false;
      const elapsed = typeof item.sessionsElapsed === "number" ? item.sessionsElapsed : 0;
      const limit = typeof item.expiresAfterSessions === "number"
        ? item.expiresAfterSessions
        : DEFAULT_HUMAN_OVERRIDE_SESSIONS;
      return elapsed < limit;
    })
    .sort((first, second) => {
      const firstTs = first.response?.respondedAt ?? first.createdAt ?? "";
      const secondTs = second.response?.respondedAt ?? second.createdAt ?? "";
      return secondTs.localeCompare(firstTs);
    });
}

/**
 * Pure formatter generating the top-of-prompt authoritative human teacher
 * override block for Lurexa Mind. Returns an empty string when no active
 * overrides exist.
 */
export function buildHumanTeacherOverridePromptBlock(
  overrides: readonly TeacherInterventionBrief[],
): string {
  const active = filterActiveHumanTeacherOverrides(overrides);
  if (active.length === 0) return "";

  const lines: string[] = [
    "### AUTHORITATIVE HUMAN TEACHER OVERRIDE (PRECEDENCE OVER AI HEURISTICS)",
    "The learner's human teacher has issued authoritative pedagogical instructions below.",
    "These instructions STRICTLY OVERRIDE default automated AI heuristics, pacing, or generic remediation targets until resolved or expired.",
    "Apply these teacher priorities naturally inside the curriculum scenario without disclosing internal system metadata.",
  ];

  active.slice(0, 5).forEach((item, index) => {
    const note = sanitizeText(
      item.teacherInterventionNote || item.response?.teacherNote || "",
      800,
    );
    const action = item.response?.recommendedAction
      ? sanitizeText(item.response.recommendedAction, 400)
      : "";
    const elapsed = typeof item.sessionsElapsed === "number" ? item.sessionsElapsed : 0;
    const limit = typeof item.expiresAfterSessions === "number"
      ? item.expiresAfterSessions
      : DEFAULT_HUMAN_OVERRIDE_SESSIONS;
    const details: string[] = [];
    if (note) details.push(`Teacher instruction: ${note}`);
    if (action) details.push(`Recommended focus: ${action}`);
    if (item.targetPhonemesOrPatterns?.length) {
      details.push(`Target phonemes/patterns: ${item.targetPhonemesOrPatterns.join(", ")}`);
    }
    if (item.pinnedUnitOrModuleId) {
      details.push(`Pinned unit/module: ${item.pinnedUnitOrModuleId}`);
    }
    details.push(`Session window: ${elapsed}/${limit} sessions elapsed`);
    lines.push(`${index + 1}. ${details.join(" | ")}`);
  });

  return lines.join("\n");
}

/**
 * Pure helper advancing a human teacher override by one completed session and
 * auto-resolving it once `sessionsElapsed >= expiresAfterSessions`.
 */
export function advanceHumanTeacherOverrideSession(
  override: TeacherInterventionBrief,
  now = new Date().toISOString(),
): TeacherInterventionBrief {
  const limit = typeof override.expiresAfterSessions === "number"
    ? override.expiresAfterSessions
    : DEFAULT_HUMAN_OVERRIDE_SESSIONS;
  const nextElapsed = (typeof override.sessionsElapsed === "number" ? override.sessionsElapsed : 0) + 1;
  const shouldResolve = nextElapsed >= limit;

  return {
    ...override,
    sessionsElapsed: nextElapsed,
    expiresAfterSessions: limit,
    overrideStatus: shouldResolve ? "resolved" : "active",
    ...(shouldResolve ? { resolvedAt: now } : {}),
  };
}

/**
 * Safely fetches active human teacher overrides for a learner from Firestore.
 */
export async function getActiveHumanTeacherOverrides(
  learnerId: string,
  organizationId?: string,
): Promise<TeacherInterventionBrief[]> {
  if (!learnerId?.trim()) return [];
  try {
    const snapshot = await getServerFirestore()
      .collection("teacher-interventions")
      .where("learnerId", "==", learnerId)
      .get();
    const all = snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as TeacherInterventionBrief)
      .filter((item) => !organizationId || item.organizationId === organizationId);
    return filterActiveHumanTeacherOverrides(all);
  } catch (error) {
    console.error("Failed to fetch active human teacher overrides.", error);
    return [];
  }
}

export interface PinHumanTeacherOverrideInput {
  learnerId: string;
  teacherId: string;
  organizationId: string;
  courseId?: string;
  teacherInterventionNote: string;
  recommendedAction?: string;
  priority?: TeacherInterventionResponse["priority"];
  expiresAfterSessions?: number;
  targetPhonemesOrPatterns?: string[];
  pinnedUnitOrModuleId?: string;
  sourceSuggestionId?: string;
}

/**
 * Creates a standalone `authority: "human_teacher"` intervention override,
 * writing to `teacher-interventions/{id}` and mirroring to
 * `organizations/{orgId}/interventions/{id}`.
 */
export async function pinHumanTeacherOverride(
  input: PinHumanTeacherOverrideInput,
): Promise<TeacherInterventionBrief> {
  const teacherNote = sanitizeText(input.teacherInterventionNote, 2_000);
  if (!teacherNote) {
    throw new Error("A teacher intervention note is required to pin an override.");
  }
  if (!input.learnerId?.trim() || !input.teacherId?.trim() || !input.organizationId?.trim()) {
    throw new Error("Learner, teacher, and organization are required to pin an override.");
  }

  const priority = input.priority && interventionPriorities.includes(input.priority)
    ? input.priority
    : "communication";
  const recommendedAction = sanitizeText(
    input.recommendedAction || teacherNote,
    600,
  );
  const expiresAfterSessions = normalizeExpiresAfterSessions(input.expiresAfterSessions);
  const targetPhonemesOrPatterns = normalizeStringList(input.targetPhonemesOrPatterns, 8, 120);
  const pinnedUnitOrModuleId = input.pinnedUnitOrModuleId
    ? sanitizeText(input.pinnedUnitOrModuleId, 160)
    : undefined;

  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 8);
  const id = `teacher_override_${input.learnerId}_${Date.now()}_${suffix}`.replace(/[^a-zA-Z0-9._-]/g, "_");
  const courseId = input.courseId?.trim() || "organization_override";

  const response: TeacherInterventionResponse = {
    priority,
    teacherNote,
    recommendedAction,
    expertEscalationRequested: false,
    respondedAt: now,
  };

  const intervention: TeacherInterventionBrief = {
    id,
    learnerId: input.learnerId,
    teacherId: input.teacherId,
    organizationId: input.organizationId,
    courseId,
    status: "responded",
    recentLessonId: null,
    evidenceSummary: {
      recentEvidenceTypes: input.sourceSuggestionId ? ["mind_thinking_bubble"] : ["teacher_override"],
      recentActivityIds: [],
      latestEvidenceAt: now,
    },
    learningSignals: {
      recommendations: [recommendedAction],
      activeTargets: targetPhonemesOrPatterns ?? [],
    },
    createdAt: now,
    response,
    authority: "human_teacher",
    overrideStatus: "active",
    expiresAfterSessions,
    sessionsElapsed: 0,
    teacherInterventionNote: teacherNote,
    ...(targetPhonemesOrPatterns ? { targetPhonemesOrPatterns } : {}),
    ...(pinnedUnitOrModuleId ? { pinnedUnitOrModuleId } : {}),
  };

  const database = getServerFirestore();
  await Promise.all([
    database.collection("teacher-interventions").doc(id).set(stripUndefined(intervention)),
    mirrorOrganizationIntervention(intervention),
  ]);

  try {
    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    await evidenceRepository.append({
      contractVersion: "1",
      id: `learn_${id}_teacher_override`,
      learnerId: intervention.learnerId,
      organizationId: intervention.organizationId,
      source: {
        product: "learn",
        ...(input.courseId ? { courseId: input.courseId } : {}),
      },
      type: "correction_outcome",
      observedAt: now,
      dataClassification: "sensitive",
      payload: {
        event: "teacher_override.pinned",
        interventionId: intervention.id,
        authority: "human_teacher",
        expiresAfterSessions,
        priority,
        recommendedAction,
        ...(targetPhonemesOrPatterns ? { targetPhonemesOrPatterns } : {}),
        ...(pinnedUnitOrModuleId ? { pinnedUnitOrModuleId } : {}),
        ...(input.sourceSuggestionId ? { sourceSuggestionId: input.sourceSuggestionId } : {}),
      },
      provenance: {
        method: "teacher_reported",
        actorId: input.teacherId,
      },
    });
  } catch (error) {
    console.error("Failed to append Core learning evidence for pinned teacher override.", error);
  }

  return intervention;
}

/**
 * Resolves an active human teacher override so it no longer supersedes Mind heuristics.
 */
export async function resolveHumanTeacherIntervention(input: {
  interventionId: string;
  teacherActorId: string;
  organizationId?: string;
}): Promise<TeacherInterventionBrief> {
  const safeInterventionId = input.interventionId?.trim();
  if (!safeInterventionId || safeInterventionId.includes("/") || safeInterventionId.includes("..")) {
    throw new Error("Invalid teacher intervention identifier.");
  }

  const database = getServerFirestore();
  const ref = database.collection("teacher-interventions").doc(safeInterventionId);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    throw new Error("Teacher intervention not found.");
  }

  const existing = { ...snapshot.data(), id: snapshot.id } as TeacherInterventionBrief;
  const targetOrgId = existing.organizationId;
  if (input.organizationId && targetOrgId && input.organizationId !== targetOrgId) {
    throw new Error("Intervention organization does not match the authorized organization.");
  }

  const orgAccess = await verifyAuthoritativeTeacherOrgAccess(input.teacherActorId, targetOrgId);
  if (!orgAccess.allowed) {
    throw new Error("A teacher organization membership is required.");
  }

  const resolvedAt = new Date().toISOString();
  const updated: TeacherInterventionBrief = {
    ...existing,
    overrideStatus: "resolved",
    resolvedAt,
  };

  await Promise.all([
    ref.set({ overrideStatus: "resolved", resolvedAt }, { merge: true }),
    mirrorOrganizationIntervention(updated),
  ]);

  return updated;
}

/**
 * Increments `sessionsElapsed` for every active human teacher override belonging
 * to the learner and auto-resolves overrides once `sessionsElapsed >= expiresAfterSessions`.
 */
export async function incrementHumanTeacherOverrideSessions(
  learnerId: string,
  organizationId?: string,
): Promise<TeacherInterventionBrief[]> {
  const active = await getActiveHumanTeacherOverrides(learnerId, organizationId);
  if (active.length === 0) return [];

  const database = getServerFirestore();
  const now = new Date().toISOString();
  const updatedList: TeacherInterventionBrief[] = [];

  for (const item of active) {
    const updated = advanceHumanTeacherOverrideSession(item, now);
    const patch = {
      sessionsElapsed: updated.sessionsElapsed,
      expiresAfterSessions: updated.expiresAfterSessions,
      overrideStatus: updated.overrideStatus,
      ...(updated.resolvedAt ? { resolvedAt: updated.resolvedAt } : {}),
    };
    await Promise.all([
      database.collection("teacher-interventions").doc(item.id).set(patch, { merge: true }),
      mirrorOrganizationIntervention(updated),
    ]);
    updatedList.push(updated);
  }

  return updatedList;
}

export type TeacherInterventionRespondInput = Omit<TeacherInterventionResponse, "respondedAt"> & {
  expiresAfterSessions?: number;
  targetPhonemesOrPatterns?: string[];
  pinnedUnitOrModuleId?: string;
};

export const TeacherInterventionService = {
  async createBrief(actor: AuthenticatedActor, courseId: string, learnerId: string): Promise<TeacherInterventionBrief> {
    const organizationId = await requireTeacherCourseAccess(actor, courseId);
    await requireLearnerMembership(learnerId, organizationId);

    const database = getServerFirestore();
    const [progressSnapshot, evidence, insights] = await Promise.all([
      database.collection("progress").where("studentId", "==", learnerId).get(),
      new FirestoreLearningEvidenceRepository().listByLearner(learnerId, organizationId),
      new FirestoreLearnerInsightRepository().listActiveByLearner(learnerId, organizationId),
    ]);

    const courseProgress = progressSnapshot.docs
      .map((doc) => doc.data() as { courseId?: string; lessonId?: string; lastAccessedAt?: string })
      .filter((item) => item.courseId === courseId && typeof item.lastAccessedAt === "string")
      .sort((first, second) => (second.lastAccessedAt ?? "").localeCompare(first.lastAccessedAt ?? ""));
    const courseEvidence = evidence
      .filter((item) => item.source.courseId === courseId)
      .sort((first, second) => second.observedAt.localeCompare(first.observedAt));
    const recentActivityIds = courseEvidence
      .flatMap((item) => item.source.activityId ? [item.source.activityId] : [])
      .filter((id, index, values) => values.indexOf(id) === index)
      .slice(0, 12);
    const recentEvidenceTypes = courseEvidence
      .map((item) => item.type)
      .filter((type, index, values) => values.indexOf(type) === index)
      .slice(0, 10);

    const id = `teacher_intervention_${learnerId}_${courseId}_${Date.now()}`.replace(/[^a-zA-Z0-9._-]/g, "_");
    const brief: TeacherInterventionBrief = {
      id,
      learnerId,
      teacherId: actor.uid,
      organizationId,
      courseId,
      status: "open",
      recentLessonId: courseProgress[0]?.lessonId ?? null,
      evidenceSummary: {
        recentEvidenceTypes,
        recentActivityIds,
        latestEvidenceAt: courseEvidence[0]?.observedAt ?? null,
      },
      learningSignals: {
        recommendations: recommendationSummaries(insights),
        activeTargets: activeTargetSummaries(insights),
      },
      createdAt: new Date().toISOString(),
    };

    await database.collection("teacher-interventions").doc(id).set(brief);
    return brief;
  },

  async respond(
    actor: AuthenticatedActor,
    interventionId: string,
    input: TeacherInterventionRespondInput,
  ): Promise<TeacherInterventionBrief> {
    const database = getServerFirestore();
    const ref = database.collection("teacher-interventions").doc(interventionId);
    const snapshot = await ref.get();
    if (!snapshot.exists) throw new Error("Teacher intervention not found.");
    const brief = { ...snapshot.data(), id: snapshot.id } as TeacherInterventionBrief;
    const organizationId = await requireTeacherCourseAccess(actor, brief.courseId);
    if (organizationId !== brief.organizationId) throw new Error("Intervention organization does not match the course.");
    if (!interventionPriorities.includes(input.priority)) throw new Error("Teacher intervention priority is invalid.");
    if (typeof input.expertEscalationRequested !== "boolean") throw new Error("Expert escalation must be explicitly selected.");

    const teacherNote = sanitizeText(input.teacherNote, 2_000);
    const recommendedAction = sanitizeText(input.recommendedAction, 600);
    const expertEscalationReason = input.expertEscalationReason
      ? sanitizeText(input.expertEscalationReason, 1_000)
      : undefined;
    if (!teacherNote || !recommendedAction) throw new Error("Teacher note and recommended action are required.");
    if (input.expertEscalationRequested && !expertEscalationReason) {
      throw new Error("Explain why expert educator support is requested.");
    }
    const recommendedActivityId = await validateRecommendedActivityTarget(
      brief.courseId,
      brief.recentLessonId,
      input.recommendedActivityId,
    );

    const response: TeacherInterventionResponse = {
      priority: input.priority,
      teacherNote,
      recommendedAction,
      ...(recommendedActivityId ? { recommendedActivityId } : {}),
      expertEscalationRequested: input.expertEscalationRequested,
      ...(expertEscalationReason ? { expertEscalationReason } : {}),
      respondedAt: new Date().toISOString(),
    };

    const expiresAfterSessions = normalizeExpiresAfterSessions(input.expiresAfterSessions);
    const targetPhonemesOrPatterns = normalizeStringList(input.targetPhonemesOrPatterns, 8, 120);
    const pinnedUnitOrModuleId = input.pinnedUnitOrModuleId
      ? sanitizeText(input.pinnedUnitOrModuleId, 160)
      : undefined;

    const updated: TeacherInterventionBrief = {
      ...brief,
      status: "responded",
      response,
      authority: "human_teacher",
      overrideStatus: "active",
      expiresAfterSessions,
      sessionsElapsed: 0,
      teacherInterventionNote: teacherNote,
      ...(targetPhonemesOrPatterns ? { targetPhonemesOrPatterns } : {}),
      ...(pinnedUnitOrModuleId ? { pinnedUnitOrModuleId } : {}),
    };

    await Promise.all([
      ref.set(stripUndefined(updated), { merge: true }),
      mirrorOrganizationIntervention(updated),
    ]);

    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    await evidenceRepository.append({
      contractVersion: "1",
      id: `learn_${brief.id}_teacher_response`,
      learnerId: brief.learnerId,
      organizationId: brief.organizationId,
      source: {
        product: "learn",
        courseId: brief.courseId,
        ...(brief.recentLessonId ? { lessonId: brief.recentLessonId } : {}),
        ...(response.recommendedActivityId ? { activityId: response.recommendedActivityId } : {}),
      },
      type: "correction_outcome",
      observedAt: response.respondedAt,
      dataClassification: "sensitive",
      payload: {
        event: "teacher_intervention.responded",
        interventionId: brief.id,
        authority: "human_teacher",
        expiresAfterSessions,
        priority: response.priority,
        recommendedAction: response.recommendedAction,
        expertEscalationRequested: response.expertEscalationRequested,
      },
      provenance: {
        method: "teacher_reported",
        actorId: actor.uid,
      },
    });

    try {
      await refreshLearnerIntelligence({ learnerId: brief.learnerId, organizationId: brief.organizationId });
    } catch (error) {
      console.error("Learner intelligence refresh failed after teacher intervention.", error);
    }

    return updated;
  },

  async listForTeacher(actor: AuthenticatedActor, courseId: string): Promise<TeacherInterventionBrief[]> {
    await requireTeacherCourseAccess(actor, courseId);
    const snapshot = await getServerFirestore().collection("teacher-interventions").where("courseId", "==", courseId).get();
    return snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as TeacherInterventionBrief)
      .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  },

  async listForLearner(actor: AuthenticatedActor): Promise<TeacherInterventionBrief[]> {
    const snapshot = await getServerFirestore().collection("teacher-interventions").where("learnerId", "==", actor.uid).get();
    return snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as TeacherInterventionBrief)
      .filter((item) => item.status === "responded" && item.response)
      .sort((first, second) => (second.response?.respondedAt ?? "").localeCompare(first.response?.respondedAt ?? ""));
  },
};
