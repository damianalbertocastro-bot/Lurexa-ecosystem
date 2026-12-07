import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { ChallengeCheckpointService } from "@lurexa/backend/challenge-checkpoint.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CAN_DO_RATE_LIMIT = {
  namespace: "learn-can-do-portfolio",
  limit: 60,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      CAN_DO_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many portfolio requests. Please retry shortly.",
      );
    }

    const milestones = await ChallengeCheckpointService.getCanDoPortfolio(actor);
    return Response.json(
      { milestones },
      { status: 200, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Can-Do portfolio.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
