import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { SpeechGateway } from "@lurexa/backend/speech-gateway.server";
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

const COACH_AUDIO_RATE_LIMIT = {
  namespace: "coach-pronunciation-audio",
  limit: 30,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const ALLOWED_LOCALES = new Set(["en-US", "en-GB", "en-AU", "en-IN"]);
const ALLOWED_CEFR = new Set<LessonCefrLevel>(["A1", "A2", "B1", "B2", "C1", "C2"]);

const coachAudioSchema = z.object({
  text: z.string().trim().min(1, "text must be between 1 and 500 characters.").max(500),
  locale: z.string().max(16).optional(),
  accentLocale: z.string().max(16).optional(),
  cefrLevel: z.string().max(16).optional(),
  speakingRate: z.number().min(0.65).max(1.25).optional(),
  slow: z.boolean().optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      COACH_AUDIO_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision, "Too many Coach audio requests. Please wait a moment.");
    }

    const parsed = await parseJsonBodyWithSchema(request, coachAudioSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const body = parsed.data;
    const rawLocale = body.accentLocale ?? body.locale ?? "en-US";
    const locale = ALLOWED_LOCALES.has(rawLocale) ? rawLocale : "en-US";
    const cefrLevel =
      body.cefrLevel && ALLOWED_CEFR.has(body.cefrLevel as LessonCefrLevel)
        ? (body.cefrLevel as LessonCefrLevel)
        : "A2";
    const speakingRate = body.slow === true ? 0.78 : body.speakingRate;

    const synthesized = await SpeechGateway.synthesize({
      capabilityId: "coach_pronunciation_audio",
      text: body.text,
      locale,
      cefrLevel,
      ...(speakingRate !== undefined ? { speakingRate } : {}),
      actorId: actor.uid,
      learnerId: actor.uid,
      organizationId: "lurexa-self-paced",
      product: "COACH",
    });

    return Response.json(
      {
        audioBase64: Buffer.from(synthesized.bytes).toString("base64"),
        contentType: synthesized.contentType,
        provider: synthesized.provider,
      },
      {
        status: 200,
        headers: {
          ...NO_STORE_HEADERS,
          ...rateLimitHeaders(limitDecision),
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to synthesize Coach audio.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
