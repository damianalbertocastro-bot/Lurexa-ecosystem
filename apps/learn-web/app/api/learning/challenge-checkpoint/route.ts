import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { ChallengeCheckpointService } from "@lurexa/backend/challenge-checkpoint.server";
import type { LessonCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_LEVELS = new Set<LessonCefrLevel>(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);

export async function GET(request: Request): Promise<Response> {
  try {
    await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const url = new URL(request.url);
    const rawLevel = url.searchParams.get("cefrLevel")?.toUpperCase() as LessonCefrLevel | undefined;
    const cefrLevel = rawLevel && ALLOWED_LEVELS.has(rawLevel) ? rawLevel : undefined;
    const checkpoints = ChallengeCheckpointService.listCheckpoints(cefrLevel);
    return Response.json({ checkpoints }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load challenge checkpoints.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as {
      checkpointId?: unknown;
      answers?: unknown;
      organizationId?: unknown;
    };

    if (typeof body.checkpointId !== "string" || !body.checkpointId.trim()) {
      throw new Error("checkpointId is required.");
    }
    if (typeof body.answers !== "object" || body.answers === null || Array.isArray(body.answers)) {
      throw new Error("answers map is required.");
    }

    const sanitizedAnswers: Record<string, string> = {};
    for (const [key, value] of Object.entries(body.answers as Record<string, unknown>)) {
      if (typeof value === "string") {
        sanitizedAnswers[key] = value.trim().slice(0, 500);
      }
    }

    const organizationId =
      typeof body.organizationId === "string" && body.organizationId.trim()
        ? body.organizationId.trim()
        : "lurexa-self-paced";

    const result = await ChallengeCheckpointService.evaluateCheckpoint({
      actor,
      organizationId,
      checkpointId: body.checkpointId.trim(),
      answers: sanitizedAnswers,
    });

    return Response.json({ result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to evaluate challenge checkpoint.";
    const status = message === "Authentication is required." ? 401 : message.includes("not found") ? 404 : 400;
    return Response.json({ error: message }, { status });
  }
}
