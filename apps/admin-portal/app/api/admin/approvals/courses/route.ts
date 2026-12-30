import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { CourseApprovalService } from "@lurexa/backend/core/course-approval.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const safeIdSegment = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine((value) => !value.includes("/") && !value.includes(".."), "Invalid identifier.");

const courseDecisionSchema = z.object({
  action: z.enum(["approve", "request_changes"]),
  courseId: safeIdSegment,
  reviewNotes: z.string().trim().max(1000).optional(),
});

function handleError(error: unknown): Response {
  const message = error instanceof Error ? error.message : "Unable to process course approval request.";
  const normalized = message.toLowerCase();
  const status =
    message === "Authentication is required."
      ? 401
      : normalized.includes("forbidden") || normalized.includes("self-approval")
        ? 403
        : normalized.includes("not found")
          ? 404
          : 400;
  return Response.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const queue = await CourseApprovalService.listApprovalQueue(actor);
    return Response.json(queue, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, courseDecisionSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const course = await CourseApprovalService.reviewCourse(
      actor,
      body.courseId,
      body.action,
      body.reviewNotes,
    );

    return Response.json({ ok: true, course }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    return handleError(error);
  }
}
