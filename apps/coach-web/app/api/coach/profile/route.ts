import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_L1 = new Set(["es-DO", "es-PR", "es-MX", "es-CO"]);

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as {
      displayName?: unknown;
      headline?: unknown;
      primaryGoal?: unknown;
      l1Dialect?: unknown;
    };

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (typeof body.displayName === "string" && body.displayName.trim()) {
      updates.displayName = body.displayName.trim().slice(0, 120);
    }
    if (typeof body.headline === "string") {
      updates.headline = body.headline.trim().slice(0, 180);
    }
    if (typeof body.primaryGoal === "string") {
      updates.primaryGoal = body.primaryGoal.trim().slice(0, 120);
    }
    if (typeof body.l1Dialect === "string" && ALLOWED_L1.has(body.l1Dialect)) {
      updates.l1Dialect = body.l1Dialect;
    }

    await getServerFirestore().collection("users").doc(actor.uid).set(updates, { merge: true });
    return Response.json({ ok: true, updates }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update Coach profile.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
