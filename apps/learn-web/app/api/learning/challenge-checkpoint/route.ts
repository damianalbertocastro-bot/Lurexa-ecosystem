import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { ChallengeCheckpointService } from "@lurexa/backend/challenge-checkpoint.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import type { LessonCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_LEVELS = new Set<LessonCefrLevel>(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);
const SAFE_ORG_ID_PATTERN = /^[A-Za-z0-9_:-]{1,128}$/;

const CHECKPOINT_READ_RATE_LIMIT = {
  namespace: "learn-challenge-checkpoint-read",
  limit: 60,
  windowMs: 60_000,
};

const CHECKPOINT_SUBMIT_RATE_LIMIT = {
  namespace: "learn-challenge-checkpoint-submit",
  limit: 20,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const checkpointSubmitSchema = z.object({
  checkpointId: z.string().trim().min(1, "checkpointId is required.").max(128),
  answers: z.record(z.string().max(128), z.string().max(500)),
  organizationId: z.string().trim().max(128).optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      CHECKPOINT_READ_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many challenge checkpoint requests. Please retry shortly.",
      );
    }

    const url = new URL(request.url);
    const rawLevel = url.searchParams.get("cefrLevel")?.toUpperCase() as LessonCefrLevel | undefined;
    const cefrLevel = rawLevel && ALLOWED_LEVELS.has(rawLevel) ? rawLevel : undefined;
    const checkpoints = ChallengeCheckpointService.listCheckpoints(cefrLevel);
    return Response.json(
      { checkpoints },
      { status: 200, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load challenge checkpoints.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      CHECKPOINT_SUBMIT_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many checkpoint submissions. Please wait before trying again.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, checkpointSubmitSchema, {
      maxBytes: 32 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const sanitizedAnswers: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed.data.answers)) {
      sanitizedAnswers[key] = value.trim().slice(0, 500);
    }

    const requestedOrgId = parsed.data.organizationId?.trim() || "lurexa-self-paced";
    if (!SAFE_ORG_ID_PATTERN.test(requestedOrgId) || requestedOrgId.includes("..")) {
      return Response.json(
        { error: "Invalid organizationId." },
        { status: 400, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
      );
    }

    if (requestedOrgId !== "lurexa-self-paced") {
      const database = getServerFirestore();
      const memberSnap = await database
        .collection("organizations")
        .doc(requestedOrgId)
        .collection("members")
        .doc(actor.uid)
        .get();
      if (!memberSnap.exists) {
        return Response.json(
          { error: "You do not have access to this organization." },
          { status: 403, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
        );
      }
    }

    const result = await ChallengeCheckpointService.evaluateCheckpoint({
      actor,
      organizationId: requestedOrgId,
      checkpointId: parsed.data.checkpointId,
      answers: sanitizedAnswers,
    });

    return Response.json(
      { result },
      { status: 200, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to evaluate challenge checkpoint.";
    const status = message === "Authentication is required." ? 401 : message.includes("not found") ? 404 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
