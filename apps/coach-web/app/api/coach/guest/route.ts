import { mintSandboxedGuestToken } from "@lurexa/backend/course-platform.server";
import {
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  extractClientIp,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GUEST_PREVIEW_TTL_SECONDS = 15 * 60; // 15 minutes
const GUEST_PREVIEW_MAX_TURNS = 6;
const GUEST_PREVIEW_RATE_LIMIT = {
  namespace: "coach-guest-preview",
  limit: 5,
  windowMs: 15 * 60 * 1_000, // 5 requests per 15 minutes per IP
};

export async function POST(request: Request): Promise<Response> {
  const clientIp = extractClientIp(request);
  const limitDecision = await checkDistributedRateLimit(GUEST_PREVIEW_RATE_LIMIT, `ip:${clientIp}`);
  if (!limitDecision.allowed) {
    return createRateLimitExceededResponse(
      limitDecision,
      "Too many guest preview requests. Please sign in or try again later.",
    );
  }

  const minted = await mintSandboxedGuestToken({
    ttlSeconds: GUEST_PREVIEW_TTL_SECONDS,
    maxTurns: GUEST_PREVIEW_MAX_TURNS,
  });

  const guestSession = {
    isGuest: true,
    uid: minted.payload.uid,
    token: minted.token,
    scope: minted.payload.scope,
    lessonsCompleted: 0,
    maxAllowedLessons: 1,
    maxPreviewTurns: minted.payload.maxTurns,
    expiresAt: minted.expiresAt,
    createdAt: new Date(minted.payload.iat * 1_000).toISOString(),
  };

  return Response.json(
    {
      customToken: null,
      previewToken: minted.token,
      expiresAt: minted.expiresAt,
      guestSession,
    },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        ...rateLimitHeaders(limitDecision),
      },
    },
  );
}
