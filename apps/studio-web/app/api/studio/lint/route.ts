import type { CefrLevel } from "@lurexa/types";
import { StudioAuthoringService } from "@lurexa/backend";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_CEFR = new Set<CefrLevel>(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);

const STUDIO_LINT_RATE_LIMIT = {
  namespace: "studio-cefr-lint",
  limit: 90,
  windowMs: 60_000,
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const lintSchema = z.object({
  text: z.string().max(12_000).optional().default(""),
  targetCefr: z.string().max(16).optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const limitDecision = await checkDistributedRateLimit(
      STUDIO_LINT_RATE_LIMIT,
      buildRateLimitKey({ request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(limitDecision, "Too many lint requests. Please wait a moment.");
    }

    const parsed = await parseJsonBodyWithSchema(request, lintSchema, { maxBytes: 16 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const cefr = (parsed.data.targetCefr ? parsed.data.targetCefr.toUpperCase() : "A1") as CefrLevel;
    const validCefr = ALLOWED_CEFR.has(cefr) ? cefr : "A1";

    const report = StudioAuthoringService.lintCefrLinguistics(parsed.data.text ?? "", validCefr);
    return Response.json(
      { report },
      { status: 200, headers: { ...NO_STORE_HEADERS, ...rateLimitHeaders(limitDecision) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to lint text.";
    return Response.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}
