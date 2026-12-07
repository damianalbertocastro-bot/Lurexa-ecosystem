import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import type { TeachCefrLevel } from "@lurexa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_CEFR = new Set<TeachCefrLevel>(["A1", "A2", "B1", "B2", "C1", "C2"]);

interface TeachProfileBody {
  displayName?: string;
  headline?: string;
  cefrLevel?: TeachCefrLevel;
  targetCefrLevel?: TeachCefrLevel;
  teachingExperienceYears?: number;
  interests?: string[];
  goals?: string[];
  teachingFocus?: string;
  accountType?: "independent" | "institutional";
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body = (await request.json()) as TeachProfileBody;
    const now = new Date().toISOString();

    const db = getServerFirestore();
    const ref = db.collection("educatorProfiles").doc(actor.uid);
    const snap = await ref.get();

    // Strict allowlist — NEVER accept verifiedCefrLevel, verifiedCompetencies, status, approvedBy, etc.
    const updates: Record<string, unknown> = {
      userId: actor.uid,
      updatedAt: now,
    };

    if (!snap.exists) {
      updates.createdAt = now;
      updates.competencies = [];
      updates.interests = [];
      updates.goals = [];
    }

    if (typeof body.displayName === "string" && body.displayName.trim()) {
      updates.displayName = body.displayName.trim().slice(0, 120);
    }
    if (typeof body.headline === "string") {
      updates.headline = body.headline.trim().slice(0, 200);
    }
    if (body.cefrLevel && ALLOWED_CEFR.has(body.cefrLevel)) {
      updates.cefrLevel = body.cefrLevel;
    }
    if (body.targetCefrLevel && ALLOWED_CEFR.has(body.targetCefrLevel)) {
      updates.targetCefrLevel = body.targetCefrLevel;
    }
    if (typeof body.teachingExperienceYears === "number" && Number.isFinite(body.teachingExperienceYears)) {
      updates.teachingExperienceYears = Math.max(0, Math.min(60, Math.round(body.teachingExperienceYears)));
    }
    if (Array.isArray(body.interests)) {
      updates.interests = body.interests
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map((x) => x.trim())
        .slice(0, 15);
    }
    if (Array.isArray(body.goals)) {
      updates.goals = body.goals
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map((x) => x.trim())
        .slice(0, 15);
    }
    if (typeof body.teachingFocus === "string" && body.teachingFocus.trim()) {
      const existingInterests = Array.isArray(updates.interests) ? (updates.interests as string[]) : [];
      if (!existingInterests.includes(body.teachingFocus.trim())) {
        updates.interests = [...existingInterests, body.teachingFocus.trim()];
      }
      if (!updates.headline) {
        updates.headline = `Educator · ${body.teachingFocus.trim().replaceAll("-", " ")}`;
      }
    }
    if (body.accountType === "independent" || body.accountType === "institutional") {
      updates.accountType = body.accountType;
    }

    await ref.set(updates, { merge: true });
    const updatedSnap = await ref.get();

    return Response.json(
      { profile: { userId: actor.uid, ...updatedSnap.data() } },
      { status: 200, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update educator profile.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
