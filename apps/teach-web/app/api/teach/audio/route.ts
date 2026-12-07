import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { SpeechGateway } from "@lurexa/backend/speech-gateway.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TeachAudioBody {
  text?: string;
  accentLocale?: "en-US" | "en-GB" | "en-AU" | "en-IN";
  slow?: boolean;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as TeachAudioBody;
    const text = body.text?.trim();
    if (!text) {
      return Response.json({ error: "text is required." }, { status: 400 });
    }
    if (text.length > 600) {
      return Response.json({ error: "Audio sample must be 600 characters or fewer." }, { status: 400 });
    }

    const result = await SpeechGateway.synthesize({
      product: "TEACH",
      capabilityId: "teach_classroom_audio",
      actorId: actor.uid,
      learnerId: actor.uid,
      organizationId: "org-teach",
      text,
      locale: body.accentLocale ?? "en-US",
      speakingRate: body.slow ? 0.8 : 0.98,
    });

    return Response.json(
      {
        audioBase64: Buffer.from(result.bytes).toString("base64"),
        contentType: result.contentType,
        provider: result.provider,
      },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to synthesize Teach audio.";
    const status = message === "Authentication is required." ? 401 : 503;
    return Response.json({ error: message }, { status });
  }
}
