import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { StudioV2ServerService } from "@lurexa/backend/studio-v2.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TransitionBody {
  action?: "submit_review" | "approve" | "publish" | "fork_new_version";
  reviewNotes?: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const { id } = await context.params;
    const body = (await request.json()) as TransitionBody;

    if (
      !body.action ||
      !["submit_review", "approve", "publish", "fork_new_version"].includes(body.action)
    ) {
      return Response.json(
        { error: "Valid transition action is required (submit_review | approve | publish | fork_new_version)." },
        { status: 400 }
      );
    }

    const updated = await StudioV2ServerService.transitionStatus(
      actor,
      id,
      body.action,
      body.reviewNotes
    );

    return Response.json(
      { object: updated, governedSource: "core_firestore_v2" },
      { status: 200, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to transition Knowledge Object.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("role is required") || message.includes("Only the author") || message.includes("access is required")
          ? 403
          : message.includes("not found")
            ? 404
            : 400;
    return Response.json({ error: message }, { status });
  }
}
