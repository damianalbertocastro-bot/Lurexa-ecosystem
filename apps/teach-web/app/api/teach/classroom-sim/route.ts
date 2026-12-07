import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { TeachClassroomSimService } from "@lurexa/backend/teach-classroom-sim.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import type { TeachCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEACH_SIM_RATE_LIMIT = {
  namespace: "teach-classroom-sim",
  limit: 20,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const classroomSimSchema = z.object({
  courseId: z.string().max(128).optional(),
  moduleId: z.string().max(128).optional(),
  scenarioId: z.string().max(128).optional(),
  learnerPersona: z.string().max(240).optional(),
  learnerL1: z.enum(["es-DO", "es-PR", "es-MX", "es-CO"]).optional(),
  targetCefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  teacherGoal: z.string().max(400).optional(),
  history: z
    .array(
      z.object({
        sender: z.enum(["teacher", "student"]),
        speakerName: z.string().max(100),
        text: z.string().max(1_500),
      }),
    )
    .max(24)
    .optional(),
  teacherMessage: z.string().trim().min(1, "teacherMessage is required.").max(2_000),
  lessonPlanSummary: z.string().max(2_000).optional(),
  submitAsEvidence: z.boolean().optional(),
  competencyIds: z.array(z.string().max(128)).max(20).optional(),
  evidenceTitle: z.string().max(200).optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      TEACH_SIM_RATE_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many Classroom Simulator requests. Please wait a moment.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, classroomSimSchema, { maxBytes: 48 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }
    const body = parsed.data;

    const result = await TeachClassroomSimService.runTurn({
      userId: actor.uid,
      organizationId: "org-teach",
      courseId: body.courseId,
      moduleId: body.moduleId,
      scenarioId: body.scenarioId ?? "teach-micro-sim",
      learnerPersona: body.learnerPersona ?? "Dominican Adult Learner (A1)",
      learnerL1: body.learnerL1 ?? "es-DO",
      targetCefr: (body.targetCefr ?? "A1") as TeachCefrLevel,
      teacherGoal: body.teacherGoal ?? "Deliver clear, confidence-safe scaffolding and check understanding.",
      history: body.history ? body.history.slice(-12) : [],
      teacherMessage: body.teacherMessage,
      lessonPlanSummary: body.lessonPlanSummary,
      submitAsEvidence: Boolean(body.submitAsEvidence),
      competencyIds: body.competencyIds,
      evidenceTitle: body.evidenceTitle,
    });

    return Response.json(result, {
      status: 200,
      headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to run Classroom Simulator.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
  }
}
