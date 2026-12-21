import { FieldValue } from "firebase-admin/firestore";
import type { LearnerRecommendationAction, StudentProgress } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { getScopedLearnerContext } from "./learner-context.server";
import {
  CoursePlatformService,
  resolveLessonAlias,
  type AuthenticatedActor,
  type LearnerDashboardSummary,
} from "./course-platform.server";

export interface IntelligentLearnerDashboardSummary extends LearnerDashboardSummary {
  nextStep: LearnerRecommendationAction | null;
}

async function attachAttemptAnswer(
  actor: AuthenticatedActor,
  courseId: string,
  lessonId: string,
  activityId: string,
  answer: string | string[]
): Promise<void> {
  const canonicalLessonId = resolveLessonAlias(lessonId);
  const firestore = getServerFirestore();
  const reference = firestore.collection("progress").doc(`${actor.uid}_${canonicalLessonId}`);

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) return;

    const progress = snapshot.data() as StudentProgress;
    const attempts = [...progress.attempts];
    for (let index = attempts.length - 1; index >= 0; index -= 1) {
      if (attempts[index]?.quizId === activityId) {
        attempts[index] = {
          ...attempts[index],
          activityId,
          courseId,
          lessonId: canonicalLessonId,
          answer,
        };
        break;
      }
    }

    transaction.set(
      reference,
      { attempts, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
  });
}

export const LearnProgressService = {
  async getLearnerDashboard(actor: AuthenticatedActor): Promise<IntelligentLearnerDashboardSummary> {
    const [dashboard, scopedContext] = await Promise.all([
      CoursePlatformService.getLearnerDashboard(actor),
      getScopedLearnerContext({
        actorId: actor.uid,
        request: {
          contractVersion: "1",
          learnerId: actor.uid,
          requestingProduct: "learn",
          purpose: "learn_adaptive_practice",
          domains: ["recommendation"],
        },
      }),
    ]);
    const progressSnapshots = await getServerFirestore()
      .collection("progress")
      .where("studentId", "==", actor.uid)
      .get();
    const resumable = progressSnapshots.docs
      .map((snapshot) => snapshot.data() as StudentProgress)
      .filter((entry) => !entry.completed && (entry.status === "in_progress" || typeof entry.startedAt === "string"))
      .sort((first, second) => second.lastAccessedAt.localeCompare(first.lastAccessedAt));

    for (const entry of resumable) {
      const courseSummary = dashboard.courses.find(({ course }) => course.id === entry.courseId);
      if (!courseSummary) continue;
      try {
        const { lesson } = await CoursePlatformService.getLesson(actor, entry.courseId, entry.lessonId);
        courseSummary.nextLesson = lesson;
      } catch {
        // Ignore stale progress that no longer points to an accessible published lesson.
      }
    }

    const candidate = scopedContext.context.recommendations?.[0] ?? null;
    let nextStep: LearnerRecommendationAction | null = candidate;
    if (candidate?.courseId && candidate.lessonId) {
      try {
        await CoursePlatformService.getLesson(actor, candidate.courseId, candidate.lessonId);
      } catch {
        nextStep = null;
      }
    }

    return { ...dashboard, nextStep };
  },

  async startLesson(
    actor: AuthenticatedActor,
    courseId: string,
    lessonId: string
  ): Promise<StudentProgress> {
    const { lesson, progress } = await CoursePlatformService.getLesson(actor, courseId, lessonId);
    if (progress?.completed) return { ...progress, status: "completed" };

    const canonicalLessonId = lesson.id || resolveLessonAlias(lessonId);
    const now = new Date().toISOString();
    const reference = getServerFirestore().collection("progress").doc(`${actor.uid}_${canonicalLessonId}`);
    const record: StudentProgress = {
      id: reference.id,
      studentId: actor.uid,
      lessonId: canonicalLessonId,
      moduleId: lesson.moduleId,
      courseId,
      completed: false,
      status: "in_progress",
      startedAt: progress?.startedAt ?? now,
      timeSpentSeconds: progress?.timeSpentSeconds ?? 0,
      attempts: progress?.attempts ?? [],
      ...(typeof progress?.bestScore === "number" ? { bestScore: progress.bestScore } : {}),
      lastAccessedAt: now,
    };

    try {
      await reference.set(
      { ...record, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
    } catch (saveError) {
      console.warn("Could not persist startLesson progress to Firestore (edge or unenv constraint):", saveError);
    }

    return record;
  },

  async submitQuizAttempt(
    actor: AuthenticatedActor,
    courseId: string,
    lessonId: string,
    quizId: string,
    answer: string
  ) {
    const result = await CoursePlatformService.submitQuizAttempt(actor, courseId, lessonId, quizId, answer);
    await attachAttemptAnswer(actor, courseId, lessonId, quizId, answer);
    return result;
  },

  async submitActivityAttempt(
    actor: AuthenticatedActor,
    courseId: string,
    lessonId: string,
    activityId: string,
    answers: string[]
  ) {
    const result = await CoursePlatformService.submitActivityAttempt(actor, courseId, lessonId, activityId, answers);
    await attachAttemptAnswer(actor, courseId, lessonId, activityId, answers);
    return result;
  },

  async submitShortResponse(
    actor: AuthenticatedActor,
    courseId: string,
    lessonId: string,
    activityId: string,
    response: string
  ) {
    const result = await CoursePlatformService.submitShortResponse(actor, courseId, lessonId, activityId, response);
    await attachAttemptAnswer(actor, courseId, lessonId, activityId, response);
    return result;
  },

  async completeLesson(
    actor: AuthenticatedActor,
    courseId: string,
    lessonId: string,
    timeSpentSeconds: number
  ): Promise<StudentProgress> {
    const completed = await CoursePlatformService.completeLesson(actor, courseId, lessonId, timeSpentSeconds);
    const completedAt = completed.lastAccessedAt;
    const normalized: StudentProgress = {
      ...completed,
      status: "completed",
      completedAt,
    };
    await getServerFirestore().collection("progress").doc(completed.id).set(
      {
        status: "completed",
        completedAt,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    return normalized;
  },
};
