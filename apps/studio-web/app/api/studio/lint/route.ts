import type { CefrLevel } from "@lurexa/types";
import { StudioAuthoringService } from "@lurexa/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_CEFR = new Set<CefrLevel>(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { text?: string; targetCefr?: string };
    const text = typeof body.text === "string" ? body.text : "";
    const cefr = (typeof body.targetCefr === "string" ? body.targetCefr.toUpperCase() : "A1") as CefrLevel;
    const validCefr = ALLOWED_CEFR.has(cefr) ? cefr : "A1";

    const report = StudioAuthoringService.lintCefrLinguistics(text, validCefr);
    return Response.json(
      { report },
      { status: 200, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to lint text.";
    return Response.json({ error: message }, { status: 400 });
  }
}
