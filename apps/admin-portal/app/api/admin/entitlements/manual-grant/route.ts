import {
  grantManualEntitlement,
  listManualEntitlements,
  revokeManualEntitlement,
} from "@lurexa/backend/billing/manual-entitlement-grant.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { getServerFirebaseAuth } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

const ManualGrantPlanKeySchema = z.enum([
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
]);

const ManualGrantSourceSchema = z.enum([
  "manual_bank_transfer",
  "school_student_upgrade",
  "educator_benefit",
  "trial_grant",
]);

const GrantActionSchema = z.object({
  action: z.literal("grant").optional(),
  userId: z.string().trim().min(1, "userId is required.").max(160),
  planKey: ManualGrantPlanKeySchema,
  source: ManualGrantSourceSchema,
  durationDays: z.coerce.number().int().min(1).max(3650).optional(),
  referenceCode: optionalTrimmedString(120),
  amountPaid: z.coerce.number().finite().min(0).max(10_000_000).nullable().optional(),
  currency: z.enum(["DOP", "USD"]).optional(),
  notes: optionalTrimmedString(1000),
  organizationId: optionalTrimmedString(160),
});

const RevokeActionSchema = z.object({
  action: z.literal("revoke"),
  entitlementId: z.string().trim().min(1, "entitlementId is required.").max(200),
  reason: z.string().trim().min(1, "reason is required.").max(500),
});

const ManualGrantPostSchema = z.union([RevokeActionSchema, GrantActionSchema]);

async function requireSuperAdminActor(
  authorization: string | null,
): Promise<{ uid: string; email?: string }> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Authentication is required.");
  }

  let token: Awaited<ReturnType<ReturnType<typeof getServerFirebaseAuth>["verifyIdToken"]>>;
  try {
    token = await getServerFirebaseAuth().verifyIdToken(authorization.slice(7));
  } catch {
    throw new Error("Authentication is required.");
  }

  if (token.role !== "super_admin") {
    throw new Error("Superadmin access is required.");
  }

  return {
    uid: token.uid,
    ...(typeof token.email === "string" ? { email: token.email } : {}),
  };
}

function failure(error: unknown): Response {
  const message =
    error instanceof Error ? error.message : "Unable to process manual entitlement request.";
  const normalized = message.toLowerCase();
  const status =
    message === "Authentication is required."
      ? 401
      : message === "Superadmin access is required."
        ? 403
        : normalized.includes("not found")
          ? 404
          : 400;
  return Response.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
}

export async function GET(request: Request): Promise<Response> {
  try {
    await requireSuperAdminActor(request.headers.get("authorization"));

    const url = new URL(request.url);
    const rawUserId = url.searchParams.get("userId")?.trim() || undefined;
    const rawLimit = url.searchParams.get("limit");
    let limit = 50;
    if (rawLimit !== null && rawLimit.trim() !== "") {
      const parsedLimit = Number.parseInt(rawLimit, 10);
      if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
        return Response.json(
          { error: "limit must be a positive integer." },
          { status: 400, headers: PRIVATE_NO_STORE },
        );
      }
      limit = Math.min(200, parsedLimit);
    }

    const grants = await listManualEntitlements({
      ...(rawUserId ? { userId: rawUserId } : {}),
      limit,
    });

    return Response.json({ grants }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await requireSuperAdminActor(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, ManualGrantPostSchema, {
      maxBytes: 16 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const body = parsed.data;
    if (body.action === "revoke") {
      const revocation = await revokeManualEntitlement({
        entitlementId: body.entitlementId,
        adminActorId: actor.uid,
        reason: body.reason,
      });
      return Response.json(
        { ok: true, revocation },
        { status: 200, headers: PRIVATE_NO_STORE },
      );
    }

    const grant = await grantManualEntitlement({
      userId: body.userId,
      planKey: body.planKey,
      source: body.source,
      durationDays: body.durationDays ?? 30,
      referenceCode: body.referenceCode,
      amountPaid: body.amountPaid ?? undefined,
      currency: body.currency,
      notes: body.notes,
      organizationId: body.organizationId,
      adminActorId: actor.uid,
    });

    return Response.json(
      { ok: true, grant },
      { status: 201, headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    return failure(error);
  }
}
