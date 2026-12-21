import { resolveCoreActorAccessContext } from "@lurexa/backend/core/access-context.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const context = await resolveCoreActorAccessContext(actor);
    return Response.json(context, { status: 200, headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication is required.";
    const status = message.toLowerCase().includes("authentication") ? 401 : 500;
    return Response.json({ error: message }, { status, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
