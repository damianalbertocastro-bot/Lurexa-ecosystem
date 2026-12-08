import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import {
  actOnThinkingBubble,
  listThinkingBubblesForTeacher,
  ThinkingBubbleAuthorizationError,
  ThinkingBubbleNotFoundError,
  ThinkingBubbleValidationError,
} from "@lurexa/backend/mind-thinking-bubbles.server";
import { resolveHumanTeacherIntervention } from "@lurexa/backend/teacher-intervention.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

const thinkingBubbleActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.enum(["accept", "edit", "dismiss"]),
    organizationId: z.string().min(1).max(160).optional(),
    suggestionId: z.string().min(1).max(200),
    learnerId: z.string().min(1).max(160),
    courseId: z.string().max(160).optional(),
    editedNote: z.string().max(2_000).optional(),
    expiresAfterSessions: z.number().int().min(1).max(20).optional(),
  }),
  z.object({
    action: z.literal("resolve_override"),
    organizationId: z.string().min(1).max(160).optional(),
    interventionId: z.string().min(1).max(200),
    learnerId: z.string().min(1).max(160).optional(),
    courseId: z.string().max(160).optional(),
  }),
]);

function assertNotStudentRole(role: string | null | undefined): void {
  if (typeof role === "string" && role.trim().toLowerCase() === "student") {
    throw new ThinkingBubbleAuthorizationError("Students cannot access teacher-only Mind Thinking Bubbles.");
  }
}

function errorResponse(error: unknown, fallbackMessage: string): Response {
  if (error instanceof ThinkingBubbleAuthorizationError) {
    return Response.json({ error: error.message }, { status: 403, headers: privateNoStoreHeaders });
  }
  if (error instanceof ThinkingBubbleValidationError) {
    return Response.json({ error: error.message }, { status: 400, headers: privateNoStoreHeaders });
  }
  if (error instanceof ThinkingBubbleNotFoundError) {
    return Response.json({ error: error.message }, { status: 404, headers: privateNoStoreHeaders });
  }

  const message = error instanceof Error ? error.message : fallbackMessage;
  const lower = message.toLowerCase();
  const status =
    message === "Authentication is required." || lower.includes("authentication")
      ? 401
      : lower.includes("membership is required") || lower.includes("does not match") || lower.includes("forbidden")
        ? 403
        : lower.includes("not found")
          ? 404
          : 400;

  return Response.json({ error: message }, { status, headers: privateNoStoreHeaders });
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    assertNotStudentRole(actor.role);

    const url = new URL(request.url);
    const organizationId = url.searchParams.get("organizationId")?.trim() || undefined;
    const learnerId = url.searchParams.get("learnerId")?.trim() || undefined;
    const courseId = url.searchParams.get("courseId")?.trim() || undefined;

    const result = await listThinkingBubblesForTeacher({
      teacherActorId: actor.uid,
      organizationId,
      learnerId,
      courseId,
    });

    return Response.json(result, { headers: privateNoStoreHeaders });
  } catch (error) {
    return errorResponse(error, "Unable to load teacher-only Thinking Bubbles.");
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    assertNotStudentRole(actor.role);

    const parsed = await parseJsonBodyWithSchema(request, thinkingBubbleActionSchema);
    if (!parsed.ok) {
      return parsed.response;
    }

    const payload = parsed.data;

    if (payload.action === "resolve_override") {
      const resolvedIntervention = await resolveHumanTeacherIntervention({
        interventionId: payload.interventionId,
        teacherActorId: actor.uid,
        organizationId: payload.organizationId,
      });

      const refreshed = await listThinkingBubblesForTeacher({
        teacherActorId: actor.uid,
        organizationId: payload.organizationId ?? resolvedIntervention.organizationId,
        learnerId: payload.learnerId ?? resolvedIntervention.learnerId,
        courseId: payload.courseId,
      });

      return Response.json(
        {
          organizationId: refreshed.organizationId,
          intervention: resolvedIntervention,
          suggestions: refreshed.suggestions,
          activeOverrides: refreshed.activeOverrides,
        },
        { headers: privateNoStoreHeaders },
      );
    }

    const actionResult = await actOnThinkingBubble({
      teacherActorId: actor.uid,
      organizationId: payload.organizationId,
      suggestionId: payload.suggestionId,
      learnerId: payload.learnerId,
      courseId: payload.courseId,
      action: payload.action,
      editedNote: payload.editedNote,
      expiresAfterSessions: payload.expiresAfterSessions,
    });

    const refreshed = await listThinkingBubblesForTeacher({
      teacherActorId: actor.uid,
      organizationId: actionResult.organizationId,
      learnerId: payload.learnerId,
      courseId: payload.courseId,
    });

    return Response.json(
      {
        organizationId: refreshed.organizationId,
        suggestion: actionResult.suggestion,
        intervention: actionResult.intervention,
        calibration: actionResult.calibration,
        suggestions: refreshed.suggestions,
        activeOverrides: refreshed.activeOverrides,
      },
      { headers: privateNoStoreHeaders },
    );
  } catch (error) {
    return errorResponse(error, "Unable to apply Thinking Bubble action.");
  }
}
