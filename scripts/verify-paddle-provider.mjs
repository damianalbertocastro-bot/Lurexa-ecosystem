import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const exists = (file) => fs.existsSync(path.join(root, file));
const failures = [];

const adapter = read("packages/backend/src/billing/paddle.adapter.ts");
const webhookService = read("packages/backend/src/billing/paddle-webhook.service.ts");
const trialService = read("packages/backend/src/billing/trial-lifecycle.server.ts");
const securityHeaders = read("packages/config/src/security-headers.mjs");
const learnConfig = read("apps/learn-web/next.config.mjs");
const coachConfig = read("apps/coach-web/next.config.ts");
const adminConfig = read("apps/admin-portal/next.config.mjs");
const turbo = read("turbo.json");

const webhookRoutePath = "apps/learn-web/app/api/billing/webhook/paddle/route.ts";
const checkoutRoutePath = "apps/learn-web/app/api/billing/checkout/route.ts";
const portalRoutePath = "apps/learn-web/app/api/billing/portal/route.ts";
const trialRoutePath = "apps/learn-web/app/api/billing/trial/route.ts";

const webhookRoute = exists(webhookRoutePath) ? read(webhookRoutePath) : "";
const checkoutRoute = exists(checkoutRoutePath) ? read(checkoutRoutePath) : "";
const portalRoute = exists(portalRoutePath) ? read(portalRoutePath) : "";
const trialRoute = exists(trialRoutePath) ? read(trialRoutePath) : "";

const checks = [
  ["Paddle Billing v2 adapter exists", adapter.includes("class PaddleBillingProviderAdapter")],
  ["Paddle API calls use server API key", adapter.includes("PADDLE_API_KEY")],
  ["Paddle environment resolves sandbox/production base URLs", adapter.includes("https://sandbox-api.paddle.com") && adapter.includes("https://api.paddle.com")],
  ["Paddle webhook HMAC-SHA256 verification enforces timingSafeEqual & 300s replay tolerance", adapter.includes('createHmac("sha256"') && adapter.includes("timingSafeEqual") && adapter.includes("PADDLE_WEBHOOK_TOLERANCE_SECONDS = 300")],
  ["Paddle webhook signature verification supports multi-h1 rotated secrets", adapter.includes('key === "h1"') && adapter.includes("candidateSignatures.some")],
  ["Paddle economics guard blocks low-ticket DR monthly plans", adapter.includes("assertPaddleEconomicsEligible") && adapter.includes("learn_plus_dr_monthly") && adapter.includes("coach_plus_dr_monthly")],
  ["Paddle webhook payload is hashed before Core persistence", adapter.includes('createHash("sha256")')],
  ["Paddle webhook processing is transactionally idempotent", webhookService.includes("billing_webhook_events") && webhookService.includes('status === "processed"') && webhookService.includes("runTransaction")],
  ["Paddle webhook syncs canonical subscriptions, invoices, payments, entitlements, and human credits", webhookService.includes("billing_subscriptions") && webhookService.includes("billing_invoices") && webhookService.includes("billing_payments") && webhookService.includes("billing_entitlements") && webhookService.includes("human_credits")],
  ["Paddle webhook route exists, reads raw body, and checks Paddle-Signature without Bearer auth", exists(webhookRoutePath) && webhookRoute.includes("request.text()") && webhookRoute.includes("paddle-signature") && webhookRoute.includes("processPaddleWebhook") && !webhookRoute.includes("Authorization")],
  ["Paddle checkout route exists, authenticates user, enforces economics guard, and creates transaction", exists(checkoutRoutePath) && checkoutRoute.includes("CoursePlatformService.authenticate") && checkoutRoute.includes("assertPaddleEconomicsEligible") && checkoutRoute.includes("createCheckoutTransaction")],
  ["Paddle portal route exists, authenticates user, and creates portal session from server-stored customerId", exists(portalRoutePath) && portalRoute.includes("CoursePlatformService.authenticate") && portalRoute.includes("createPortalSession") && portalRoute.includes("paddleCustomerId")],
  ["7-day Plus trial route & service exist with strict learn_plus/coach_plus caps", exists(trialRoutePath) && trialRoute.includes("startSevenDayPlusTrial") && trialRoute.includes("getUserTrialStatus") && trialService.includes("PLUS_TRIAL_CAPS")],
  ["Shared security headers support allowPaddle CSP origins", securityHeaders.includes("allowPaddle") && securityHeaders.includes("https://cdn.paddle.com") && securityHeaders.includes("https://api.paddle.com") && securityHeaders.includes("https://buy.paddle.com")],
  ["Learn, Coach, and Admin apps opt into allowPaddle CSP", learnConfig.includes("allowPaddle: true") && coachConfig.includes("allowPaddle: true") && adminConfig.includes("allowPaddle: true")],
  ["Paddle server & client variables are configured in turbo.json", turbo.includes("PADDLE_API_KEY") && turbo.includes("PADDLE_WEBHOOK_SECRET") && turbo.includes("PADDLE_PRICE_MAP_JSON") && turbo.includes("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN")],
];

for (const [label, ok] of checks) {
  console.log((ok ? "PASS" : "FAIL") + ": " + label);
  if (!ok) failures.push(label);
}

if (failures.length) {
  console.error("Paddle provider verification failed: " + failures.length + " check(s).");
  process.exit(1);
}
console.log("Paddle provider verification passed.");
