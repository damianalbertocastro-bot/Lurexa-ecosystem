import type {
  CefrLevel,
  LearningActivityType,
  StudioCefrCompanionMode,
  StudioL1ProfileCode,
} from "@lurexa/types";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { StudioV2ServerService } from "@lurexa/backend/studio-v2.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface StudioGenerateBody {
  topic?: string;
  cefrLevel?: CefrLevel;
  activityType?: LearningActivityType;
  l1ProfileIds?: StudioL1ProfileCode[];
  culturalContext?: "dominican" | "caribbean" | "latin_american" | "global";
  cefrModes?: StudioCefrCompanionMode[];
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as StudioGenerateBody;

    const result = await StudioV2ServerService.generateDraftWithMind(actor, {
      topic: body.topic ?? "",
      cefrLevel: body.cefrLevel ?? "A1",
      activityType: body.activityType ?? "single_choice",
      l1ProfileIds: Array.isArray(body.l1ProfileIds) && body.l1ProfileIds.length > 0 ? body.l1ProfileIds : ["es-DO"],
      culturalContext: body.culturalContext ?? "dominican",
      cefrModes: Array.isArray(body.cefrModes) ? body.cefrModes : [],
    });

    return Response.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to generate Studio draft.";
    const status =
      message === "Authentication is required."
        ? 401
        : message.includes("access is required")
          ? 403
          : 400;
    return Response.json({ error: message }, { status });
  }
}
