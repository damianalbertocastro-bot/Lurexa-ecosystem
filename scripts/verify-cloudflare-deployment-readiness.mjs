import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];
const passes = [];

const pass = (msg) => passes.push(msg);
const fail = (msg) => failures.push(msg);

const SURFACES = [
  { dir: "apps/web", workerName: "lurexa-web", domain: "lurexa.org" },
  { dir: "apps/learn-web", workerName: "lurexa-learn", domain: "learn.lurexa.org", previewWorkerName: "lurexa-learn-preview" },
  { dir: "apps/coach-web", workerName: "lurexa-coach", domain: "coach.lurexa.org", previewWorkerName: "lurexa-coach-preview" },
  { dir: "apps/teach-web", workerName: "lurexa-teach", domain: "teach.lurexa.org", previewWorkerName: "lurexa-teach-preview" },
  { dir: "apps/admin-portal", workerName: "lurexa-admin", domain: "admin.lurexa.org" },
  { dir: "apps/docs", workerName: "lurexa-docs", domain: "docs.lurexa.org" },
  { dir: "apps/insight-web", workerName: "lurexa-insight", domain: "insight.lurexa.org" },
  { dir: "apps/studio-web", workerName: "lurexa-studio", domain: "studio.lurexa.org" },
];

const FORBIDDEN_SECRETS_IN_VARS = [
  "FIREBASE_SERVICE_ACCOUNT_JSON",
  "GEMINI_API_KEY",
  "OPENROUTER_API_KEY",
  "ELEVENLABS_API_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "SESSION_SECRET",
  "PRIVATE_KEY",
  "CLIENT_SECRET",
];

for (const surface of SURFACES) {
  const wranglerPath = path.join(root, surface.dir, "wrangler.toml");
  if (!fs.existsSync(wranglerPath)) {
    fail(`${surface.dir} is missing wrangler.toml`);
    continue;
  }

  const content = fs.readFileSync(wranglerPath, "utf8");

  // 1. Worker Name Check
  const nameMatch = content.match(/name\s*=\s*["']([^"']+)["']/);
  if (!nameMatch || nameMatch[1] !== surface.workerName) {
    fail(`${surface.dir}/wrangler.toml name should be '${surface.workerName}', found '${nameMatch?.[1]}'`);
  } else {
    pass(`${surface.workerName}: worker name correctly declared`);
  }

  // 2. Compatibility flags check
  const REQUIRED_FLAGS = ["nodejs_compat", "enable_weak_ref", "allow_eval_during_startup"];
  for (const flag of REQUIRED_FLAGS) {
    if (!content.includes(`"${flag}"`) && !content.includes(`'${flag}'`)) {
      fail(`${surface.dir}/wrangler.toml must declare compatibility_flags with '${flag}'`);
    }
  }
  pass(`${surface.workerName}: compatibility_flags includes all required runtime flags`);

  // 3. Ensure wrangler.toml does NOT re-run opennextjs-cloudflare build during deploy
  if (content.includes("[build]") && content.includes("opennextjs-cloudflare build")) {
    fail(`${surface.dir}/wrangler.toml must not declare [build] running "opennextjs-cloudflare build" because wrangler deploy executes it after opennextjs-cloudflare deploy populates the static-assets/R2 cache, wiping cdn-cgi/_next_cache and mismatching OPEN_NEXT_BUILD_ID`);
  } else {
    pass(`${surface.workerName}: wrangler.toml avoids duplicate post-populate OpenNext build`);
  }

  // 4. Asset binding
  if (!content.includes(".open-next/assets") || !content.includes('binding = "ASSETS"')) {
    fail(`${surface.dir}/wrangler.toml is missing valid [assets] binding to .open-next/assets`);
  } else {
    pass(`${surface.workerName}: assets binding properly configured`);
  }

  // 5. Custom domain route
  if (!content.includes(surface.domain)) {
    fail(`${surface.dir}/wrangler.toml route pattern missing canonical domain '${surface.domain}'`);
  } else {
    pass(`${surface.workerName}: custom domain '${surface.domain}' configured`);
  }

  // 6. No raw secrets in [vars] or NEXT_PUBLIC_* variables
  for (const forbidden of FORBIDDEN_SECRETS_IN_VARS) {
    if (content.includes(`${forbidden} =`) || content.includes(`${forbidden}=`)) {
      fail(`${surface.dir}/wrangler.toml contains forbidden private secret '${forbidden}' in [vars]`);
    }
    if (new RegExp(`NEXT_PUBLIC_[A-Z0-9_]*${forbidden}\\s*=`).test(content)) {
      fail(`${surface.dir}/wrangler.toml exposes forbidden private secret '${forbidden}' via NEXT_PUBLIC_* variable`);
    }
  }

  // 7. Retired Vercel config guard & Cloudflare _headers asset check
  if (fs.existsSync(path.join(root, surface.dir, "vercel.json"))) {
    fail(`${surface.dir}/vercel.json must remain retired now that Cloudflare Workers is the canonical hosting target`);
  } else {
    pass(`${surface.workerName}: retired vercel.json remains absent`);
  }

  if (!fs.existsSync(path.join(root, surface.dir, "public/_headers"))) {
    fail(`${surface.dir}/public/_headers is missing edge security/cache headers`);
  } else {
    pass(`${surface.workerName}: public/_headers verified`);
  }

  // 7a. Verify wrangler.toml declares real non-demo Firebase client keys & next.config loads them
  const REQUIRED_FIREBASE_PUBLIC_KEYS = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
  ];
  const DEMO_FIREBASE_MARKERS = ["demo-api-key", "demo.firebaseapp.com", "demo-project"];
  const missingFirebaseKeys = REQUIRED_FIREBASE_PUBLIC_KEYS.filter(
    (key) => !new RegExp(`^\\s*${key}\\s*=\\s*["'][^"']+["']`, "m").test(content)
  );
  const foundDemoMarkers = DEMO_FIREBASE_MARKERS.filter((marker) => content.includes(marker));
  if (missingFirebaseKeys.length > 0) {
    fail(`${surface.dir}/wrangler.toml missing Firebase client keys: ${missingFirebaseKeys.join(", ")}`);
  } else if (foundDemoMarkers.length > 0) {
    fail(`${surface.dir}/wrangler.toml contains forbidden demo Firebase placeholders: ${foundDemoMarkers.join(", ")}`);
  } else {
    pass(`${surface.workerName}: wrangler.toml declares all 6 non-demo NEXT_PUBLIC_FIREBASE_* keys`);
  }

  const nextConfigCandidate = ["next.config.ts", "next.config.mjs", "next.config.js"]
    .map((file) => path.join(root, surface.dir, file))
    .find((filePath) => fs.existsSync(filePath));
  if (!nextConfigCandidate) {
    fail(`${surface.dir} is missing next.config.{ts,mjs,js}`);
  } else {
    const nextConfigContent = fs.readFileSync(nextConfigCandidate, "utf8");
    const loadsPublicEnv =
      nextConfigContent.includes("@lurexa/config/wrangler-public-env") &&
      nextConfigContent.includes("loadWranglerPublicEnv(");
    if (!loadsPublicEnv) {
      fail(`${surface.dir}/${path.basename(nextConfigCandidate)} must import and call loadWranglerPublicEnv() from @lurexa/config/wrangler-public-env`);
    } else {
      pass(`${surface.workerName}: ${path.basename(nextConfigCandidate)} loads wrangler.toml public env at build time`);
    }
  }

  // 7b. Native Cloudflare Rate Limiter & R2 Incremental Cache bindings
  if (!content.includes("[[ratelimits]]") || !content.includes('name = "RATE_LIMITER"')) {
    fail(`${surface.dir}/wrangler.toml is missing native [[ratelimits]] RATE_LIMITER binding`);
  } else {
    pass(`${surface.workerName}: native Cloudflare RATE_LIMITER binding verified`);
  }

  const isStaticSurface = surface.dir === "apps/web" || surface.dir === "apps/docs";
  if (!isStaticSurface) {
    if (!content.includes("[[r2_buckets]]") || !content.includes('binding = "NEXT_INC_CACHE_R2_BUCKET"')) {
      fail(`${surface.dir}/wrangler.toml is missing NEXT_INC_CACHE_R2_BUCKET R2 cache binding`);
    } else {
      pass(`${surface.workerName}: R2 incremental cache binding verified`);
    }
  }

  // 8. Scripts in package.json
  const pkgPath = path.join(root, surface.dir, "package.json");
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const buildScript = pkg.scripts?.build ?? "";
    const buildWorkerScript = pkg.scripts?.["build:worker"] ?? "";
    const deployWorkerScript = pkg.scripts?.["deploy:worker"] ?? "";
    if (
      !buildScript.includes("opennextjs-cloudflare build") ||
      !buildWorkerScript.includes("opennextjs-cloudflare build") ||
      !deployWorkerScript
    ) {
      fail(`${surface.dir}/package.json must define build and build:worker invoking 'opennextjs-cloudflare build', plus deploy:worker`);
    } else {
      pass(`${surface.workerName}: worker lifecycle scripts verified in package.json`);
    }
  }

  // 8. Preview environment check (for preview-enabled surfaces)
  if (surface.previewWorkerName) {
    if (!content.includes("[env.preview]")) {
      fail(`${surface.dir}/wrangler.toml missing [env.preview] configuration`);
    } else {
      pass(`${surface.previewWorkerName}: [env.preview] configuration declared`);
    }

    const previewSection = content.split("[env.preview]")[1] || "";
    const previewNameMatch = previewSection.match(/name\s*=\s*["']([^"']+)["']/);
    if (!previewNameMatch || previewNameMatch[1] !== surface.previewWorkerName) {
      fail(`${surface.dir}/wrangler.toml [env.preview] name should be '${surface.previewWorkerName}', found '${previewNameMatch?.[1]}'`);
    } else {
      pass(`${surface.previewWorkerName}: preview worker name correctly declared`);
    }

    if (!previewSection.includes("workers_dev = true") && !previewSection.includes("workers_dev=true")) {
      fail(`${surface.dir}/wrangler.toml [env.preview] missing workers_dev = true`);
    } else {
      pass(`${surface.previewWorkerName}: workers_dev routing enabled for preview`);
    }

    if (!previewSection.includes("[env.preview.assets]") || !previewSection.includes(".open-next/assets")) {
      fail(`${surface.dir}/wrangler.toml [env.preview.assets] missing valid binding to .open-next/assets`);
    } else {
      pass(`${surface.previewWorkerName}: preview assets binding properly configured`);
    }

    if (!previewSection.includes('ENVIRONMENT = "preview"') || !previewSection.includes('NEXT_PUBLIC_APP_ENV = "preview"')) {
      fail(`${surface.dir}/wrangler.toml [env.preview.vars] missing ENVIRONMENT = "preview" or NEXT_PUBLIC_APP_ENV = "preview"`);
    } else {
      pass(`${surface.previewWorkerName}: preview runtime vars correctly configured`);
    }

    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (!pkg.scripts?.["deploy:worker:preview"]) {
        fail(`${surface.dir}/package.json missing deploy:worker:preview script`);
      } else {
        pass(`${surface.previewWorkerName}: deploy:worker:preview script verified in package.json`);
      }
    }
  }
}

console.log("\n⚡ CLOUDFLARE WORKER DEPLOYMENT READINESS AUDIT");
console.log("================================================");
passes.forEach((p) => console.log(`  ✓ ${p}`));
if (failures.length > 0) {
  console.log("\n❌ FAILURES:");
  failures.forEach((f) => console.log(`  ✗ ${f}`));
  process.exit(1);
} else {
  console.log("\n🎉 All 8 Cloudflare Worker surface configurations verified ready for deployment!\n");
}
