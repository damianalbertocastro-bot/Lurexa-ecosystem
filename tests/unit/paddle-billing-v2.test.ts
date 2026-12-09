import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import type {
  CommercialEntitlementSnapshot,
  CommercialInvoice,
  CommercialPayment,
  CommercialSubscription,
} from "@lurexa/types";
import type { BillingProviderAdapter } from "../../packages/backend/src/billing/billing-provider.adapter";
import {
  PADDLE_MINIMUM_ECONOMICS_POLICY,
  PADDLE_PRODUCTION_API_BASE_URL,
  PADDLE_SANDBOX_API_BASE_URL,
  PaddleBillingProviderAdapter,
  assertPaddleEconomicsEligible,
  resolvePaddleApiBaseUrl,
  resolvePaddleEnvironment,
  resolvePaddlePriceId,
  verifyPaddleWebhookSignature,
} from "../../packages/backend/src/billing/paddle.adapter";
import {
  PaddleWebhookService,
  type PaddleWebhookFirestoreLike,
} from "../../packages/backend/src/billing/paddle-webhook.service";
import {
  PLUS_TRIAL_CAPS,
  TRIAL_DURATION_MS,
  TrialLifecycleError,
  expireElapsedTrials,
  getUserTrialStatus,
  startSevenDayPlusTrial,
  type TrialFirestoreLike,
} from "../../packages/backend/src/billing/trial-lifecycle.server";
import {
  BillingReconciliationAuthError,
  reconcilePaddleBilling,
  type ReconciliationFirestoreLike,
} from "../../packages/backend/src/billing/reconciliation.service";
import { SubscriptionService } from "../../packages/backend/src/subscription.service";

// =============================================================================
// Helpers: Paddle HMAC-SHA256 signing & Atomic In-Memory Firestore Mock
// =============================================================================

function signPaddlePayload(
  rawBody: string,
  secret: string,
  timestampSec: number,
  extraH1s: string[] = [],
): string {
  const sig = createHmac("sha256", secret)
    .update(`${timestampSec}:${rawBody}`, "utf8")
    .digest("hex");
  const h1Segments = [...extraH1s, sig].map((value) => `h1=${value}`);
  return `ts=${timestampSec};${h1Segments.join(";")}`;
}

interface MockDocRef {
  readonly collectionName: string;
  readonly id: string;
  get(): Promise<{ exists: boolean; id: string; data(): Record<string, unknown> | undefined }>;
}

class InMemoryFirestore
  implements PaddleWebhookFirestoreLike, TrialFirestoreLike, ReconciliationFirestoreLike
{
  private readonly store = new Map<string, Map<string, Record<string, unknown>>>();

  private getCollectionMap(name: string): Map<string, Record<string, unknown>> {
    let col = this.store.get(name);
    if (!col) {
      col = new Map();
      this.store.set(name, col);
    }
    return col;
  }

  seed(collectionName: string, docId: string, data: Record<string, unknown>): void {
    this.getCollectionMap(collectionName).set(docId, structuredClone(data));
  }

  read(collectionName: string, docId: string): Record<string, unknown> | undefined {
    const doc = this.getCollectionMap(collectionName).get(docId);
    return doc ? structuredClone(doc) : undefined;
  }

  private buildQuery(
    collectionName: string,
    filters: Array<{ field: string; op: string; value: unknown }> = [],
    maxLimit?: number,
  ) {
    const self = this;
    return {
      where(field: string, op: string, value: unknown) {
        return self.buildQuery(collectionName, [...filters, { field, op, value }], maxLimit);
      },
      limit(count: number) {
        return self.buildQuery(collectionName, filters, count);
      },
      async get() {
        const col = self.getCollectionMap(collectionName);
        const matched: Array<{ id: string; data(): Record<string, unknown> }> = [];
        for (const [id, raw] of col.entries()) {
          const passes = filters.every((f) => {
            const actual = raw[f.field];
            if (f.op === "==") return actual === f.value;
            if (f.op === "array-contains") return Array.isArray(actual) && actual.includes(f.value);
            return true;
          });
          if (!passes) continue;
          const cloned = structuredClone(raw);
          matched.push({
            id,
            data: () => structuredClone(cloned),
          });
          if (maxLimit !== undefined && matched.length >= maxLimit) break;
        }
        return { empty: matched.length === 0, docs: matched };
      },
    };
  }

  collection(name: string) {
    const self = this;
    const query = this.buildQuery(name);
    return {
      ...query,
      doc(id: string): MockDocRef {
        return {
          collectionName: name,
          id,
          async get() {
            const existing = self.getCollectionMap(name).get(id);
            return {
              exists: existing !== undefined,
              id,
              data: () => (existing !== undefined ? structuredClone(existing) : undefined),
            };
          },
        };
      },
    };
  }

  async runTransaction<T>(
    fn: (tx: {
      get(ref: unknown): Promise<{ exists: boolean; id: string; data(): Record<string, unknown> | undefined }>;
      set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): void;
    }) => Promise<T>,
  ): Promise<T> {
    const stagedWrites: Array<{
      ref: MockDocRef;
      data: Record<string, unknown>;
      merge: boolean;
    }> = [];

    const tx = {
      get: async (ref: unknown) => {
        const docRef = ref as MockDocRef;
        const existing = this.getCollectionMap(docRef.collectionName).get(docRef.id);
        return {
          exists: existing !== undefined,
          id: docRef.id,
          data: () => (existing !== undefined ? structuredClone(existing) : undefined),
        };
      },
      set: (ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }) => {
        stagedWrites.push({
          ref: ref as MockDocRef,
          data: structuredClone(data),
          merge: options?.merge === true,
        });
      },
    };

    const result = await fn(tx);

    // Commit staged writes atomically only after callback succeeds.
    for (const write of stagedWrites) {
      const col = this.getCollectionMap(write.ref.collectionName);
      if (write.merge) {
        const current = col.get(write.ref.id) ?? {};
        col.set(write.ref.id, { ...current, ...write.data });
      } else {
        col.set(write.ref.id, write.data);
      }
    }

    return result;
  }
}

// =============================================================================
// 1. Paddle-Signature HMAC-SHA256 Verification & Economics Guard
// =============================================================================

describe("Paddle Billing v2 — Signature Verification, Environment & Economics", () => {
  const secret = "pdl_ntfset_unit_test_secret_001";
  const nowSec = 1_765_000_000;
  const samplePayload = JSON.stringify({
    event_id: "evt_01pdl_sig_test",
    event_type: "subscription.created",
    occurred_at: "2026-12-09T10:00:00.000Z",
    data: { id: "sub_01test", customer_id: "ctm_01test", status: "active" },
  });

  it("verifies valid ts=...;h1=... signatures and multi-h1 rotated secrets", async () => {
    const validHeader = signPaddlePayload(samplePayload, secret, nowSec);
    const verified = verifyPaddleWebhookSignature(samplePayload, validHeader, {
      secret,
      nowSeconds: nowSec,
    });
    assert.equal(verified.timestampSeconds, nowSec);

    // Multi-h1 rotated secret header (old/stale signature first, active secret second)
    const rotatedHeader = signPaddlePayload(samplePayload, secret, nowSec, [
      "a".repeat(64),
      "b".repeat(64),
    ]);
    const verifiedRotated = verifyPaddleWebhookSignature(samplePayload, rotatedHeader, {
      secret,
      nowSeconds: nowSec,
    });
    assert.equal(verifiedRotated.timestampSeconds, nowSec);

    const adapter = new PaddleBillingProviderAdapter({
      env: { PADDLE_WEBHOOK_SECRET: secret },
    });
    const parsed = await adapter.verifyWebhook(samplePayload, rotatedHeader, {
      nowSeconds: nowSec,
    });
    assert.equal(parsed.eventId, "evt_01pdl_sig_test");
    assert.equal(parsed.eventType, "subscription.created");
    assert.equal(parsed.occurredAt, "2026-12-09T10:00:00.000Z");
    assert.equal(parsed.payloadHash.length, 64);

    const normalized = adapter.normalizeWebhookEvent({
      eventId: parsed.eventId,
      eventType: parsed.eventType,
      payloadHash: parsed.payloadHash,
      receivedAt: "2026-12-09T10:00:05.000Z",
    });
    assert.equal(normalized.id, "paddle_evt_01pdl_sig_test");
    assert.equal(normalized.provider, "paddle");
    assert.equal(normalized.status, "received");
  });

  it("rejects tampered payloads, expired timestamps (>300s replay), wrong secrets, and malformed/missing headers", () => {
    const validHeader = signPaddlePayload(samplePayload, secret, nowSec);

    // Tampered payload
    assert.throws(
      () =>
        verifyPaddleWebhookSignature(
          samplePayload.replace("active", "canceled"),
          validHeader,
          { secret, nowSeconds: nowSec },
        ),
      /Invalid Paddle webhook signature/,
    );

    // Expired replay timestamp (> 300s old)
    const staleHeader = signPaddlePayload(samplePayload, secret, nowSec - 301);
    assert.throws(
      () => verifyPaddleWebhookSignature(samplePayload, staleHeader, { secret, nowSeconds: nowSec }),
      /outside the allowed replay tolerance/,
    );

    // Future drift (> 300s ahead)
    const futureHeader = signPaddlePayload(samplePayload, secret, nowSec + 450);
    assert.throws(
      () => verifyPaddleWebhookSignature(samplePayload, futureHeader, { secret, nowSeconds: nowSec }),
      /outside the allowed replay tolerance/,
    );

    // Wrong secret
    const wrongSecretHeader = signPaddlePayload(samplePayload, "pdl_ntfset_wrong_secret", nowSec);
    assert.throws(
      () =>
        verifyPaddleWebhookSignature(samplePayload, wrongSecretHeader, {
          secret,
          nowSeconds: nowSec,
        }),
      /Invalid Paddle webhook signature/,
    );

    // Missing / malformed headers & empty payload
    assert.throws(
      () => verifyPaddleWebhookSignature("", validHeader, { secret, nowSeconds: nowSec }),
      /payload is empty/,
    );
    assert.throws(
      () => verifyPaddleWebhookSignature(samplePayload, "", { secret, nowSeconds: nowSec }),
      /Missing Paddle-Signature/,
    );
    assert.throws(
      () => verifyPaddleWebhookSignature(samplePayload, "ts=1765000000", { secret, nowSeconds: nowSec }),
      /Malformed Paddle-Signature/,
    );
    assert.throws(
      () => verifyPaddleWebhookSignature(samplePayload, `h1=${"f".repeat(64)}`, { secret, nowSeconds: nowSec }),
      /Malformed Paddle-Signature/,
    );
    assert.throws(
      () =>
        verifyPaddleWebhookSignature(
          samplePayload,
          `ts=${nowSec};ts=${nowSec};h1=${"f".repeat(64)}`,
          { secret, nowSeconds: nowSec },
        ),
      /duplicate ts/,
    );
    assert.throws(
      () =>
        verifyPaddleWebhookSignature(
          samplePayload,
          `ts=not-a-number;h1=${"f".repeat(64)}`,
          { secret, nowSeconds: nowSec },
        ),
      /Invalid Paddle-Signature timestamp/,
    );
  });

  it("resolves Paddle environment, API base URL, price IDs, and blocks low-ticket DR monthly plans", () => {
    assert.equal(resolvePaddleEnvironment({}), "sandbox");
    assert.equal(resolvePaddleEnvironment({ PADDLE_ENVIRONMENT: "sandbox" }), "sandbox");
    assert.equal(resolvePaddleEnvironment({ PADDLE_ENVIRONMENT: "PRODUCTION" }), "production");
    assert.equal(resolvePaddleEnvironment({ PADDLE_ENVIRONMENT: "staging" }), "sandbox");

    assert.equal(resolvePaddleApiBaseUrl({}), PADDLE_SANDBOX_API_BASE_URL);
    assert.equal(
      resolvePaddleApiBaseUrl({ PADDLE_ENVIRONMENT: "production" }),
      PADDLE_PRODUCTION_API_BASE_URL,
    );

    // Economics guard blocks all sub-$10 DR monthly plans from Paddle's $0.50 fixed fee
    for (const blockedKey of PADDLE_MINIMUM_ECONOMICS_POLICY.disallowedLowTicketMonthlyKeys) {
      assert.throws(
        () => assertPaddleEconomicsEligible(blockedKey),
        /ineligible for Paddle monthly billing/,
      );
    }

    // Allowed keys pass economics check
    assert.doesNotThrow(() => assertPaddleEconomicsEligible("learn_plus_us_monthly"));
    assert.doesNotThrow(() => assertPaddleEconomicsEligible("ultra_dr_monthly"));
    assert.doesNotThrow(() => assertPaddleEconomicsEligible("learn_plus_dr_quarterly"));
    assert.doesNotThrow(() => assertPaddleEconomicsEligible("coach_plus_dr_annual"));

    const env = {
      PADDLE_PRICE_MAP_JSON: JSON.stringify({
        learn_plus_us_monthly: "pri_01learn_plus_us_m",
        ultra_dr_monthly: "pri_01ultra_dr_m",
        learn_plus_dr_quarterly: "pri_01learn_plus_dr_q",
        bad_prefix_key: "price_not_paddle",
        // Even if someone mistakenly puts a DR low-ticket monthly key in JSON, economics guard blocks it first
        learn_plus_dr_monthly: "pri_01should_never_resolve",
      }),
    };

    assert.equal(resolvePaddlePriceId("learn_plus_us_monthly", env), "pri_01learn_plus_us_m");
    assert.equal(resolvePaddlePriceId("ultra_dr_monthly", env), "pri_01ultra_dr_m");
    assert.equal(resolvePaddlePriceId("learn_plus_dr_quarterly", env), "pri_01learn_plus_dr_q");

    assert.throws(
      () => resolvePaddlePriceId("learn_plus_dr_monthly", env),
      /ineligible for Paddle monthly billing/,
    );
    assert.throws(
      () => resolvePaddlePriceId("coach_plus_dr_monthly", env),
      /ineligible for Paddle monthly billing/,
    );
    assert.throws(
      () => resolvePaddlePriceId("bad_prefix_key", env),
      /expected pri_/,
    );
    assert.throws(
      () => resolvePaddlePriceId("unconfigured_key", env),
      /not configured/,
    );
    assert.throws(
      () => resolvePaddlePriceId("learn_plus_us_monthly", { PADDLE_PRICE_MAP_JSON: "{broken" }),
      /not valid JSON/,
    );
  });
});

// =============================================================================
// 2. PaddleWebhookService — Idempotent Transactional Processing
// =============================================================================

describe("PaddleWebhookService — Idempotent Transactional Core Synchronization", () => {
  const secret = "pdl_ntfset_webhook_service_test";
  const nowSec = 1_765_100_000;
  const fixedNow = new Date("2026-12-09T12:00:00.000Z");

  function createService(db: InMemoryFirestore) {
    const adapter = new PaddleBillingProviderAdapter({
      env: { PADDLE_WEBHOOK_SECRET: secret },
    });
    return new PaddleWebhookService({
      databaseOverride: db,
      providerOverride: adapter,
    });
  }

  async function deliver(
    service: PaddleWebhookService,
    envelope: Record<string, unknown>,
    now: Date = fixedNow,
  ) {
    const rawBody = JSON.stringify(envelope);
    const header = signPaddlePayload(rawBody, secret, nowSec);
    return service.processWebhook(rawBody, header, {
      verifyOptions: { secret, nowSeconds: nowSec },
      now,
    });
  }

  it("processes subscription.created for ultra, learn_plus, and coach_plus into canonical entitlements and user projections", async () => {
    const db = new InMemoryFirestore();
    const service = createService(db);

    // 1) ultra -> grants LEARN + COACH entitlements
    const ultraRes = await deliver(service, {
      event_id: "evt_sub_ultra_001",
      event_type: "subscription.created",
      occurred_at: "2026-12-09T11:00:00.000Z",
      data: {
        id: "sub_ultra_001",
        customer_id: "ctm_ultra_001",
        status: "active",
        billing_cycle: { interval: "month", frequency: 1 },
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_ultra_1", planKey: "ultra" },
      },
    });

    assert.equal(ultraRes.duplicate, false);
    assert.equal(ultraRes.status, "processed");
    assert.equal(ultraRes.entitlementSynchronized, true);
    assert.equal(ultraRes.creditsGranted, 0);

    const ultraLearnEnt = db.read("billing_entitlements", "paddle_sub_ultra_001_LEARN");
    const ultraCoachEnt = db.read("billing_entitlements", "paddle_sub_ultra_001_COACH");
    assert.equal(ultraLearnEnt?.source, "paddle_subscription");
    assert.equal(ultraLearnEnt?.status, "active");
    assert.equal(ultraLearnEnt?.planKey, "ultra");
    assert.equal(ultraLearnEnt?.allowCrossProductSync, true);
    assert.equal(ultraCoachEnt?.source, "paddle_subscription");
    assert.equal(ultraCoachEnt?.status, "active");

    const ultraUser = db.read("users", "user_ultra_1");
    assert.equal(ultraUser?.paddleCustomerId, "ctm_ultra_001");
    assert.equal(ultraUser?.paddleSubscriptionId, "sub_ultra_001");
    assert.equal(ultraUser?.subscriptionTier, "ultra");
    assert.equal(ultraUser?.planKey, "ultra");

    // 2) learn_plus -> LEARN only
    await deliver(service, {
      event_id: "evt_sub_learn_plus_001",
      event_type: "subscription.created",
      occurred_at: "2026-12-09T11:05:00.000Z",
      data: {
        id: "sub_lp_001",
        customer_id: "ctm_lp_001",
        status: "active",
        billing_cycle: { interval: "month", frequency: 1 },
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_lp_1", planKey: "learn_plus" },
      },
    });
    assert.equal(db.read("billing_entitlements", "paddle_sub_lp_001_LEARN")?.source, "paddle_subscription");
    assert.equal(db.read("billing_entitlements", "paddle_sub_lp_001_COACH"), undefined);
    assert.equal(db.read("users", "user_lp_1")?.subscribedProduct, "LEARN");
    assert.equal(db.read("users", "user_lp_1")?.paddleCustomerId, "ctm_lp_001");
    assert.equal(db.read("users", "user_lp_1")?.paddleSubscriptionId, "sub_lp_001");

    // 3) coach_plus -> COACH only
    await deliver(service, {
      event_id: "evt_sub_coach_plus_001",
      event_type: "subscription.created",
      occurred_at: "2026-12-09T11:10:00.000Z",
      data: {
        id: "sub_cp_001",
        customer_id: "ctm_cp_001",
        status: "active",
        billing_cycle: { interval: "month", frequency: 1 },
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_cp_1", planKey: "coach_plus" },
      },
    });
    assert.equal(db.read("billing_entitlements", "paddle_sub_cp_001_COACH")?.source, "paddle_subscription");
    assert.equal(db.read("billing_entitlements", "paddle_sub_cp_001_LEARN"), undefined);
    assert.equal(db.read("users", "user_cp_1")?.subscribedProduct, "COACH");
    assert.equal(db.read("users", "user_cp_1")?.paddleCustomerId, "ctm_cp_001");
  });

  it("grants 4 monthly guided_pod human credits atomically on subscription.created and ignores duplicate event IDs", async () => {
    const db = new InMemoryFirestore();
    const service = createService(db);

    const guidedPayload = {
      event_id: "evt_guided_pod_001",
      event_type: "subscription.created",
      occurred_at: "2026-12-09T11:30:00.000Z",
      data: {
        id: "sub_gpod_001",
        customer_id: "ctm_gpod_001",
        status: "active",
        billing_cycle: { interval: "month", frequency: 1 },
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_gpod_1", planKey: "guided_pod" },
      },
    };

    const first = await deliver(service, guidedPayload);
    assert.equal(first.duplicate, false);
    assert.equal(first.status, "processed");
    assert.equal(first.creditsGranted, 4);

    const creditsAfterFirst = db.read("human_credits", "user_gpod_1") as {
      balances: Record<string, number>;
    };
    assert.equal(creditsAfterFirst.balances.guided_pod, 4);

    // Duplicate event replay must be ignored without double-granting credits
    const second = await deliver(service, guidedPayload);
    assert.equal(second.duplicate, true);
    assert.equal(second.status, "ignored");
    assert.equal(second.creditsGranted, 0);

    const creditsAfterReplay = db.read("human_credits", "user_gpod_1") as {
      balances: Record<string, number>;
    };
    assert.equal(creditsAfterReplay.balances.guided_pod, 4);
  });

  it("prevents stale out-of-order occurred_at events from regressing newer canonical subscription state", async () => {
    const db = new InMemoryFirestore();
    const service = createService(db);

    // Deliver newer active event first
    await deliver(service, {
      event_id: "evt_order_newer",
      event_type: "subscription.updated",
      occurred_at: "2026-12-09T12:00:00.000Z",
      data: {
        id: "sub_order_001",
        customer_id: "ctm_order_001",
        status: "active",
        billing_cycle: { interval: "month", frequency: 1 },
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_order_1", planKey: "ultra" },
      },
    });

    assert.equal(db.read("billing_subscriptions", "paddle_sub_order_001")?.status, "active");
    assert.equal(db.read("billing_entitlements", "paddle_sub_order_001_LEARN")?.status, "active");

    // Now deliver an older stale cancellation/past_due event with earlier occurred_at
    const staleRes = await deliver(service, {
      event_id: "evt_order_older_stale",
      event_type: "subscription.canceled",
      occurred_at: "2026-12-09T10:00:00.000Z",
      data: {
        id: "sub_order_001",
        customer_id: "ctm_order_001",
        status: "canceled",
        custom_data: { userId: "user_order_1", planKey: "ultra" },
      },
    });

    assert.equal(staleRes.status, "processed");
    assert.equal(staleRes.entitlementSynchronized, false);
    assert.equal(db.read("billing_subscriptions", "paddle_sub_order_001")?.status, "active");
    assert.equal(db.read("billing_entitlements", "paddle_sub_order_001_LEARN")?.status, "active");
    assert.equal(db.read("users", "user_order_1")?.subscriptionTier, "ultra");
  });

  it("grants Modular Human Credits atomically on transaction.completed (idempotent on txId) and reverses credits clamped at 0 on approved refund adjustment", async () => {
    const db = new InMemoryFirestore();
    const service = createService(db);

    const txEvent = {
      event_id: "evt_tx_pack_001",
      event_type: "transaction.completed",
      occurred_at: "2026-12-09T12:05:00.000Z",
      data: {
        id: "txn_pack_001",
        customer_id: "ctm_pack_001",
        status: "completed",
        currency_code: "USD",
        created_at: "2026-12-09T12:04:00.000Z",
        details: { totals: { subtotal: "5900", tax: "0", total: "5900", currency_code: "USD" } },
        custom_data: {
          userId: "user_pack_1",
          creditGrant: { creditType: "live_25m", quantity: 4, expiresInDays: 90 },
        },
      },
    };

    const granted = await deliver(service, txEvent);
    assert.equal(granted.creditsGranted, 4);
    assert.equal(granted.entitlementSynchronized, true);
    assert.equal(
      (db.read("human_credits", "user_pack_1") as { balances: Record<string, number> }).balances.live_25m,
      4,
    );
    assert.equal(db.read("human_credit_ledger", "paddle_tx_txn_pack_001")?.source, "paddle_transaction");

    // Different event_id referencing the same transaction ID must NOT double-grant credits
    const secondTxEvent = await deliver(service, {
      ...txEvent,
      event_id: "evt_tx_pack_001_redelivery",
    });
    assert.equal(secondTxEvent.creditsGranted, 0);
    assert.equal(
      (db.read("human_credits", "user_pack_1") as { balances: Record<string, number> }).balances.live_25m,
      4,
    );

    // Simulate learner already consumed 2 of the 4 credits before refund (remaining balance = 2)
    db.seed("human_credits", "user_pack_1", {
      userId: "user_pack_1",
      balances: { async_review: 0, live_25m: 2, live_50m: 0, guided_pod: 0 },
      updatedAt: "2026-12-09T12:10:00.000Z",
    });

    // Approved full refund adjustment must clamp credit balance at 0 and write paddle_adjustment_reversal entry
    const refundRes = await deliver(service, {
      event_id: "evt_adj_refund_001",
      event_type: "adjustment.updated",
      occurred_at: "2026-12-09T12:20:00.000Z",
      data: {
        id: "adj_refund_001",
        action: "refund",
        status: "approved",
        type: "full",
        transaction_id: "txn_pack_001",
      },
    });

    assert.equal(refundRes.creditsReversed, 2);
    assert.equal(refundRes.entitlementSynchronized, true);
    assert.equal(
      (db.read("human_credits", "user_pack_1") as { balances: Record<string, number> }).balances.live_25m,
      0,
    );

    const adjLedger = db.read("human_credit_ledger", "paddle_adj_adj_refund_001");
    assert.equal(adjLedger?.source, "paddle_adjustment_reversal");
    assert.equal(adjLedger?.reason, "paddle_adjustment_reversal");
    assert.equal(adjLedger?.delta, -2);
    assert.equal(adjLedger?.balanceAfter, 0);
    assert.equal(db.read("billing_payments", "paddle_txn_pack_001")?.status, "refunded");
  });

  it("revokes entitlements and downgrades user projection to basic on subscription.canceled and approved subscription refund", async () => {
    const db = new InMemoryFirestore();
    const service = createService(db);

    // Active Ultra subscription -> canceled via subscription.canceled
    await deliver(service, {
      event_id: "evt_cancel_create",
      event_type: "subscription.created",
      occurred_at: "2026-12-09T11:00:00.000Z",
      data: {
        id: "sub_cancel_001",
        customer_id: "ctm_cancel_001",
        status: "active",
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_cancel_1", planKey: "ultra" },
      },
    });

    await deliver(service, {
      event_id: "evt_cancel_revoke",
      event_type: "subscription.canceled",
      occurred_at: "2026-12-09T13:00:00.000Z",
      data: {
        id: "sub_cancel_001",
        customer_id: "ctm_cancel_001",
        status: "canceled",
        custom_data: { userId: "user_cancel_1", planKey: "ultra" },
      },
    });

    assert.equal(db.read("billing_subscriptions", "paddle_sub_cancel_001")?.status, "canceled");
    assert.equal(db.read("billing_entitlements", "paddle_sub_cancel_001_LEARN")?.status, "revoked");
    assert.equal(db.read("billing_entitlements", "paddle_sub_cancel_001_COACH")?.status, "revoked");
    assert.equal(db.read("billing_entitlements", "paddle_sub_cancel_001_LEARN")?.monthlyAiTurns, 0);
    assert.equal(db.read("users", "user_cancel_1")?.subscriptionTier, "basic");
    assert.equal(db.read("users", "user_cancel_1")?.planKey, "basic");

    // Active learn_plus subscription -> revoked via adjustment.updated (approved refund)
    await deliver(service, {
      event_id: "evt_refsub_create",
      event_type: "subscription.created",
      occurred_at: "2026-12-09T11:00:00.000Z",
      data: {
        id: "sub_refsub_001",
        customer_id: "ctm_refsub_001",
        status: "active",
        current_billing_period: {
          starts_at: "2026-12-09T00:00:00.000Z",
          ends_at: "2027-01-09T00:00:00.000Z",
        },
        custom_data: { userId: "user_refsub_1", planKey: "learn_plus" },
      },
    });

    await deliver(service, {
      event_id: "evt_refsub_adj",
      event_type: "adjustment.updated",
      occurred_at: "2026-12-09T14:00:00.000Z",
      data: {
        id: "adj_refsub_001",
        action: "refund",
        status: "approved",
        type: "full",
        subscription_id: "sub_refsub_001",
      },
    });

    assert.equal(db.read("billing_subscriptions", "paddle_sub_refsub_001")?.status, "canceled");
    assert.equal(db.read("billing_entitlements", "paddle_sub_refsub_001_LEARN")?.status, "revoked");
    assert.equal(db.read("users", "user_refsub_1")?.subscriptionTier, "basic");
    assert.equal(db.read("users", "user_refsub_1")?.planKey, "basic");
  });
});

// =============================================================================
// 3. 7-Day No-Card Plus Trial Lifecycle
// =============================================================================

describe("TrialLifecycleService — 7-Day No-Card Plus Trials", () => {
  const startDay = new Date("2026-12-01T10:00:00.000Z");

  it("creates server-owned 7-day learn_plus trial with strict caps and rejects second trial (409)", async () => {
    const db = new InMemoryFirestore();

    const result = await startSevenDayPlusTrial({
      userId: "learner_trial_learn",
      planKey: "learn_plus",
      now: startDay,
      databaseOverride: db,
    });

    assert.equal(result.trial.status, "active");
    assert.equal(result.trial.planKey, "learn_plus");
    assert.equal(result.trial.product, "LEARN");
    assert.equal(
      Date.parse(result.trial.expiresAt) - Date.parse(result.trial.startedAt),
      TRIAL_DURATION_MS,
    );

    assert.equal(result.entitlement.source, "trial_grant");
    assert.equal(result.entitlement.status, "active");
    assert.equal(result.entitlement.monthlyAiTurns, 150);
    assert.equal(result.entitlement.monthlyVoiceMinutes, 20);
    assert.equal(result.entitlement.monthlyLiveVoiceMinutes, 0);
    assert.equal(result.entitlement.chirp3HdVoiceMinutes, 0);
    assert.equal(result.entitlement.offlineModulesAllowed, 1);
    assert.equal(result.entitlement.allowCrossProductSync, false);
    assert.equal(result.entitlement.streamingAudioEnabled, false);

    // Persisted canonical records
    assert.equal(db.read("billing_trials", "learner_trial_learn")?.status, "active");
    assert.equal(
      db.read("billing_entitlements", "trial_learner_trial_learn_LEARN")?.source,
      "trial_grant",
    );
    assert.equal(db.read("users", "learner_trial_learn")?.subscriptionSource, "trial_grant");

    // Active trial status check at day 3
    const midStatus = await getUserTrialStatus({
      userId: "learner_trial_learn",
      now: new Date("2026-12-04T10:00:00.000Z"),
      databaseOverride: db,
    });
    assert.equal(midStatus.eligible, false);
    assert.equal(midStatus.hasUsedTrial, true);
    assert.equal(midStatus.active, true);
    assert.equal(midStatus.daysRemaining, 4);

    // Second trial attempt must fail with 409 TrialLifecycleError
    await assert.rejects(
      () =>
        startSevenDayPlusTrial({
          userId: "learner_trial_learn",
          planKey: "coach_plus",
          now: new Date("2026-12-02T10:00:00.000Z"),
          databaseOverride: db,
        }),
      (err: unknown) =>
        err instanceof TrialLifecycleError
        && err.statusCode === 409
        && err.code === "TRIAL_ALREADY_USED",
    );
  });

  it("creates server-owned 7-day coach_plus trial with 150 AI turns / 35 voice mins / 35 Chirp3 HD / 0 live / 0 offline", async () => {
    const db = new InMemoryFirestore();

    const result = await startSevenDayPlusTrial({
      userId: "learner_trial_coach",
      planKey: "coach_plus",
      now: startDay,
      databaseOverride: db,
    });

    assert.equal(result.entitlement.source, "trial_grant");
    assert.equal(result.entitlement.product, "COACH");
    assert.equal(result.entitlement.monthlyAiTurns, PLUS_TRIAL_CAPS.coach_plus.monthlyAiTurns);
    assert.equal(result.entitlement.monthlyAiTurns, 150);
    assert.equal(result.entitlement.monthlyVoiceMinutes, 35);
    assert.equal(result.entitlement.chirp3HdVoiceMinutes, 35);
    assert.equal(result.entitlement.monthlyLiveVoiceMinutes, 0);
    assert.equal(result.entitlement.offlineModulesAllowed, 0);
    assert.equal(result.entitlement.allowCrossProductSync, false);
  });

  it("rejects ultra, guided_pod, and teach_pro trial attempts with 400 TrialLifecycleError", async () => {
    const db = new InMemoryFirestore();

    for (const disallowedPlan of ["ultra", "guided_pod", "teach_pro"]) {
      await assert.rejects(
        () =>
          startSevenDayPlusTrial({
            userId: `learner_${disallowedPlan}`,
            planKey: disallowedPlan,
            now: startDay,
            databaseOverride: db,
          }),
        (err: unknown) =>
          err instanceof TrialLifecycleError
          && err.statusCode === 400
          && err.code === "INVALID_TRIAL_PLAN",
      );
    }
  });

  it("expires elapsed trials after 7 days without touching unexpired trials", async () => {
    const db = new InMemoryFirestore();

    await startSevenDayPlusTrial({
      userId: "learner_expiring",
      planKey: "learn_plus",
      now: new Date("2026-12-01T00:00:00.000Z"),
      databaseOverride: db,
    });
    await startSevenDayPlusTrial({
      userId: "learner_still_active",
      planKey: "coach_plus",
      now: new Date("2026-12-06T00:00:00.000Z"),
      databaseOverride: db,
    });

    const summary = await expireElapsedTrials({
      now: new Date("2026-12-09T00:00:00.000Z"),
      databaseOverride: db,
    });

    assert.equal(summary.expiredCount, 1);
    assert.deepEqual(summary.expiredTrialIds, ["learner_expiring"]);
    assert.equal(db.read("billing_trials", "learner_expiring")?.status, "expired");
    assert.equal(
      db.read("billing_entitlements", "trial_learner_expiring_LEARN")?.status,
      "expired",
    );
    assert.equal(db.read("users", "learner_expiring")?.subscriptionTier, "basic");
    assert.equal(db.read("users", "learner_expiring")?.planKey, "basic");

    // Unexpired trial remains active
    assert.equal(db.read("billing_trials", "learner_still_active")?.status, "active");
    assert.equal(
      db.read("billing_entitlements", "trial_learner_still_active_COACH")?.status,
      "active",
    );
  });
});

// =============================================================================
// 4. Paddle Reconciliation Service
// =============================================================================

describe("reconcilePaddleBilling — Auth Guards & Drift Detection", () => {
  function createMockPaddleProvider(state: {
    subscriptions: CommercialSubscription[];
    invoices: CommercialInvoice[];
    payments: CommercialPayment[];
  }): BillingProviderAdapter {
    return {
      provider: "paddle",
      createCheckoutSession: async () => ({ providerSessionId: "txn_1", checkoutUrl: "https://buy.paddle.com/t" }),
      createPortalSession: async () => ({ portalUrl: "https://customer-portal.paddle.com/p" }),
      getCustomer: async () => null,
      getSubscription: async (id) =>
        state.subscriptions.find((s) => s.providerSubscriptionId === id) ?? null,
      listSubscriptions: async () => state.subscriptions,
      getInvoice: async (id) => state.invoices.find((i) => i.providerInvoiceId === id) ?? null,
      listInvoices: async () => state.invoices,
      getPayment: async (id) => state.payments.find((p) => p.providerPaymentId === id) ?? null,
      listPayments: async () => state.payments,
      verifyWebhook: async () => {
        throw new Error("not used in reconciliation");
      },
      normalizeWebhookEvent: () => {
        throw new Error("not used in reconciliation");
      },
    };
  }

  it("rejects missing/invalid auth (401) and non-superadmin tokens (403)", async () => {
    const db = new InMemoryFirestore();
    const provider = createMockPaddleProvider({ subscriptions: [], invoices: [], payments: [] });

    await assert.rejects(
      () =>
        reconcilePaddleBilling(null, {
          databaseOverride: db,
          providerOverride: provider,
        }),
      (err: unknown) => err instanceof BillingReconciliationAuthError && err.statusCode === 401,
    );

    await assert.rejects(
      () =>
        reconcilePaddleBilling("Bearer invalid-token", {
          databaseOverride: db,
          providerOverride: provider,
          verifyIdTokenOverride: async () => {
            throw new Error("token expired");
          },
        }),
      (err: unknown) => err instanceof BillingReconciliationAuthError && err.statusCode === 401,
    );

    await assert.rejects(
      () =>
        reconcilePaddleBilling("Bearer teacher-token", {
          databaseOverride: db,
          providerOverride: provider,
          verifyIdTokenOverride: async () => ({ uid: "u_teacher", role: "teacher" }),
        }),
      (err: unknown) => err instanceof BillingReconciliationAuthError && err.statusCode === 403,
    );
  });

  it("detects status_mismatch, period_mismatch, amount_mismatch, and expired_entitlement cleanly", async () => {
    const db = new InMemoryFirestore();
    const now = new Date("2026-12-09T12:00:00.000Z");

    // Local Core subscription has drifted status & period vs Paddle
    const localSub: CommercialSubscription = {
      id: "paddle_sub_drift_1",
      customerId: "ctm_drift_1",
      userId: "user_drift_1",
      tier: "plus",
      planKey: "learn_plus",
      product: "LEARN",
      billingInterval: "monthly",
      status: "active",
      provider: "paddle",
      providerSubscriptionId: "sub_drift_1",
      currentPeriodStart: "2026-11-01T00:00:00.000Z",
      currentPeriodEnd: "2026-12-01T00:00:00.000Z",
      cancelAtPeriodEnd: false,
    };
    db.seed("billing_subscriptions", localSub.id, localSub as unknown as Record<string, unknown>);

    // Local Core invoice has drifted totalUsd vs Paddle
    const localInvoice: CommercialInvoice = {
      id: "paddle_txn_drift_1",
      customerId: "ctm_drift_1",
      subscriptionId: "paddle_sub_drift_1",
      billingPeriodStart: "2026-11-01T00:00:00.000Z",
      billingPeriodEnd: "2026-12-01T00:00:00.000Z",
      currency: "USD",
      subtotalUsd: 12.99,
      taxUsd: 0,
      totalUsd: 12.99,
      status: "paid",
      providerInvoiceId: "txn_drift_1",
    };
    db.seed("billing_invoices", localInvoice.id, localInvoice as unknown as Record<string, unknown>);

    // Local Core payment has drifted amountUsd vs Paddle
    const localPayment: CommercialPayment = {
      id: "paddle_txn_drift_1",
      customerId: "ctm_drift_1",
      invoiceId: "paddle_txn_drift_1",
      currency: "USD",
      amountUsd: 12.99,
      status: "succeeded",
      provider: "paddle",
      providerPaymentId: "txn_drift_1",
      createdAt: "2026-11-01T00:00:00.000Z",
    };
    db.seed("billing_payments", localPayment.id, localPayment as unknown as Record<string, unknown>);

    // Local Core entitlement is marked active despite past expiresAt
    const resolvedLearnPlus = SubscriptionService.resolveEntitlements({
      tier: "plus",
      planKey: "learn_plus",
      product: "LEARN",
      subscribedProduct: "LEARN",
    });
    const expiredEnt: CommercialEntitlementSnapshot = {
      id: "paddle_sub_drift_1_LEARN",
      subscriptionId: "paddle_sub_drift_1",
      customerId: "ctm_drift_1",
      userId: "user_drift_1",
      product: "LEARN",
      tier: "plus",
      planKey: "learn_plus",
      capabilities: resolvedLearnPlus.capabilities,
      monthlyAiTurns: resolvedLearnPlus.monthlyAiTurns,
      monthlyVoiceMinutes: resolvedLearnPlus.monthlyVoiceMinutes,
      chirp3HdVoiceMinutes: resolvedLearnPlus.chirp3HdVoiceMinutes,
      offlineModulesAllowed: resolvedLearnPlus.offlineModulesAllowed,
      streamingAudioEnabled: resolvedLearnPlus.streamingAudioEnabled,
      effectiveAt: "2026-11-01T00:00:00.000Z",
      expiresAt: "2026-12-01T00:00:00.000Z",
      source: "paddle_subscription",
      status: "active",
      updatedAt: "2026-11-01T00:00:00.000Z",
    };
    db.seed(
      "billing_entitlements",
      expiredEnt.id!,
      expiredEnt as unknown as Record<string, unknown>,
    );

    const provider = createMockPaddleProvider({
      subscriptions: [
        {
          ...localSub,
          status: "past_due",
          currentPeriodStart: "2026-12-01T00:00:00.000Z",
          currentPeriodEnd: "2027-01-01T00:00:00.000Z",
        },
      ],
      invoices: [
        {
          ...localInvoice,
          subtotalUsd: 14.99,
          totalUsd: 14.99,
        },
      ],
      payments: [
        {
          ...localPayment,
          amountUsd: 14.99,
        },
      ],
    });

    const report = await reconcilePaddleBilling("Bearer superadmin-jwt", {
      databaseOverride: db,
      providerOverride: provider,
      verifyIdTokenOverride: async () => ({ uid: "admin_1", role: "super_admin" }),
      now,
    });

    assert.equal(report.provider, "paddle");
    assert.equal(report.checked, 4);

    const issueCodes = new Set(report.issues.map((i) => `${i.entity}:${i.code}`));
    assert.ok(issueCodes.has("subscription:status_mismatch"));
    assert.ok(issueCodes.has("subscription:period_mismatch"));
    assert.ok(issueCodes.has("invoice:amount_mismatch"));
    assert.ok(issueCodes.has("payment:amount_mismatch"));
    assert.ok(issueCodes.has("entitlement:expired_entitlement"));
  });
});
