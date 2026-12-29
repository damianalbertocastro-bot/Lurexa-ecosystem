import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import {
  resolveCoreActorAccessContext,
  type AccessContextFirestoreLike,
} from "../../packages/backend/src/core/access-context.server";
import {
  grantManualEntitlement,
  type ManualGrantFirestoreLike,
} from "../../packages/backend/src/billing/manual-entitlement-grant.server";
import { PATCH as patchAdminUser } from "../../apps/admin-portal/app/api/admin/users/route";

function createFakeAccessDb(docs: Record<string, Record<string, unknown>>): AccessContextFirestoreLike {
  const getDoc = (path: string) => ({
    exists: path in docs,
    id: path.split("/").pop(),
    data: () => docs[path],
  });

  const getSubcollection = (prefix: string) => ({
    docs: Object.entries(docs)
      .filter(([key]) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/"))
      .map(([key, value]) => ({
        id: key.slice(prefix.length),
        data: () => value,
      })),
  });

  return {
    collection(name: string) {
      return {
        doc(id: string) {
          return {
            async get() {
              return getDoc(`${name}/${id}`);
            },
            collection(sub: string) {
              return {
                doc(subId: string) {
                  return {
                    async get() {
                      return getDoc(`${name}/${id}/${sub}/${subId}`);
                    },
                  };
                },
                async get() {
                  return getSubcollection(`${name}/${id}/${sub}/`);
                },
              };
            },
          };
        },
      };
    },
  };
}

function createFakeManualGrantDb(initial: Record<string, Record<string, unknown>>): {
  db: ManualGrantFirestoreLike;
  store: Map<string, Record<string, unknown>>;
} {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initial).map(([key, val]) => [key, { ...val }]),
  );

  const makeRef = (path: string) => ({
    path,
    id: path.split("/").pop(),
    async get() {
      const value = store.get(path);
      return { exists: value !== undefined, id: path.split("/").pop(), data: () => value };
    },
  });

  const db: ManualGrantFirestoreLike = {
    collection(name: string) {
      return {
        doc(id: string) {
          return makeRef(`${name}/${id}`);
        },
        async get() {
          const prefix = `${name}/`;
          const docs = Array.from(store.entries())
            .filter(([key]) => key.startsWith(prefix))
            .map(([key, value]) => ({ id: key.slice(prefix.length), data: () => value }));
          return { empty: docs.length === 0, docs };
        },
      };
    },
    async runTransaction<T>(fn: (tx: { get(ref: unknown): Promise<{ exists: boolean; id?: string; data(): Record<string, unknown> | undefined }>; set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown }) => Promise<T>): Promise<T> {
      const staged: Array<{ path: string; data: Record<string, unknown>; merge: boolean }> = [];
      const result = await fn({
        async get(ref: unknown) {
          const target = ref as { path: string; id?: string };
          const value = store.get(target.path);
          return { exists: value !== undefined, id: target.id, data: () => value };
        },
        set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }) {
          const target = ref as { path: string };
          staged.push({ path: target.path, data, merge: options?.merge === true });
          return undefined;
        },
      });
      for (const write of staged) {
        if (write.merge && store.has(write.path)) {
          store.set(write.path, { ...store.get(write.path)!, ...write.data });
        } else {
          store.set(write.path, { ...write.data });
        }
      }
      return result;
    },
  };

  return { db, store };
}

describe("Core Actor Access Context, Non-Downgrading Manual Grants & Admin Role Guards", () => {
  it("cross-verifies org memberships against authoritative organizations/{orgId}/members/{uid}", async () => {
    const db = createFakeAccessDb({
      "users/u-teacher": { role: "teacher", organizationId: "org_alpha", status: "active" },
      "organizations/org_alpha": { ownerId: "u-owner", status: "active" },
      "organizations/org_suspended": { ownerId: "u-owner", status: "suspended" },
      "user-memberships/u-teacher/organizations/org_alpha": { role: "teacher", status: "active" },
      "user-memberships/u-teacher/organizations/org_spoofed": { role: "owner", status: "active" },
      "organizations/org_alpha/members/u-teacher": { role: "teacher", status: "active" },
      "user-memberships/u-teacher/organizations/org_suspended": { role: "owner", status: "active" },
      "organizations/org_suspended/members/u-teacher": { role: "owner", status: "suspended" },
    });

    const ctx = await resolveCoreActorAccessContext(
      { uid: "u-teacher", email: "t@lurexa.org", name: "Teacher", role: "teacher" },
      db,
    );

    assert.equal(ctx.canAccessLearnTeacherWorkspace, true);
    assert.equal(ctx.primaryLearnRoute, "/teacher/dashboard");
    assert.equal(ctx.canAuthorStudio, true);
    assert.equal(ctx.canViewInsight, true);
    assert.deepEqual(ctx.teacherOrganizations, [{ organizationId: "org_alpha", role: "teacher" }]);
    assert.equal(ctx.needsTeacherOrganizationBootstrap, false);
  });

  it("rejects owner-role and organization access when canonical ownership or organization status is invalid", async () => {
    const mismatchDb = createFakeAccessDb({
      "users/u-owner": { role: "student", status: "active" },
      "user-memberships/u-owner/organizations/org_alpha": { role: "owner", status: "active" },
      "organizations/org_alpha": { ownerId: "u-someone-else", status: "active" },
      "organizations/org_alpha/members/u-owner": { role: "owner", status: "active" },
    });
    const mismatchContext = await resolveCoreActorAccessContext(
      { uid: "u-owner", email: "owner@lurexa.org", role: "student" },
      mismatchDb,
    );
    assert.deepEqual(mismatchContext.teacherOrganizations, []);
    assert.equal(mismatchContext.canAccessLearnTeacherWorkspace, false);

    const canonicalOwnerMismatchDb = createFakeAccessDb({
      "users/u-owner": { role: "teacher", status: "active" },
      "user-memberships/u-owner/organizations/org_alpha": { role: "admin", status: "active" },
      "organizations/org_alpha": { ownerId: "u-owner", status: "active" },
      "organizations/org_alpha/members/u-owner": { role: "admin", status: "active" },
    });
    const canonicalOwnerMismatchContext = await resolveCoreActorAccessContext(
      { uid: "u-owner", email: "owner@lurexa.org", role: "teacher" },
      canonicalOwnerMismatchDb,
    );
    assert.deepEqual(canonicalOwnerMismatchContext.teacherOrganizations, []);

    const suspendedOrgDb = createFakeAccessDb({
      "users/u-owner": { role: "teacher", status: "active" },
      "user-memberships/u-owner/organizations/org_alpha": { role: "owner", status: "active" },
      "organizations/org_alpha": { ownerId: "u-owner", status: "suspended" },
      "organizations/org_alpha/members/u-owner": { role: "owner", status: "active" },
    });
    const suspendedOrgContext = await resolveCoreActorAccessContext(
      { uid: "u-owner", email: "owner@lurexa.org", role: "teacher" },
      suspendedOrgDb,
    );
    assert.deepEqual(suspendedOrgContext.teacherOrganizations, []);
  });

  it("does not trust a profile organizationId without an authoritative active membership", async () => {
    const context = await resolveCoreActorAccessContext(
      { uid: "u-stale-org", email: "stale@lurexa.org", role: "student" },
      createFakeAccessDb({
        "users/u-stale-org": { role: "student", status: "active", organizationId: "org_stale" },
        "organizations/org_stale": { ownerId: "u-someone-else", status: "active" },
      }),
    );
    assert.deepEqual(context.studentOrganizations, []);
    assert.equal(context.primaryOrganizationId, null);
  });

  it("does not grant platform or organization access before a Core user profile exists", async () => {
    const context = await resolveCoreActorAccessContext(
      { uid: "u-uninitialized", email: "new@lurexa.org", role: "super_admin", teachReviewer: true },
      createFakeAccessDb({}),
    );
    assert.equal(context.isPlatformSuperAdmin, false);
    assert.equal(context.isPlatformAdmin, false);
    assert.equal(context.canAccessLearnTeacherWorkspace, false);
    assert.equal(context.canViewInsight, false);
    assert.equal(context.primaryOrganizationId, null);
    assert.equal(context.platformRole, "student");
  });

  it("requires verified custom claim for platform super_admin and honors delegated Teach claims", async () => {
    const db = createFakeAccessDb({
      "users/u-spoof": { role: "super_admin", status: "active" },
    });

    const spoofCtx = await resolveCoreActorAccessContext(
      { uid: "u-spoof", email: "s@lurexa.org", name: "Spoof", role: "student" },
      db,
    );
    assert.equal(spoofCtx.isPlatformSuperAdmin, false);
    assert.notEqual(spoofCtx.platformRole, "super_admin");
    assert.equal(spoofCtx.isPlatformStudioAuthor, false);
    assert.equal(spoofCtx.canAuthorStudio, false);

    const reviewerCtx = await resolveCoreActorAccessContext(
      {
        uid: "u-rev",
        email: "r@lurexa.org",
        name: "Reviewer",
        role: "teacher",
        teachReviewer: true,
        teachAssessor: false,
      },
      createFakeAccessDb({ "users/u-rev": { role: "teacher", status: "active" } }),
    );
    assert.equal(reviewerCtx.isTeachReviewer, true);
    assert.equal(reviewerCtx.isTeachAssessor, false);
    assert.equal(reviewerCtx.canAccessLearnTeacherWorkspace, true);
    assert.equal(reviewerCtx.needsTeacherOrganizationBootstrap, true);
  });

  it("blocks suspended and pending_guardian_consent users from Learn Teacher, Studio, and Insight flags", async () => {
    const db = createFakeAccessDb({
      "users/u-susp": { role: "teacher", organizationId: "org_alpha", status: "suspended" },
      "organizations/org_alpha": { ownerId: "u-owner", status: "active" },
      "organizations/org_alpha/members/u-susp": { role: "teacher", status: "active" },
    });

    const ctx = await resolveCoreActorAccessContext(
      { uid: "u-susp", email: "x@lurexa.org", name: "Suspended", role: "teacher" },
      db,
    );
    assert.equal(ctx.canAccessLearnTeacherWorkspace, false);
    assert.equal(ctx.canAuthorStudio, false);
    assert.equal(ctx.canViewInsight, false);
    assert.equal(ctx.primaryLearnRoute, "/dashboard");
    assert.equal(ctx.primaryOrganizationId, null);

    const suspendedSuperAdmin = await resolveCoreActorAccessContext(
      { uid: "u-susp-admin", email: "suspended-admin@lurexa.org", role: "super_admin", teachReviewer: true, teachAssessor: true },
      createFakeAccessDb({ "users/u-susp-admin": { role: "admin", status: "suspended" } }),
    );
    assert.equal(suspendedSuperAdmin.isPlatformSuperAdmin, false);
    assert.equal(suspendedSuperAdmin.isPlatformAdmin, false);
    assert.equal(suspendedSuperAdmin.isTeachReviewer, false);
    assert.equal(suspendedSuperAdmin.isTeachAssessor, false);
    assert.equal(suspendedSuperAdmin.isPlatformStudioAuthor, false);
    assert.equal(suspendedSuperAdmin.canViewInsight, false);

    const pendingMinorCtx = await resolveCoreActorAccessContext(
      { uid: "u-minor-pending", email: "minor@lurexa.org", role: "student" },
      createFakeAccessDb({
        "users/u-minor-pending": { role: "student", organizationId: "org_alpha", status: "pending_guardian_consent" },
        "organizations/org_alpha": { ownerId: "u-owner", status: "active" },
        "organizations/org_alpha/members/u-minor-pending": { role: "student", status: "active" },
      }),
    );
    assert.deepEqual(pendingMinorCtx.studentOrganizations, []);
    assert.equal(pendingMinorCtx.primaryOrganizationId, null);
    assert.equal(pendingMinorCtx.canAccessLearnTeacherWorkspace, false);
    assert.equal(pendingMinorCtx.canAuthorStudio, false);
    assert.equal(pendingMinorCtx.canViewInsight, false);
  });

  it("never downgrades an ultra account or clobbers subscribedProduct when granting Teach Pro or Learn Plus", async () => {
    const { db, store } = createFakeManualGrantDb({
      "users/u-ultra": {
        subscriptionTier: "ultra",
        planKey: "ultra",
        subscribedProduct: null,
        subscriptionProduct: null,
      },
    });

    await grantManualEntitlement({
      userId: "u-ultra",
      planKey: "teach_pro",
      source: "educator_benefit",
      durationDays: 365,
      adminActorId: "admin-1",
      databaseOverride: db,
      now: new Date("2026-12-21T00:00:00.000Z"),
    });

    const afterTeach = store.get("users/u-ultra")!;
    assert.equal(afterTeach.subscriptionTier, "ultra");
    assert.equal(afterTeach.planKey, "ultra");
    assert.equal(afterTeach.subscribedProduct, null);
    assert.equal(afterTeach.subscriptionProduct, null);

    await grantManualEntitlement({
      userId: "u-ultra",
      planKey: "learn_plus",
      source: "manual_bank_transfer",
      durationDays: 30,
      adminActorId: "admin-1",
      databaseOverride: db,
      now: new Date("2026-12-21T00:00:00.000Z"),
    });

    const afterLearnPlus = store.get("users/u-ultra")!;
    assert.equal(afterLearnPlus.subscriptionTier, "ultra");
    assert.equal(afterLearnPlus.planKey, "ultra");
    assert.equal(afterLearnPlus.subscribedProduct, null);
    assert.equal(afterLearnPlus.subscriptionProduct, null);
  });

  it("rejects HTTP super_admin elevation in PATCH /api/admin/users at the validation boundary", async () => {
    const req = new NextRequest("https://admin.lurexa.org/api/admin/users", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer dummy-token",
      },
      body: JSON.stringify({
        uid: "u-target",
        role: "super_admin",
      }),
    });

    const res = await patchAdminUser(req);
    assert.equal(res.status, 400);
  });
});
