import {
  CohortAnalyticsAuthorizationError,
  getAuthorizedCohortPhonemicHeatmap,
  getAuthorizedLearnerSkillProfile,
} from "@lurexa/backend/cohort-phonemic-heatmap.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import type { CohortL1VarietyKey } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const ALLOWED_L1_FILTERS = new Set<string>(["all", "es-DO", "es-PR", "es-MX", "es-CO"]);

function hasUnsafePathToken(value: string): boolean {
  return value.includes("/") || value.includes("..");
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));

    if (typeof actor.role === "string" && actor.role.trim().toLowerCase() === "student") {
      return Response.json(
        { error: "Students cannot access teacher phonemic analytics." },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const url = new URL(request.url);
    const organizationId = url.searchParams.get("organizationId")?.trim() || "";
    const courseId = url.searchParams.get("courseId")?.trim() || undefined;
    const learnerId = url.searchParams.get("learnerId")?.trim() || undefined;
    const rawL1Filter = url.searchParams.get("l1Filter")?.trim() || "all";

    if (!organizationId || hasUnsafePathToken(organizationId)) {
      return Response.json(
        { error: "A valid organizationId is required." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    if (courseId && hasUnsafePathToken(courseId)) {
      return Response.json(
        { error: "Invalid courseId." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    if (learnerId && hasUnsafePathToken(learnerId)) {
      return Response.json(
        { error: "Invalid learnerId." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    if (!ALLOWED_L1_FILTERS.has(rawL1Filter)) {
      return Response.json(
        { error: "Invalid l1Filter. Supported values: all, es-DO, es-PR, es-MX, es-CO." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    if (learnerId) {
      const learnerSkillProfile = await getAuthorizedLearnerSkillProfile({
        teacherActorId: actor.uid,
        learnerId,
        organizationId,
      });

      return Response.json(
        { learnerSkillProfile },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const l1Filter: CohortL1VarietyKey | undefined =
      rawL1Filter === "all" ? undefined : (rawL1Filter as CohortL1VarietyKey);

    const heatmap = await getAuthorizedCohortPhonemicHeatmap({
      actorId: actor.uid,
      organizationId,
      ...(courseId ? { courseId } : {}),
      ...(l1Filter ? { l1Filter } : {}),
      privacyMode: "teacher_instructional",
    });

    return Response.json(
      { heatmap },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS },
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
      { error: "Unable to load teacher phonemic analytics." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
