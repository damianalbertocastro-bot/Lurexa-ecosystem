import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { resolveAdminPortalAccess } from "@lurexa/backend/core/approvals-authz.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const access = await resolveAdminPortalAccess(actor);
    return Response.json(
      {
        uid: actor.uid,
        email: actor.email ?? null,
        ...access,
      },
      { headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to resolve admin session.";
    return Response.json(
      { error: message },
      { status: message === "Authentication is required." ? 401 : 400, headers: PRIVATE_NO_STORE },
    );
  }
}
