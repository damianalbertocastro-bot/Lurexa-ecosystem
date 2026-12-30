import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoreInstitutionalManagementService } from "@lurexa/backend/core/institutional-management.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actionBodySchema = z.object({
  action: z.enum([
    "create_organization",
    "create_invitation",
    "redeem_invitation",
    "revoke_invitation",
    "change_member_role",
    "transfer_organization_ownership",
    "create_organization_cohort",
    "update_organization_cohort",
    "add_learner_to_organization_cohort",
    "remove_learner_from_organization_cohort",
    "preview_organization_roster_import",
    "commit_organization_roster_import",
  ]),
  organizationId: z.string().trim().min(1).max(128).optional(),
  cohortId: z.string().trim().min(1).max(128).optional(),
  userId: z.string().trim().min(1).max(128).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().max(254).optional(),
  role: z.enum(["admin", "teacher", "student"]).optional(),
  code: z.string().trim().min(1).max(32).optional(),
  invitationId: z.string().trim().min(1).max(128).optional(),
  description: z.string().max(1000).optional(),
  status: z.enum(["active", "archived"]).optional(),
  rows: z.array(z.object({ email: z.string().max(254), role: z.enum(["student", "teacher"]).optional() }).strict()).min(1).max(100).optional(),
}).strict();

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const organizationId = new URL(request.url).searchParams.get("organizationId")?.trim() ?? "";
    if (!organizationId || organizationId.length > 128 || organizationId.includes("/") || organizationId.includes("..")) {
      return Response.json({ error: "A valid organization identifier is required." }, { status: 400 });
    }
    const params = new URL(request.url).searchParams;
    if (params.get("resource") === "members") {
      const limitValue = params.get("limit");
      const limit = limitValue ? Number(limitValue) : 25;
      const data = await CoreInstitutionalManagementService.getOrganizationMembersPage(actor, organizationId, {
        limit,
        cursor: params.get("cursor") ?? undefined,
        role: params.get("role") ?? undefined,
        status: params.get("status") ?? undefined,
        search: params.get("search") ?? undefined,
      });
      return Response.json({ data }, {
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      });
    }
    const data = await CoreInstitutionalManagementService.getOrganizationManagementSnapshot(actor, organizationId);
    return Response.json({ data }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load institutional management data.";
    const lower = message.toLowerCase();
    const status = lower.includes("authentication") ? 401
      : lower.includes("forbidden") || lower.includes("authorized") || lower.includes("active member")
        || lower.includes("not active") || lower.includes("ownership records") ? 403
      : 400;
    return Response.json({ error: message }, {
      status,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, actionBodySchema, { maxBytes: 40 * 1024 });
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    let data: unknown;
    switch (body.action) {
      case "create_organization":
        data = await CoreInstitutionalManagementService.createOrganization(actor, { name: body.name, slug: body.slug }); break;
      case "create_invitation":
        data = await CoreInstitutionalManagementService.createInvitation(actor, String(body.organizationId ?? ""), { email: body.email, role: body.role }); break;
      case "redeem_invitation":
        data = await CoreInstitutionalManagementService.redeemInvitation(actor, body.code); break;
      case "revoke_invitation":
        await CoreInstitutionalManagementService.revokeInvitation(actor, body.invitationId); data = { success: true }; break;
      case "change_member_role":
        await CoreInstitutionalManagementService.changeMemberRole(actor, String(body.organizationId ?? ""), { userId: body.userId, role: body.role }); data = { success: true }; break;
      case "transfer_organization_ownership":
        await CoreInstitutionalManagementService.transferOrganizationOwnership(actor, String(body.organizationId ?? ""), body.userId); data = { success: true }; break;
      case "create_organization_cohort":
        data = await CoreInstitutionalManagementService.createOrganizationCohort(actor, String(body.organizationId ?? ""), { name: body.name, description: body.description }); break;
      case "update_organization_cohort":
        await CoreInstitutionalManagementService.updateOrganizationCohort(actor, String(body.organizationId ?? ""), body.cohortId, { name: body.name, description: body.description, status: body.status }); data = { success: true }; break;
      case "add_learner_to_organization_cohort":
        await CoreInstitutionalManagementService.addLearnerToOrganizationCohort(actor, String(body.organizationId ?? ""), body.cohortId, body.userId); data = { success: true }; break;
      case "remove_learner_from_organization_cohort":
        await CoreInstitutionalManagementService.removeLearnerFromOrganizationCohort(actor, String(body.organizationId ?? ""), body.cohortId, body.userId); data = { success: true }; break;
      case "preview_organization_roster_import":
        data = await CoreInstitutionalManagementService.previewOrganizationRosterImport(actor, String(body.organizationId ?? ""), body.rows); break;
      case "commit_organization_roster_import":
        data = await CoreInstitutionalManagementService.commitOrganizationRosterImport(actor, String(body.organizationId ?? ""), body.rows); break;
      default: return Response.json({ error: "Unsupported institutional management action." }, { status: 400 });
    }
    return Response.json({ data }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete institutional management action.";
    const status = message === "Authentication is required." ? 401
      : message.includes("authorized") || message.includes("active member") ? 403 : 400;
    return Response.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
  }
}
