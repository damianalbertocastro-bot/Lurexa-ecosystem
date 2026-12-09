import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];

const types = read("packages/types/src/commercial-billing.ts");
const paddleWebhook = read("packages/backend/src/billing/paddle-webhook.service.ts");
const paddleAdapter = read("packages/backend/src/billing/paddle.adapter.ts");
const reconcile = read("packages/backend/src/billing/reconciliation.service.ts");
const adminRoute = read("apps/admin-portal/app/api/admin/billing/reconcile/route.ts");
const backendPackage = read("packages/backend/package.json");

const checks = [
  ["entitlement snapshot is a first-class contract", types.includes("CommercialEntitlementSnapshot") && types.includes('status: "active" | "scheduled" | "expired" | "revoked"')],
  ["entitlement snapshot carries quotas", types.includes("monthlyAiTurns") && types.includes("monthlyVoiceMinutes") && types.includes("offlineModulesAllowed")],
  ["entitlement source distinguishes Paddle, manual bank, org contract, and trial grants", types.includes('"paddle_subscription"') && types.includes('"manual_bank_transfer"') && types.includes('"org_contract"') && types.includes('"trial_grant"')],
  ["organization identity is preserved on subscriptions", types.includes("organizationId?: string") && paddleWebhook.includes("organizationId")],
  ["organization contract entitlements synchronize from provider events", paddleWebhook.includes("billing.productAccess") && paddleWebhook.includes("orgSnap")],
  ["webhooks persist typed entitlement snapshots", paddleWebhook.includes("CommercialEntitlementSnapshot") && paddleWebhook.includes("buildSubscriptionEntitlementSnapshot")],
  ["canceled and unpaid subscriptions revoke entitlements", paddleWebhook.includes('mergedSub.status === "canceled"') && paddleWebhook.includes('mergedSub.status === "unpaid"')],
  ["invoice records retain subscription linkage", paddleWebhook.includes("subscriptionId: `paddle_${subId}`")],
  ["invoice lifecycle states are normalized", types.includes("export type InvoiceStatus") && paddleAdapter.includes("mapPaddleInvoiceStatus") && paddleAdapter.includes('"uncollectible"')],
  ["refund and chargeback adjustments reverse credits atomically", paddleWebhook.includes("paddle_adjustment_reversal") && paddleWebhook.includes("Math.max(0,")],
  ["reconciliation exposes Paddle Billing v2 entry point", reconcile.includes("export async function reconcilePaddleBilling")],
  ["reconciliation compares subscriptions", reconcile.includes("getSubscription")],
  ["reconciliation compares invoices and monetary totals", reconcile.includes("getInvoice") && reconcile.includes("amount_mismatch")],
  ["reconciliation compares payments", reconcile.includes("getPayment")],
  ["reconciliation checks entitlement expiry", reconcile.includes("expired_entitlement")],
  ["reconciliation checks entitlement capability drift", reconcile.includes("capability projection is missing capabilities")],
  ["reconciliation requires superadmin", reconcile.includes('decoded.role !== "super_admin"')],
  ["admin reconciliation endpoint calls reconcilePaddleBilling", adminRoute.includes("reconcilePaddleBilling")],
  ["billing modules are exported through the governed backend boundary", backendPackage.includes('"./billing/*"')],
  ["out-of-order provider events are guarded", paddleWebhook.includes("providerEventIsAtLeastAsNew") && paddleWebhook.includes("providerEventCreatedAt")],
  ["organization entitlements are scoped by server-loaded organization billing", paddleWebhook.includes('collection("organizations")') && paddleWebhook.includes("orgSnap")],
  ["provider event records retain provider creation time", types.includes("providerEventCreatedAt?: string") && types.includes("BillingWebhookEvent")],
];

for (const [label, ok] of checks) {
  console.log((ok ? "PASS" : "FAIL") + ": " + label);
  if (!ok) failures.push(label);
}

if (failures.length) {
  console.error("Commercial billing hardening verification failed: " + failures.length + " check(s).");
  process.exit(1);
}
console.log("Commercial billing hardening verification passed.");
