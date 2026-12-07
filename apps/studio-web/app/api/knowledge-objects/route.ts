import type { CefrLevel, StudioVisibilityScope } from "@lurexa/types";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { StudioV2ServerService } from "@lurexa/backend/studio-v2.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const rawDraftBodySchema = z.record(z.string(), z.unknown());

export async function GET(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = await checkDistributedRateLimit(
      { namespace: "studio-knowledge-objects-read", limit: 60, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many catalog requests. Please wait.");
    }

    const url = new URL(request.url);
    const publishedOnly = url.searchParams.get("published") === "1";
    const cefrParam = url.searchParams.get("cefr")?.toUpperCase() as CefrLevel | undefined;
    const requestedOrgId = url.searchParams.get("organizationId")?.trim() || undefined;
    const rawScope = url.searchParams.get("scope")?.trim();
    const scope: StudioVisibilityScope | undefined =
      rawScope === "organization" || rawScope === "platform_global" ? rawScope : undefined;

    const { objects, access } = await StudioV2ServerService.listObjects(actor, {
      publishedOnly,
      ...(cefrParam ? { cefrLevel: cefrParam } : {}),
      ...(requestedOrgId ? { organizationId: requestedOrgId } : {}),
      ...(scope ? { scope } : {}),
    });

    return Response.json(
      {
        objects,
        access: { canAuthor: access.canAuthor, canReview: access.canReview, role: access.role },
        capabilities: {
          canAuthorPlatformGlobal: access.isPlatformAuthor,
          authorizedOrganizationIds: access.authorizedOrganizationIds,
        },
        governedSource: "core_firestore_v2",
        count: objects.length,
      },
      {
        status: 200,
        headers: {
          ...NO_STORE_HEADERS,
          ...rateLimitHeaders(limit),
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Knowledge Objects.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("requires an authorized") || message.includes("not authorized")
          ? 403
          : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = await checkDistributedRateLimit(
      { namespace: "studio-knowledge-objects-write", limit: 30, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many authoring requests. Please wait.");
    }

    const parsed = await parseJsonBodyWithSchema(request, rawDraftBodySchema, {
      maxBytes: 128 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const result = await StudioV2ServerService.upsertDraft(actor, parsed.data);

    return Response.json(
      {
        object: result.object,
        lintReport: result.lintReport,
        governedSource: "core_firestore_v2",
      },
      {
        status: result.created ? 201 : 200,
        headers: {
          ...NO_STORE_HEADERS,
          ...rateLimitHeaders(limit),
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save Knowledge Object.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("permission")
            || message.includes("requires an authorized")
            || message.includes("not authorized")
            || message.includes("platform author")
          ? 403
          : message.includes("immutable")
            ? 409
            : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
