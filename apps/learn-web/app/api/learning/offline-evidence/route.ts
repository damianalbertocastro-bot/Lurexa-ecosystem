import type { LearningEvidenceType } from "@lurexa/types";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "@lurexa/backend/learner-firestore.server";
import {
  buildRateLimitKey,
  checkRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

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

const OFFLINE_EVIDENCE_RATE_LIMIT = {
  namespace: "learn-offline-evidence",
  limit: 60,
  windowMs: 60_000,
};

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = checkRateLimit(
      OFFLINE_EVIDENCE_RATE_LIMIT,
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

    const courseId = typeof body.courseId === "string" ? body.courseId.trim() : undefined;
    if (courseId && (courseId.includes("/") || courseId.includes(".."))) {
      return Response.json(
        { error: "Invalid course identifier." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }
    const lessonId = typeof body.lessonId === "string" ? body.lessonId : undefined;
    const activityId = typeof body.activityId === "string" ? body.activityId : undefined;

    const database = getServerFirestore();
    const courseSnapshot = courseId
      ? await database.collection("courses").doc(courseId).get()
      : null;
    const organizationId = courseSnapshot?.data()?.orgId;
    if (typeof organizationId !== "string" || !organizationId) {
      return Response.json(
        { error: "Course organization is unavailable." },
        { status: 400, headers: rateLimitHeaders(limitDecision) },
      );
    }

    // Verify authenticated actor belongs to the course's organization before accepting evidence
    const [orgMemberSnapshot, userMembershipSnapshot] = await Promise.all([
      database.collection("organizations").doc(organizationId).collection("members").doc(actor.uid).get(),
      database.collection("user-memberships").doc(actor.uid).collection("organizations").doc(organizationId).get(),
    ]);
    if (!orgMemberSnapshot.exists && !userMembershipSnapshot.exists) {
      return Response.json(
        { error: "You do not have access to this course organization." },
        { status: 403, headers: rateLimitHeaders(limitDecision) },
      );
    }

    const evidence = {
      contractVersion: "1" as const,
      id: body.id,
      learnerId: actor.uid,
      organizationId,
      source: {
        product: "learn" as const,
        ...(courseId ? { courseId } : {}),
        ...(lessonId ? { lessonId } : {}),
        ...(activityId ? { activityId } : {}),
      },
      type: body.type as LearningEvidenceType,
      observedAt: typeof body.observedAt === "string" ? body.observedAt : new Date().toISOString(),
      dataClassification: "sensitive" as const,
      payload: typeof body.payload === "object" && body.payload !== null ? body.payload : {},
      provenance: {
        method: "learner_reported" as const,
        actorId: actor.uid,
      },
    };

    await new FirestoreLearningEvidenceRepository().append(evidence);
    return Response.json(
      { success: true, id: body.id },
      { headers: rateLimitHeaders(limitDecision) },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to synchronize offline evidence.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
