import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { PlacementAssessmentService } from "@lurexa/backend/placement-assessment.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateJson(value: unknown, status = 200): Response {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    let body: Record<string, unknown> = {};
    try {
      const rawBody: unknown = await request.json();
      if (typeof rawBody === "object" && rawBody !== null && !Array.isArray(rawBody)) {
        body = rawBody as Record<string, unknown>;
      }
    } catch {
      // Allow empty POST body with sensible defaults
    }

    const organizationId =
      typeof body.organizationId === "string" && body.organizationId.trim().length > 0
        ? body.organizationId.trim().slice(0, 128)
        : undefined;
    const sourceLanguage =
      typeof body.sourceLanguage === "string" && body.sourceLanguage.trim().length > 0
        ? body.sourceLanguage.trim().slice(0, 16)
        : "es-DO";
    const goal =
      typeof body.goal === "string" && body.goal.trim().length > 0
        ? body.goal.trim().slice(0, 64)
        : undefined;

    const result = await PlacementAssessmentService.bypassZeroBeginnerPlacement({
      uid: actor.uid,
      email: actor.email,
      organizationId,
      sourceLanguage,
      goal,
    });

    return privateJson(result, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to start zero-beginner A1 placement.";
    const status = message === "Authentication is required." ? 401 : 400;
    return privateJson({ error: message }, status);
  }
}
