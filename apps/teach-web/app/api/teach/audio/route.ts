import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { SpeechGateway } from "@lurexa/backend/speech-gateway.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEACH_AUDIO_RATE_LIMIT = {
  namespace: "teach-classroom-audio",
  limit: 30,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const teachAudioSchema = z.object({
  text: z.string().trim().min(1, "text is required.").max(600, "Audio sample must be 600 characters or fewer."),
  accentLocale: z.enum(["en-US", "en-GB", "en-AU", "en-IN"]).optional(),
  slow: z.boolean().optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      TEACH_AUDIO_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many Teach audio requests. Please wait a moment.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, teachAudioSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await SpeechGateway.synthesize({
      product: "TEACH",
      capabilityId: "teach_classroom_audio",
      actorId: actor.uid,
      learnerId: actor.uid,
      organizationId: "org-teach",
      text: parsed.data.text,
      locale: parsed.data.accentLocale ?? "en-US",
      speakingRate: parsed.data.slow ? 0.8 : 0.98,
    });

    return Response.json(
      {
        audioBase64: Buffer.from(result.bytes).toString("base64"),
        contentType: result.contentType,
        provider: result.provider,
      },
      {
        status: 200,
        headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to synthesize Teach audio.";
    const status = message === "Authentication is required." ? 401 : 503;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
