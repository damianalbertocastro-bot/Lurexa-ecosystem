import { processPaddleWebhook } from "@lurexa/backend/billing/paddle-webhook.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_WEBHOOK_PAYLOAD_BYTES = 256_000;

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function POST(request: Request): Promise<Response> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    const parsedLength = Number.parseInt(declaredLength, 10);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_WEBHOOK_PAYLOAD_BYTES) {
      return Response.json(
        { error: "Webhook payload exceeds maximum allowed size." },
        { status: 413, headers: privateNoStoreHeaders },
      );
    }
  }

  const signatureHeader = request.headers.get("paddle-signature")?.trim() ?? "";
  if (!signatureHeader) {
    return Response.json(
      { error: "Missing Paddle-Signature header." },
      { status: 401, headers: privateNoStoreHeaders },
    );
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return Response.json(
      { error: "Unable to read webhook request body." },
      { status: 400, headers: privateNoStoreHeaders },
    );
  }

  if (!rawBody) {
    return Response.json(
      { error: "Paddle webhook payload is empty." },
      { status: 400, headers: privateNoStoreHeaders },
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_PAYLOAD_BYTES) {
    return Response.json(
      { error: "Webhook payload exceeds maximum allowed size." },
      { status: 413, headers: privateNoStoreHeaders },
    );
  }

  try {
    const result = await processPaddleWebhook(rawBody, signatureHeader);
    return Response.json(
      {
        ok: true,
        duplicate: result.duplicate,
        status: result.status,
        eventId: result.eventId,
        eventType: result.eventType,
        entitlementSynchronized: result.entitlementSynchronized,
        creditsGranted: result.creditsGranted,
        creditsReversed: result.creditsReversed,
      },
      { status: 200, headers: privateNoStoreHeaders },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process Paddle webhook.";
    const lower = message.toLowerCase();

    if (message.includes("Missing required environment variable: PADDLE_WEBHOOK_SECRET")) {
      return Response.json(
        { error: "Paddle webhook secret is not configured." },
        { status: 503, headers: privateNoStoreHeaders },
      );
    }

    if (
      lower.includes("signature")
      || lower.includes("timestamp")
      || lower.includes("replay tolerance")
    ) {
      return Response.json(
        { error: "Invalid Paddle webhook signature." },
        { status: 401, headers: privateNoStoreHeaders },
      );
    }

    if (lower.includes("payload") || lower.includes("json")) {
      return Response.json(
        { error: "Invalid Paddle webhook payload." },
        { status: 400, headers: privateNoStoreHeaders },
      );
    }

    return Response.json(
      { error: "Unable to process Paddle webhook event." },
      { status: 500, headers: privateNoStoreHeaders },
    );
  }
}
