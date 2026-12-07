import type { CefrLevel, CoachSelectiveEvidenceSubmission } from "@lurexa/types";
import { TelemetryService } from "@lurexa/backend";
import { CoachPlatformService } from "@lurexa/backend/coach-platform.server";
import { endCoachSession } from "@lurexa/backend/coach-session-completion.server";
import { resumeCoachSession } from "@lurexa/backend/coach-session-state.server";
import {
  CoursePlatformService,
  verifySandboxedGuestToken,
} from "@lurexa/backend/course-platform.server";
import { startEducatorCoachSession } from "@lurexa/backend/educator-coach.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  extractClientIp,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SANDBOXED_PREVIEW_PREFIX = "lurexa_preview.";

const COACH_PREVIEW_RATE_LIMIT = {
  namespace: "coach-api-preview",
  limit: 20,
  windowMs: 15 * 60 * 1_000,
};

const COACH_AUTH_RATE_LIMIT = {
  namespace: "coach-api-auth",
  limit: 60,
  windowMs: 60_000,
};

type CoachActionBody = {
  action?:
    | "sendTurn"
    | "sendCascadedTurn"
    | "endSession"
    | "resumeSession"
    | "startSession"
    | "getStreamingToken"
    | "recordSelectiveEvidence";
  mode?: "learner" | "educator_professional";
  sessionId?: string;
  packId?: string;
  l1Profile?: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  accentLocale?: string;
  message?: string;
  audioBase64?: string;
  audioMimeType?: string;
  audioDurationMs?: number;
  targetCefr?: CefrLevel;
  evidenceSubmission?: CoachSelectiveEvidenceSubmission;
};

function isPreviewTokenHeader(authorization: string | null): boolean {
  if (!authorization?.startsWith("Bearer ")) return false;
  return authorization.slice(7).trim().startsWith(SANDBOXED_PREVIEW_PREFIX);
}

export async function POST(request: Request): Promise<Response> {
  const operation = TelemetryService.beginOperation({
    service: "coach-api",
    product: "coach",
    surface: "coach-web",
    operation: "coach.request",
    requestId: request.headers.get("x-request-id") ?? undefined,
  });
  let actorId: string | undefined;
  let requestedAction: CoachActionBody["action"];
  let requestedMode: CoachActionBody["mode"];

  try {
    const authHeader = request.headers.get("authorization");
    let body: CoachActionBody = {};
    try {
      body = (await request.json()) as CoachActionBody;
    } catch {
      body = {};
    }
    requestedAction = body.action;
    requestedMode = body.mode;

    if (isPreviewTokenHeader(authHeader)) {
      const preview = await verifySandboxedGuestToken(authHeader);
      if (!preview) {
        throw new Error("Authentication is required.");
      }
      actorId = preview.uid;

      const clientIp = extractClientIp(request);
      const previewLimitDecision = await checkDistributedRateLimit(
        COACH_PREVIEW_RATE_LIMIT,
        `${preview.uid}:${clientIp}`,
      );
      if (!previewLimitDecision.allowed) {
        operation.fail(new Error("Rate limit exceeded."), {
          actorId,
          result: "denied",
          errorCode: "HTTP_429",
          metadata: {
            action: requestedAction ?? "startSession",
            mode: "preview",
          },
        });
        return createRateLimitExceededResponse(
          previewLimitDecision,
          "Preview rate limit exceeded. Sign in for full Lurexa Coach access.",
        );
      }

      const previewHeaders = {
        "Cache-Control": "private, no-store, max-age=0",
        "X-Request-Id": operation.requestId,
        ...rateLimitHeaders(previewLimitDecision),
      };

      const previewTelemetryContext = {
        actorId,
        metadata: {
          action: requestedAction ?? "startSession",
          mode: "preview",
        },
      };

      if (body.mode === "educator_professional") {
        throw new Error("Preview access does not permit educator Coach sessions. Please sign in.");
      }

      if (
        body.action === "getStreamingToken"
        || body.action === "recordSelectiveEvidence"
      ) {
        throw new Error("This Coach feature requires a signed-in account.");
      }

      if (body.action === "sendTurn" || body.action === "sendCascadedTurn") {
        if (!body.sessionId || !body.message?.trim()) {
          throw new Error("sessionId and message are required for sending a Coach turn.");
        }
        const result = CoachPlatformService.sendPreviewTurn(preview, {
          sessionId: body.sessionId,
          message: body.message,
        });
        operation.complete(previewTelemetryContext);
        if (body.action === "sendCascadedTurn") {
          const lastCoach = result.session.transcript[result.session.transcript.length - 1];
          return Response.json(
            {
              session: result.session,
              coachingCue: result.coachingCue,
              cascadedTurn: {
                id: `preview_turn_${Date.now()}`,
                sessionId: result.session.id,
                learnerTranscript: body.message.trim(),
                coachResponseText: lastCoach?.text ?? "",
                coachingCue: result.coachingCue,
                evaluationSource: "deterministic_fallback",
                synthesizedVoice: "en-US-Neural2-F",
                latencyMs: 50,
                diagnostics: {
                  turnId: `preview_turn_${Date.now()}`,
                  intelligibilityScore: Math.round((result.intelligibilityScore ?? 0.85) * 100),
                  fluencyScore: 80,
                  alignmentSegments: [],
                  metrics: { speechOnsetLatencyMs: 0, durationMs: 0, wpm: 0, articulationRate: 0, pauseCount: 0 },
                  transferFlags: [],
                  remediationSuggestions: result.coachingCue ? [result.coachingCue] : [],
                },
                timestamp: new Date().toISOString(),
              },
            },
            { headers: previewHeaders },
          );
        }
        return Response.json(result, { headers: previewHeaders });
      }

      if (body.action === "resumeSession") {
        if (!body.sessionId) throw new Error("sessionId is required for resuming a Coach session.");
        const result = CoachPlatformService.resumePreviewSession(preview, {
          sessionId: body.sessionId,
        });
        operation.complete(previewTelemetryContext);
        return Response.json(result, { headers: previewHeaders });
      }

      if (body.action === "endSession") {
        if (!body.sessionId) throw new Error("sessionId is required for ending a Coach session.");
        const result = CoachPlatformService.endPreviewSession(preview, {
          sessionId: body.sessionId,
        });
        operation.complete(previewTelemetryContext);
        return Response.json(result, { headers: previewHeaders });
      }

      const result = CoachPlatformService.startPreviewSession(preview);
      operation.complete(previewTelemetryContext);
      return Response.json(result, { headers: previewHeaders });
    }

    const actor = await CoursePlatformService.authenticate(authHeader);
    actorId = actor.uid;

    const authLimitDecision = await checkDistributedRateLimit(
      COACH_AUTH_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!authLimitDecision.allowed) {
      operation.fail(new Error("Rate limit exceeded."), {
        actorId,
        result: "denied",
        errorCode: "HTTP_429",
        metadata: {
          action: requestedAction ?? "startSession",
          mode: requestedMode ?? "learner",
        },
      });
      return createRateLimitExceededResponse(authLimitDecision);
    }

    const responseHeaders = {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Request-Id": operation.requestId,
      ...rateLimitHeaders(authLimitDecision),
    };

    const telemetryContext = {
      actorId,
      metadata: {
        action: requestedAction ?? "startSession",
        mode: requestedMode ?? "learner",
      },
    };

    if (body.action === "sendTurn") {
      if (!body.sessionId || !body.message) {
        throw new Error("sessionId and message are required for sending a Coach turn.");
      }
      const result = await CoachPlatformService.sendTurn(actor, {
        sessionId: body.sessionId,
        message: body.message,
        ...(body.audioDurationMs !== undefined ? { audioDurationMs: body.audioDurationMs } : {}),
      });
      operation.complete(telemetryContext);
      return Response.json(result, { headers: responseHeaders });
    }

    if (body.action === "sendCascadedTurn") {
      if (!body.sessionId || (!body.message?.trim() && !body.audioBase64)) {
        throw new Error("sessionId and either message or audioBase64 are required for sending a cascaded Coach turn.");
      }
      const result = await CoachPlatformService.sendCascadedTurn(actor, {
        sessionId: body.sessionId,
        ...(body.message !== undefined ? { message: body.message } : {}),
        ...(body.audioBase64 ? { audioBase64: body.audioBase64 } : {}),
        ...(body.audioMimeType ? { audioMimeType: body.audioMimeType } : {}),
        ...(body.audioDurationMs !== undefined ? { audioDurationMs: body.audioDurationMs } : {}),
      });
      operation.complete(telemetryContext);
      return Response.json(result, { headers: responseHeaders });
    }

    if (body.action === "endSession") {
      if (!body.sessionId) throw new Error("sessionId is required for ending a Coach session.");
      const result = await endCoachSession(actor, { sessionId: body.sessionId });
      operation.complete(telemetryContext);
      return Response.json(result, { headers: responseHeaders });
    }

    if (body.action === "resumeSession") {
      if (!body.sessionId) throw new Error("sessionId is required for resuming a Coach session.");
      const result = await resumeCoachSession(actor, { sessionId: body.sessionId });
      operation.complete(telemetryContext);
      return Response.json(result, { headers: responseHeaders });
    }

    if (body.action === "getStreamingToken") {
      if (!body.sessionId) {
        throw new Error("sessionId is required for generating a streaming token.");
      }
      const result = await CoachPlatformService.createStreamingToken(actor, {
        sessionId: body.sessionId,
        targetCefr: body.targetCefr,
      });
      operation.complete(telemetryContext);
      return Response.json(result, { headers: responseHeaders });
    }

    if (body.action === "recordSelectiveEvidence") {
      if (!body.evidenceSubmission) {
        throw new Error("evidenceSubmission is required for recording selective phoneme evidence.");
      }
      const result = await CoachPlatformService.recordSelectivePhonemeEvidence(actor, body.evidenceSubmission);
      operation.complete(telemetryContext);
      return Response.json(result, { headers: responseHeaders });
    }

    const result =
      body.mode === "educator_professional"
        ? await startEducatorCoachSession(actor, {
            l1Profile: body.l1Profile,
            accentLocale: body.accentLocale,
          })
        : await CoachPlatformService.startSession(actor, {
            packId: body.packId,
            l1Profile: body.l1Profile,
            accentLocale: body.accentLocale,
          });
    operation.complete(telemetryContext);
    return Response.json(result, { headers: responseHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to process Coach request.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("do not have access")
          || message.includes("benefit is required")
          || message.includes("requires a signed-in account")
          || message.includes("does not permit")
        ? 403
        : message.includes("turn limit reached")
        ? 429
        : message.includes("already been completed")
        ? 409
        : message.includes("not found")
        ? 404
        : 400;
    operation.fail(error, {
      actorId,
      result: status === 401 || status === 403 ? "denied" : "failure",
      errorCode: `HTTP_${status}`,
      metadata: {
        action: requestedAction ?? "unknown",
        mode: requestedMode ?? "unknown",
      },
    });
    return Response.json(
      { error: message, requestId: operation.requestId },
      {
        status,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          "X-Request-Id": operation.requestId,
        },
      }
    );
  }
}

