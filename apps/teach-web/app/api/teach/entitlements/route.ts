import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { resolveTeachCommercialAccess } from "@lurexa/backend/teach-entitlements.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(request: Request): Promise<Response> {
  let actor: Awaited<ReturnType<typeof CoursePlatformService.authenticate>>;
  try {
    actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
  } catch {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: privateNoStoreHeaders },
    );
  }

  try {
    const access = await resolveTeachCommercialAccess({
      userId: actor.uid,
      email: actor.email,
    });
    return Response.json(
      { access },
      { status: 200, headers: privateNoStoreHeaders },
    );
  } catch {
    return Response.json(
      { error: "Unable to resolve Lurexa Teach commercial entitlements." },
      { status: 500, headers: privateNoStoreHeaders },
    );
  }
}
