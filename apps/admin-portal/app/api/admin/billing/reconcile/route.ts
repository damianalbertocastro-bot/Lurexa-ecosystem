import {
  BillingReconciliationAuthError,
  reconcilePaddleBilling,
} from "@lurexa/backend/billing/reconciliation.service";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

import { getServerFirebaseAuth } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const ReconcilePaddleBodySchema = z.object({
  customerId: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export async function POST(request: Request): Promise<Response> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: PRIVATE_NO_STORE },
    );
  }

  let decoded: Awaited<ReturnType<ReturnType<typeof getServerFirebaseAuth>["verifyIdToken"]>>;
  try {
    decoded = await getServerFirebaseAuth().verifyIdToken(authorization.slice(7));
  } catch {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: PRIVATE_NO_STORE },
    );
  }
  if (decoded.role !== "super_admin") {
    return Response.json(
      { error: "Superadmin access is required." },
      { status: 403, headers: PRIVATE_NO_STORE },
    );
  }

  try {
    const parsed = await parseJsonBodyWithSchema(request, ReconcilePaddleBodySchema, {
      maxBytes: 16 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await reconcilePaddleBilling(authorization, parsed.data);
    return Response.json(result, { status: 200, headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof BillingReconciliationAuthError) {
      return Response.json(
        {
          error:
            error.statusCode === 401
              ? "Authentication is required."
              : "Superadmin access is required.",
        },
        { status: error.statusCode, headers: PRIVATE_NO_STORE },
      );
    }

    const rawMessage = error instanceof Error ? error.message : "";
    if (rawMessage.includes("PADDLE_API_KEY")) {
      return Response.json(
        {
          error:
            "Paddle Billing v2 is not configured yet (missing PADDLE_API_KEY environment variable).",
          code: "PADDLE_NOT_CONFIGURED",
        },
        { status: 503, headers: PRIVATE_NO_STORE },
      );
    }

    return Response.json(
      { error: "Paddle billing reconciliation failed." },
      { status: 500, headers: PRIVATE_NO_STORE },
    );
  }
}
