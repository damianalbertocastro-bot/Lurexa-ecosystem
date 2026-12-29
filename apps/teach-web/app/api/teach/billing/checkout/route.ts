import {
  assertPaddleEconomicsEligible,
  paddleBillingProvider,
  resolvePaddlePriceId,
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
import type { PaddleCustomData } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

const TEACH_PADDLE_PRICE_KEYS = [
  "teach_pro_us_monthly",
  "teach_pro_us_annual",
  "teach_pro_us_monthly_ultra25",
  "teach_pro_us_annual_ultra25",
  "teach_pro_dr_quarterly",
  "teach_pro_dr_annual",
  "teach_capstone_review_us",
] as const;

const ULTRA25_PRICE_KEYS: ReadonlySet<(typeof TEACH_PADDLE_PRICE_KEYS)[number]> = new Set([
  "teach_pro_us_monthly_ultra25",
  "teach_pro_us_annual_ultra25",
]);

const teachCheckoutRequestSchema = z.object({
  priceKey: z.enum(TEACH_PADDLE_PRICE_KEYS),
  returnUrl: z.string().trim().url().max(2048).optional(),
  dateOfBirth: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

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

  const isDev = process.env.NODE_ENV !== "production";
  const publicUrls = resolveLurexaPublicUrls();
  for (const url of Object.values(publicUrls)) {
    if (typeof url === "string" && (url.startsWith("https://") || (isDev && url.startsWith("http://")))) {
      try {
        allowed.add(new URL(url).origin);
      } catch {
        // Ignore malformed optional override
      }
    }
  }

  return allowed;
}

function isAllowedOrigin(candidate: URL, allowedOrigins: Set<string>): boolean {
  if (allowedOrigins.has(candidate.origin)) {
    return true;
  }
  if (
    candidate.protocol === "https:"
    && (candidate.hostname === "lurexa.org" || candidate.hostname.endsWith(".lurexa.org"))
  ) {
    return true;
  }
  if (
    process.env.NODE_ENV !== "production"
    && candidate.protocol === "http:"
    && (candidate.hostname === "localhost" || candidate.hostname === "127.0.0.1")
  ) {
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
    // Fall back to canonical Teach origin
  }

  const teachOrigin = (resolveLurexaPublicUrls().teach || "https://teach.lurexa.org").replace(/\/$/, "");
  return `${teachOrigin}/billing?checkout=success`;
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

  const parsed = await parseJsonBodyWithSchema(request, teachCheckoutRequestSchema);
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

  // Server-side 25% Ultra Bridge discount eligibility enforcement.
  if (ULTRA25_PRICE_KEYS.has(priceKey)) {
    let access: Awaited<ReturnType<typeof resolveTeachCommercialAccess>>;
    try {
      access = await resolveTeachCommercialAccess({
        userId: actor.uid,
        email: actor.email,
      });
    } catch {
      return Response.json(
        { error: "Unable to verify Ultra Bridge discount eligibility right now." },
        { status: 500, headers: privateNoStoreHeaders },
      );
    }

    if (!access.ultraBridgeDiscountEligible) {
      return Response.json(
        {
          error:
            "The 25% Ultra Bridge discount requires an active Lurexa Ultra or Guided plan and verified B1+ English proficiency.",
          code: "ultra_bridge_discount_ineligible",
        },
        { status: 403, headers: privateNoStoreHeaders },
      );
    }
  }

  try {
    assertPaddleEconomicsEligible(priceKey);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Selected plan is ineligible for Paddle checkout.",
      },
      { status: 400, headers: privateNoStoreHeaders },
    );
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

  const isCapstone = priceKey === "teach_capstone_review_us";
  const customData: PaddleCustomData & Record<string, unknown> = {
    userId: actor.uid,
    product: "TEACH",
    ...(isCapstone ? {} : { planKey: "teach_pro" as const, tier: "plus" as const }),
    priceKey,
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
