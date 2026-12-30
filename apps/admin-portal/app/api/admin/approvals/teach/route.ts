import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { TeachApprovalService } from "@lurexa/backend/teach-approval.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const safeIdSegment = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine((value) => !value.includes("/") && !value.includes(".."), "Invalid identifier.");

const teachDecisionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("approve"),
    targetUserId: safeIdSegment,
  }),
  z.object({
    action: z.literal("reject"),
    targetUserId: safeIdSegment,
    reason: z.string().trim().max(1000).optional(),
  }),
]);

function handleError(error: unknown): Response {
  const message = error instanceof Error ? error.message : "Unable to process Teach approval request.";
  const normalized = message.toLowerCase();
  const status =
    message === "Authentication is required."
      ? 401
      : normalized.includes("forbidden") ||
          normalized.includes("self-approval") ||
          normalized.includes("only superusers")
        ? 403
        : normalized.includes("not found")
          ? 404
          : 400;
  return Response.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const queue = await TeachApprovalService.listEducatorRequests(actor);
    return Response.json(queue, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, teachDecisionSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.action === "approve") {
      await TeachApprovalService.approveEducator(actor, body.targetUserId);
      return Response.json(
        { ok: true, targetUserId: body.targetUserId, status: "approved" },
        { headers: PRIVATE_NO_STORE },
      );
    }

    await TeachApprovalService.rejectEducator(actor, body.targetUserId, body.reason);
    return Response.json(
      { ok: true, targetUserId: body.targetUserId, status: "rejected" },
      { headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    return handleError(error);
  }
}
