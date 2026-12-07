import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COACH_PROFILE_RATE_LIMIT = {
  namespace: "coach-profile-update",
  limit: 30,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const ALLOWED_L1 = new Set(["es-DO", "es-PR", "es-MX", "es-CO"]);

const coachProfileSchema = z.object({
  displayName: z.string().trim().max(120).optional(),
  headline: z.string().trim().max(180).optional(),
  primaryGoal: z.string().trim().max(120).optional(),
  l1Dialect: z.string().max(16).optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      COACH_PROFILE_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many profile updates. Please wait a moment.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, coachProfileSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }
    const body = parsed.data;

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.displayName) {
      updates.displayName = body.displayName;
    }
    if (body.headline !== undefined) {
      updates.headline = body.headline;
    }
    if (body.primaryGoal !== undefined) {
      updates.primaryGoal = body.primaryGoal;
    }
    if (body.l1Dialect && ALLOWED_L1.has(body.l1Dialect)) {
      updates.l1Dialect = body.l1Dialect;
    }

    await getServerFirestore().collection("users").doc(actor.uid).set(updates, { merge: true });
    return Response.json(
      { ok: true, updates },
      { status: 200, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update Coach profile.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
