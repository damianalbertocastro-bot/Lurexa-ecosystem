import type { LearningEvidenceType } from "@lurexa/types";
import { CoursePlatformService } from "../course-platform.server";
import { getServerFirestore } from "../firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "../learner-firestore.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "./rate-limit.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set<LearningEvidenceType>([
  "assessment_result",
  "activity_result",
  "curriculum_progress",
  "goal_update",
  "language_error",
  "pronunciation_observation",
  "fluency_observation",
  "preference_update",
  "correction_outcome",
]);

const MAX_OFFLINE_EVIDENCE_BYTES = 64 * 1024; // 64 KB
const SAFE_EVIDENCE_ID_PATTERN = /^[A-Za-z0-9_:-]{1,128}$/;

function offlineEvidenceRateLimit(product: "learn" | "coach") {
  return { namespace: `${product}-offline-evidence`, limit: 60, windowMs: 60_000 };
}

export async function handleOfflineEvidencePost(request: Request, product: "learn" | "coach"): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      offlineEvidenceRateLimit(product),
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many evidence sync requests. Please retry shortly.",
      );
    }

    const rawContentLength = request.headers.get("content-length");
    if (rawContentLength !== null) {
      const contentLength = Number.parseInt(rawContentLength, 10);
      if (Number.isFinite(contentLength) && contentLength > MAX_OFFLINE_EVIDENCE_BYTES) {
        return Response.json(
          { error: "Offline evidence payload exceeds the 64 KB limit." },
          { status: 413, headers: rateLimitHeaders(limitDecision) },
        );
      }
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_OFFLINE_EVIDENCE_BYTES) {
      return Response.json(
        { error: "Offline evidence payload exceeds the 64 KB limit." },
        { status: 413, headers: rateLimitHeaders(limitDecision) },
      );
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return Response.json(
        { error: "Invalid offline evidence JSON payload." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }

    if (typeof parsedBody !== "object" || parsedBody === null || Array.isArray(parsedBody)) {
      return Response.json(
        { error: "Invalid offline evidence contract." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }

    const body = parsedBody as {
      id?: unknown;
      competencyId?: unknown;
      type?: unknown;
      payload?: unknown;
      courseId?: unknown;
      lessonId?: unknown;
      activityId?: unknown;
      observedAt?: unknown;
    };

    if (
      typeof body.id !== "string"
      || body.id.includes("/")
      || body.id.includes("..")
      || !SAFE_EVIDENCE_ID_PATTERN.test(body.id)
    ) {
      return Response.json(
        { error: "Invalid offline evidence identifier." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }

    if (typeof body.type !== "string" || !ALLOWED_TYPES.has(body.type as LearningEvidenceType)) {
      return Response.json(
        { error: "Invalid offline evidence contract." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }

    const courseId = typeof body.courseId === "string" && body.courseId.trim() ? body.courseId.trim() : undefined;
    if (courseId && (courseId.includes("/") || courseId.includes(".."))) {
      return Response.json(
        { error: "Invalid course identifier." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }
    const lessonId = typeof body.lessonId === "string" && body.lessonId.trim() ? body.lessonId.trim().slice(0, 128) : undefined;
    const activityId = typeof body.activityId === "string" && body.activityId.trim() ? body.activityId.trim().slice(0, 128) : undefined;
    const competencyId = typeof body.competencyId === "string" && body.competencyId.trim() ? body.competencyId.trim().slice(0, 128) : undefined;

    const parsedObservedAt =
      typeof body.observedAt === "string" && Number.isFinite(Date.parse(body.observedAt))
        ? new Date(Date.parse(body.observedAt)).toISOString()
        : new Date().toISOString();

    const database = getServerFirestore();
    let organizationId: string | undefined;

    if (courseId) {
      const courseSnapshot = await database.collection("courses").doc(courseId).get();
      const courseOrgId = courseSnapshot.data()?.orgId;
      if (typeof courseOrgId !== "string" || !courseOrgId) {
        return Response.json(
          { error: "Course organization is unavailable." },
          { status: 400, headers: rateLimitHeaders(limitDecision) },
        );
      }

      // Verify authenticated actor belongs to the course's authoritative organization member record
      const orgMemberSnapshot = await database
        .collection("organizations")
        .doc(courseOrgId)
        .collection("members")
        .doc(actor.uid)
        .get();
      if (!orgMemberSnapshot.exists) {
        return Response.json(
          { error: "You do not have access to this course organization." },
          { status: 403, headers: rateLimitHeaders(limitDecision) },
        );
      }
      organizationId = courseOrgId;
    } else {
      // Learner-scoped offline deltas / preference updates without a courseId
      const userSnap = await database.collection("users").doc(actor.uid).get();
      const userOrgId = typeof userSnap.data()?.organizationId === "string" && userSnap.data()?.organizationId.trim()
        ? userSnap.data()!.organizationId.trim()
        : undefined;
      organizationId = userOrgId || "lurexa-self-paced";
    }

    const basePayload =
      typeof body.payload === "object" && body.payload !== null && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};
    const enrichedPayload = competencyId
      ? { ...basePayload, competencyId }
      : basePayload;

    // Namespace offline evidence ID by actor UID while preserving trailing timestamp/nonce within 128 chars
    const actorPrefix = actor.uid.slice(0, 12);
    const maxBodyIdLength = 128 - actorPrefix.length - 1;
    const normalizedBodyId =
      body.id.length > maxBodyIdLength
        ? `${body.id.slice(0, maxBodyIdLength - 20)}_${body.id.slice(-19)}`
        : body.id;
    const scopedEvidenceId = `${actorPrefix}_${normalizedBodyId}`;

    const evidence = {
      contractVersion: "1" as const,
      id: scopedEvidenceId,
      learnerId: actor.uid,
      organizationId,
      source: {
        product,
        ...(courseId ? { courseId } : {}),
        ...(lessonId ? { lessonId } : {}),
        ...(activityId ? { activityId } : {}),
      },
      type: body.type as LearningEvidenceType,
      observedAt: parsedObservedAt,
      dataClassification: "sensitive" as const,
      payload: enrichedPayload,
      provenance: {
        method: "learner_reported" as const,
        actorId: actor.uid,
      },
    };

    await new FirestoreLearningEvidenceRepository().append(evidence);
    return Response.json(
      { success: true, id: scopedEvidenceId },
      { headers: rateLimitHeaders(limitDecision) },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Authentication is required.") {
      return Response.json({ error: "Authentication is required." }, { status: 401 });
    }
    if (message.includes("already exists with different content")) {
      return Response.json({ error: "Conflicting offline evidence record." }, { status: 409 });
    }
    return Response.json({ error: "Unable to synchronize offline evidence." }, { status: 400 });
  }
}
