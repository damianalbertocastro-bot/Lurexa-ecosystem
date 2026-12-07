import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { CoachPlatformService } from "@lurexa/backend/coach-platform.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const overview = await CoachPlatformService.getOverview(actor);
    return Response.json(overview, {
      status: 200,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Coach overview.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
