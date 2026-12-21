import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

const MIN_COHORT_PRIVACY_THRESHOLD = 5;
const ALLOWED_INSIGHT_ROLES = new Set(["owner", "admin", "teacher"]);

export interface LiveInstitutionalAnalyticsPayload {
  organizationId: string;
  organizationName: string;
  governedSource: "core_firestore";
  privacyThresholdMet: boolean;
  minimumCohortSize: number;
  activeLearnersCount: number;
  publishedCoursesCount: number;
  evidenceRecordsCount: number;
  cefrDistribution: Record<string, number>;
  topTransferPatterns: Array<{ pattern: string; occurrences: number }>;
  generatedAt: string;
  notice?: string;
}

export async function GET(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = await checkDistributedRateLimit(
      { namespace: "insight-analytics", limit: 30, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many institutional analytics requests. Please wait.");
    }

    const database = getServerFirestore();
    const url = new URL(request.url);
    const requestedOrgId = url.searchParams.get("organizationId")?.trim() || null;

    if (requestedOrgId && (requestedOrgId.includes("/") || requestedOrgId.includes(".."))) {
      return Response.json({ error: "Invalid organization identifier." }, { status: 400 });
    }

    // Resolve authorized organizations from Core membership records
    const membershipsSnapshot = await database
      .collection("user-memberships")
      .doc(actor.uid)
      .collection("organizations")
      .get();

    const candidateOrgIds = requestedOrgId
      ? [requestedOrgId]
      : membershipsSnapshot.docs.map((doc) => doc.id);

    let authorizedOrgId: string | null = null;
    for (const orgId of candidateOrgIds) {
      const memberSnap = await database
        .collection("organizations")
        .doc(orgId)
        .collection("members")
        .doc(actor.uid)
        .get();
      const role = typeof memberSnap.data()?.role === "string" ? memberSnap.data()?.role : "";
      if (memberSnap.exists && ALLOWED_INSIGHT_ROLES.has(role)) {
        authorizedOrgId = orgId;
        break;
      }
    }

    if (!authorizedOrgId) {
      if (actor.role === "super_admin") {
        if (requestedOrgId) {
          authorizedOrgId = requestedOrgId;
        } else {
          const firstOrgSnap = await database.collection("organizations").limit(1).get();
          if (!firstOrgSnap.empty) {
            authorizedOrgId = firstOrgSnap.docs[0]!.id;
          }
        }
      }
      if (!authorizedOrgId) {
        return Response.json(
          {
            error: "Institutional analytics requires an authorized organization manager, teacher, or admin membership.",
          },
          { status: 403, headers: rateLimitHeaders(limit) },
        );
      }
    }

    const [orgSnap, membersSnap, coursesSnap, evidenceSnap] = await Promise.all([
      database.collection("organizations").doc(authorizedOrgId).get(),
      database.collection("organizations").doc(authorizedOrgId).collection("members").get(),
      database.collection("courses").where("orgId", "==", authorizedOrgId).get(),
      database.collection("learning-evidence").where("organizationId", "==", authorizedOrgId).limit(500).get(),
    ]);

    const organizationName =
      typeof orgSnap.data()?.name === "string" && orgSnap.data()?.name.trim()
        ? orgSnap.data()?.name.trim()
        : authorizedOrgId;

    const studentMembers = membersSnap.docs.filter((doc) => doc.data()?.role === "student");
    const activeLearnersCount = studentMembers.length;
    const publishedCoursesCount = coursesSnap.docs.filter((doc) => doc.data()?.status === "published").length;
    const privacyThresholdMet = activeLearnersCount >= MIN_COHORT_PRIVACY_THRESHOLD;

    // Enforce k-anonymity cohort privacy threshold: do not expose breakdowns below threshold
    const cefrDistribution: Record<string, number> = {};
    const transferCounts = new Map<string, number>();

    if (privacyThresholdMet) {
      for (const doc of evidenceSnap.docs) {
        const data = doc.data();
        const payload = (data?.payload ?? {}) as Record<string, unknown>;
        const cefr =
          typeof payload.estimatedLevel === "string"
            ? payload.estimatedLevel
            : typeof payload.cefrLevel === "string"
              ? payload.cefrLevel
              : null;
        if (cefr) {
          cefrDistribution[cefr] = (cefrDistribution[cefr] ?? 0) + 1;
        }
        const transferPattern =
          typeof payload.transferPattern === "string"
            ? payload.transferPattern
            : typeof payload.patternId === "string"
              ? payload.patternId
              : null;
        if (transferPattern) {
          transferCounts.set(transferPattern, (transferCounts.get(transferPattern) ?? 0) + 1);
        }
      }
    }

    const topTransferPatterns = [...transferCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([pattern, occurrences]) => ({ pattern, occurrences }));

    const result: LiveInstitutionalAnalyticsPayload = {
      organizationId: authorizedOrgId,
      organizationName,
      governedSource: "core_firestore",
      privacyThresholdMet,
      minimumCohortSize: MIN_COHORT_PRIVACY_THRESHOLD,
      activeLearnersCount,
      publishedCoursesCount,
      evidenceRecordsCount: privacyThresholdMet ? evidenceSnap.size : 0,
      cefrDistribution,
      topTransferPatterns,
      generatedAt: new Date().toISOString(),
      ...(!privacyThresholdMet
        ? {
            notice: `Cohort breakdown is withheld until at least ${MIN_COHORT_PRIVACY_THRESHOLD} active learners are enrolled to protect individual privacy.`,
          }
        : {}),
    };

    return Response.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        ...rateLimitHeaders(limit),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Authentication is required.") {
      return Response.json({ error: "Authentication is required." }, { status: 401 });
    }
    return Response.json({ error: "Unable to load institutional analytics." }, { status: 500 });
  }
}
