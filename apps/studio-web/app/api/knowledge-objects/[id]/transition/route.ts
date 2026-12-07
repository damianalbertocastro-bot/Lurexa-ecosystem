import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { StudioV2ServerService } from "@lurexa/backend/studio-v2.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STUDIO_TRANSITION_RATE_LIMIT = {
  namespace: "studio-knowledge-object-transition",
  limit: 30,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const transitionSchema = z.object({
  action: z.enum(["submit_review", "approve", "publish", "fork_new_version"]),
  reviewNotes: z.string().trim().max(1_000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      STUDIO_TRANSITION_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many Knowledge Object transition requests. Please wait.",
      );
    }

    const { id } = await context.params;
    const parsed = await parseJsonBodyWithSchema(request, transitionSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const updated = await StudioV2ServerService.transitionStatus(
      actor,
      id,
      parsed.data.action,
      parsed.data.reviewNotes,
    );

    return Response.json(
      { object: updated, governedSource: "core_firestore_v2" },
      { status: 200, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to transition Knowledge Object.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("role is required")
            || message.includes("Only the author")
            || message.includes("access is required")
            || message.includes("permission")
          ? 403
          : message.includes("not found")
            ? 404
            : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
