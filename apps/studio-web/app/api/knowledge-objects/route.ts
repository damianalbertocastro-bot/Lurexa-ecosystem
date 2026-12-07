import type { CefrLevel } from "@lurexa/types";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { StudioV2ServerService } from "@lurexa/backend/studio-v2.server";
import {
  buildRateLimitKey,
  checkRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = checkRateLimit(
      { namespace: "studio-knowledge-objects-read", limit: 60, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request })
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many catalog requests. Please wait.");
    }

    const url = new URL(request.url);
    const publishedOnly = url.searchParams.get("published") === "1";
    const cefrParam = url.searchParams.get("cefr")?.toUpperCase() as CefrLevel | undefined;

    const { objects, access } = await StudioV2ServerService.listObjects(actor, {
      publishedOnly,
      ...(cefrParam ? { cefrLevel: cefrParam } : {}),
    });

    return Response.json(
      {
        objects,
        access: { canAuthor: access.canAuthor, canReview: access.canReview, role: access.role },
        governedSource: "core_firestore_v2",
        count: objects.length,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          ...rateLimitHeaders(limit),
        },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Knowledge Objects.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("requires an authorized")
          ? 403
          : 400;
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = checkRateLimit(
      { namespace: "studio-knowledge-objects-write", limit: 30, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request })
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many authoring requests. Please wait.");
    }

    const body = (await request.json()) as Record<string, unknown>;
    const result = await StudioV2ServerService.upsertDraft(actor, body);

    return Response.json(
      {
        object: result.object,
        lintReport: result.lintReport,
        governedSource: "core_firestore_v2",
      },
      {
        status: result.created ? 201 : 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          ...rateLimitHeaders(limit),
        },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save Knowledge Object.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("permission") || message.includes("requires an authorized")
          ? 403
          : message.includes("immutable")
            ? 409
            : 400;
    return Response.json({ error: message }, { status });
  }
}
