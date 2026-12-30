import { NextRequest, NextResponse } from "next/server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import type { PlacementMicroProbeSubmission } from "@lurexa/backend/placement-assessment.server";
import { TeachEntryPlacementService } from "@lurexa/backend/teach-entry-placement.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const ENTRY_PLACEMENT_SUBMIT_LIMIT = {
  namespace: "teach-entry-placement-submit",
  limit: 5,
  windowMs: 10 * 60_000,
};

const submissionSchema = z.object({
  answers: z.record(z.string().max(64), z.string().max(500)).default({}),
  microProbe: z
    .object({
      spokenTranscript: z.string().max(2000).optional(),
      spokenDurationSeconds: z.number().finite().min(0).max(300).optional(),
      writtenResponse: z.string().max(2000).optional(),
      listeningCheckAnswer: z.string().max(500).optional(),
    })
    .optional(),
});

function errorStatus(message: string): number {
  if (message === "Authentication is required.") return 401;
  if (message.includes("Forbidden")) return 403;
  return 400;
}

export async function GET(request: NextRequest): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const payload = await TeachEntryPlacementService.getTeachEntryExamForClient(actor);
    return NextResponse.json(payload, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Teach entry placement exam.";
    return NextResponse.json({ error: message }, { status: errorStatus(message), headers: PRIVATE_NO_STORE });
  }
}

export async function POST(request: NextRequest): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limitDecision = await checkDistributedRateLimit(
      ENTRY_PLACEMENT_SUBMIT_LIMIT,
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limitDecision.allowed) {
      return createRateLimitExceededResponse(
        limitDecision,
        "Too many entry placement attempts. Please review your recommended Learn and Coach practice before trying again.",
      );
    }

    const parsed = await parseJsonBodyWithSchema(request, submissionSchema, { maxBytes: 32 * 1024 });
    if (!parsed.ok) return parsed.response;

    const microProbe: PlacementMicroProbeSubmission | undefined = parsed.data.microProbe
      ? {
          ...(parsed.data.microProbe.spokenTranscript?.trim()
            ? { spokenTranscript: parsed.data.microProbe.spokenTranscript.trim() }
            : {}),
          ...(parsed.data.microProbe.spokenDurationSeconds !== undefined
            ? { spokenDurationSeconds: parsed.data.microProbe.spokenDurationSeconds }
            : {}),
          ...(parsed.data.microProbe.writtenResponse?.trim()
            ? { writtenResponse: parsed.data.microProbe.writtenResponse.trim() }
            : {}),
          ...(parsed.data.microProbe.listeningCheckAnswer?.trim()
            ? { listeningCheckAnswer: parsed.data.microProbe.listeningCheckAnswer.trim() }
            : {}),
        }
      : undefined;

    const result = await TeachEntryPlacementService.submitTeachEntryPlacement(actor, {
      answers: parsed.data.answers ?? {},
      microProbe,
    });

    return NextResponse.json(result, {
      headers: { ...PRIVATE_NO_STORE, ...rateLimitHeaders(limitDecision) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to evaluate Teach entry placement exam.";
    return NextResponse.json({ error: message }, { status: errorStatus(message), headers: PRIVATE_NO_STORE });
  }
}
