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
const ALLOWED_CEFR_LEVELS = new Set(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);
const SAFE_TRANSFER_PATTERN = /^[a-z0-9_-]{1,80}$/i;

export interface LiveInstitutionalAnalyticsPayload {
  organizationId: string;
  organizationName: string;
  governedSource: "core_firestore";
  metricDefinitionVersion: "1.0.0";
  aggregationScope: "organization";
  privacyThresholdMet: boolean;
  minimumPrivacyGroupSize: number;
  privacyCellBasis: "distinct_learners_per_cell";
  activeLearnersCount: number;
  publishedCoursesCount: number;
  evidenceRecordsCount: number;
  evidenceSampleLimit: 500;
  evidenceRecordsTruncated: boolean;
  cefrEvidenceObservations: Record<string, number>;
  topTransferPatternObservations: Array<{ pattern: string; occurrences: number }>;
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
      database.collection("learning-evidence").where("organizationId", "==", authorizedOrgId).limit(501).get(),
    ]);

    const organizationName =
      typeof orgSnap.data()?.name === "string" && orgSnap.data()?.name.trim()
        ? orgSnap.data()?.name.trim()
        : authorizedOrgId;

    const studentMembers = membersSnap.docs.filter((doc) => doc.data()?.role === "student" && !["suspended", "removed", "inactive"].includes(String(doc.data()?.status ?? "active")));
    const activeLearnersCount = studentMembers.length;
    const publishedCoursesCount = coursesSnap.docs.filter((doc) => doc.data()?.status === "published").length;
    const privacyThresholdMet = activeLearnersCount >= MIN_COHORT_PRIVACY_THRESHOLD;

    // A cell is publishable only when at least k distinct learners contribute.
    // Repeated events from one learner must never satisfy the privacy threshold.
    const cefrEvidenceObservations: Record<string, number> = {};
    const cefrLearners = new Map<string, Set<string>>();
    const transferCounts = new Map<string, number>();
    const transferLearners = new Map<string, Set<string>>();

    if (privacyThresholdMet) {
      for (const doc of evidenceSnap.docs) {
        const data = doc.data();
        const payload = (data?.payload ?? {}) as Record<string, unknown>;
        const learnerId = typeof data?.learnerId === "string" ? data.learnerId : null;
        const cefr =
          typeof payload.estimatedLevel === "string"
            ? payload.estimatedLevel
            : typeof payload.cefrLevel === "string"
              ? payload.cefrLevel
              : null;
        if (cefr && ALLOWED_CEFR_LEVELS.has(cefr) && learnerId) {
          cefrEvidenceObservations[cefr] = (cefrEvidenceObservations[cefr] ?? 0) + 1;
          const contributors = cefrLearners.get(cefr) ?? new Set<string>();
          contributors.add(learnerId);
          cefrLearners.set(cefr, contributors);
        }
        const transferPattern =
          typeof payload.transferPattern === "string"
            ? payload.transferPattern
            : typeof payload.patternId === "string"
              ? payload.patternId
              : null;
        if (transferPattern && SAFE_TRANSFER_PATTERN.test(transferPattern) && learnerId) {
          transferCounts.set(transferPattern, (transferCounts.get(transferPattern) ?? 0) + 1);
          const contributors = transferLearners.get(transferPattern) ?? new Set<string>();
          contributors.add(learnerId);
          transferLearners.set(transferPattern, contributors);
        }
      }
    }

    const topTransferPatternObservations = [...transferCounts.entries()]
      .filter(([pattern]) => (transferLearners.get(pattern)?.size ?? 0) >= MIN_COHORT_PRIVACY_THRESHOLD)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([pattern, occurrences]) => ({ pattern, occurrences }));

    const result: LiveInstitutionalAnalyticsPayload = {
      organizationId: authorizedOrgId,
      organizationName,
      governedSource: "core_firestore",
      metricDefinitionVersion: "1.0.0",
      aggregationScope: "organization",
      privacyThresholdMet,
      minimumPrivacyGroupSize: MIN_COHORT_PRIVACY_THRESHOLD,
      privacyCellBasis: "distinct_learners_per_cell",
      activeLearnersCount,
      publishedCoursesCount,
      evidenceRecordsCount: privacyThresholdMet ? Math.min(evidenceSnap.size, 500) : 0,
      evidenceSampleLimit: 500,
      evidenceRecordsTruncated: privacyThresholdMet && evidenceSnap.size > 500,
      cefrEvidenceObservations: Object.fromEntries(Object.entries(cefrEvidenceObservations).filter(([level]) => (cefrLearners.get(level)?.size ?? 0) >= MIN_COHORT_PRIVACY_THRESHOLD)),
      topTransferPatternObservations,
      generatedAt: new Date().toISOString(),
      ...(!privacyThresholdMet
        ? {
            notice: `Organization-level evidence breakdowns are withheld until at least ${MIN_COHORT_PRIVACY_THRESHOLD} active student members are present.`,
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
