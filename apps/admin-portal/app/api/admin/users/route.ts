import { NextRequest, NextResponse } from "next/server";
import { PlatformAdminService } from "@lurexa/backend/core/platform-admin.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const updateUserAccessSchema = z.object({
  uid: z.string().trim().min(1).max(160),
  role: z.enum(["student", "teacher", "educator", "author", "reviewer", "assessor", "admin"]).optional(),
  organizationId: z.string().trim().max(160).nullable().optional(),
  orgRole: z.enum(["admin", "teacher", "student"]).optional(),
  teachReviewer: z.boolean().optional(),
  teachAssessor: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const users = await PlatformAdminService.listAllEcosystemUsers(authHeader);
    return NextResponse.json({ users }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to list ecosystem users.";
    const status = message.includes("Authentication") ? 401 : message.includes("Superadmin") ? 403 : 400;
    return NextResponse.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const parsed = await parseJsonBodyWithSchema(request, updateUserAccessSchema, { maxBytes: 8 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const updated = await PlatformAdminService.updateEcosystemUserAccess(authHeader, parsed.data);
    return NextResponse.json({ user: updated }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update ecosystem user access.";
    const lower = message.toLowerCase();
    const status = lower.includes("authentication")
      ? 401
      : lower.includes("superadmin") || lower.includes("forbidden") || lower.includes("inactive")
        || lower.includes("owner membership") || lower.includes("inconsistent")
        ? 403
        : 400;
    return NextResponse.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const body = (await request.json()) as {
      type?: "user" | "progress" | "placement" | "evidence" | "course";
      id?: string;
    };

    if (!body.type || !body.id) {
      return NextResponse.json({ error: "type and id are required." }, { status: 400, headers: PRIVATE_NO_STORE });
    }

    const result = await PlatformAdminService.deleteEcosystemEntity(authHeader, {
      type: body.type,
      id: body.id,
    });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete ecosystem entity.";
    const status = message.includes("Authentication") ? 401 : message.includes("Superadmin") ? 403 : 400;
    return NextResponse.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
  }
}
