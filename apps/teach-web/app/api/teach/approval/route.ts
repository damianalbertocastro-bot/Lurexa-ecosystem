import { NextRequest, NextResponse } from "next/server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import {
  resolveAdminPortalAccess,
  resolveAssignedApproverForUser,
} from "@lurexa/backend/core/approvals-authz.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { evaluateTeachActorCapabilities } from "@lurexa/backend/core/teach-authz.server";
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

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("requestAccess"),
    displayName: z.string().trim().max(120).optional(),
    applicantType: z.enum(["learn_teacher", "learn_student", "institutional_educator"]).optional(),
    organizationId: z.string().trim().max(128).nullable().optional(),
    institutionCode: z.string().trim().max(80).nullable().optional(),
    teachingContext: z.string().trim().min(10).max(600),
    classesSummary: z.string().trim().max(400).optional(),
    motivation: z.string().trim().min(15).max(1200),
  }),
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

export async function GET(request: NextRequest) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const capabilities = evaluateTeachActorCapabilities(actor);
    const { searchParams } = new URL(request.url);
    const listMode = searchParams.get("list") === "1" || searchParams.get("admin") === "1";
    const lookupOrg = searchParams.get("lookupOrg");

    if (lookupOrg !== null) {
      const approverTarget = await resolveAssignedApproverForUser(
        actor.uid,
        lookupOrg.trim().slice(0, 128) || null,
      );
      return NextResponse.json({ approverTarget }, { headers: PRIVATE_NO_STORE });
    }

    if (listMode) {
      const adminAccess = await resolveAdminPortalAccess(actor);
      if (!adminAccess.canAccessApprovals) {
        return NextResponse.json(
          { error: "Forbidden: approver access is required." },
          { status: 403, headers: PRIVATE_NO_STORE },
        );
      }
      const requests = await TeachApprovalService.listEducatorRequests(actor);
      return NextResponse.json(
        {
          isApprover: true,
          canReviewEvidence: capabilities.canReviewEvidence,
          canAssessEducators: capabilities.canAssessEducators,
          ...requests,
        },
        { headers: PRIVATE_NO_STORE },
      );
    }

    const statusPayload = await TeachApprovalService.getEducatorAccessStatus(actor);
    return NextResponse.json(statusPayload, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to verify educator approval.";
    return NextResponse.json(
      { error: message },
      {
        status:
          message === "Authentication is required."
            ? 401
            : message.includes("Forbidden") || message.includes("Only superusers")
              ? 403
              : 400,
        headers: PRIVATE_NO_STORE,
      },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, postSchema, { maxBytes: 16 * 1024 });
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.action === "requestAccess") {
      const result = await TeachApprovalService.submitAccessRequest(actor, {
        displayName: body.displayName,
        applicantType: body.applicantType,
        organizationId: body.organizationId,
        institutionCode: body.institutionCode,
        teachingContext: body.teachingContext,
        classesSummary: body.classesSummary,
        motivation: body.motivation,
      });
      return NextResponse.json(
        {
          profile: result.profile,
          approverTarget: result.approverTarget,
          canAccessTeach: result.profile.status === "approved",
        },
        { headers: PRIVATE_NO_STORE },
      );
    }

    if (body.action === "approve") {
      await TeachApprovalService.approveEducator(actor, body.targetUserId);
      return NextResponse.json(
        { success: true, targetUserId: body.targetUserId, status: "approved" },
        { headers: PRIVATE_NO_STORE },
      );
    }

    await TeachApprovalService.rejectEducator(actor, body.targetUserId, body.reason);
    return NextResponse.json(
      { success: true, targetUserId: body.targetUserId, status: "rejected" },
      { headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to process educator approval.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("Only superusers") ||
            message.includes("Forbidden") ||
            message.includes("Self-approval")
          ? 403
          : 400;
    return NextResponse.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
  }
}
