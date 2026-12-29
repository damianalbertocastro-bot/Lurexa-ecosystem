import {
  assertPaddleEconomicsEligible,
  PADDLE_COMMERCIAL_PRICE_KEYS,
  paddleBillingProvider,
  resolvePaddlePriceId,
  type PaddleCommercialPriceKey,
} from "@lurexa/backend/billing/paddle.adapter";
import {
  assertPaidCheckoutEligibility,
  MinorGovernanceError,
} from "@lurexa/backend/core/minor-governance.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import { resolveTeachCommercialAccess } from "@lurexa/backend/teach-entitlements.server";
import { resolveLurexaPublicUrls } from "@lurexa/config";
import type {
  CanonicalSubscriptionTier,
  CommercialPlanKey,
  PaddleCreditGrantPayload,
  PaddleCustomData,
  ProductEntryPoint,
} from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

const COMMERCIAL_PLAN_KEYS = [
  "basic",
  "learn_plus",
  "coach_plus",
  "ultra",
  "guided_pod",
  "guided_1on1_tactical",
  "guided_1on1_intensive",
  "school_student_upgrade",
  "teach_starter",
  "teach_pro",
  "business",
] as const;

const checkoutRequestSchema = z.object({
  priceKey: z.enum(PADDLE_COMMERCIAL_PRICE_KEYS),
  planKey: z.enum(COMMERCIAL_PLAN_KEYS).optional(),
  product: z.enum(["LEARN", "COACH", "TEACH", "ADMIN", "STUDIO", "INSIGHT"]).optional(),
  creditGrant: z
    .object({
      creditType: z.enum(["async_review", "live_25m", "live_50m", "guided_pod"]),
      quantity: z.number().int().min(1).max(20),
      expiresInDays: z.number().int().min(1).max(365).optional(),
    })
    .optional(),
  returnUrl: z.string().trim().url().max(2048).optional(),
  dateOfBirth: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

interface AuthoritativePriceMetadata {
  planKey?: CommercialPlanKey;
  tier?: CanonicalSubscriptionTier;
  product: ProductEntryPoint;
  creditGrant?: PaddleCreditGrantPayload;
}

/**
 * Authoritative server-side mapping from each commercial Paddle price key to its
 * canonical plan, tier, product scope, and one-off human credit pack grant.
 * Prevents clients from forging higher tiers or inflated credit quantities.
 */
const AUTHORITATIVE_PRICE_METADATA: Record<PaddleCommercialPriceKey, AuthoritativePriceMetadata> = {
  learn_plus_us_monthly: { planKey: "learn_plus", tier: "plus", product: "LEARN" },
  learn_plus_us_annual: { planKey: "learn_plus", tier: "plus", product: "LEARN" },
  learn_plus_dr_quarterly: { planKey: "learn_plus", tier: "plus", product: "LEARN" },
  learn_plus_dr_annual: { planKey: "learn_plus", tier: "plus", product: "LEARN" },
  coach_plus_us_monthly: { planKey: "coach_plus", tier: "plus", product: "COACH" },
  coach_plus_us_annual: { planKey: "coach_plus", tier: "plus", product: "COACH" },
  coach_plus_dr_quarterly: { planKey: "coach_plus", tier: "plus", product: "COACH" },
  coach_plus_dr_annual: { planKey: "coach_plus", tier: "plus", product: "COACH" },
  ultra_us_monthly: { planKey: "ultra", tier: "ultra", product: "LEARN" },
  ultra_us_annual: { planKey: "ultra", tier: "ultra", product: "LEARN" },
  ultra_dr_monthly: { planKey: "ultra", tier: "ultra", product: "LEARN" },
  ultra_dr_annual: { planKey: "ultra", tier: "ultra", product: "LEARN" },
  guided_pod_us_monthly: { planKey: "guided_pod", tier: "ultra", product: "LEARN" },
  guided_1on1_tactical_us_monthly: { planKey: "guided_1on1_tactical", tier: "ultra", product: "LEARN" },
  guided_1on1_intensive_us_monthly: { planKey: "guided_1on1_intensive", tier: "ultra", product: "LEARN" },
  teach_pro_us_monthly: { planKey: "teach_pro", tier: "plus", product: "TEACH" },
  teach_pro_us_annual: { planKey: "teach_pro", tier: "plus", product: "TEACH" },
  teach_pro_us_monthly_ultra25: { planKey: "teach_pro", tier: "plus", product: "TEACH" },
  teach_pro_us_annual_ultra25: { planKey: "teach_pro", tier: "plus", product: "TEACH" },
  teach_pro_dr_quarterly: { planKey: "teach_pro", tier: "plus", product: "TEACH" },
  teach_pro_dr_annual: { planKey: "teach_pro", tier: "plus", product: "TEACH" },
  teach_capstone_review_us: { product: "TEACH" },
  async_review_pack_us: {
    product: "LEARN",
    creditGrant: { creditType: "async_review", quantity: 4, expiresInDays: 90 },
  },
  live_25m_single_us: {
    product: "LEARN",
    creditGrant: { creditType: "live_25m", quantity: 1, expiresInDays: 60 },
  },
  live_25m_4pack_us: {
    product: "LEARN",
    creditGrant: { creditType: "live_25m", quantity: 4, expiresInDays: 90 },
  },
  live_50m_single_us: {
    product: "LEARN",
    creditGrant: { creditType: "live_50m", quantity: 1, expiresInDays: 60 },
  },
  live_50m_4pack_us: {
    product: "LEARN",
    creditGrant: { creditType: "live_50m", quantity: 4, expiresInDays: 90 },
  },
};

function buildAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    "https://lurexa.org",
    "https://learn.lurexa.org",
    "https://coach.lurexa.org",
    "https://teach.lurexa.org",
    "https://admin.lurexa.org",
    "https://insight.lurexa.org",
    "https://studio.lurexa.org",
    "https://docs.lurexa.org",
  ]);

  const publicUrls = resolveLurexaPublicUrls();
  for (const url of Object.values(publicUrls)) {
    const isAllowedScheme =
      typeof url === "string"
      && (url.startsWith("https://") || (process.env.NODE_ENV !== "production" && url.startsWith("http://")));
    if (isAllowedScheme) {
      try {
        allowed.add(new URL(url).origin);
      } catch {
        // Ignore malformed optional override
      }
    }
  }

  if (process.env.NODE_ENV !== "production") {
    for (let port = 3000; port <= 3007; port += 1) {
      allowed.add(`http://localhost:${port}`);
      allowed.add(`http://127.0.0.1:${port}`);
    }
  }

  return allowed;
}

function isAllowedOrigin(candidate: URL, allowedOrigins: Set<string>): boolean {
  if (allowedOrigins.has(candidate.origin)) {
    return true;
  }
  if (candidate.protocol === "https:" && candidate.hostname.endsWith(".lurexa.org")) {
    return true;
  }
  return false;
}

function resolveSafeReturnUrl(request: Request, requestedReturnUrl?: string): string | null {
  const allowedOrigins = buildAllowedOrigins();

  if (requestedReturnUrl) {
    let parsed: URL;
    try {
      parsed = new URL(requestedReturnUrl);
    } catch {
      return null;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (!isAllowedOrigin(parsed, allowedOrigins)) {
      return null;
    }
    return parsed.toString();
  }

  try {
    const reqUrl = new URL(request.url);
    if (isAllowedOrigin(reqUrl, allowedOrigins)) {
      return `${reqUrl.origin}/billing?checkout=success`;
    }
  } catch {
    // Fall back to canonical Learn origin
  }

  const learnBase = resolveLurexaPublicUrls().learn.replace(/\/$/, "");
  return `${learnBase}/billing?checkout=success`;
}

function isPaddleConfigurationError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message;
  return (
    msg.includes("Missing required environment variable: PADDLE_")
    || msg.includes("PADDLE_PRICE_MAP_JSON")
    || msg.includes("Paddle price ID not configured")
  );
}

export async function POST(request: Request): Promise<Response> {
  let actor: Awaited<ReturnType<typeof CoursePlatformService.authenticate>>;
  try {
    actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
  } catch {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: privateNoStoreHeaders },
    );
  }

  const parsed = await parseJsonBodyWithSchema(request, checkoutRequestSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { priceKey, returnUrl, dateOfBirth } = parsed.data;

  try {
    await assertPaidCheckoutEligibility({
      userId: actor.uid,
      dateOfBirth,
    });
  } catch (error) {
    if (error instanceof MinorGovernanceError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: privateNoStoreHeaders },
      );
    }
    return Response.json(
      { error: "Unable to verify age and guardian consent eligibility right now." },
      { status: 503, headers: privateNoStoreHeaders },
    );
  }

  const safeReturnUrl = resolveSafeReturnUrl(request, returnUrl);
  if (!safeReturnUrl) {
    return Response.json(
      { error: "The provided returnUrl is not an allowed Lurexa origin." },
      { status: 400, headers: privateNoStoreHeaders },
    );
  }

  try {
    assertPaddleEconomicsEligible(priceKey);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Selected plan is ineligible for Paddle checkout." },
      { status: 400, headers: privateNoStoreHeaders },
    );
  }

  if (priceKey === "teach_pro_us_monthly_ultra25" || priceKey === "teach_pro_us_annual_ultra25") {
    try {
      const teachAccess = await resolveTeachCommercialAccess({
        userId: actor.uid,
        email: actor.email ?? undefined,
      });
      if (!teachAccess.ultraBridgeDiscountEligible) {
        return Response.json(
          {
            error: "The 25% Ultra Bridge Discount requires an active Ultra or Guided learner plan at CEFR B1+.",
            code: "ultra_discount_ineligible",
          },
          { status: 403, headers: privateNoStoreHeaders },
        );
      }
    } catch {
      return Response.json(
        { error: "Unable to verify Ultra Bridge Discount eligibility right now." },
        { status: 503, headers: privateNoStoreHeaders },
      );
    }
  }

  if (!process.env.PADDLE_API_KEY?.trim()) {
    return Response.json(
      {
        error: "Paddle checkout is not yet configured for this environment.",
        code: "paddle_not_configured",
      },
      { status: 503, headers: privateNoStoreHeaders },
    );
  }

  let priceId: string;
  try {
    priceId = resolvePaddlePriceId(priceKey);
  } catch (error) {
    if (isPaddleConfigurationError(error)) {
      return Response.json(
        {
          error: "Paddle checkout is not yet configured for this environment.",
          code: "paddle_not_configured",
        },
        { status: 503, headers: privateNoStoreHeaders },
      );
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to resolve Paddle price." },
      { status: 400, headers: privateNoStoreHeaders },
    );
  }

  // Server-side lookup of existing Paddle customer ID — never trusted from client body.
  let existingPaddleCustomerId: string | undefined;
  try {
    const userSnap = await getServerFirestore().collection("users").doc(actor.uid).get();
    if (userSnap.exists) {
      const rawCustomerId = userSnap.data()?.paddleCustomerId;
      if (typeof rawCustomerId === "string" && rawCustomerId.trim()) {
        existingPaddleCustomerId = rawCustomerId.trim();
      }
    }
  } catch {
    // Non-fatal: proceed without existing customer ID if lookup fails transiently
  }

  const authoritative = AUTHORITATIVE_PRICE_METADATA[priceKey];
  const customData: PaddleCustomData & Record<string, unknown> = {
    userId: actor.uid,
    priceKey,
    product: authoritative.product,
    ...(authoritative.tier ? { tier: authoritative.tier } : {}),
    ...(authoritative.planKey ? { planKey: authoritative.planKey } : {}),
    ...(authoritative.creditGrant ? { creditGrant: authoritative.creditGrant } : {}),
  };

  try {
    const transaction = await paddleBillingProvider.createCheckoutTransaction({
      priceReference: priceId,
      customerId: existingPaddleCustomerId,
      customerEmail: actor.email ?? undefined,
      successUrl: safeReturnUrl,
      customData,
    });

    return Response.json(
      {
        transactionId: transaction.providerSessionId,
        checkoutUrl: transaction.checkoutUrl,
      },
      { status: 200, headers: privateNoStoreHeaders },
    );
  } catch (error) {
    if (isPaddleConfigurationError(error)) {
      return Response.json(
        {
          error: "Paddle checkout is not yet configured for this environment.",
          code: "paddle_not_configured",
        },
        { status: 503, headers: privateNoStoreHeaders },
      );
    }

    return Response.json(
      { error: "Unable to initialize Paddle checkout right now. Please try again." },
      { status: 502, headers: privateNoStoreHeaders },
    );
  }
}
