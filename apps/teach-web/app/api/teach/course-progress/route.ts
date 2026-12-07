import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import { TEACH_MVP_COURSES } from "@lurexa/backend";
import { TeachReviewServerService } from "@lurexa/backend/teach-review.server";
import type { TeachEnrollment } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CourseProgressBody {
  courseId?: string;
  moduleId?: string;
  completed?: boolean;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as CourseProgressBody;

    const courseId = body.courseId?.trim();
    if (!courseId) {
      return Response.json({ error: "courseId is required." }, { status: 400 });
    }

    const course = TEACH_MVP_COURSES.find((c) => c.id === courseId);
    if (!course) {
      return Response.json({ error: "Teach course not found." }, { status: 404 });
    }

    const db = getServerFirestore();
    const enrollmentId = `${actor.uid}_${courseId}`;
    const docRef = db.collection("teachEnrollments").doc(enrollmentId);
    const snapshot = await docRef.get();
    const now = new Date().toISOString();

    const existing: TeachEnrollment = snapshot.exists
      ? ({ id: snapshot.id, ...snapshot.data() } as TeachEnrollment)
      : {
          id: enrollmentId,
          userId: actor.uid,
          courseId,
          status: "active",
          completedModuleIds: [],
          progressPercent: 0,
          enrolledAt: now,
          updatedAt: now,
        };

    const validModuleIds = new Set(course.modules.map((m) => m.id));
    const nextCompleted = new Set(existing.completedModuleIds.filter((id) => validModuleIds.has(id)));

    if (body.moduleId) {
      if (!validModuleIds.has(body.moduleId)) {
        return Response.json({ error: "Invalid moduleId for this course." }, { status: 400 });
      }
      if (body.completed === false) {
        nextCompleted.delete(body.moduleId);
      } else {
        nextCompleted.add(body.moduleId);
      }
    }

    const completedModuleIds = Array.from(nextCompleted);
    const totalModules = Math.max(1, course.modules.length);
    const progressPercent = Math.min(100, Math.round((completedModuleIds.length / totalModules) * 100));
    const isCompleted = progressPercent === 100;

    const updated: TeachEnrollment = {
      ...existing,
      completedModuleIds,
      progressPercent,
      status: isCompleted ? "completed" : "active",
      updatedAt: now,
      ...(isCompleted ? { completedAt: existing.completedAt ?? now } : {}),
    };

    await docRef.set(updated, { merge: false });

    // Automatically reconcile credentials & recommendations on course completion
    // (resolves the "★ Ready to Award" deadlock when evidence is already verified).
    let reconciliation: Awaited<ReturnType<typeof TeachReviewServerService.reconcileEducatorState>> | null = null;
    if (isCompleted) {
      try {
        reconciliation = await TeachReviewServerService.reconcileEducatorState(
          actor.uid,
          "system:teach-course-completion"
        );
      } catch {
        // Non-blocking reconciliation
      }
    }

    return Response.json(
      {
        enrollment: updated,
        newlyAwardedCredentials: reconciliation?.newlyAwardedCredentials ?? [],
      },
      { status: 200, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update course progress.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
