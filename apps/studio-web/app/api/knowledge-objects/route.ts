import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import {
  buildRateLimitKey,
  checkRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

const STUDIO_COLLECTION = "studio-knowledge-objects";
const ALLOWED_AUTHOR_ROLES = new Set(["author", "teacher", "admin", "super_admin", "owner"]);
const ALLOWED_STATUSES = new Set(["draft", "in_review", "published"]);

export interface GovernedKnowledgeObjectRecord {
  id: string;
  name: string;
  pedagogicalObjective: string;
  cefrLevel: string;
  domain: string;
  competencyIds: string[];
  version: string;
  status: "draft" | "in_review" | "published";
  authorUid: string;
  updatedAt: string;
  createdAt: string;
}

function incrementMinorVersion(current?: string): string {
  if (!current) return "1.0.0";
  const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return "1.1.0";
  return `${match[1]}.${Number(match[2]) + 1}.0`;
}

async function assertStudioAuthorAccess(uid: string): Promise<boolean> {
  const database = getServerFirestore();
  const userSnap = await database.collection("users").doc(uid).get();
  const role = typeof userSnap.data()?.role === "string" ? userSnap.data()?.role : "";
  if (ALLOWED_AUTHOR_ROLES.has(role)) return true;

  const memberships = await database.collection("user-memberships").doc(uid).collection("organizations").get();
  for (const doc of memberships.docs) {
    const memberSnap = await database.collection("organizations").doc(doc.id).collection("members").doc(uid).get();
    const memberRole = typeof memberSnap.data()?.role === "string" ? memberSnap.data()?.role : "";
    if (memberSnap.exists && ALLOWED_AUTHOR_ROLES.has(memberRole)) return true;
  }
  return false;
}

export async function GET(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = checkRateLimit(
      { namespace: "studio-knowledge-objects-read", limit: 60, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many catalog requests. Please wait.");
    }

    const authorized = await assertStudioAuthorAccess(actor.uid);
    if (!authorized) {
      return Response.json(
        { error: "Lurexa Studio authoring access requires an authorized educator, author, or admin role." },
        { status: 403, headers: rateLimitHeaders(limit) },
      );
    }

    const database = getServerFirestore();
    const snapshot = await database.collection(STUDIO_COLLECTION).orderBy("updatedAt", "desc").limit(100).get();
    const objects = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as GovernedKnowledgeObjectRecord);

    return Response.json(
      { objects, governedSource: "core_firestore", count: objects.length },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          ...rateLimitHeaders(limit),
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Knowledge Objects.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = checkRateLimit(
      { namespace: "studio-knowledge-objects-write", limit: 30, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many authoring requests. Please wait.");
    }

    const authorized = await assertStudioAuthorAccess(actor.uid);
    if (!authorized) {
      return Response.json(
        { error: "Lurexa Studio authoring access requires an authorized educator, author, or admin role." },
        { status: 403, headers: rateLimitHeaders(limit) },
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const rawId = typeof body.id === "string" ? body.id.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 160) : "";
    const pedagogicalObjective =
      typeof body.pedagogicalObjective === "string" ? body.pedagogicalObjective.trim().slice(0, 600) : "";
    const cefrLevel = typeof body.cefrLevel === "string" ? body.cefrLevel.trim().toUpperCase() : "A1";
    const domain = typeof body.domain === "string" ? body.domain.trim().toLowerCase().slice(0, 64) : "vocabulary";
    const status = typeof body.status === "string" && ALLOWED_STATUSES.has(body.status) ? body.status : "draft";
    const competencyIds = Array.isArray(body.competencyIds)
      ? body.competencyIds.filter((v): v is string => typeof v === "string" && v.trim().length > 0).slice(0, 20)
      : [];

    if (!name || !pedagogicalObjective) {
      return Response.json(
        { error: "Both name and pedagogicalObjective are required." },
        { status: 400, headers: rateLimitHeaders(limit) },
      );
    }
    if (rawId && !/^[A-Za-z0-9_:-]{3,96}$/.test(rawId)) {
      return Response.json({ error: "Invalid Knowledge Object ID." }, { status: 400, headers: rateLimitHeaders(limit) });
    }

    const database = getServerFirestore();
    const docId = rawId || `ko_${Date.now()}_${actor.uid.slice(0, 8)}`;
    const ref = database.collection(STUDIO_COLLECTION).doc(docId);
    const existing = await ref.get();
    const now = new Date().toISOString();

    const record: GovernedKnowledgeObjectRecord = {
      id: docId,
      name,
      pedagogicalObjective,
      cefrLevel,
      domain,
      competencyIds,
      version: existing.exists
        ? incrementMinorVersion(typeof existing.data()?.version === "string" ? existing.data()?.version : undefined)
        : "1.0.0",
      status: status as GovernedKnowledgeObjectRecord["status"],
      authorUid: actor.uid,
      createdAt:
        existing.exists && typeof existing.data()?.createdAt === "string" ? existing.data()?.createdAt : now,
      updatedAt: now,
    };

    await ref.set(record, { merge: false });
    return Response.json(
      { object: record, governedSource: "core_firestore" },
      { status: existing.exists ? 200 : 201, headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save Knowledge Object.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
