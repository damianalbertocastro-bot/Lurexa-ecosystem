import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { CoreInstitutionalManagementService } from "@lurexa/backend/core/institutional-management.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const params = new URL(request.url).searchParams;
    const organizationId = params.get("organizationId")?.trim() ?? "";
    if (!organizationId || organizationId.length > 128 || organizationId.includes("/") || organizationId.includes("..")) {
      return Response.json({ error: "A valid organization identifier is required." }, { status: 400 });
    }
    const rawLimit = params.get("limit");
    const limit = rawLimit === null ? 25 : Number(rawLimit);
    const cursor = params.get("cursor") ?? undefined;
    const data = await CoreInstitutionalManagementService.getOrganizationAuditEvents(actor, organizationId, { limit, cursor });
    return Response.json({ data }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load institutional audit events.";
    const lower = message.toLowerCase();
    const status = lower.includes("authentication") ? 401
      : lower.includes("authorized") || lower.includes("active member") || lower.includes("not active")
        || lower.includes("ownership records") ? 403 : 400;
    return Response.json({ error: message }, {
      status,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  }
}
