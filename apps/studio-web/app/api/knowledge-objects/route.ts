import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import {
  buildRateLimitKey,
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  rateLimitHeaders,
} from "@lurexa/backend/core/rate-limit.server";

const STUDIO_COLLECTION = "studio-knowledge-objects";
const PLATFORM_AUTHOR_ROLES = new Set(["super_admin", "admin", "author", "curriculum_author"]);
const ORG_AUTHOR_ROLES = new Set(["owner", "admin", "teacher"]);
const ORG_PUBLISHER_ROLES = new Set(["owner", "admin"]);
const ALLOWED_STATUSES = new Set(["draft", "in_review", "published"]);
const ALLOWED_SCOPES = new Set(["organization", "platform_global"]);

export type StudioVisibilityScope = "organization" | "platform_global";

export interface GovernedKnowledgeObjectRecord {
  id: string;
  name: string;
  pedagogicalObjective: string;
  cefrLevel: string;
  domain: string;
  competencyIds: string[];
  version: string;
  status: "draft" | "in_review" | "published";
  visibilityScope: StudioVisibilityScope;
  organizationId: string | null;
  authorUid: string;
  updatedAt: string;
  createdAt: string;
}

interface StudioAuthorAccessContext {
  isPlatformAuthor: boolean;
  orgRoles: Map<string, string>;
}

function incrementMinorVersion(current?: string): string {
  if (!current) return "1.0.0";
  const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return "1.1.0";
  return `${match[1]}.${Number(match[2]) + 1}.0`;
}

function isSafeDocSegment(value: string): boolean {
  return value.length > 0 && value.length <= 128 && !value.includes("/") && !value.includes("..");
}

async function resolveStudioAuthorAccess(actor: { uid: string; role?: string | null }): Promise<StudioAuthorAccessContext> {
  const database = getServerFirestore();
  let isPlatformAuthor = actor.role === "super_admin";

  if (!isPlatformAuthor) {
    const userSnap = await database.collection("users").doc(actor.uid).get();
    const userRole = typeof userSnap.data()?.role === "string" ? userSnap.data()?.role : "";
    if (PLATFORM_AUTHOR_ROLES.has(userRole)) {
      isPlatformAuthor = true;
    }
  }

  const orgRoles = new Map<string, string>();
  const memberships = await database.collection("user-memberships").doc(actor.uid).collection("organizations").get();
  await Promise.all(
    memberships.docs.map(async (doc) => {
      if (!isSafeDocSegment(doc.id)) return;
      const memberSnap = await database
        .collection("organizations")
        .doc(doc.id)
        .collection("members")
        .doc(actor.uid)
        .get();
      const memberRole = typeof memberSnap.data()?.role === "string" ? memberSnap.data()?.role : "";
      if (memberSnap.exists && ORG_AUTHOR_ROLES.has(memberRole)) {
        orgRoles.set(doc.id, memberRole);
      }
    }),
  );

  return { isPlatformAuthor, orgRoles };
}

function hasAnyStudioAccess(access: StudioAuthorAccessContext): boolean {
  return access.isPlatformAuthor || access.orgRoles.size > 0;
}

export async function GET(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = await checkDistributedRateLimit(
      { namespace: "studio-knowledge-objects-read", limit: 60, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many catalog requests. Please wait.");
    }

    const access = await resolveStudioAuthorAccess(actor);
    if (!hasAnyStudioAccess(access)) {
      return Response.json(
        { error: "Lurexa Studio authoring access requires an authorized educator, author, or admin role." },
        { status: 403, headers: rateLimitHeaders(limit) },
      );
    }

    const url = new URL(request.url);
    const requestedOrgId = url.searchParams.get("organizationId")?.trim() || null;
    const requestedScope = url.searchParams.get("scope")?.trim() || null;

    if (requestedOrgId && !isSafeDocSegment(requestedOrgId)) {
      return Response.json({ error: "Invalid organization identifier." }, { status: 400, headers: rateLimitHeaders(limit) });
    }
    if (requestedOrgId && !access.isPlatformAuthor && !access.orgRoles.has(requestedOrgId)) {
      return Response.json(
        { error: "You are not authorized to access Knowledge Objects for this organization." },
        { status: 403, headers: rateLimitHeaders(limit) },
      );
    }

    const database = getServerFirestore();
    const collected = new Map<string, GovernedKnowledgeObjectRecord>();

    const includePlatformGlobal = requestedScope !== "organization" && !requestedOrgId;
    if (includePlatformGlobal) {
      const globalSnap = await database
        .collection(STUDIO_COLLECTION)
        .where("visibilityScope", "==", "platform_global")
        .limit(100)
        .get();
      for (const doc of globalSnap.docs) {
        collected.set(doc.id, { id: doc.id, ...doc.data() } as GovernedKnowledgeObjectRecord);
      }
    }

    if (requestedScope !== "platform_global") {
      const targetOrgIds = requestedOrgId
        ? [requestedOrgId]
        : Array.from(access.orgRoles.keys()).slice(0, 10);

      await Promise.all(
        targetOrgIds.map(async (orgId) => {
          const orgSnap = await database
            .collection(STUDIO_COLLECTION)
            .where("organizationId", "==", orgId)
            .limit(100)
            .get();
          for (const doc of orgSnap.docs) {
            collected.set(doc.id, { id: doc.id, ...doc.data() } as GovernedKnowledgeObjectRecord);
          }
        }),
      );
    }

    const objects = Array.from(collected.values())
      .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")))
      .slice(0, 100);

    return Response.json(
      {
        objects,
        governedSource: "core_firestore",
        count: objects.length,
        capabilities: {
          canAuthorPlatformGlobal: access.isPlatformAuthor,
          authorizedOrganizationIds: Array.from(access.orgRoles.keys()),
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          ...rateLimitHeaders(limit),
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Authentication is required.") {
      return Response.json({ error: "Authentication is required." }, { status: 401 });
    }
    return Response.json({ error: "Unable to load Knowledge Objects." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const limit = await checkDistributedRateLimit(
      { namespace: "studio-knowledge-objects-write", limit: 30, windowMs: 60_000 },
      buildRateLimitKey({ actorId: actor.uid, request }),
    );
    if (!limit.allowed) {
      return createRateLimitExceededResponse(limit, "Too many authoring requests. Please wait.");
    }

    const access = await resolveStudioAuthorAccess(actor);
    if (!hasAnyStudioAccess(access)) {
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
    const requestedStatus = typeof body.status === "string" && ALLOWED_STATUSES.has(body.status) ? body.status : "draft";
    const requestedScope: StudioVisibilityScope =
      typeof body.visibilityScope === "string" && ALLOWED_SCOPES.has(body.visibilityScope)
        ? (body.visibilityScope as StudioVisibilityScope)
        : "organization";
    const rawOrganizationId = typeof body.organizationId === "string" ? body.organizationId.trim() : "";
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

    let resolvedOrganizationId: string | null = null;
    if (requestedScope === "platform_global") {
      if (!access.isPlatformAuthor) {
        return Response.json(
          { error: "Platform-global Knowledge Objects require a Lurexa platform author or superadmin role." },
          { status: 403, headers: rateLimitHeaders(limit) },
        );
      }
      resolvedOrganizationId = null;
    } else {
      const fallbackOrgId = access.orgRoles.size === 1 ? Array.from(access.orgRoles.keys())[0]! : "";
      const targetOrgId = rawOrganizationId || fallbackOrgId;
      if (!targetOrgId || !isSafeDocSegment(targetOrgId)) {
        return Response.json(
          { error: "A valid organizationId is required for organization-scoped Knowledge Objects." },
          { status: 400, headers: rateLimitHeaders(limit) },
        );
      }
      if (!access.isPlatformAuthor && !access.orgRoles.has(targetOrgId)) {
        return Response.json(
          { error: "You are not authorized to author Knowledge Objects for this organization." },
          { status: 403, headers: rateLimitHeaders(limit) },
        );
      }
      resolvedOrganizationId = targetOrgId;
    }

    const resolvedStatus = requestedStatus as GovernedKnowledgeObjectRecord["status"];
    if (resolvedStatus === "published") {
      const orgRole = resolvedOrganizationId ? access.orgRoles.get(resolvedOrganizationId) : undefined;
      const canPublish =
        requestedScope === "platform_global"
          ? access.isPlatformAuthor
          : access.isPlatformAuthor || (orgRole !== undefined && ORG_PUBLISHER_ROLES.has(orgRole));
      if (!canPublish) {
        return Response.json(
          { error: "Publishing requires an organization owner/admin or platform author role. Submit as draft or in_review instead." },
          { status: 403, headers: rateLimitHeaders(limit) },
        );
      }
    }

    const database = getServerFirestore();
    const docId = rawId || `ko_${Date.now()}_${actor.uid.slice(0, 8)}`;
    const ref = database.collection(STUDIO_COLLECTION).doc(docId);
    const existing = await ref.get();

    if (existing.exists) {
      const existingData = existing.data() as Partial<GovernedKnowledgeObjectRecord> | undefined;
      const existingScope: StudioVisibilityScope =
        existingData?.visibilityScope === "platform_global" ? "platform_global" : "organization";
      const existingOrgId = typeof existingData?.organizationId === "string" ? existingData.organizationId : null;
      const existingAuthorUid = typeof existingData?.authorUid === "string" ? existingData.authorUid : null;

      if (existingScope === "platform_global") {
        if (!access.isPlatformAuthor) {
          return Response.json(
            { error: "You are not authorized to modify a platform-global Knowledge Object." },
            { status: 403, headers: rateLimitHeaders(limit) },
          );
        }
      } else {
        if (existingOrgId !== resolvedOrganizationId && !access.isPlatformAuthor) {
          return Response.json(
            { error: "You cannot overwrite a Knowledge Object belonging to another organization." },
            { status: 403, headers: rateLimitHeaders(limit) },
          );
        }
        const orgRole = existingOrgId ? access.orgRoles.get(existingOrgId) : undefined;
        const canEditExisting =
          access.isPlatformAuthor
          || existingAuthorUid === actor.uid
          || (orgRole !== undefined && ORG_PUBLISHER_ROLES.has(orgRole));
        if (!canEditExisting) {
          return Response.json(
            { error: "Only the original author, an organization owner/admin, or a platform author may update this Knowledge Object." },
            { status: 403, headers: rateLimitHeaders(limit) },
          );
        }
      }
    }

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
      status: resolvedStatus,
      visibilityScope: requestedScope,
      organizationId: resolvedOrganizationId,
      authorUid:
        existing.exists && typeof existing.data()?.authorUid === "string"
          ? (existing.data()?.authorUid as string)
          : actor.uid,
      createdAt:
        existing.exists && typeof existing.data()?.createdAt === "string" ? (existing.data()?.createdAt as string) : now,
      updatedAt: now,
    };

    await ref.set(record, { merge: false });
    return Response.json(
      { object: record, governedSource: "core_firestore" },
      { status: existing.exists ? 200 : 201, headers: rateLimitHeaders(limit) },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Authentication is required.") {
      return Response.json({ error: "Authentication is required." }, { status: 401 });
    }
    return Response.json({ error: "Unable to save Knowledge Object." }, { status: 500 });
  }
}
