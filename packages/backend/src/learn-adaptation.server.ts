import type {
  LearnerRecommendationAction,
  LearningEvidence,
  NextLearningAction,
  RetrievalSchedule,
  TeacherInterventionBrief,
} from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { CoursePlatformService } from "./course-platform.server";
import { getServerFirestore } from "./firebase-admin.server";
import { getScopedLearnerContext } from "./learner-context.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";

export interface AdaptiveIntervalPlan {
  intervalsDays: readonly number[];
  tier: "fragile_reinforcement" | "developing_consolidation" | "mastery_expansion";
  rationale: string;
  firstAttemptAccuracyPercent: number | null;
  hintsOrRetries: number;
  phonemeRecurrenceCount: number;
}

export interface DailyWarmupItem {
  scheduleId: string;
  courseId: string;
  lessonId: string;
  dueAt: string;
  intervalDays: number;
  estimatedMinutes: number;
  priority: "overdue" | "due_today" | "upcoming_reinforcement";
  reason: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Evidence-weighted spaced retrieval scheduler (1d / 3d / 7d / 14d / 30d).
 * Distinguishes unassisted first-attempt accuracy from scaffolded retries
 * and shortens intervals when Dominican Spanish / L1 phonological transfer
 * friction recurs.
 */
export function computeAdaptiveRetrievalIntervals(
  evidence: LearningEvidence[],
  lessonId: string,
): AdaptiveIntervalPlan {
  const lessonEvidence = evidence.filter(
    (item) =>
      item.source.lessonId === lessonId &&
      (item.type === "activity_result" || item.type === "assessment_result" || item.type === "curriculum_progress"),
  );

  let firstAttemptTotal = 0;
  let firstAttemptCorrect = 0;
  let hintsOrRetries = 0;
  let completedRetrievals = 0;

  for (const item of lessonEvidence) {
    const payload = asRecord(item.payload);
    if (!payload) continue;

    if (item.type === "curriculum_progress" && payload.event === "retrieval.completed") {
      completedRetrievals += 1;
      continue;
    }

    const hintsUsed = typeof payload.hintsUsed === "number" ? payload.hintsUsed : 0;
    const attempts = typeof payload.attempts === "number" ? payload.attempts : 1;
    if (hintsUsed > 0 || attempts > 1) {
      hintsOrRetries += Math.max(1, hintsUsed + Math.max(0, attempts - 1));
    }

    if (typeof payload.firstAttemptPassed === "boolean") {
      firstAttemptTotal += 1;
      if (payload.firstAttemptPassed && hintsUsed === 0) firstAttemptCorrect += 1;
    } else if (typeof payload.firstAttemptCorrect === "boolean") {
      firstAttemptTotal += 1;
      if (payload.firstAttemptCorrect && hintsUsed === 0) firstAttemptCorrect += 1;
    } else if (typeof payload.passed === "boolean") {
      firstAttemptTotal += 1;
      if (payload.passed && hintsUsed === 0 && attempts <= 1) firstAttemptCorrect += 1;
    } else if (typeof payload.score === "number" && typeof payload.maxScore === "number" && payload.maxScore > 0) {
      firstAttemptTotal += 1;
      if ((payload.score / payload.maxScore) >= 0.8 && hintsUsed === 0 && attempts <= 1) firstAttemptCorrect += 1;
    }
  }

  const phonemeRecurrenceCount = evidence.filter((item) => {
    if (item.type !== "pronunciation_observation" && item.type !== "fluency_observation") return false;
    const payload = asRecord(item.payload);
    if (!payload) return false;
    const recurring = payload.recurring === true || payload.transferPattern !== undefined || payload.l1Transfer === true;
    const lowIntelligibility = typeof payload.intelligibilityScore === "number" && payload.intelligibilityScore < 75;
    return recurring || lowIntelligibility;
  }).length;

  const firstAttemptAccuracyPercent =
    firstAttemptTotal > 0 ? Math.round((firstAttemptCorrect / firstAttemptTotal) * 100) : null;

  if (
    (firstAttemptAccuracyPercent !== null && firstAttemptAccuracyPercent < 60) ||
    hintsOrRetries >= 2 ||
    phonemeRecurrenceCount >= 2
  ) {
    return {
      intervalsDays: [1, 3, 7],
      tier: "fragile_reinforcement",
      rationale:
        phonemeRecurrenceCount >= 2
          ? "Shortened 1d/3d/7d spacing because recurring pronunciation/L1 transfer friction was observed."
          : "Shortened 1d/3d/7d spacing based on first-attempt friction or hint-assisted retries.",
      firstAttemptAccuracyPercent,
      hintsOrRetries,
      phonemeRecurrenceCount,
    };
  }

  if (firstAttemptAccuracyPercent !== null && firstAttemptAccuracyPercent >= 85 && hintsOrRetries === 0 && completedRetrievals >= 1) {
    return {
      intervalsDays: [7, 14, 30],
      tier: "mastery_expansion",
      rationale: "Expanded 7d/14d/30d spacing after sustained unassisted first-attempt accuracy and prior retrieval success.",
      firstAttemptAccuracyPercent,
      hintsOrRetries,
      phonemeRecurrenceCount,
    };
  }

  return {
    intervalsDays: [2, 7, 14],
    tier: "developing_consolidation",
    rationale: "Standard 2d/7d/14d consolidation schedule calibrated to developing retention evidence.",
    firstAttemptAccuracyPercent,
    hintsOrRetries,
    phonemeRecurrenceCount,
  };
}

/**
 * Prioritizes due and near-term retrieval checks into a compact 2-minute daily warmup queue.
 */
export function buildDailyWarmupQueue(
  schedules: RetrievalSchedule[],
  nowIso: string = new Date().toISOString(),
  maxItems = 3,
): DailyWarmupItem[] {
  const nowMs = Date.parse(nowIso);
  const oneDayMs = 24 * 60 * 60 * 1000;

  return schedules
    .filter((item) => item.status === "scheduled" || item.status === "due")
    .map((item): DailyWarmupItem => {
      const dueMs = Date.parse(item.dueAt);
      const diffMs = dueMs - nowMs;
      const priority: DailyWarmupItem["priority"] =
        diffMs <= -oneDayMs ? "overdue" : diffMs <= oneDayMs ? "due_today" : "upcoming_reinforcement";
      return {
        scheduleId: item.id,
        courseId: item.courseId,
        lessonId: item.lessonId,
        dueAt: item.dueAt,
        intervalDays: item.intervalDays,
        estimatedMinutes: 2,
        priority,
        reason:
          priority === "overdue"
            ? `Overdue ${item.intervalDays}-day recall check — quick active retrieval protects long-term memory.`
            : priority === "due_today"
              ? `Scheduled ${item.intervalDays}-day recall check due today.`
              : `Upcoming ${item.intervalDays}-day consolidation review.`,
      };
    })
    .filter((item) => item.priority !== "upcoming_reinforcement" || Date.parse(item.dueAt) - nowMs <= 3 * oneDayMs)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .slice(0, maxItems);
}

function scheduleId(learnerId: string, lessonId: string, intervalDays: number): string {
  return `retrieval_${learnerId}_${lessonId}_${intervalDays}d`.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function addDays(iso: string, days: number): string {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

async function getOrganizationId(courseId: string): Promise<string> {
  const snapshot = await getServerFirestore().collection("courses").doc(courseId).get();
  if (!snapshot.exists) throw new Error("Course not found.");
  const organizationId = snapshot.data()?.orgId;
  if (typeof organizationId !== "string" || !organizationId) throw new Error("Course organization is unavailable.");
  return organizationId;
}

async function latestTeacherRecommendation(learnerId: string): Promise<TeacherInterventionBrief | null> {
  const snapshot = await getServerFirestore()
    .collection("teacher-interventions")
    .where("learnerId", "==", learnerId)
    .get();
  const responded = snapshot.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }) as TeacherInterventionBrief)
    .filter((item) => item.status === "responded" && item.response)
    .sort((first, second) => (second.response?.respondedAt ?? "").localeCompare(first.response?.respondedAt ?? ""));
  return responded[0] ?? null;
}

function retrievalRecommendation(schedule: RetrievalSchedule): LearnerRecommendationAction {
  return {
    outcome: "reinforce",
    label: `Retrieve this lesson after ${schedule.intervalDays} ${schedule.intervalDays === 1 ? "day" : "days"}`,
    reason: "Delayed recall is due. Try to produce the target language before rereading so retention evidence stays meaningful.",
    courseId: schedule.courseId,
    lessonId: schedule.lessonId,
  };
}

function teacherRecommendationAction(brief: TeacherInterventionBrief): LearnerRecommendationAction | null {
  if (!brief.response) return null;
  return {
    outcome: "targeted_practice",
    label: brief.response.recommendedAction,
    reason: `Your teacher prioritized ${brief.response.priority} based on recent learning evidence.`,
    courseId: brief.courseId,
    ...(brief.recentLessonId ? { lessonId: brief.recentLessonId } : {}),
    ...(brief.response.recommendedActivityId ? { activityId: brief.response.recommendedActivityId } : {}),
  };
}

export const LearnAdaptationService = {
  async scheduleLessonRetrieval(actor: AuthenticatedActor, courseId: string, lessonId: string): Promise<RetrievalSchedule[]> {
    await CoursePlatformService.getLesson(actor, courseId, lessonId);
    const organizationId = await getOrganizationId(courseId);
    const database = getServerFirestore();
    const createdAt = new Date().toISOString();

    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    const evidence = await evidenceRepository.listByLearner(actor.uid, organizationId).catch(() => [] as LearningEvidence[]);
    const adaptivePlan = computeAdaptiveRetrievalIntervals(evidence, lessonId);

    const schedules = adaptivePlan.intervalsDays.map((intervalDays): RetrievalSchedule => ({
      id: scheduleId(actor.uid, lessonId, intervalDays),
      learnerId: actor.uid,
      organizationId,
      courseId,
      lessonId,
      dueAt: addDays(createdAt, intervalDays),
      intervalDays,
      status: "scheduled",
      createdAt,
    }));

    await Promise.all(schedules.map(async (schedule) => {
      const ref = database.collection("retrieval-schedules").doc(schedule.id);
      const existing = await ref.get();
      if (!existing.exists || ["completed", "superseded"].includes(existing.data()?.status as string)) {
        await ref.set(schedule);
      }
    }));
    return schedules;
  },

  async completeRetrieval(actor: AuthenticatedActor, scheduleIdValue: string): Promise<RetrievalSchedule> {
    const ref = getServerFirestore().collection("retrieval-schedules").doc(scheduleIdValue);
    const snapshot = await ref.get();
    if (!snapshot.exists) throw new Error("Retrieval schedule not found.");
    const schedule = { ...snapshot.data(), id: snapshot.id } as RetrievalSchedule;
    if (schedule.learnerId !== actor.uid) throw new Error("You do not have access to this retrieval schedule.");
    if (schedule.status === "completed") return schedule;
    if (schedule.dueAt > new Date().toISOString()) throw new Error("This retrieval check is not due yet.");

    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    const evidence = await evidenceRepository.listByLearner(actor.uid, schedule.organizationId);
    const freshRetrievalEvidence = evidence.some((item) =>
      item.source.courseId === schedule.courseId
      && item.source.lessonId === schedule.lessonId
      && (item.type === "activity_result" || item.type === "assessment_result")
      && item.observedAt >= schedule.dueAt,
    );
    if (!freshRetrievalEvidence) {
      throw new Error("Complete at least one lesson activity now before finishing this retrieval check.");
    }

    const completed: RetrievalSchedule = {
      ...schedule,
      status: "completed",
      completedAt: new Date().toISOString(),
    };
    await ref.set(completed, { merge: true });

    await evidenceRepository.append({
      contractVersion: "1",
      id: `learn_${schedule.id}_completed`,
      learnerId: actor.uid,
      organizationId: schedule.organizationId,
      source: { product: "learn", courseId: schedule.courseId, lessonId: schedule.lessonId },
      type: "curriculum_progress",
      observedAt: completed.completedAt!,
      dataClassification: "standard",
      payload: {
        event: "retrieval.completed",
        intervalDays: schedule.intervalDays,
        scheduleId: schedule.id,
        freshEvidenceRequired: true,
      },
      provenance: { method: "system_observed", actorId: actor.uid },
    });

    // If learner completed a shorter interval cleanly, schedule the next expanding retention checkpoint
    const nextInterval = schedule.intervalDays <= 1 ? 3 : schedule.intervalDays <= 3 ? 7 : schedule.intervalDays <= 7 ? 14 : schedule.intervalDays <= 14 ? 30 : null;
    if (nextInterval) {
      const nextSchedule: RetrievalSchedule = {
        id: scheduleId(actor.uid, schedule.lessonId, nextInterval),
        learnerId: actor.uid,
        organizationId: schedule.organizationId,
        courseId: schedule.courseId,
        lessonId: schedule.lessonId,
        dueAt: addDays(completed.completedAt!, nextInterval),
        intervalDays: nextInterval,
        status: "scheduled",
        createdAt: completed.completedAt!,
      };
      const nextRef = getServerFirestore().collection("retrieval-schedules").doc(nextSchedule.id);
      const nextExisting = await nextRef.get();
      if (!nextExisting.exists) {
        await nextRef.set(nextSchedule);
      }
    }

    return completed;
  },

  async getDailyWarmup(actor: AuthenticatedActor): Promise<DailyWarmupItem[]> {
    const database = getServerFirestore();
    const scheduleSnapshot = await database.collection("retrieval-schedules").where("learnerId", "==", actor.uid).get();
    const schedules = scheduleSnapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as RetrievalSchedule);
    return buildDailyWarmupQueue(schedules);
  },

  async getNextAction(actor: AuthenticatedActor): Promise<NextLearningAction & { dailyWarmup?: DailyWarmupItem[] }> {
    const now = new Date().toISOString();
    const database = getServerFirestore();

    const [scheduleSnapshot, teacherBrief, scopedContext, evidence] = await Promise.all([
      database.collection("retrieval-schedules").where("learnerId", "==", actor.uid).get(),
      latestTeacherRecommendation(actor.uid),
      getScopedLearnerContext({
        actorId: actor.uid,
        request: {
          contractVersion: "1",
          learnerId: actor.uid,
          requestingProduct: "learn",
          purpose: "learn_adaptive_practice",
          domains: ["recommendation", "proficiency", "goal"],
        },
      }),
      new FirestoreLearningEvidenceRepository().listByLearner(actor.uid),
    ]);

    const allSchedules = scheduleSnapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as RetrievalSchedule);
    const dailyWarmup = buildDailyWarmupQueue(allSchedules, now);
    const due = allSchedules
      .filter((item) => item.status === "scheduled" && item.dueAt <= now)
      .sort((first, second) => first.dueAt.localeCompare(second.dueAt))[0];

    if (due) {
      return {
        kind: "retrieval",
        recommendation: retrievalRecommendation(due),
        scheduleId: due.id,
        dueAt: due.dueAt,
        dailyWarmup,
      };
    }

    if (teacherBrief) {
      const recommendation = teacherRecommendationAction(teacherBrief);
      if (recommendation) {
        return {
          kind: "teacher_recommendation",
          recommendation,
          interventionId: teacherBrief.id,
          dailyWarmup,
        };
      }
    }

    const mindRecommendation = scopedContext.context.recommendations?.[0];
    if (mindRecommendation) {
      return {
        kind: "mind_recommendation",
        recommendation: mindRecommendation,
        dailyWarmup,
      };
    }

    const latestEvidence = evidence.slice().sort((first, second) => second.observedAt.localeCompare(first.observedAt))[0];
    return {
      kind: "continue",
      recommendation: {
        outcome: "continue",
        label: "Continue your curriculum sequence",
        reason: "No delayed retrieval or teacher intervention is currently due.",
        ...(latestEvidence?.source.courseId ? { courseId: latestEvidence.source.courseId } : {}),
        ...(latestEvidence?.source.lessonId ? { lessonId: latestEvidence.source.lessonId } : {}),
      },
      dailyWarmup,
    };
  },
};
