import { bootstrapCoreAccount } from "@lurexa/backend/core/account-bootstrap.server";
import { MinorGovernanceError } from "@lurexa/backend/core/minor-governance.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const bootstrapSchema = z.object({
  intent: z.enum(["student", "educator"]),
  firstName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  orgName: z.string().trim().max(120).optional(),
  inviteCode: z.string().trim().max(64).optional(),
  dateOfBirth: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  guardianName: z.string().trim().max(120).optional(),
  guardianEmail: z.string().trim().email().max(254).optional(),
  policyAccepted: z.boolean().optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, bootstrapSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await bootstrapCoreAccount(actor, parsed.data);
    return Response.json(result, { status: 200, headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    if (error instanceof MinorGovernanceError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }
    const message = error instanceof Error ? error.message : "Unable to initialize account workspace.";
    const lower = message.toLowerCase();
    const status = lower.includes("authentication")
      ? 401
      : lower.includes("forbidden") || lower.includes("suspended")
        ? 403
        : lower.includes("invitation")
          ? 400
          : 500;
    return Response.json({ error: message }, { status, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
