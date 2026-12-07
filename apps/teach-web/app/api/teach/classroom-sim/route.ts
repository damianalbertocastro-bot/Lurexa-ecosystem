import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { TeachClassroomSimService } from "@lurexa/backend/teach-classroom-sim.server";
import type { TeachCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ClassroomSimBody {
  courseId?: string;
  moduleId?: string;
  scenarioId?: string;
  learnerPersona?: string;
  learnerL1?: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  targetCefr?: TeachCefrLevel;
  teacherGoal?: string;
  history?: Array<{ sender: "teacher" | "student"; speakerName: string; text: string }>;
  teacherMessage?: string;
  lessonPlanSummary?: string;
  submitAsEvidence?: boolean;
  competencyIds?: string[];
  evidenceTitle?: string;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as ClassroomSimBody;

    if (!body.teacherMessage?.trim()) {
      return Response.json({ error: "teacherMessage is required." }, { status: 400 });
    }

    const result = await TeachClassroomSimService.runTurn({
      userId: actor.uid,
      organizationId: "org-teach",
      courseId: body.courseId,
      moduleId: body.moduleId,
      scenarioId: body.scenarioId ?? "teach-micro-sim",
      learnerPersona: body.learnerPersona ?? "Dominican Adult Learner (A1)",
      learnerL1: body.learnerL1 ?? "es-DO",
      targetCefr: body.targetCefr ?? "A1",
      teacherGoal: body.teacherGoal ?? "Deliver clear, confidence-safe scaffolding and check understanding.",
      history: Array.isArray(body.history) ? body.history.slice(-12) : [],
      teacherMessage: body.teacherMessage,
      lessonPlanSummary: body.lessonPlanSummary,
      submitAsEvidence: Boolean(body.submitAsEvidence),
      competencyIds: body.competencyIds,
      evidenceTitle: body.evidenceTitle,
    });

    return Response.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to run Classroom Simulator.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
