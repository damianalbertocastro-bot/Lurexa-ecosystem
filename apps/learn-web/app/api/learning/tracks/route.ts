import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import {
  getLearnerSpecializedTracksCatalog,
  selectPlusSpecializedTrack,
  submitTrackReadinessCheck,
  updateLearnerTrackDialect,
} from "@lurexa/backend/specialized-tracks-access.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const READ_RATE_LIMIT = {
  namespace: "learn-career-tracks-read",
  limit: 60,
  windowMs: 60_000,
};

const WRITE_RATE_LIMIT = {
  namespace: "learn-career-tracks-write",
  limit: 30,
  windowMs: 60_000,
};

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const TrackActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("selectPlusTrack"),
    trackId: z.string().trim().min(1).max(120),
  }),
  z.object({
    action: z.literal("setDialect"),
    l1Code: z.enum(["es-DO", "es-PR", "es-MX", "es-CO"]),
  }),
  z.object({
    action: z.literal("submitReadinessCheck"),
    trackId: z.string().trim().min(1).max(120),
    answers: z.record(z.string().min(1).max(120), z.string().min(1).max(400)),
  }),
]);

function failure(error: unknown, extraHeaders?: HeadersInit): Response {
  const message = error instanceof Error ? error.message : "Unable to process Career Tracks request.";
  const normalized = message.toLowerCase();
  const status =
    message === "Authentication is required."
      ? 401
      : normalized.includes("requires a plus or ultra") || normalized.includes("do not have access")
        ? 403
        : normalized.includes("not found")
          ? 404
          : 400;
  return Response.json(
    { error: message },
    {
      status,
      headers: {
        ...PRIVATE_NO_STORE,
        ...(extraHeaders ?? {}),
      },
    },
  );
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      READ_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many Career Track requests. Please retry shortly.",
      );
    }

    const url = new URL(request.url);
    const slug = url.searchParams.get("slug")?.trim() || undefined;
    const payload = await getLearnerSpecializedTracksCatalog(actor, { slug });
    if (slug && payload.tracks.length === 0) {
      return Response.json(
        { error: "Career track not found." },
        {
          status: 404,
          headers: {
            ...PRIVATE_NO_STORE,
            ...rateLimitHeaders(limitDecision),
          },
        },
      );
    }

    return Response.json(payload, {
      headers: {
        ...PRIVATE_NO_STORE,
        ...rateLimitHeaders(limitDecision),
      },
    });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      WRITE_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many Career Track updates. Please retry shortly.",
      );
    }

    const rlHeaders = rateLimitHeaders(limitDecision);
    const parsed = await parseJsonBodyWithSchema(request, TrackActionSchema, {
      maxBytes: 16 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const body = parsed.data;
    if (body.action === "selectPlusTrack") {
      const result = await selectPlusSpecializedTrack(actor, body.trackId);
      const catalog = await getLearnerSpecializedTracksCatalog(actor);
      return Response.json(
        { ok: true, ...result, catalog },
        { headers: { ...PRIVATE_NO_STORE, ...rlHeaders } },
      );
    }

    if (body.action === "setDialect") {
      const result = await updateLearnerTrackDialect(actor, body.l1Code);
      return Response.json(
        { ok: true, ...result },
        { headers: { ...PRIVATE_NO_STORE, ...rlHeaders } },
      );
    }

    const graded = await submitTrackReadinessCheck(actor, body.trackId, body.answers);
    const catalog = await getLearnerSpecializedTracksCatalog(actor, { slug: body.trackId });
    return Response.json(
      { ok: true, result: graded, catalog },
      { headers: { ...PRIVATE_NO_STORE, ...rlHeaders } },
    );
  } catch (error) {
    return failure(error);
  }
}
