import {
  DR_BANK_TRANSFER_PLANS,
  type DrBankTransferPlanId,
} from "@lurexa/backend/billing/dr-bank-transfer";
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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const DR_BANK_RATE_LIMIT = {
  namespace: "learn-dr-bank-transfer",
  limit: 20,
  windowMs: 10 * 60_000,
};

const DR_BANK_PLAN_IDS = Object.keys(DR_BANK_TRANSFER_PLANS) as [
  DrBankTransferPlanId,
  ...DrBankTransferPlanId[],
];

const createInvoiceSchema = z.object({
  planId: z.enum(DR_BANK_PLAN_IDS),
  selectedBankName: z.string().trim().max(120).optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      DR_BANK_RATE_LIMIT,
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
      DR_BANK_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision, "Too many bank transfer requests. Please wait a moment.");
    }

    const parsed = await parseJsonBodyWithSchema(request, createInvoiceSchema, { maxBytes: 4 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await createPendingDrBankInvoice({
      userId: actor.uid,
      ...(actor.email ? { userEmail: actor.email } : {}),
      planId: parsed.data.planId,
      ...(parsed.data.selectedBankName ? { selectedBankName: parsed.data.selectedBankName } : {}),
    });

    return Response.json(result, {
      status: 200,
      headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to initialize DR bank transfer invoice.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
