import {
  CoursePlatformService,
  type AuthenticatedActor,
} from "@lurexa/backend/course-platform.server";
import {
  CoachPlacementService,
  type SpokenTaskEvaluationInput,
} from "@lurexa/backend/coach-placement.server";
import { TelemetryService } from "@lurexa/backend";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  createSanitizedErrorResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLACEMENT_RATE_LIMIT = {
  namespace: "coach-oral-placement",
  limit: 12,
  windowMs: 15 * 60 * 1_000,
};

const spokenTaskSchema: z.ZodType<SpokenTaskEvaluationInput> = z.object({
  taskIndex: z.number().int().min(0).max(50),
  targetLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  prompt: z.string().trim().min(1).max(2_000),
  transcript: z.string().trim().max(4_000),
  audioBase64: z.string().max(10 * 1024 * 1024).optional(),
  audioMimeType: z.string().max(128).optional(),
  durationMs: z.number().min(0).max(600_000).optional(),
});

const placementRequestSchema = z.object({
  tasks: z.array(spokenTaskSchema).min(1).max(12),
});

export async function POST(request: Request): Promise<Response> {
  const operation = TelemetryService.beginOperation({
    service: "coach-placement-api",
    product: "coach",
    surface: "coach-web",
    operation: "coach.oral_placement",
    requestId: request.headers.get("x-request-id") ?? undefined,
  });

  let actorId: string | undefined;

  try {
    let actor: AuthenticatedActor;
    let isAuthenticated = false;
    try {
      actor = await CoursePlatformService.authenticate(
        request.headers.get("authorization"),
      );
      isAuthenticated = true;
    } catch {
      // Stateless preview calculation only — NEVER persisted to Core Firestore
      actor = {
        uid: "preview-placement-learner",
        email: "placement@lurexa.org",
      };
    }
    actorId = actor.uid;

    const rateKey = buildRateLimitKey({
      actorId: isAuthenticated ? actor.uid : undefined,
      request,
    });
    const limitDecision = await checkDistributedRateLimit(PLACEMENT_RATE_LIMIT, rateKey);
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many oral placement requests. Please try again shortly.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, placementRequestSchema, {
      maxBytes: 12 * 1024 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await CoachPlacementService.evaluateOralPlacement({
      actor,
      tasks: parsed.data.tasks,
      persistResult: isAuthenticated,
      persistEvidence: isAuthenticated,
    });

    operation.complete({
      actorId,
      metadata: {
        estimatedLevel: result.estimatedLevel,
        overallIntelligibilityScore: result.overallIntelligibilityScore,
        taskCount: result.taskScores.length,
      },
    });

    return Response.json(result, {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "X-Request-Id": operation.requestId,
        ...rateLimitHeaders(limitDecision),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "Authentication is required." ? 401 : 500;

    operation.fail(error, {
      actorId,
      result: status === 401 ? "denied" : "failure",
      errorCode: `HTTP_${status}`,
    });

    return createSanitizedErrorResponse(error, {
      status,
      requestId: operation.requestId,
      fallbackMessage: "Unable to process oral placement assessment.",
      exposeClientMessage: status === 401,
    });
  }
}
