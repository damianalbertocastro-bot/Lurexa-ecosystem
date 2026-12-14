import { paddleBillingProvider } from "@lurexa/backend/billing/paddle.adapter";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function POST(request: Request): Promise<Response> {
  let actor: Awaited<ReturnType<typeof CoursePlatformService.authenticate>>;
  try {
    actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
  } catch {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: privateNoStoreHeaders },
    );
  }

  let paddleCustomerId: string | undefined;
  try {
    const userSnap = await getServerFirestore().collection("users").doc(actor.uid).get();
    if (userSnap.exists) {
      const raw = userSnap.data()?.paddleCustomerId;
      if (typeof raw === "string" && raw.trim()) {
        paddleCustomerId = raw.trim();
      }
    }
  } catch {
    return Response.json(
      { error: "Unable to load billing profile for this account." },
      { status: 500, headers: privateNoStoreHeaders },
    );
  }

  if (!paddleCustomerId) {
    return Response.json(
      { error: "No active Paddle billing profile found for this account." },
      { status: 404, headers: privateNoStoreHeaders },
    );
  }

  if (!process.env.PADDLE_API_KEY?.trim()) {
    return Response.json(
      {
        error: "Paddle billing portal is not yet configured for this environment.",
        code: "paddle_not_configured",
      },
      { status: 503, headers: privateNoStoreHeaders },
    );
  }

  try {
    const { portalUrl } = await paddleBillingProvider.createPortalSession(paddleCustomerId);
    return Response.json({ portalUrl }, { status: 200, headers: privateNoStoreHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const isNotConfigured = message.includes("Missing required environment variable: PADDLE_");
    return Response.json(
      {
        error: isNotConfigured
          ? "Paddle billing portal is not yet configured for this environment."
          : "Unable to create Paddle customer portal session right now. Please try again.",
        ...(isNotConfigured ? { code: "paddle_not_configured" } : {}),
      },
      { status: isNotConfigured ? 503 : 502, headers: privateNoStoreHeaders },
    );
  }
}
