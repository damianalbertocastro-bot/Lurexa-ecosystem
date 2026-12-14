import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  checkDistributedRateLimit,
  createSanitizedErrorResponse,
  rateLimitHeaders,
  resetRateLimitStore,
} from "../../packages/backend/src/core/rate-limit.server";
import {
  parseJsonBodyWithSchema,
  z,
} from "../../packages/backend/src/core/request-validation.server";
import {
  validateProductBridgeDestinationRef,
} from "../../packages/backend/src/product-bridge.server";
import { handleWebVitalsIngestion } from "../../packages/backend/src/core/web-vitals-ingestion.server";
import { buildLurexaSecurityHeaderList } from "../../packages/config/src/security-headers.mjs";

describe("Security headers, Product Bridge, Distributed Rate Limiting & Zod Validation", () => {
  it("enforces Lurexa origin allowlist in Product Bridge destinations", () => {
    assert.equal(validateProductBridgeDestinationRef("https://learn.lurexa.org/dashboard"), "https://learn.lurexa.org/dashboard");
    assert.equal(validateProductBridgeDestinationRef("/practice?mode=voice"), "/practice?mode=voice");
    assert.throws(() => validateProductBridgeDestinationRef("https://evil.example/phish"));
    assert.throws(() => validateProductBridgeDestinationRef("//evil.example/redirect"));
    assert.throws(() => validateProductBridgeDestinationRef("javascript:alert(1)"));
  });

  it("produces hardened HTTP security headers with app-scoped microphone policy", () => {
    const coachHeaders = buildLurexaSecurityHeaderList({ allowMicrophone: true });
    const docsHeaders = buildLurexaSecurityHeaderList({ allowMicrophone: false });

    const findHeader = (list: Array<{ key: string; value: string }>, key: string) =>
      list.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

    assert.match(findHeader(coachHeaders, "Permissions-Policy") ?? "", /microphone=\(self\)/);
    assert.match(findHeader(docsHeaders, "Permissions-Policy") ?? "", /microphone=\(\)/);
    assert.equal(findHeader(docsHeaders, "X-Frame-Options"), "DENY");
    assert.equal(findHeader(docsHeaders, "X-Content-Type-Options"), "nosniff");
    assert.match(findHeader(docsHeaders, "Strict-Transport-Security") ?? "", /max-age=/);
  });

  it("enables Paddle Billing v2 CSP origins when allowPaddle is true without allowing Stripe unless requested", () => {
    const findCsp = (list: Array<{ key: string; value: string }>) =>
      list.find((h) => h.key.toLowerCase() === "content-security-policy")?.value ?? "";

    const paddleCsp = findCsp(buildLurexaSecurityHeaderList({ allowPaddle: true }));
    assert.match(paddleCsp, /https:\/\/cdn\.paddle\.com/);
    assert.match(paddleCsp, /https:\/\/api\.paddle\.com/);
    assert.match(paddleCsp, /https:\/\/buy\.paddle\.com/);
    assert.doesNotMatch(paddleCsp, /stripe\.com/);

    const defaultCsp = findCsp(buildLurexaSecurityHeaderList({}));
    assert.doesNotMatch(defaultCsp, /paddle\.com/);
    assert.doesNotMatch(defaultCsp, /stripe\.com/);

    const stripeAndPaddleCsp = findCsp(
      buildLurexaSecurityHeaderList({ allowPaddle: true, allowStripe: true }),
    );
    assert.match(stripeAndPaddleCsp, /https:\/\/cdn\.paddle\.com/);
    assert.match(stripeAndPaddleCsp, /https:\/\/js\.stripe\.com/);
  });

  it("enforces distributed rate limits across Cloudflare binding, KV, and memory fallback", async () => {
    resetRateLimitStore();

    const cfAllowed = await checkDistributedRateLimit(
      { namespace: "unit-cf", limit: 5, windowMs: 60_000 },
      "actor:u1",
      { cloudflareLimiter: { limit: async () => ({ success: true }) } },
    );
    assert.equal(cfAllowed.allowed, true);
    assert.equal(cfAllowed.backend, "cloudflare_binding");

    const kvStore = new Map<string, string>();
    const kv = {
      get: async (k: string) => kvStore.get(k) ?? null,
      put: async (k: string, v: string) => {
        kvStore.set(k, v);
      },
    };
    const kv1 = await checkDistributedRateLimit({ namespace: "unit-kv", limit: 1, windowMs: 60_000 }, "ip:9.9.9.9", { cloudflareKv: kv });
    const kv2 = await checkDistributedRateLimit({ namespace: "unit-kv", limit: 1, windowMs: 60_000 }, "ip:9.9.9.9", { cloudflareKv: kv });
    assert.equal(kv1.allowed, true);
    assert.equal(kv1.backend, "cloudflare_kv");
    assert.equal(kv2.allowed, false);
    assert.ok(rateLimitHeaders(kv2)["Retry-After"]);

    const mem1 = await checkDistributedRateLimit({ namespace: "unit-mem", limit: 1, windowMs: 60_000 }, "ip:1.1.1.1");
    const mem2 = await checkDistributedRateLimit({ namespace: "unit-mem", limit: 1, windowMs: 60_000 }, "ip:1.1.1.1");
    assert.equal(mem1.allowed, true);
    assert.equal(mem1.backend, "memory");
    assert.equal(mem2.allowed, false);
  });

  it("validates JSON bodies with Zod, enforces maxBytes, and sanitizes 500 errors", async () => {
    const schema = z.object({ name: z.string().min(2), score: z.number().int().min(0).max(100) });

    const okRes = await parseJsonBodyWithSchema(
      new Request("https://lurexa.org/api", { method: "POST", body: JSON.stringify({ name: "Ana", score: 95 }) }),
      schema,
    );
    assert.equal(okRes.ok, true);

    const badSchema = await parseJsonBodyWithSchema(
      new Request("https://lurexa.org/api", { method: "POST", body: JSON.stringify({ name: "A", score: 150 }) }),
      schema,
    );
    assert.equal(badSchema.ok, false);
    if (!badSchema.ok) assert.equal(badSchema.response.status, 400);

    const badJson = await parseJsonBodyWithSchema(
      new Request("https://lurexa.org/api", { method: "POST", body: "{broken" }),
      schema,
    );
    assert.equal(badJson.ok, false);
    if (!badJson.ok) assert.equal(badJson.response.status, 400);

    const tooLarge = await parseJsonBodyWithSchema(
      new Request("https://lurexa.org/api", { method: "POST", body: JSON.stringify({ name: "x".repeat(4000), score: 10 }) }),
      schema,
      { maxBytes: 1_024 },
    );
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.response.status, 413);

    const sanitized500 = createSanitizedErrorResponse(new Error("Firestore internal token xyz"), {
      status: 500,
      fallbackMessage: "Safe error message.",
      requestId: "req_123",
    });
    assert.equal(sanitized500.status, 500);
    const body = (await sanitized500.json()) as { error: string; requestId: string };
    assert.equal(body.error, "Safe error message.");
    assert.equal(body.requestId, "req_123");
  });

  it("auto-discovers Cloudflare Workers RATE_LIMITER from global __cloudflare-context__ symbol", async () => {
    const cfSymbol = Symbol.for("__cloudflare-context__");
    const seenKeys: string[] = [];
    (globalThis as Record<symbol, unknown>)[cfSymbol] = {
      env: {
        RATE_LIMITER: {
          limit: async ({ key }: { key: string }) => {
            seenKeys.push(key);
            return { success: true };
          },
        },
      },
    };
    try {
      const decision = await checkDistributedRateLimit(
        { namespace: "cf-auto", limit: 60, windowMs: 60_000 },
        "ip:203.0.113.10",
      );
      assert.equal(decision.allowed, true);
      assert.equal(decision.backend, "cloudflare_binding");
      assert.deepEqual(seenKeys, ["cf-auto:ip:203.0.113.10"]);

      // Regression guard: stricter route policy (e.g. 2 req / 15m) must NOT be loosened by shared 60/60s binding
      resetRateLimitStore();
      const strictConfig = { namespace: "cf-strict-guest", limit: 2, windowMs: 15 * 60_000 };
      const r1 = await checkDistributedRateLimit(strictConfig, "ip:203.0.113.11");
      const r2 = await checkDistributedRateLimit(strictConfig, "ip:203.0.113.11");
      const r3 = await checkDistributedRateLimit(strictConfig, "ip:203.0.113.11");
      assert.equal(r1.allowed, true);
      assert.equal(r2.allowed, true);
      assert.equal(r3.allowed, false);
      assert.equal(r3.backend, "memory");
    } finally {
      delete (globalThis as Record<symbol, unknown>)[cfSymbol];
    }
  });

  it("validates, rate-limits, and accepts Core Web Vitals RUM beacons cleanly", async () => {
    resetRateLimitStore();

    const okReq = new Request("https://learn.lurexa.org/api/telemetry/web-vitals", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "198.51.100.7" },
      body: JSON.stringify({
        name: "LCP",
        value: 1420.5,
        rating: "good",
        surface: "learn-web",
        path: "/dashboard?token=secret-should-strip",
      }),
    });
    const okRes = await handleWebVitalsIngestion(okReq, "learn-web");
    assert.equal(okRes.status, 202);

    const invalidReq = new Request("https://learn.lurexa.org/api/telemetry/web-vitals", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "198.51.100.7" },
      body: JSON.stringify({ name: "INVALID_METRIC", value: -5, rating: "good", surface: "learn-web", path: "/" }),
    });
    const invalidRes = await handleWebVitalsIngestion(invalidReq, "learn-web");
    assert.equal(invalidRes.status, 400);
  });
});
