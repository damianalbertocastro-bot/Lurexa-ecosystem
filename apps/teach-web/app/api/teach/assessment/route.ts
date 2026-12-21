import { NextRequest, NextResponse } from "next/server";
import { TeachAssessmentServerService } from "@lurexa/backend/teach-assessment.server";
import type { TeachCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

function errorStatus(error: unknown): number {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("Authentication is required")) return 401;
  if (
    message.includes("assessor access")
    || message.includes("own professional assessment")
  ) {
    return 403;
  }
  if (message.includes("not found")) return 404;
  if (message.includes("no longer awaiting review")) return 409;
  return 400;
}

export async function GET(request: NextRequest) {
  try {
    const actor = await TeachAssessmentServerService.authenticate(request.headers.get("authorization"));
    const assessments = await TeachAssessmentServerService.listPending(actor);
    return NextResponse.json({ assessments }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Assessment queue could not be loaded." },
      { status: errorStatus(error), headers: PRIVATE_NO_STORE },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await TeachAssessmentServerService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as {
      action?: "complete" | "reject";
      assessmentId?: string;
      reason?: string;
      verifiedCefrLevel?: TeachCefrLevel;
      competencies?: Array<{ id: string; name: string; level: number }>;
      summary?: string;
      rubricVersion?: string;
    };
    if (!body.assessmentId) throw new Error("Assessment ID is required.");

    if (body.action === "reject") {
      const assessment = await TeachAssessmentServerService.rejectAssessment(
        actor,
        body.assessmentId,
        body.reason ?? body.summary ?? "",
      );
      return NextResponse.json({ assessment }, { headers: PRIVATE_NO_STORE });
    }

    const result = await TeachAssessmentServerService.completeAssessment(actor, body.assessmentId, {
      ...(body.verifiedCefrLevel ? { verifiedCefrLevel: body.verifiedCefrLevel } : {}),
      competencies: body.competencies ?? [],
      summary: body.summary ?? "",
      ...(body.rubricVersion ? { rubricVersion: body.rubricVersion } : {}),
    });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Assessment could not be processed." },
      { status: errorStatus(error), headers: PRIVATE_NO_STORE },
    );
  }
}
