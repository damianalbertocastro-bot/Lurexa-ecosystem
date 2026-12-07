import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { StripeBillingProviderAdapter } from "../../packages/backend/src/billing/stripe.adapter";
import {
  DEFAULT_TIER_QUOTAS,
  LUREXA_PRICING_PLANS,
  SUBSCRIPTION_PRICING_PLANS,
} from "../../packages/types/src/subscription";

function signStripePayload(payload: string, secret: string, timestampSec: number): string {
  const sig = createHmac("sha256", secret).update(`${timestampSec}.${payload}`).digest("hex");
  return `t=${timestampSec},v1=${sig}`;
}

describe("Stripe Webhook Verification & Commercial Pricing/Quota Domain", () => {
  const adapter = new StripeBillingProviderAdapter();
  const samplePayload = JSON.stringify({
    id: "evt_unit_test_001",
    type: "customer.subscription.updated",
    data: { object: { id: "sub_unit_001", status: "active" } },
  });

  it("verifies valid Stripe HMAC-SHA256 webhook signatures including rotated v1 keys", async () => {
    const prevSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const secret = "whsec_unit_test_secret_abc123";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const validHeader = signStripePayload(samplePayload, secret, nowSec);
      const result = await adapter.verifyWebhook(samplePayload, validHeader);
      assert.equal(result.eventId, "evt_unit_test_001");
      assert.equal(result.eventType, "customer.subscription.updated");
      assert.equal(result.payloadHash.length, 64);

      // Multiple v1 signatures (Stripe secret rotation)
      const realSig = createHmac("sha256", secret).update(`${nowSec}.${samplePayload}`).digest("hex");
      const rotatedHeader = `t=${nowSec},v1=${"0".repeat(64)},v1=${realSig}`;
      const rotatedResult = await adapter.verifyWebhook(samplePayload, rotatedHeader);
      assert.equal(rotatedResult.eventId, "evt_unit_test_001");

      const normalized = adapter.normalizeWebhookEvent({
        eventId: result.eventId,
        eventType: result.eventType,
        payloadHash: result.payloadHash,
        receivedAt: "2026-12-05T00:00:00.000Z",
      });
      assert.equal(normalized.id, "stripe_evt_unit_test_001");
      assert.equal(normalized.provider, "stripe");
      assert.equal(normalized.status, "received");
    } finally {
      if (prevSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("rejects tampered payloads, expired timestamps (>300s), wrong secrets, and malformed headers", async () => {
    const prevSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const secret = "whsec_unit_test_secret_xyz789";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const validHeader = signStripePayload(samplePayload, secret, nowSec);

      // Tampered payload
      await assert.rejects(
        () => adapter.verifyWebhook(samplePayload.replace("active", "canceled"), validHeader),
        /Invalid Stripe webhook signature/,
      );

      // Replay attack (> 300s old)
      const staleHeader = signStripePayload(samplePayload, secret, nowSec - 600);
      await assert.rejects(
        () => adapter.verifyWebhook(samplePayload, staleHeader),
        /outside the allowed tolerance/,
      );

      // Wrong secret
      const wrongSecretHeader = signStripePayload(samplePayload, "whsec_wrong_key", nowSec);
      await assert.rejects(
        () => adapter.verifyWebhook(samplePayload, wrongSecretHeader),
        /Invalid Stripe webhook signature/,
      );

      // Malformed header
      await assert.rejects(
        () => adapter.verifyWebhook(samplePayload, "invalid-header"),
        /Invalid Stripe webhook signature/,
      );
    } finally {
      if (prevSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("enforces monotonic tier pricing and quotas with canonical/legacy key parity", () => {
    assert.equal(LUREXA_PRICING_PLANS.basic.priceMonthly, 0);
    assert.ok(LUREXA_PRICING_PLANS.plus.priceMonthly > LUREXA_PRICING_PLANS.basic.priceMonthly);
    assert.ok(LUREXA_PRICING_PLANS.ultra.priceMonthly > LUREXA_PRICING_PLANS.plus.priceMonthly);

    assert.ok(DEFAULT_TIER_QUOTAS.basic.monthlyAiTurns < DEFAULT_TIER_QUOTAS.plus.monthlyAiTurns);
    assert.ok(DEFAULT_TIER_QUOTAS.plus.monthlyAiTurns < DEFAULT_TIER_QUOTAS.ultra.monthlyAiTurns);
    assert.ok(DEFAULT_TIER_QUOTAS.basic.monthlyVoiceMinutes < DEFAULT_TIER_QUOTAS.plus.monthlyVoiceMinutes);
    assert.ok(DEFAULT_TIER_QUOTAS.plus.monthlyVoiceMinutes < DEFAULT_TIER_QUOTAS.ultra.monthlyVoiceMinutes);

    // Legacy uppercase keys mirror canonical lowercase values
    assert.equal(DEFAULT_TIER_QUOTAS.BASIC.monthlyAiTurns, DEFAULT_TIER_QUOTAS.basic.monthlyAiTurns);
    assert.equal(DEFAULT_TIER_QUOTAS.PLUS.monthlyVoiceMinutes, DEFAULT_TIER_QUOTAS.plus.monthlyVoiceMinutes);
    assert.equal(DEFAULT_TIER_QUOTAS.ULTRA.streamingAudioEnabled, true);
    assert.equal(SUBSCRIPTION_PRICING_PLANS.PLUS.monthlyPriceUsd, LUREXA_PRICING_PLANS.plus.priceMonthly);
    assert.equal(SUBSCRIPTION_PRICING_PLANS.ULTRA.monthlyPriceUsd, LUREXA_PRICING_PLANS.ultra.priceMonthly);
  });
});
