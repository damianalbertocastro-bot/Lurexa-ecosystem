import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import {
  PlacementAssessmentService,
  getSanitizedMicroProbeForClient,
  sanitizePlacementItemForClient,
  type ClientPlacementProbeItem,
  type PlacementMicroProbeSubmission,
} from "@lurexa/backend/placement-assessment.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseAnswersRecord(raw: unknown): Record<string, string> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof key === "string" && typeof value === "string" && key.length <= 64 && value.length <= 500) {
      clean[key] = value;
    }
  }
  return clean;
}

function parseMicroProbeSubmission(raw: unknown): PlacementMicroProbeSubmission | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  const submission: PlacementMicroProbeSubmission = {};

  if (typeof candidate.spokenTranscript === "string" && candidate.spokenTranscript.trim().length > 0) {
    submission.spokenTranscript = candidate.spokenTranscript.trim().slice(0, 2000);
  }
  if (
    typeof candidate.spokenDurationSeconds === "number" &&
    Number.isFinite(candidate.spokenDurationSeconds) &&
    candidate.spokenDurationSeconds >= 0 &&
    candidate.spokenDurationSeconds <= 300
  ) {
    submission.spokenDurationSeconds = candidate.spokenDurationSeconds;
  }
  if (typeof candidate.writtenResponse === "string" && candidate.writtenResponse.trim().length > 0) {
    submission.writtenResponse = candidate.writtenResponse.trim().slice(0, 2000);
  }
  if (
    typeof candidate.listeningCheckAnswer === "string" &&
    candidate.listeningCheckAnswer.trim().length > 0
  ) {
    submission.listeningCheckAnswer = candidate.listeningCheckAnswer.trim().slice(0, 500);
  }

  return Object.keys(submission).length > 0 ? submission : undefined;
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode");
    const rawProbes =
      mode === "all" || mode === "comprehensive"
        ? PlacementAssessmentService.getAllProbes()
        : PlacementAssessmentService.getInitialProbes();

    const probes: ClientPlacementProbeItem[] = rawProbes.map((item) =>
      sanitizePlacementItemForClient(item, actor.uid)
    );

    return Response.json({
      probes,
      microProbe: getSanitizedMicroProbeForClient(actor.uid),
      totalAvailable: PlacementAssessmentService.getAllProbes().length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load placement probes.";
    return Response.json(
      { error: message },
      { status: message === "Authentication is required." ? 401 : 400 }
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const rawBody: unknown = await request.json();
    const body =
      typeof rawBody === "object" && rawBody !== null && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : {};

    const action = typeof body.action === "string" ? body.action : undefined;

    if (action === "start") {
      const mode = typeof body.mode === "string" ? body.mode : "initial";
      const probes =
        mode === "all" || mode === "comprehensive"
          ? PlacementAssessmentService.getAllProbesForClient(actor.uid)
          : PlacementAssessmentService.getInitialProbesForClient(actor.uid);
      return Response.json({
        probes,
        microProbe: getSanitizedMicroProbeForClient(actor.uid),
        totalAvailable: PlacementAssessmentService.getAllProbes().length,
      });
    }

    if (action === "adaptiveNext") {
      const answers = parseAnswersRecord(body.answers);
      const adaptiveResult = PlacementAssessmentService.getAdaptiveNextProbesForClient(answers, actor.uid);
      return Response.json(adaptiveResult);
    }

    if (action === "scoreItem") {
      const itemId = typeof body.itemId === "string" ? body.itemId.trim() : "";
      const answer = typeof body.answer === "string" ? body.answer : "";
      if (!itemId || !answer.trim()) {
        return Response.json({ error: "Both itemId and answer are required." }, { status: 400 });
      }
      const scored = PlacementAssessmentService.scorePlacementItem(itemId, answer);
      if (!scored) {
        return Response.json({ error: "Unknown placement item." }, { status: 404 });
      }
      return Response.json({ itemId: scored.itemId, accepted: true });
    }

    if (action === "submit" || action === "submitPlacement") {
      const answers = parseAnswersRecord(body.answers);
      const goal = typeof body.goal === "string" && body.goal.trim().length > 0 ? body.goal.trim().slice(0, 64) : undefined;
      const dialect =
        typeof body.dialect === "string" && body.dialect.trim().length > 0 ? body.dialect.trim().slice(0, 32) : undefined;
      const microProbe = parseMicroProbeSubmission(body.microProbe);

      const result = await PlacementAssessmentService.finalizePlacement({
        actorId: actor.uid,
        email: actor.email,
        goal,
        dialect,
        answers,
        microProbe,
      });
      return Response.json(result);
    }

    if (action === "bypassZeroBeginner") {
      const organizationId =
        typeof body.organizationId === "string" && body.organizationId.trim().length > 0
          ? body.organizationId.trim().slice(0, 128)
          : undefined;
      const sourceLanguage =
        typeof body.sourceLanguage === "string" && body.sourceLanguage.trim().length > 0
          ? body.sourceLanguage.trim().slice(0, 16)
          : "es-DO";
      const goal =
        typeof body.goal === "string" && body.goal.trim().length > 0
          ? body.goal.trim().slice(0, 64)
          : undefined;

      const result = await PlacementAssessmentService.bypassZeroBeginnerPlacement({
        uid: actor.uid,
        email: actor.email,
        organizationId,
        sourceLanguage,
        goal,
      });
      return Response.json(result, {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      });
    }

    return Response.json({ error: "Invalid placement action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to process placement assessment.";
    return Response.json(
      { error: message },
      { status: message === "Authentication is required." ? 401 : 400 }
    );
  }
}
