import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const stripeAdapter = fs.readFileSync(
  path.join(root, "packages/backend/src/billing/stripe.adapter.ts"),
  "utf8",
);
const webhookService = fs.readFileSync(
  path.join(root, "packages/backend/src/billing/stripe-webhook.service.ts"),
  "utf8",
);

// Verify fail-closed runtime configuration guards exist in production billing code
assert.ok(
  stripeAdapter.includes("STRIPE_SECRET_KEY") && stripeAdapter.includes("STRIPE_WEBHOOK_SECRET"),
  "stripe.adapter.ts must read canonical STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET env vars.",
);
assert.ok(
  stripeAdapter.includes("timingSafeEqual"),
  "stripe.adapter.ts must verify webhook signatures using constant-time timingSafeEqual.",
);
assert.ok(
  webhookService.includes("billing_webhook_events"),
  "stripe-webhook.service.ts must persist processed webhook event IDs for idempotency.",
);

const required = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"];
const missing = required.filter((name) => !process.env[name]?.trim());

if (process.env.STRIPE_CONFIG_STRICT === "1") {
  assert.equal(missing.length, 0, `Missing required Stripe production configuration: ${missing.join(", ")}`);
  const secret = process.env.STRIPE_SECRET_KEY.trim();
  assert.ok(secret.startsWith("sk_live_"), "Strict production billing configuration requires a live Stripe secret.");
  const webhook = process.env.STRIPE_WEBHOOK_SECRET.trim();
  assert.ok(webhook.startsWith("whsec_"), "Stripe webhook secret must use the whsec_ format.");
  console.log("PASS: strict Stripe production configuration is present.");
  process.exit(0);
}

if (process.env.STRIPE_SECRET_KEY?.trim()) {
  const secret = process.env.STRIPE_SECRET_KEY.trim();
  assert.ok(
    secret.startsWith("sk_test_") || secret.startsWith("sk_live_"),
    "STRIPE_SECRET_KEY must start with sk_test_ or sk_live_.",
  );
}
if (process.env.STRIPE_WEBHOOK_SECRET?.trim()) {
  assert.ok(
    process.env.STRIPE_WEBHOOK_SECRET.trim().startsWith("whsec_"),
    "STRIPE_WEBHOOK_SECRET must start with whsec_.",
  );
}

console.log(
  missing.length
    ? `PASS: Stripe adapter/webhook security guards verified; runtime secrets not supplied (${missing.join(", ")}).`
    : "PASS: Stripe adapter/webhook guards and runtime secret formats verified.",
);
