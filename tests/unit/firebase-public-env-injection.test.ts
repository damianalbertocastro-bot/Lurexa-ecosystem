import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  loadWranglerPublicEnv,
  parseWranglerPublicVars,
} from "../../packages/config/src/wrangler-public-env.mjs";

const ROOT = process.cwd();

const ALL_WEB_APPS = [
  "apps/web",
  "apps/learn-web",
  "apps/coach-web",
  "apps/teach-web",
  "apps/admin-portal",
  "apps/docs",
  "apps/insight-web",
  "apps/studio-web",
];

const PREVIEW_WEB_APPS = [
  { dir: "apps/learn-web", previewUrlKey: "NEXT_PUBLIC_LUREXA_LEARN_URL", expectedHost: "lurexa-learn-preview.damianalbertocastro.workers.dev" },
  { dir: "apps/coach-web", previewUrlKey: "NEXT_PUBLIC_LUREXA_COACH_URL", expectedHost: "lurexa-coach-preview.damianalbertocastro.workers.dev" },
  { dir: "apps/teach-web", previewUrlKey: "NEXT_PUBLIC_LUREXA_TEACH_URL", expectedHost: "lurexa-teach-preview.damianalbertocastro.workers.dev" },
];

const REQUIRED_FIREBASE_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];

const NON_PUBLIC_KEYS = [
  "ENVIRONMENT",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_STORAGE_BUCKET",
  "LUREXA_ENABLE_R2_CACHE",
  "GOOGLE_CALENDAR_SERVICE_ACCOUNT_EMAIL",
  "NEXT_INC_CACHE_R2_PREFIX",
];

describe("wrangler-public-env build-time injection", () => {
  it("loads all 6 real non-demo NEXT_PUBLIC_FIREBASE_* vars for all 8 apps without leaking server vars", () => {
    for (const appDir of ALL_WEB_APPS) {
      const env = loadWranglerPublicEnv({
        appDir: path.join(ROOT, appDir),
        envName: "production",
        baseEnv: {},
      });

      for (const key of REQUIRED_FIREBASE_KEYS) {
        assert.equal(typeof env[key], "string", `${appDir}: missing ${key}`);
        assert.ok(env[key].length > 0, `${appDir}: empty ${key}`);
      }

      assert.ok(
        env.NEXT_PUBLIC_FIREBASE_API_KEY.startsWith("AIza"),
        `${appDir}: NEXT_PUBLIC_FIREBASE_API_KEY must start with AIza`,
      );
      assert.equal(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "lurexa-app", `${appDir}: projectId mismatch`);
      assert.equal(
        env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        "lurexa-app.firebaseapp.com",
        `${appDir}: authDomain mismatch`,
      );
      assert.ok(!JSON.stringify(env).includes("demo-api-key"), `${appDir}: must not include demo-api-key`);
      assert.ok(!JSON.stringify(env).includes("demo.firebaseapp.com"), `${appDir}: must not include demo.firebaseapp.com`);
      assert.ok(!JSON.stringify(env).includes("demo-project"), `${appDir}: must not include demo-project`);

      for (const serverKey of NON_PUBLIC_KEYS) {
        assert.equal(
          serverKey in env,
          false,
          `${appDir}: non-public key ${serverKey} must not be emitted`,
        );
      }

      for (const key of Object.keys(env)) {
        assert.ok(key.startsWith("NEXT_PUBLIC_"), `${appDir}: unexpected non-NEXT_PUBLIC_ key ${key}`);
      }
    }
  });

  it("handles CRLF line endings cleanly (apps/web/wrangler.toml) and ignores [[routes]] array tables", () => {
    const crlfSample = [
      'name = "crlf-test"',
      "",
      "[vars]",
      'NEXT_PUBLIC_FIREBASE_API_KEY = "AIzaSyTestKey123456" # inline comment',
      'NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL = \'https://lurexa.org\'',
      'ENVIRONMENT = "production"',
      "",
      "[[routes]]",
      'NEXT_PUBLIC_SHOULD_NOT_PARSE = "bad"',
      'pattern = "lurexa.org"',
      "",
    ].join("\r\n");

    const parsed = parseWranglerPublicVars(crlfSample, "production");
    assert.equal(parsed.NEXT_PUBLIC_FIREBASE_API_KEY, "AIzaSyTestKey123456");
    assert.equal(parsed.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL, "https://lurexa.org");
    assert.equal("ENVIRONMENT" in parsed, false);
    assert.equal("NEXT_PUBLIC_SHOULD_NOT_PARSE" in parsed, false);
  });

  it("applies [env.preview.vars] overlay via envName and CLOUDFLARE_ENV while preserving Firebase config", () => {
    for (const app of PREVIEW_WEB_APPS) {
      const viaEnvName = loadWranglerPublicEnv({
        appDir: path.join(ROOT, app.dir),
        envName: "preview",
        baseEnv: {},
      });
      const viaCloudflareEnv = loadWranglerPublicEnv({
        appDir: path.join(ROOT, app.dir),
        baseEnv: { CLOUDFLARE_ENV: "preview" },
      });

      for (const result of [viaEnvName, viaCloudflareEnv]) {
        assert.equal(result.NEXT_PUBLIC_APP_ENV, "preview", `${app.dir}: expected preview NEXT_PUBLIC_APP_ENV`);
        assert.ok(
          result[app.previewUrlKey]?.includes(app.expectedHost),
          `${app.dir}: expected ${app.previewUrlKey} to include ${app.expectedHost}`,
        );
        assert.ok(
          result.NEXT_PUBLIC_FIREBASE_API_KEY?.startsWith("AIza"),
          `${app.dir}: preview must preserve real Firebase API key`,
        );
      }
    }
  });

  it("gives explicit non-empty baseEnv overrides precedence over wrangler.toml", () => {
    const overridden = loadWranglerPublicEnv({
      appDir: path.join(ROOT, "apps/learn-web"),
      baseEnv: {
        NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
        NEXT_PUBLIC_FIREBASE_API_KEY: "custom-override",
        NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "   ",
      },
    });

    assert.equal(overridden.NEXT_PUBLIC_USE_FIREBASE_EMULATOR, "true");
    assert.equal(overridden.NEXT_PUBLIC_FIREBASE_API_KEY, "custom-override");
    assert.equal(overridden.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, "lurexa-app.firebaseapp.com");
  });

  it("refuses to emit forbidden secret keys even when prefixed with NEXT_PUBLIC_", () => {
    const hostileToml = [
      "[vars]",
      'NEXT_PUBLIC_GEMINI_API_KEY = "should-block"',
      'NEXT_PUBLIC_STRIPE_SECRET_KEY = "should-block"',
      'NEXT_PUBLIC_FIREBASE_SERVICE_ACCOUNT_JSON = "should-block"',
      'NEXT_PUBLIC_OPENROUTER_API_KEY = "should-block"',
      'NEXT_PUBLIC_PADDLE_WEBHOOK_SECRET = "should-block"',
      'NEXT_PUBLIC_FIREBASE_PROJECT_ID = "lurexa-app"',
    ].join("\n");

    const parsed = parseWranglerPublicVars(hostileToml);
    assert.deepEqual(parsed, { NEXT_PUBLIC_FIREBASE_PROJECT_ID: "lurexa-app" });
  });

  it("is imported and invoked in every app's next.config.{ts,mjs,js}", () => {
    for (const appDir of ALL_WEB_APPS) {
      const configPath = ["next.config.ts", "next.config.mjs", "next.config.js"]
        .map((file) => path.join(ROOT, appDir, file))
        .find((candidate) => fs.existsSync(candidate));

      assert.ok(configPath, `${appDir}: missing next.config file`);
      const content = fs.readFileSync(configPath, "utf8");
      assert.ok(
        content.includes("@lurexa/config/wrangler-public-env"),
        `${configPath}: must import @lurexa/config/wrangler-public-env`,
      );
      assert.ok(
        content.includes("loadWranglerPublicEnv("),
        `${configPath}: must invoke loadWranglerPublicEnv()`,
      );
    }
  });

  it("omits CLOUDFLARE_ENV for production deploys in scripts/deploy-cloudflare.mjs", () => {
    const deployScript = fs.readFileSync(path.join(ROOT, "scripts/deploy-cloudflare.mjs"), "utf8");
    assert.ok(
      !deployScript.includes("CLOUDFLARE_ENV: targetEnv"),
      "deploy-cloudflare.mjs must not set CLOUDFLARE_ENV: targetEnv because Wrangler rejects --env=production",
    );
    assert.ok(
      !/CLOUDFLARE_ENV\s*[:=]\s*["']production["']/.test(deployScript),
      'deploy-cloudflare.mjs must not set CLOUDFLARE_ENV to "production"',
    );
    assert.ok(
      deployScript.includes("delete buildEnv.CLOUDFLARE_ENV"),
      "deploy-cloudflare.mjs must delete CLOUDFLARE_ENV for production builds",
    );
  });
});
