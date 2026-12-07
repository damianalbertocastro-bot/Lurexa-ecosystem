import type { CefrLevel } from "@lurexa/types";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { StudioV2ServerService } from "@lurexa/backend/studio-v2.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const url = new URL(request.url);
    const cefr = url.searchParams.get("cefr")?.toUpperCase() as CefrLevel | undefined;

    const { objects } = await StudioV2ServerService.listObjects(actor, {
      publishedOnly: true,
      ...(cefr ? { cefrLevel: cefr } : {}),
    });

    return Response.json(
      { objects, count: objects.length, governedSource: "lurexa_studio_published" },
      { status: 200, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load published Studio catalog.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
