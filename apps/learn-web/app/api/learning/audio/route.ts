import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import {
  CurriculumAudioProviderError,
  LearnCurriculumAudioService,
  MAX_SYNTHESIS_TEXT_LENGTH,
} from "@lurexa/backend/learn-curriculum-audio.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEARNING_AUDIO_RATE_LIMIT = {
  namespace: "learn-curriculum-audio",
  limit: 30,
  windowMs: 60_000,
};

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      LEARNING_AUDIO_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many curriculum audio requests. Please wait a moment before continuing.",
      );
    }

    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new Error("Invalid curriculum audio request.");
    }
    const payload = body as {
      courseId?: unknown;
      lessonId?: unknown;
      activityId?: unknown;
      text?: unknown;
      locale?: unknown;
      voice?: unknown;
      cefrLevel?: unknown;
      speakingRate?: unknown;
      organizationId?: unknown;
    };

    const allowedCefrLevels = new Set(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);
    let validatedCefr: "PRE_A1" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | undefined;
    if (payload.cefrLevel !== undefined) {
      if (typeof payload.cefrLevel !== "string" || !allowedCefrLevels.has(payload.cefrLevel)) {
        throw new Error("Unsupported cefrLevel.");
      }
      validatedCefr = payload.cefrLevel as "PRE_A1" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
    }
    let validatedRate: number | undefined;
    if (payload.speakingRate !== undefined) {
      if (typeof payload.speakingRate !== "number" || !Number.isFinite(payload.speakingRate) || payload.speakingRate < 0.65 || payload.speakingRate > 1.25) {
        throw new Error("speakingRate must be between 0.65 and 1.25.");
      }
      validatedRate = payload.speakingRate;
    }

    if (payload.text !== undefined) {
      if (typeof payload.text !== "string") {
        throw new Error("text must be a string.");
      }
      const trimmedText = payload.text.trim();
      if (!trimmedText || trimmedText.length > MAX_SYNTHESIS_TEXT_LENGTH) {
        throw new Error(`Audio synthesis text must be between 1 and ${MAX_SYNTHESIS_TEXT_LENGTH} characters.`);
      }
      if (payload.locale !== undefined && typeof payload.locale !== "string") {
        throw new Error("locale must be a string.");
      }
      if (payload.voice !== undefined && typeof payload.voice !== "string") {
        throw new Error("voice must be a string.");
      }
      if (payload.organizationId !== undefined && typeof payload.organizationId !== "string") {
        throw new Error("organizationId must be a string.");
      }

      const audio = await LearnCurriculumAudioService.synthesizeText({
        actor,
        text: trimmedText,
        locale: payload.locale,
        voice: payload.voice,
        cefrLevel: validatedCefr,
        speakingRate: validatedRate,
        organizationId: payload.organizationId,
      });
      return new Response(audio.bytes, {
        status: 200,
        headers: {
          "Content-Type": audio.contentType,
          "Cache-Control": "private, max-age=86400",
          "Content-Disposition": "inline",
          ...rateLimitHeaders(limitDecision),
        },
      });
    }

    if (typeof payload.courseId !== "string" || !payload.courseId) throw new Error("courseId is required.");
    if (typeof payload.lessonId !== "string" || !payload.lessonId) throw new Error("lessonId is required.");
    if (typeof payload.activityId !== "string" || !payload.activityId) throw new Error("activityId is required.");

    const audio = await LearnCurriculumAudioService.generate({
      actor,
      courseId: payload.courseId,
      lessonId: payload.lessonId,
      activityId: payload.activityId,
      speakingRate: validatedRate,
    });
    return new Response(audio.bytes, {
      status: 200,
      headers: {
        "Content-Type": audio.contentType,
        "Cache-Control": "private, max-age=604800",
        "Content-Disposition": "inline",
        ...rateLimitHeaders(limitDecision),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to generate curriculum audio.";
    const lower = message.toLowerCase();
    const status =
      error instanceof CurriculumAudioProviderError
        ? error.code === "AUDIO_PROVIDER_UNCONFIGURED"
          ? 503
          : 502
        : message === "Authentication is required."
          ? 401
          : lower.includes("not authorized")
              || lower.includes("not an authorized")
              || lower.includes("not included in the resolved entitlement")
            ? 403
            : lower.includes("quota exceeded") || lower.includes("allowance exceeded")
              ? 429
              : lower.includes("not found")
                ? 404
                : 400;
    const code = error instanceof CurriculumAudioProviderError ? error.code : undefined;
    console.error("Learn curriculum audio request failed.", { status, code, message });
    return Response.json({ error: message, ...(code ? { code } : {}) }, { status });
  }
}
