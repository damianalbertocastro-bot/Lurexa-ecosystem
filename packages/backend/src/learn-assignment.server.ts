import type { AssignmentV1, AssignmentSubmissionV1, LearnClassV1, LearnClassMemberV1, LearningEvidence, Course } from "@lurexa/types";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import type { AuthenticatedActor } from "./course-platform.server";
import { getEducatorCourseAccessDecision } from "./educator-access.server";
import { CourseEnrollmentIndexService } from "./core/course-enrollment-index.server";
import { getServerFirestore } from "./firebase-admin.server";

function required(value: unknown, label: string, max = 500): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max || value.includes("/")) {
    throw new Error(`Invalid ${label}.`);
  }
  return value.trim();
}

async function courseAndAccess(actor: AuthenticatedActor, courseId: string) {
  const database = getServerFirestore();
  const snapshot = await database.collection("courses").doc(courseId).get();
  if (!snapshot.exists) throw new Error("Learn course not found.");
  const course = { id: snapshot.id, ...snapshot.data() } as Course;
  const decision = await getEducatorCourseAccessDecision({ userId: actor.uid, course });
  if (!decision.allowed) throw new Error("Exact-course teaching authorization is required.");
  return course;
}

async function classAndTeacher(actor: AuthenticatedActor, classId: string) {
  const database = getServerFirestore();
  const snapshot = await database.collection("learn-classes").doc(classId).get();
  if (!snapshot.exists) throw new Error("Learn instructional class not found.");
  const learnClass = { id: snapshot.id, ...snapshot.data() } as LearnClassV1;
  if (learnClass.teacherId !== actor.uid) throw new Error("You do not manage this Learn class.");
  await courseAndAccess(actor, learnClass.courseId);
  return learnClass;
}

export class LearnAssignmentService {
  static async createClass(actor: AuthenticatedActor, input: { courseId: unknown; name: unknown; learnerIds: unknown }): Promise<LearnClassV1> {
    const courseId = required(input.courseId, "course identifier", 128);
    const name = required(input.name, "class name", 120);
    const course = await courseAndAccess(actor, courseId);
    if (!Array.isArray(input.learnerIds) || input.learnerIds.length === 0 || input.learnerIds.length > 100
      || !input.learnerIds.every((id) => typeof id === "string" && id.trim() && !id.includes("/"))) {
      throw new Error("A class must include between 1 and 100 valid enrolled learners.");
    }
    const learnerIds = [...new Set(input.learnerIds as string[])];
    const database = getServerFirestore();
    const enrollments = await CourseEnrollmentIndexService.listCourseEnrollments(courseId);
    for (const learnerId of learnerIds) {
      const membership = await database.collection("organizations").doc(course.orgId).collection("members").doc(learnerId).get();
      const enrollment = enrollments.find((entry) => entry.learnerId === learnerId && entry.status === "active");
      if (!membership.exists || membership.data()?.role !== "student" || !enrollment) {
        throw new Error("Every class learner must be an active student member and actively enrolled in this exact course.");
      }
    }
    const reference = database.collection("learn-classes").doc();
    const now = new Date().toISOString();
    const result: LearnClassV1 = {
      contractVersion: "1", id: reference.id, organizationId: course.orgId, courseId,
      teacherId: actor.uid, name, status: "active", learnerIds, createdAt: now, updatedAt: now,
    };
    const batch = database.batch();
    batch.create(reference, result);
    for (const learnerId of learnerIds) {
      const member: LearnClassMemberV1 = {
        classId: reference.id, courseId, organizationId: course.orgId, learnerId,
        status: "active", joinedAt: now, updatedAt: now,
      };
      batch.create(reference.collection("members").doc(learnerId), member);
    }
    await batch.commit();
    return result;
  }

  static async listClassesForTeacher(actor: AuthenticatedActor, courseIdValue?: unknown): Promise<LearnClassV1[]> {
    const database = getServerFirestore();
    const courseId = typeof courseIdValue === "string" && courseIdValue.trim() ? courseIdValue.trim() : null;
    const snapshot = await database.collection("learn-classes").where("teacherId", "==", actor.uid).get();
    const classes = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as LearnClassV1)
      .filter((item) => item.status === "active" && (!courseId || item.courseId === courseId));
    const authorized: LearnClassV1[] = [];
    for (const item of classes) {
      try { await courseAndAccess(actor, item.courseId); authorized.push(item); } catch { /* stale/revoked access is excluded */ }
    }
    return authorized;
  }

  static async createAssignment(actor: AuthenticatedActor, input: Record<string, unknown>): Promise<AssignmentV1> {
    const classId = required(input.classId, "class identifier", 128);
    const learnClass = await classAndTeacher(actor, classId);
    const title = required(input.title, "assignment title", 160);
    const description = typeof input.description === "string" ? input.description.trim().slice(0, 2000) : "";
    const instructions = required(input.instructions, "assignment instructions", 5000);
    const targetType = input.targetType;
    if (!["lesson_stage", "speaking_task", "coach_pack", "custom_prompt"].includes(String(targetType))) throw new Error("Invalid assignment target type.");
    const dueDate = required(input.dueDate, "due date", 64);
    if (!Number.isFinite(Date.parse(dueDate))) throw new Error("Invalid assignment due date.");
    const targetLevel = input.targetLevel;
    if (!["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"].includes(String(targetLevel))) throw new Error("Invalid CEFR target level.");
    if (!Array.isArray(input.rubric) || input.rubric.length > 12) throw new Error("Assignment rubric must contain at most 12 criteria.");
    const rubric = input.rubric.map((entry) => {
      if (typeof entry !== "object" || entry === null) throw new Error("Invalid rubric criterion.");
      const item = entry as Record<string, unknown>;
      const maxScore = Number(item.maxScore), weight = Number(item.weight);
      if (!Number.isFinite(maxScore) || maxScore <= 0 || maxScore > 100 || !Number.isFinite(weight) || weight <= 0 || weight > 1) {
        throw new Error("Invalid rubric score or weight.");
      }
      return { id: required(item.id, "rubric criterion identifier", 64), name: required(item.name, "rubric criterion name", 120),
        description: typeof item.description === "string" ? item.description.slice(0, 500) : "", maxScore, weight };
    });
    const database = getServerFirestore();
    const reference = database.collection("learn-assignments").doc();
    const now = new Date().toISOString();
    const assignment: AssignmentV1 = {
      contractVersion: "1", id: reference.id, organizationId: learnClass.organizationId, courseId: learnClass.courseId,
      classId, teacherId: actor.uid, title, description, instructions, targetType: targetType as AssignmentV1["targetType"],
      targetRef: typeof input.targetRef === "string" ? input.targetRef.slice(0, 160) : "",
      targetLevel: targetLevel as AssignmentV1["targetLevel"], dueDate: new Date(dueDate).toISOString(),
      status: "draft", rubric, createdAt: now, updatedAt: now,
    };
    await reference.create(assignment);
    return assignment;
  }

  static async publishAssignment(actor: AuthenticatedActor, assignmentIdValue: unknown): Promise<AssignmentV1> {
    const assignmentId = required(assignmentIdValue, "assignment identifier", 128);
    const database = getServerFirestore();
    const reference = database.collection("learn-assignments").doc(assignmentId);
    const snapshot = await reference.get();
    if (!snapshot.exists) throw new Error("Learn assignment not found.");
    const assignment = snapshot.data() as AssignmentV1;
    if (assignment.teacherId !== actor.uid) throw new Error("You do not manage this assignment.");
    await classAndTeacher(actor, assignment.classId);
    if (assignment.status !== "draft") throw new Error("Only draft assignments can be published.");
    const updated = { ...assignment, status: "published" as const, updatedAt: new Date().toISOString() };
    await reference.set(updated);
    return updated;
  }

  static async listAssignmentsForClass(actor: AuthenticatedActor, classIdValue: unknown): Promise<AssignmentV1[]> {
    const classId = required(classIdValue, "class identifier", 128);
    await classAndTeacher(actor, classId);
    const snapshot = await getServerFirestore().collection("learn-assignments").where("classId", "==", classId).get();
    return snapshot.docs.map((doc) => doc.data() as AssignmentV1).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  static async listStudentAssignments(actor: AuthenticatedActor): Promise<Array<{ assignment: AssignmentV1; submission?: AssignmentSubmissionV1 }>> {
    const database = getServerFirestore();
    const classes = await database.collection("learn-classes").where("learnerIds", "array-contains", actor.uid).get();
    const output: Array<{ assignment: AssignmentV1; submission?: AssignmentSubmissionV1 }> = [];
    for (const classDoc of classes.docs) {
      const classData = classDoc.data() as LearnClassV1;
      if (classData.status !== "active") continue;
      const [member, organizationMember, enrollments] = await Promise.all([
        classDoc.ref.collection("members").doc(actor.uid).get(),
        database.collection("organizations").doc(classData.organizationId).collection("members").doc(actor.uid).get(),
        CourseEnrollmentIndexService.listCourseEnrollments(classData.courseId),
      ]);
      const activeEnrollment = enrollments.some((entry) => entry.learnerId === actor.uid && entry.status === "active");
      if (!member.exists || member.data()?.status !== "active" || !organizationMember.exists
        || organizationMember.data()?.role !== "student" || !activeEnrollment) continue;
      const assignments = await database.collection("learn-assignments").where("classId", "==", classDoc.id).get();
      for (const assignmentDoc of assignments.docs) {
        if (assignmentDoc.data()?.status !== "published") continue;
        const assignment = assignmentDoc.data() as AssignmentV1;
        const submissionDoc = await assignmentDoc.ref.collection("submissions").doc(actor.uid).get();
        output.push({ assignment, ...(submissionDoc.exists ? { submission: submissionDoc.data() as AssignmentSubmissionV1 } : {}) });
      }
    }
    return output.sort((a, b) => a.assignment.dueDate.localeCompare(b.assignment.dueDate));
  }

  static async submitAssignment(actor: AuthenticatedActor, input: { assignmentId: unknown; payload: unknown }): Promise<AssignmentSubmissionV1> {
    const assignmentId = required(input.assignmentId, "assignment identifier", 128);
    if (typeof input.payload !== "object" || input.payload === null || Array.isArray(input.payload)) throw new Error("Invalid submission payload.");
    const payload = input.payload as Record<string, unknown>;
    const textResponse = typeof payload.textResponse === "string" ? payload.textResponse.trim().slice(0, 10000) : undefined;
    const audioUrl = typeof payload.audioUrl === "string" ? payload.audioUrl.trim() : undefined;
    if (!textResponse && !audioUrl) throw new Error("A text response or uploaded audio reference is required.");
    if (audioUrl && !/^https:\/\/.+/.test(audioUrl)) throw new Error("Audio submissions must use an authorized HTTPS media URL.");
    const database = getServerFirestore();
    const assignmentRef = database.collection("learn-assignments").doc(assignmentId);
    const assignmentSnapshot = await assignmentRef.get();
    if (!assignmentSnapshot.exists) throw new Error("Learn assignment not found.");
    const assignment = assignmentSnapshot.data() as AssignmentV1;
    if (assignment.status !== "published") throw new Error("This assignment is not open for submission.");
    const classRef = database.collection("learn-classes").doc(assignment.classId);
    const classSnapshot = await classRef.get();
    const classMember = await classRef.collection("members").doc(actor.uid).get();
    if (!classSnapshot.exists || classSnapshot.data()?.status !== "active" || !classMember.exists || classMember.data()?.status !== "active") {
      throw new Error("You are not an active learner in this Learn class.");
    }
    const currentEnrollment = (await CourseEnrollmentIndexService.listCourseEnrollments(assignment.courseId))
      .find((entry) => entry.learnerId === actor.uid && entry.status === "active");
    if (!currentEnrollment) throw new Error("An active enrollment in this Learn course is required.");
    const member = await database.collection("organizations").doc(assignment.organizationId).collection("members").doc(actor.uid).get();
    if (!member.exists || member.data()?.role !== "student") throw new Error("An active student organization membership is required.");
    const now = new Date().toISOString();
    const userSnapshot = await database.collection("users").doc(actor.uid).get();
    const studentName = typeof userSnapshot.data()?.displayName === "string" ? userSnapshot.data()!.displayName : "Learner";
    const submissionRef = assignmentRef.collection("submissions").doc(actor.uid);
    const existing = await submissionRef.get();
    if (existing.exists && (existing.data() as AssignmentSubmissionV1).status === "graded") {
      throw new Error("A graded submission cannot be replaced.");
    }
    const normalizedPayload = { ...(textResponse ? { textResponse } : {}), ...(audioUrl ? { audioUrl } : {}),
      ...(typeof payload.audioDurationMs === "number" && payload.audioDurationMs >= 0 ? { audioDurationMs: Math.min(payload.audioDurationMs, 600000) } : {}) };
    const existingSubmission = existing.exists ? existing.data() as AssignmentSubmissionV1 : null;
    const submission: AssignmentSubmissionV1 = existingSubmission
      && JSON.stringify(existingSubmission.payload) === JSON.stringify(normalizedPayload)
      ? existingSubmission
      : {
      contractVersion: "1", id: actor.uid, assignmentId, studentId: actor.uid,
      studentName, organizationId: assignment.organizationId, classId: assignment.classId,
      status: "submitted", payload: normalizedPayload,
      submittedAt: now, updatedAt: now,
    };
    await submissionRef.set(submission);
    const evidence: LearningEvidence = {
      contractVersion: "1",
      id: `learn_assignment_submission_${assignmentId}_${actor.uid}_${Date.parse(submission.submittedAt)}`,
      learnerId: actor.uid,
      organizationId: assignment.organizationId,
      source: { product: "learn", courseId: assignment.courseId, activityId: assignmentId },
      type: "activity_result",
      observedAt: submission.submittedAt,
      dataClassification: "standard",
      payload: { assignmentId, classId: assignment.classId, submitted: true, dueDate: assignment.dueDate },
      provenance: { method: "learner_reported", actorId: actor.uid },
    };
    await new FirestoreLearningEvidenceRepository().append(evidence);
    return submission;
  }

  static async listSubmissionsForAssignment(actor: AuthenticatedActor, assignmentIdValue: unknown): Promise<AssignmentSubmissionV1[]> {
    const assignmentId = required(assignmentIdValue, "assignment identifier", 128);
    const assignmentRef = getServerFirestore().collection("learn-assignments").doc(assignmentId);
    const assignmentSnapshot = await assignmentRef.get();
    if (!assignmentSnapshot.exists) throw new Error("Learn assignment not found.");
    const assignment = assignmentSnapshot.data() as AssignmentV1;
    if (assignment.teacherId !== actor.uid) throw new Error("You do not manage this assignment.");
    await classAndTeacher(actor, assignment.classId);
    const submissions = await assignmentRef.collection("submissions").get();
    return submissions.docs.map((doc) => doc.data() as AssignmentSubmissionV1);
  }

  static async gradeSubmission(actor: AuthenticatedActor, input: { assignmentId: unknown; learnerId: unknown; score: unknown; maxScore: unknown; feedback: unknown }): Promise<AssignmentSubmissionV1> {
    const assignmentId = required(input.assignmentId, "assignment identifier", 128);
    const learnerId = required(input.learnerId, "learner identifier", 128);
    const score = Number(input.score), maxScore = Number(input.maxScore);
    const feedback = required(input.feedback, "grading feedback", 3000);
    if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0 || score < 0 || score > maxScore || maxScore > 1000) {
      throw new Error("Invalid grade.");
    }
    const database = getServerFirestore();
    const assignmentRef = database.collection("learn-assignments").doc(assignmentId);
    const assignmentSnapshot = await assignmentRef.get();
    if (!assignmentSnapshot.exists) throw new Error("Learn assignment not found.");
    const assignment = assignmentSnapshot.data() as AssignmentV1;
    if (assignment.teacherId !== actor.uid) throw new Error("You do not manage this assignment.");
    await classAndTeacher(actor, assignment.classId);
    const submissionRef = assignmentRef.collection("submissions").doc(learnerId);
    const submissionSnapshot = await submissionRef.get();
    if (!submissionSnapshot.exists) throw new Error("Learner submission not found.");
    const now = new Date().toISOString();
    const updated: AssignmentSubmissionV1 = {
      ...(submissionSnapshot.data() as AssignmentSubmissionV1),
      status: "graded",
      teacherGrade: { score, maxScore, feedback, gradedBy: actor.uid, gradedAt: now },
      updatedAt: now,
    };
    await submissionRef.set(updated);
    const evidence: LearningEvidence = {
      contractVersion: "1",
      id: `learn_assignment_grade_${assignmentId}_${learnerId}_${Date.parse(now)}`,
      learnerId,
      organizationId: assignment.organizationId,
      source: { product: "learn", courseId: assignment.courseId, activityId: assignmentId },
      type: "assessment_result",
      observedAt: now,
      dataClassification: "standard",
      payload: { assignmentId, classId: assignment.classId, score, maxScore, scorePercent: Math.round((score / maxScore) * 100) },
      provenance: { method: "teacher_reported", actorId: actor.uid },
    };
    await new FirestoreLearningEvidenceRepository().append(evidence);
    return updated;
  }
}
