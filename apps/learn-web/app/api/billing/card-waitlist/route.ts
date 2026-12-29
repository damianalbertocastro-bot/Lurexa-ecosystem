import { registerBillingCardWaitlist } from "@lurexa/backend/billing/dr-bank-transfer.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const WAITLIST_RATE_LIMIT = {
  namespace: "billing-card-waitlist",
  limit: 10,
  windowMs: 10 * 60_000,
};

const cardWaitlistSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  planKey: z.string().trim().min(1).max(80),
  market: z.enum(["dr", "us"]).default("us"),
  billingCycle: z.enum(["monthly", "annual", "one_time"]).default("monthly"),
  product: z.enum(["LEARN", "COACH", "TEACH"]).default("LEARN"),
  sourceSurface: z.string().trim().max(120).optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    let actorId: string | undefined;
    const authHeader = request.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const actor = await CoursePlatformService.authenticate(authHeader);
        actorId = actor.uid;
      } catch {
        // Optional auth on waitlist signup
      }
    }

    const limitDecision = await checkDistributedRateLimit(
      WAITLIST_RATE_LIMIT,
      buildRateLimitKey({ actorId, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many waitlist requests. Please try again in a few minutes.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, cardWaitlistSchema, { maxBytes: 4 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await registerBillingCardWaitlist({
      email: parsed.data.email,
      planKey: parsed.data.planKey,
      market: parsed.data.market ?? "us",
      billingCycle: parsed.data.billingCycle ?? "monthly",
      product: parsed.data.product ?? "LEARN",
      sourceSurface: parsed.data.sourceSurface ?? "learn-billing",
      ...(actorId ? { userId: actorId } : {}),
    });

    return Response.json(result, {
      status: 200,
      headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to join international card waitlist.";
    return Response.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}
