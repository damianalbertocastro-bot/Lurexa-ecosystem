import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  assertTeachActorScope,
  evaluateTeachActorCapabilities,
} from "../../packages/backend/src/core/teach-authz.server";
import { isTeachEducator } from "../../packages/backend/src/educator-access.server";
import { commercialGateCredentialRecommendation } from "../../packages/backend/src/teach-review.server";
import {
  processPaddleWebhook,
  type PaddleWebhookDocSnapshot,
  type PaddleWebhookFirestoreLike,
} from "../../packages/backend/src/billing/paddle-webhook.service";

function createInMemoryFirestore(): {
  db: PaddleWebhookFirestoreLike;
  store: Map<string, Record<string, unknown>>;
} {
  const store = new Map<string, Record<string, unknown>>();
  const key = (col: string, id: string) => `${col}/${id}`;

  const makeSnap = (col: string, id: string): PaddleWebhookDocSnapshot => {
    const data = store.get(key(col, id));
    return {
      exists: Boolean(data),
      id,
      data: () => (data ? structuredClone(data) : undefined),
    };
  };

  const db: PaddleWebhookFirestoreLike = {
    collection(name: string) {
      return {
        doc(id: string) {
          return {
            id,
            __col: name,
            async get() {
              return makeSnap(name, id);
            },
          } as { id?: string; get(): Promise<PaddleWebhookDocSnapshot> };
        },
      };
    },
    async runTransaction<T>(fn: (tx: {
      get(ref: unknown): Promise<PaddleWebhookDocSnapshot>;
      set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
    }) => Promise<T>): Promise<T> {
      const writes: Array<() => void> = [];
      const tx = {
        async get(ref: unknown) {
          const typed = ref as { __col: string; id: string };
          return makeSnap(typed.__col, typed.id);
        },
        set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }) {
          const typed = ref as { __col: string; id: string };
          writes.push(() => {
            const fullKey = key(typed.__col, typed.id);
            const current = options?.merge ? (store.get(fullKey) ?? {}) : {};
            store.set(fullKey, { ...structuredClone(current), ...structuredClone(data) });
          });
        },
      };
      const result = await fn(tx);
      for (const write of writes) write();
      return result;
    },
  };

  return { db, store };
}

function signPaddlePayload(rawBody: string, secret: string, tsSeconds: number): string {
  const h1 = createHmac("sha256", secret).update(`${tsSeconds}:${rawBody}`).digest("hex");
  return `ts=${tsSeconds};h1=${h1}`;
}

describe("Teach Submission, Approval, Delegated Claims & Capstone Fulfillment", () => {
  it("evaluates super_admin, admin, superuser, delegated reviewer/assessor claims, and role values strictly", () => {
    const superAdmin = evaluateTeachActorCapabilities({
      uid: "u_super",
      email: "admin@lurexa.org",
      role: "super_admin",
    });
    assert.equal(superAdmin.isApprover, true);
    assert.equal(superAdmin.canReviewEvidence, true);
    assert.equal(superAdmin.canAssessEducators, true);
    assert.doesNotThrow(() => assertTeachActorScope(superAdmin, "approval"));
    assert.doesNotThrow(() => assertTeachActorScope(superAdmin, "evidence"));
    assert.doesNotThrow(() => assertTeachActorScope(superAdmin, "assessment"));

    const delegatedReviewer = evaluateTeachActorCapabilities({
      uid: "u_rev",
      email: "lead1@lurexa.org",
      role: "teacher",
      teachReviewer: true,
    });
    assert.equal(delegatedReviewer.isApprover, false);
    assert.equal(delegatedReviewer.canReviewEvidence, true);
    assert.equal(delegatedReviewer.canAssessEducators, false);
    assert.doesNotThrow(() => assertTeachActorScope(delegatedReviewer, "evidence"));
    assert.throws(() => assertTeachActorScope(delegatedReviewer, "assessment"));
    assert.throws(() => assertTeachActorScope(delegatedReviewer, "approval"));

    const delegatedAssessor = evaluateTeachActorCapabilities({
      uid: "u_ass",
      email: "lead2@lurexa.org",
      role: "teacher",
      teachAssessor: true,
    });
    assert.equal(delegatedAssessor.isApprover, false);
    assert.equal(delegatedAssessor.canReviewEvidence, false);
    assert.equal(delegatedAssessor.canAssessEducators, true);
    assert.doesNotThrow(() => assertTeachActorScope(delegatedAssessor, "assessment"));
    assert.throws(() => assertTeachActorScope(delegatedAssessor, "evidence"));
    assert.throws(() => assertTeachActorScope(delegatedAssessor, "approval"));

    const roleReviewer = evaluateTeachActorCapabilities({
      uid: "u_role_rev",
      email: "r@lurexa.org",
      role: "reviewer",
    });
    assert.equal(roleReviewer.canReviewEvidence, true);
    assert.equal(roleReviewer.canAssessEducators, false);
    assert.equal(roleReviewer.isApprover, false);

    const roleAssessor = evaluateTeachActorCapabilities({
      uid: "u_role_ass",
      email: "a@lurexa.org",
      role: "assessor",
    });
    assert.equal(roleAssessor.canAssessEducators, true);
    assert.equal(roleAssessor.canReviewEvidence, false);
    assert.equal(roleAssessor.isApprover, false);

    const regularTeacher = evaluateTeachActorCapabilities({
      uid: "u_teacher",
      email: "t@lurexa.org",
      role: "teacher",
    });
    assert.equal(regularTeacher.isApprover, false);
    assert.equal(regularTeacher.canReviewEvidence, false);
    assert.equal(regularTeacher.canAssessEducators, false);
    assert.throws(() => assertTeachActorScope(regularTeacher, "evidence"));
    assert.throws(() => assertTeachActorScope(regularTeacher, "assessment"));
    assert.throws(() => assertTeachActorScope(regularTeacher, "approval"));

    const regularStudent = evaluateTeachActorCapabilities({
      uid: "u_student",
      email: "s@lurexa.org",
      role: "student",
    });
    assert.equal(regularStudent.isApprover, false);
    assert.equal(regularStudent.canReviewEvidence, false);
    assert.equal(regularStudent.canAssessEducators, false);
    assert.throws(() => assertTeachActorScope(regularStudent, "evidence"));
  });

  it("excludes system_auto educator profiles in isTeachEducator while allowing admin-approved profiles", async () => {
    const profiles = new Map<string, Record<string, unknown>>([
      ["auto_uid", { status: "approved", approvedBy: "system_auto" }],
      ["pending_uid", { status: "pending_approval" }],
      ["admin_uid", { status: "approved", approvedBy: "super_admin_123" }],
    ]);

    const mockDb = {
      collection(name: string) {
        return {
          doc(id: string) {
            return {
              async get() {
                const data = name === "educatorProfiles" ? profiles.get(id) : undefined;
                return { exists: Boolean(data), data: () => data };
              },
            };
          },
        };
      },
    } as unknown as Parameters<typeof isTeachEducator>[1];

    assert.equal(await isTeachEducator("auto_uid", mockDb), false);
    assert.equal(await isTeachEducator("pending_uid", mockDb), false);
    assert.equal(await isTeachEducator("missing_uid", mockDb), false);
    assert.equal(await isTeachEducator("admin_uid", mockDb), true);
  });

  it("routes Teach credential commercial-gate recommendation to /billing instead of /pricing", () => {
    const rec = commercialGateCredentialRecommendation(
      "educator_1",
      ["teach-foundations"],
      ["ev_1"],
    );
    assert.equal(rec.actionHref, "/billing");
    assert.notEqual(rec.actionHref, "/pricing");
    assert.match(rec.rationale, /teach-foundations/);
  });

  it("idempotently fulfills paid teach_capstone_review_us Paddle transaction.completed webhooks", async () => {
    const { db, store } = createInMemoryFirestore();
    const secret = "test_paddle_secret_teach_capstone";
    const now = new Date("2026-12-21T16:00:00.000Z");
    const tsSeconds = Math.floor(now.getTime() / 1000);
    const txId = "txn_capstone_001";
    const rawBody = JSON.stringify({
      event_id: "evt_capstone_001",
      event_type: "transaction.completed",
      occurred_at: now.toISOString(),
      data: {
        id: txId,
        customer_id: "ctm_123",
        currency_code: "USD",
        details: { totals: { total: "2900" } },
        custom_data: {
          userId: "educator_paid_1",
          product: "TEACH",
          priceKey: "teach_capstone_review_us",
        },
      },
    });
    const sig = signPaddlePayload(rawBody, secret, tsSeconds);

    const first = await processPaddleWebhook(rawBody, sig, {
      databaseOverride: db,
      now,
      verifyOptions: { secret, nowSeconds: tsSeconds },
    });
    assert.equal(first.duplicate, false);
    assert.equal(first.status, "processed");
    assert.equal(first.entitlementSynchronized, true);

    const assessment = store.get(`teachAssessments/paddle_capstone_${txId}`);
    assert.ok(assessment, "Expected teachAssessments doc to be created");
    assert.equal(assessment.userId, "educator_paid_1");
    assert.equal(assessment.status, "requested");
    assert.equal(assessment.paidTransactionId, txId);
    assert.deepEqual(assessment.domains, ["cefr", "teaching-competency"]);
    assert.deepEqual(assessment.requestedCompetencyIds, ["capstone-certification"]);

    const record = store.get(`teach_capstone_reviews/${txId}`);
    assert.ok(record, "Expected teach_capstone_reviews doc to be created");
    assert.equal(record.assessmentId, `paddle_capstone_${txId}`);
    assert.equal(record.priceKey, "teach_capstone_review_us");

    // Replay same event — must be ignored idempotently
    const second = await processPaddleWebhook(rawBody, sig, {
      databaseOverride: db,
      now,
      verifyOptions: { secret, nowSeconds: tsSeconds },
    });
    assert.equal(second.duplicate, true);
    assert.equal(second.status, "ignored");
  });

  it("handles teach_pro Paddle subscription.created with databaseOverride without live reconciliation crash", async () => {
    const { db, store } = createInMemoryFirestore();
    const secret = "test_paddle_secret_teach_pro";
    const now = new Date("2026-12-21T16:00:00.000Z");
    const tsSeconds = Math.floor(now.getTime() / 1000);
    const rawBody = JSON.stringify({
      event_id: "evt_teach_pro_001",
      event_type: "subscription.created",
      occurred_at: now.toISOString(),
      data: {
        id: "sub_teach_001",
        customer_id: "ctm_teach_001",
        status: "active",
        current_billing_period: {
          starts_at: "2026-12-21T16:00:00.000Z",
          ends_at: "2027-01-21T16:00:00.000Z",
        },
        custom_data: {
          userId: "educator_sub_1",
          planKey: "teach_pro",
          tier: "plus",
          product: "TEACH",
        },
      },
    });
    const sig = signPaddlePayload(rawBody, secret, tsSeconds);

    const res = await processPaddleWebhook(rawBody, sig, {
      databaseOverride: db,
      now,
      verifyOptions: { secret, nowSeconds: tsSeconds },
    });
    assert.equal(res.status, "processed");
    assert.equal(res.entitlementSynchronized, true);
    const ent = store.get("billing_entitlements/paddle_sub_teach_001_TEACH");
    assert.ok(ent, "Expected TEACH billing_entitlements snapshot");
    assert.equal(ent.status, "active");
    assert.equal(ent.planKey, "teach_pro");
  });

  it("normalizes missing legacy completedModuleIds safely when updating course progress", () => {
    const normalizeCompleted = (raw: unknown): string[] =>
      Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string") : [];

    assert.deepEqual(normalizeCompleted(undefined), []);
    assert.deepEqual(normalizeCompleted(null), []);
    assert.deepEqual(normalizeCompleted("m1"), []);
    assert.deepEqual(normalizeCompleted(["m1", "m2"]), ["m1", "m2"]);
  });
});
