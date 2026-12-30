import type {
  CefrLevel,
  LearningActivityType,
  StudioCefrCompanionMode,
  StudioL1ProfileCode,
} from "@lurexa/types";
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

const STUDIO_GENERATE_RATE_LIMIT = {
  namespace: "learn-studio-mind-generate",
  limit: 15,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const generateBodySchema = z.object({
  topic: z.string().trim().min(3, "Topic must be at least 3 characters.").max(300),
  cefrLevel: z.enum(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  activityType: z
    .enum([
      "single_choice",
      "multiple_selection",
      "sentence_builder",
      "short_response",
      "minimal_pair_discrimination",
      "cloze_dialogue",
      "error_spotting",
      "mediation_relay",
      "online_interaction",
      "timed_fluency",
    ])
    .optional(),
  l1ProfileIds: z.array(z.enum(["es-DO", "es-PR", "es-MX", "es-CO"])).max(4).optional(),
  culturalContext: z.enum(["dominican", "caribbean", "latin_american", "global"]).optional(),
  cefrModes: z.array(z.enum(["MED", "ONLINE", "PLURI"])).max(3).optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      STUDIO_GENERATE_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many Mind AI authoring requests. Please wait before generating another draft.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, generateBodySchema, { maxBytes: 16 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }
    const body = parsed.data;

    const result = await StudioV2ServerService.generateDraftWithMind(actor, {
      topic: body.topic,
      cefrLevel: (body.cefrLevel ?? "A1") as CefrLevel,
      activityType: (body.activityType ?? "single_choice") as LearningActivityType,
      l1ProfileIds: (
        body.l1ProfileIds && body.l1ProfileIds.length > 0 ? body.l1ProfileIds : ["es-DO"]
      ) as StudioL1ProfileCode[],
      culturalContext: body.culturalContext ?? "dominican",
      cefrModes: (body.cefrModes ?? []) as StudioCefrCompanionMode[],
    });

    return Response.json(result, {
      status: 200,
      headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to generate Studio draft.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("access is required")
          ? 403
          : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
