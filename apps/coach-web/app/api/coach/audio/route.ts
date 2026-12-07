import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { SpeechGateway } from "@lurexa/backend/speech-gateway.server";
import {
  buildRateLimitKey,
  checkRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import type { LessonCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COACH_AUDIO_RATE_LIMIT = {
  namespace: "coach-pronunciation-audio",
  limit: 30,
  windowMs: 60_000,
};

const ALLOWED_LOCALES = new Set(["en-US", "en-GB", "en-AU", "en-IN"]);
const ALLOWED_CEFR = new Set<LessonCefrLevel>(["A1", "A2", "B1", "B2", "C1", "C2"]);

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = checkRateLimit(
      COACH_AUDIO_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision, "Too many Coach audio requests. Please wait a moment.");
    }

    const body = (await request.json()) as {
      text?: unknown;
      locale?: unknown;
      accentLocale?: unknown;
      cefrLevel?: unknown;
      speakingRate?: unknown;
      slow?: unknown;
    };

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 500) {
      throw new Error("text must be between 1 and 500 characters.");
    }
    const rawLocale = typeof body.accentLocale === "string" ? body.accentLocale : typeof body.locale === "string" ? body.locale : "en-US";
    const locale = ALLOWED_LOCALES.has(rawLocale) ? rawLocale : "en-US";
    const cefrLevel =
      typeof body.cefrLevel === "string" && ALLOWED_CEFR.has(body.cefrLevel as LessonCefrLevel)
        ? (body.cefrLevel as LessonCefrLevel)
        : "A2";
    const speakingRate =
      body.slow === true
        ? 0.78
        : typeof body.speakingRate === "number" && Number.isFinite(body.speakingRate) && body.speakingRate >= 0.65 && body.speakingRate <= 1.25
          ? body.speakingRate
          : undefined;

    const synthesized = await SpeechGateway.synthesize({
      capabilityId: "coach_pronunciation_audio",
      text,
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
          "Cache-Control": "private, no-store, max-age=0",
          ...rateLimitHeaders(limitDecision),
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to synthesize Coach audio.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
