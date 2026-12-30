import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { CourseApprovalService } from "@lurexa/backend/core/course-approval.server";
import { LearnProgressService } from "@lurexa/backend/learn-progress.server";
import type { ContentBlock, Course } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

function jsonNoStore(data: unknown, init?: ResponseInit): Response {
  return Response.json(data, {
    ...init,
    headers: {
      ...PRIVATE_NO_STORE,
      ...(init?.headers ?? {}),
    },
  });
}

function failure(error: unknown): Response {
  const rawMessage = error instanceof Error ? error.message : "Request failed.";
  const message = rawMessage.includes("unenv") || rawMessage.includes("not implemented") || rawMessage.includes("https.request") || rawMessage.includes("not extensible") || rawMessage.includes("credentials")
    ? "Edge runtime service temporarily constrained. Please retry or access platform services directly."
    : rawMessage;
  const normalized = message.toLocaleLowerCase();
  const status = message === "Authentication is required."
    ? 401
    : normalized.includes("do not have access") || normalized.includes("forbidden") || normalized.includes("self-approval")
      ? 403
      : normalized.includes("not found")
        ? 404
        : 400;
  return jsonNoStore({ error: message }, { status });
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const url = new URL(request.url);
    const courseId = url.searchParams.get("courseId");
    const lessonId = url.searchParams.get("lessonId");
    if (url.searchParams.get("courseApproverPreview") === "1") {
      return jsonNoStore(await CourseApprovalService.getApproverPreview(actor, url.searchParams.get("orgId")));
    }
    if (url.searchParams.get("studentDashboard") === "1") {
      return jsonNoStore(await LearnProgressService.getLearnerDashboard(actor));
    }
    if (url.searchParams.get("teacherDashboard") === "1") {
      return jsonNoStore(await CoursePlatformService.getTeacherCourses(actor));
    }
    if (courseId && lessonId) {
      try {
        return jsonNoStore(await CoursePlatformService.getLesson(actor, courseId, lessonId));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("do not have access") || message.includes("not published")) {
          throw err;
        }
        const fallback = CoursePlatformService.getFallbackLesson(courseId, lessonId);
        if (fallback) return jsonNoStore(fallback);
        throw err;
      }
    }
    return jsonNoStore(await CoursePlatformService.getLearnerCourses(actor));
  } catch (error) { return failure(error); }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Error("Invalid request body.");
    const payload = body as { action?: unknown; courseId?: unknown; lessonId?: unknown; quizId?: unknown; activityId?: unknown; answer?: unknown; answers?: unknown; response?: unknown; timeSpentSeconds?: unknown; title?: unknown; description?: unknown; subject?: unknown; moduleId?: unknown; contentBlocks?: unknown; order?: unknown; estimatedMinutes?: unknown; submissionNotes?: unknown; studioObjectIds?: unknown };
    if (payload.action === "startLesson" && typeof payload.courseId === "string" && typeof payload.lessonId === "string") {
      return jsonNoStore(await LearnProgressService.startLesson(actor, payload.courseId, payload.lessonId));
    }
    if (payload.action === "submitQuizAttempt" && typeof payload.courseId === "string" && typeof payload.lessonId === "string" && typeof payload.quizId === "string" && typeof payload.answer === "string") {
      return jsonNoStore(await LearnProgressService.submitQuizAttempt(actor, payload.courseId, payload.lessonId, payload.quizId, payload.answer));
    }
    if (payload.action === "submitActivityAttempt" && typeof payload.courseId === "string" && typeof payload.lessonId === "string" && typeof payload.activityId === "string" && Array.isArray(payload.answers) && payload.answers.every((answer) => typeof answer === "string")) {
      return jsonNoStore(await LearnProgressService.submitActivityAttempt(actor, payload.courseId, payload.lessonId, payload.activityId, payload.answers));
    }
    if (payload.action === "submitShortResponse" && typeof payload.courseId === "string" && typeof payload.lessonId === "string" && typeof payload.activityId === "string" && typeof payload.response === "string") {
      return jsonNoStore(await LearnProgressService.submitShortResponse(actor, payload.courseId, payload.lessonId, payload.activityId, payload.response));
    }
    if (payload.action === "createCourse" && typeof payload.title === "string" && typeof payload.description === "string" && ["english", "math", "science", "other"].includes(payload.subject as string)) {
      return jsonNoStore(await CoursePlatformService.createCourse(actor, payload.title, payload.description, payload.subject as Course["subject"]));
    }
    if (payload.action === "updateCourse" && typeof payload.courseId === "string" && typeof payload.title === "string" && typeof payload.description === "string") {
      return jsonNoStore(await CoursePlatformService.updateCourse(actor, payload.courseId, payload.title, payload.description));
    }
    if (payload.action === "addModule" && typeof payload.courseId === "string" && typeof payload.title === "string" && typeof payload.order === "number") {
      return jsonNoStore(await CoursePlatformService.addModule(actor, payload.courseId, payload.title, payload.order));
    }
    if (payload.action === "saveLesson" && typeof payload.moduleId === "string" && typeof payload.title === "string" && Array.isArray(payload.contentBlocks) && typeof payload.order === "number" && typeof payload.estimatedMinutes === "number") {
      return jsonNoStore(await CoursePlatformService.saveLesson(actor, payload.moduleId, payload.title, payload.contentBlocks as ContentBlock[], payload.order, payload.estimatedMinutes));
    }
    if (payload.action === "updateLesson" && typeof payload.lessonId === "string" && typeof payload.title === "string" && Array.isArray(payload.contentBlocks)) {
      return jsonNoStore(await CoursePlatformService.updateLesson(actor, payload.lessonId, payload.title, payload.contentBlocks as ContentBlock[]));
    }
    if (payload.action === "deleteLesson" && typeof payload.lessonId === "string") {
      await CoursePlatformService.deleteLesson(actor, payload.lessonId);
      return jsonNoStore({ ok: true });
    }
    if (payload.action === "submitCourseForApproval" && typeof payload.courseId === "string") {
      const submissionNotes = typeof payload.submissionNotes === "string" ? payload.submissionNotes : undefined;
      const studioObjectIds = Array.isArray(payload.studioObjectIds)
        ? payload.studioObjectIds.filter((id): id is string => typeof id === "string")
        : undefined;
      return jsonNoStore(await CourseApprovalService.submitForApproval(actor, payload.courseId, submissionNotes, studioObjectIds));
    }
    if (payload.action === "publishCourse" && typeof payload.courseId === "string") {
      await CoursePlatformService.publishCourse(actor, payload.courseId);
      return jsonNoStore({ ok: true });
    }
    if (typeof payload.courseId !== "string" || typeof payload.lessonId !== "string" || typeof payload.timeSpentSeconds !== "number") {
      throw new Error("courseId, lessonId, and timeSpentSeconds are required.");
    }
    return jsonNoStore(await LearnProgressService.completeLesson(actor, payload.courseId, payload.lessonId, payload.timeSpentSeconds));
  } catch (error) { return failure(error); }
}
