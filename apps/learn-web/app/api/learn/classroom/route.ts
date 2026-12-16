import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { LearnAssignmentService } from "@lurexa/backend/learn-assignment.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const url = new URL(request.url);
    const view = url.searchParams.get("view");
    let data: unknown;
    if (view === "teacher-classes") {
      data = await LearnAssignmentService.listClassesForTeacher(actor, url.searchParams.get("courseId"));
    } else if (view === "class-assignments") {
      data = await LearnAssignmentService.listAssignmentsForClass(actor, url.searchParams.get("classId"));
    } else if (view === "student-assignments") {
      data = await LearnAssignmentService.listStudentAssignments(actor);
    } else if (view === "assignment-submissions") {
      data = await LearnAssignmentService.listSubmissionsForAssignment(actor, url.searchParams.get("assignmentId"));
    } else {
      return Response.json({ error: "Unsupported Learn classroom query." }, { status: 400 });
    }
    return Response.json({ data }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Learn classroom data.";
    const status = message === "Authentication is required." ? 401 : 403;
    return Response.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    let body: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error();
      body = parsed as Record<string, unknown>;
    } catch {
      return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    let data: unknown;
    switch (body.action) {
      case "create_class":
        data = await LearnAssignmentService.createClass(actor, { courseId: body.courseId, name: body.name, learnerIds: body.learnerIds }); break;
      case "create_assignment":
        data = await LearnAssignmentService.createAssignment(actor, body); break;
      case "publish_assignment":
        data = await LearnAssignmentService.publishAssignment(actor, body.assignmentId); break;
      case "submit_assignment":
        data = await LearnAssignmentService.submitAssignment(actor, { assignmentId: body.assignmentId, payload: body.payload }); break;
      case "grade_submission":
        data = await LearnAssignmentService.gradeSubmission(actor, {
          assignmentId: body.assignmentId, learnerId: body.learnerId,
          score: body.score, maxScore: body.maxScore, feedback: body.feedback,
        }); break;
      default:
        return Response.json({ error: "Unsupported Learn classroom action." }, { status: 400 });
    }
    return Response.json({ data }, { status: 200, headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete Learn classroom action.";
    const status = message === "Authentication is required." ? 401
      : message.includes("authorized") || message.includes("active") || message.includes("manage") ? 403
      : 400;
    return Response.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
  }
}
