import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { LearnTutorService } from "@lurexa/backend/learn-tutor.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import type { LearnTutorTurnRequest } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BODY_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_AUDIO_FILE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_AUDIO_BASE64_LENGTH = Math.ceil((MAX_AUDIO_FILE_BYTES * 4) / 3) + 4;
const ALLOWED_AUDIO_MIME_TYPES = new Set<string>([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/x-m4a",
]);

const TUTOR_POST_RATE_LIMIT = {
  namespace: "learn-tutor-post",
  limit: 30,
  windowMs: 60_000,
};

const TUTOR_GET_RATE_LIMIT = {
  namespace: "learn-tutor-get",
  limit: 30,
  windowMs: 60_000,
};

function normalizeAudioMimeType(rawMime: string | undefined | null): string {
  if (!rawMime) return "";
  return rawMime.split(";")[0]?.trim().toLowerCase() ?? "";
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      TUTOR_POST_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many tutor requests. Please wait a moment before continuing.",
      );
    }

    const rawContentLength = request.headers.get("content-length");
    if (rawContentLength !== null) {
      const contentLength = Number.parseInt(rawContentLength, 10);
      if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
        return Response.json(
          { error: "Request payload exceeds the maximum allowed size of 10 MB." },
          { status: 413, headers: rateLimitHeaders(limitDecision) },
        );
      }
    }

    const contentType = request.headers.get("content-type") || "";
    let payload: Partial<LearnTutorTurnRequest> & { action?: string };

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const courseId = formData.get("courseId");
      const lessonId = formData.get("lessonId");
      const activityId = formData.get("activityId");
      const sessionId = formData.get("sessionId");
      const action = formData.get("action");
      const hintUsedRaw = formData.get("hintUsed");
      const hintLevelRaw = formData.get("hintLevel");
      const requestHintRaw = formData.get("requestHint");
      const learnerMessage = formData.get("learnerMessage") || formData.get("transcript");
      const audioFile = formData.get("audio");

      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;

      if (audioFile instanceof File && audioFile.size > 0) {
        if (audioFile.size > MAX_AUDIO_FILE_BYTES) {
          return Response.json(
            { error: "Audio recording exceeds the maximum allowed size of 8 MB." },
            { status: 413, headers: rateLimitHeaders(limitDecision) },
          );
        }

        const normalizedMime = normalizeAudioMimeType(audioFile.type);
        if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
          return Response.json(
            { error: "Unsupported audio format." },
            { status: 415, headers: rateLimitHeaders(limitDecision) },
          );
        }

        audioMimeType = normalizedMime;
        const buffer = Buffer.from(await audioFile.arrayBuffer());
        audioBase64 = buffer.toString("base64");
      }

      const parsedHintLevel =
        typeof hintLevelRaw === "string" && ["0", "1", "2", "3"].includes(hintLevelRaw)
          ? (Number(hintLevelRaw) as 0 | 1 | 2 | 3)
          : undefined;

      payload = {
        courseId: typeof courseId === "string" ? courseId : undefined,
        lessonId: typeof lessonId === "string" ? lessonId : undefined,
        activityId: typeof activityId === "string" ? activityId : undefined,
        sessionId: typeof sessionId === "string" ? sessionId : undefined,
        action: typeof action === "string" ? action : undefined,
        learnerMessage: typeof learnerMessage === "string" ? learnerMessage : undefined,
        hintUsed: hintUsedRaw === "true" || (parsedHintLevel !== undefined && parsedHintLevel > 0),
        hintLevel: parsedHintLevel,
        requestHint: requestHintRaw === "true",
        audioBase64,
        audioMimeType,
      };
    } else {
      const body: unknown = await request.json();
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new Error("Invalid tutor request.");
      }
      payload = body as Partial<LearnTutorTurnRequest> & { action?: string };

      if (typeof payload.hintLevel === "number") {
        const clamped = Math.max(0, Math.min(3, Math.round(payload.hintLevel))) as 0 | 1 | 2 | 3;
        payload.hintLevel = clamped;
      } else {
        payload.hintLevel = undefined;
      }
      if (payload.hintUsed !== undefined) {
        payload.hintUsed = payload.hintUsed === true || (payload.hintLevel !== undefined && payload.hintLevel > 0);
      }

      if (typeof payload.audioBase64 === "string" && payload.audioBase64.length > 0) {
        if (payload.audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
          return Response.json(
            { error: "Audio recording exceeds the maximum allowed size of 8 MB." },
            { status: 413, headers: rateLimitHeaders(limitDecision) },
          );
        }
        const normalizedMime = normalizeAudioMimeType(payload.audioMimeType);
        if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
          return Response.json(
            { error: "Unsupported audio format." },
            { status: 415, headers: rateLimitHeaders(limitDecision) },
          );
        }
        payload.audioMimeType = normalizedMime;
      }
    }

    if (
      typeof payload.courseId !== "string"
      || typeof payload.lessonId !== "string"
      || typeof payload.activityId !== "string"
    ) {
      throw new Error("Tutor request is incomplete.");
    }

    if (payload.action === "generateOpener" || payload.action === "startSession") {
      return Response.json(
        await LearnTutorService.generateOpener(actor, {
          courseId: payload.courseId,
          lessonId: payload.lessonId,
          activityId: payload.activityId,
        }),
        { headers: rateLimitHeaders(limitDecision) },
      );
    }

    if (payload.action === "requestHint" || (payload.requestHint === true && !payload.learnerMessage && !payload.audioBase64)) {
      return Response.json(
        await LearnTutorService.requestHint(actor, {
          courseId: payload.courseId,
          lessonId: payload.lessonId,
          activityId: payload.activityId,
          sessionId: typeof payload.sessionId === "string" ? payload.sessionId : undefined,
          hintLevel: payload.hintLevel,
        }),
        { headers: rateLimitHeaders(limitDecision) },
      );
    }

    if (!payload.learnerMessage && !payload.audioBase64) {
      throw new Error("Write or speak a response to continue the roleplay.");
    }

    return Response.json(
      await LearnTutorService.respond(actor, payload as LearnTutorTurnRequest),
      { headers: rateLimitHeaders(limitDecision) },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to continue the tutor scenario.";
    const status = message === "Authentication is required." ? 401 : message.toLowerCase().includes("not found") ? 404 : 400;
    return Response.json({ error: message }, { status });
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      TUTOR_GET_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision);
    }
    return Response.json(LearnTutorService.getDiagnosticStatus(), {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        ...rateLimitHeaders(limitDecision),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication is required.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
