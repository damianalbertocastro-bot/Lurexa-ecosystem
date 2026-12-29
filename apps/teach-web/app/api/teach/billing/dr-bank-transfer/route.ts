import {
  createPendingDrBankInvoice,
  getServerDrBankTransferInstructions,
  listUserPendingDrBankInvoices,
} from "@lurexa/backend/billing/dr-bank-transfer.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { resolveTeachCommercialAccess } from "@lurexa/backend/teach-entitlements.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const TEACH_DR_BANK_RATE_LIMIT = {
  namespace: "teach-dr-bank-transfer",
  limit: 20,
  windowMs: 10 * 60_000,
};

const createTeachInvoiceSchema = z.object({
  selectedBankName: z.string().trim().max(120).optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      TEACH_DR_BANK_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision, "Too many requests. Please wait a moment.");
    }

    const bankConfig = getServerDrBankTransferInstructions();
    const pendingInvoices = await listUserPendingDrBankInvoices(actor.uid).catch(() => []);

    return Response.json(
      {
        bankConfig,
        pendingInvoices,
      },
      {
        status: 200,
        headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load DR bank transfer instructions.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      TEACH_DR_BANK_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision, "Too many bank transfer requests. Please wait a moment.");
    }

    const parsed = await parseJsonBodyWithSchema(request, createTeachInvoiceSchema, { maxBytes: 4 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const access = await resolveTeachCommercialAccess({
      userId: actor.uid,
      ...(actor.email ? { email: actor.email } : {}),
    });

    const result = await createPendingDrBankInvoice({
      userId: actor.uid,
      ...(actor.email ? { userEmail: actor.email } : {}),
      planId: "teach_pro_monthly",
      amountDopOverride: access.pricing.drMonthlyDop,
      ...(parsed.data.selectedBankName ? { selectedBankName: parsed.data.selectedBankName } : {}),
    });

    return Response.json(
      {
        ...result,
        ultraBridgeDiscountEligible: access.ultraBridgeDiscountEligible,
      },
      {
        status: 200,
        headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to initialize Teach DR bank transfer invoice.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
