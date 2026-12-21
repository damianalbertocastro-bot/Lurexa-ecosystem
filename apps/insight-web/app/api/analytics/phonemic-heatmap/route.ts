import { BusinessUsageService } from "@lurexa/backend/business-usage.server";
import {
  CohortAnalyticsAuthorizationError,
  getAuthorizedCohortPhonemicHeatmap,
} from "@lurexa/backend/cohort-phonemic-heatmap.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import type { CohortL1VarietyKey } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const ALLOWED_INSIGHT_ROLES = new Set([
  "owner",
  "admin",
  "teacher",
  "educator",
  "director",
  "superadmin",
  "super_admin",
  "analyst",
  "insight_viewer",
]);

const INACTIVE_MEMBER_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
]);

const ALLOWED_L1_FILTERS = new Set<string>(["all", "es-DO", "es-PR", "es-MX", "es-CO"]);

function hasUnsafePathToken(value: string): boolean {
  return value.includes("/") || value.includes("..");
}

function isMemberActive(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const status = typeof data.status === "string" ? data.status.trim().toLowerCase() : "active";
  return !INACTIVE_MEMBER_STATUSES.has(status);
}

async function resolveDefaultAuthorizedOrgId(actorUid: string): Promise<string | null> {
  const database = getServerFirestore();
  const [membershipsSnapshot, userSnapshot] = await Promise.all([
    database.collection("user-memberships").doc(actorUid).collection("organizations").get(),
    database.collection("users").doc(actorUid).get(),
  ]);

  const candidateOrgIds = new Set<string>(
    membershipsSnapshot.docs
      .map((doc) => doc.id.trim())
      .filter((id) => Boolean(id) && !hasUnsafePathToken(id)),
  );

  const profileOrgId = userSnapshot.data()?.organizationId;
  if (typeof profileOrgId === "string") {
    const trimmed = profileOrgId.trim();
    if (trimmed && !hasUnsafePathToken(trimmed)) {
      candidateOrgIds.add(trimmed);
    }
  }

  for (const orgId of candidateOrgIds) {
    const memberSnap = await database
      .collection("organizations")
      .doc(orgId)
      .collection("members")
      .doc(actorUid)
      .get();
    if (!memberSnap.exists) continue;
    const memberData = memberSnap.data();
    const role = typeof memberData?.role === "string" ? memberData.role.trim().toLowerCase() : "";
    if (isMemberActive(memberData) && ALLOWED_INSIGHT_ROLES.has(role)) {
      return orgId;
    }
  }

  return null;
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));

    const limit = await checkDistributedRateLimit(
      { namespace: "insight-phonemic-heatmap", limit: 30, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(
        limit,
        "Too many phonemic heatmap requests. Please wait.",
      );
    }

    const responseHeaders = {
      ...PRIVATE_NO_STORE_HEADERS,
      ...rateLimitHeaders(limit),
    };

    const url = new URL(request.url);
    const requestedOrgId = url.searchParams.get("organizationId")?.trim() || null;
    const requestedCourseId = url.searchParams.get("courseId")?.trim() || undefined;
    const requestedL1Filter = url.searchParams.get("l1Filter")?.trim() || "all";

    if (requestedOrgId && hasUnsafePathToken(requestedOrgId)) {
      return Response.json(
        { error: "Invalid organizationId." },
        { status: 400, headers: responseHeaders },
      );
    }

    if (requestedCourseId && hasUnsafePathToken(requestedCourseId)) {
      return Response.json(
        { error: "Invalid courseId." },
        { status: 400, headers: responseHeaders },
      );
    }

    if (!ALLOWED_L1_FILTERS.has(requestedL1Filter)) {
      return Response.json(
        { error: "Invalid l1Filter. Supported values: all, es-DO, es-PR, es-MX, es-CO." },
        { status: 400, headers: responseHeaders },
      );
    }

    let organizationId = requestedOrgId ?? (await resolveDefaultAuthorizedOrgId(actor.uid));
    if (!organizationId && actor.role === "super_admin") {
      const firstOrgSnap = await getServerFirestore().collection("organizations").limit(1).get();
      if (!firstOrgSnap.empty) {
        organizationId = firstOrgSnap.docs[0]!.id;
      }
    }
    if (!organizationId) {
      return Response.json(
        {
          error:
            "Institutional phonemic analytics requires an authorized organization manager, teacher, analyst, or admin membership.",
        },
        { status: 403, headers: responseHeaders },
      );
    }

    const l1Filter: CohortL1VarietyKey | undefined =
      requestedL1Filter === "all" ? undefined : (requestedL1Filter as CohortL1VarietyKey);

    const heatmap = await getAuthorizedCohortPhonemicHeatmap({
      actorId: actor.uid,
      organizationId,
      ...(requestedCourseId ? { courseId: requestedCourseId } : {}),
      ...(l1Filter ? { l1Filter } : {}),
      privacyMode: "cohort_aggregate",
    });

    const poolSummary = await BusinessUsageService.getBusinessPoolSummary({
      organizationId,
    }).catch(() => null);

    return Response.json(
      { heatmap, poolSummary },
      { status: 200, headers: responseHeaders },
    );
  } catch (error) {
    if (error instanceof CohortAnalyticsAuthorizationError) {
      const status = error.code === "INVALID_IDENTIFIER" ? 400 : 403;
      return Response.json(
        { error: error.message, code: error.code },
        { status, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const message = error instanceof Error ? error.message : "";
    if (message === "Authentication is required.") {
      return Response.json(
        { error: "Authentication is required." },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    return Response.json(
      { error: "Unable to load cohort phonemic heatmap analytics." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
