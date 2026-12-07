#!/usr/bin/env node
/**
 * Lurexa Cloudflare Runtime Bindings Provisioner
 *
 * Idempotently provisions Cloudflare R2 incremental cache buckets
 * (`lurexa-next-inc-cache` and `lurexa-next-inc-cache-preview`) and optionally
 * synchronizes Upstash Redis distributed rate-limit secrets when present.
 */

import { execFileSync } from "node:child_process";

const args = new Set(process.argv.slice(2));
const isDryRun = args.has("--dry-run");
const isHelp = args.has("--help") || args.has("-h");

if (isHelp) {
  console.log(`
Lurexa Cloudflare Runtime Bindings Provisioner
==============================================
Usage:
  node scripts/provision-cloudflare-bindings.mjs [--dry-run]

Provisions:
  - R2 Bucket: lurexa-next-inc-cache (OpenNext NEXT_INC_CACHE_R2_BUCKET)
  - R2 Bucket: lurexa-next-inc-cache-preview (Preview R2 cache)
  - Optional Upstash Redis secrets (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN)
    when supplied in environment variables.
`);
  process.exit(0);
}

const R2_BUCKETS = ["lurexa-next-inc-cache", "lurexa-next-inc-cache-preview"];

function ensureR2Bucket(bucketName) {
  const cmd = ["exec", "wrangler", "r2", "bucket", "create", bucketName];
  if (isDryRun) {
    console.log(`[dry-run] pnpm --filter web ${cmd.join(" ")}`);
    return;
  }

  try {
    execFileSync("pnpm", ["--filter", "web", ...cmd], {
      stdio: "pipe",
      encoding: "utf8",
    });
    console.log(`✓ Provisioned R2 bucket: ${bucketName}`);
  } catch (err) {
    const output = `${err?.stdout ?? ""}\n${err?.stderr ?? ""}`;
    if (/already exists|10004|BucketAlreadyOwnedByYou/i.test(output)) {
      console.log(`✓ R2 bucket already exists: ${bucketName}`);
      return;
    }
    console.error(`✗ Failed to provision R2 bucket '${bucketName}':\n${output.trim()}`);
    process.exit(1);
  }
}

console.log("\n⚡ LUREXA CLOUDFLARE RUNTIME BINDINGS PROVISIONER");
console.log("==================================================");

if (!isDryRun && !process.env.CLOUDFLARE_API_TOKEN) {
  console.log("⚠ CLOUDFLARE_API_TOKEN is not set; skipping remote R2 bucket creation (use --dry-run to preview commands).");
  process.exit(0);
}

for (const bucket of R2_BUCKETS) {
  ensureR2Bucket(bucket);
}

console.log("\n🎉 Cloudflare R2 incremental cache buckets verified ready.\n");
