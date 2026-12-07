import { FeedbackService } from "@lurexa/backend/feedback.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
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

const FEEDBACK_RATE_LIMIT = {
  namespace: "coach-feedback",
  limit: 10,
  windowMs: 15 * 60_000,
};

const FeedbackSchema = z.object({
  category: z.enum(["audio", "content", "bug", "suggestion", "other"]).optional(),
  sentimentScore: z.number().int().min(1).max(5).optional(),
  message: z.string().trim().min(1, "Message is required.").max(2000),
  diagnostics: z
    .object({
      currentUrl: z.string().max(500).optional(),
      viewport: z
        .object({
          width: z.number().finite().min(0).max(10_000),
          height: z.number().finite().min(0).max(10_000),
        })
        .optional(),
      userAgent: z.string().max(400).optional(),
      audioSupported: z.boolean().optional(),
      online: z.boolean().optional(),
      locale: z.string().max(24).optional(),
    })
    .optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    let userId = "anonymous_coach_speaker";
    let authenticatedUid: string | undefined;
    const tenantId = "lurexa-self-paced";

    const authHeader = request.headers.get("authorization");
    if (authHeader) {
      try {
        const actor = await CoursePlatformService.authenticate(authHeader);
        userId = actor.uid;
        authenticatedUid = actor.uid;
      } catch {
        // Allow anonymous feedback for speech glitches before login
      }
    }

    const limitDecision = await checkDistributedRateLimit(
      FEEDBACK_RATE_LIMIT,
      buildRateLimitKey({ actorId: authenticatedUid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many feedback submissions. Please try again later.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, FeedbackSchema, {
      maxBytes: 16 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await FeedbackService.submitFeedback({
      userId,
      tenantId,
      product: "coach",
      category: parsed.data.category ?? "audio",
      sentimentScore: parsed.data.sentimentScore ?? 5,
      message: parsed.data.message,
      diagnostics: parsed.data.diagnostics,
    });

    return Response.json(result, { status: 200, headers: rateLimitHeaders(limitDecision) });
  } catch (error) {
    return createSanitizedErrorResponse(error, {
      status: 500,
      fallbackMessage: "Failed to submit feedback.",
    });
  }
}
