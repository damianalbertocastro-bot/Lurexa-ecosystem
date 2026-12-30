import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const checks = [];

function requireText(file, content, expected) {
  if (!content.includes(expected)) {
    throw new Error(`${file} is missing documentation-truth marker: ${expected}`);
  }
  checks.push(`${file}: ${expected}`);
}

function forbidText(file, content, forbidden) {
  if (content.includes(forbidden)) {
    throw new Error(`${file} contains stale documentation claim: ${forbidden}`);
  }
  checks.push(`${file}: excludes ${forbidden}`);
}

const readme = read("README.md");
const roadmap = read("ROADMAP.md");
const learnReadme = read("apps/learn-web/README.md");
const maturity = read("Docs/Engineering/REPOSITORY_MATURITY_STATUS.md");

requireText("README.md", readme, "Node.js 24.x");
requireText("README.md", readme, "coach-web/");
requireText("README.md", readme, "Standalone first-class product");
requireText("README.md", readme, "Institutional shell");
requireText("README.md", readme, "Concept → Architecture → Prototype → Contract implemented → MVP implemented → Verified → Deployed → Production ready");
forbidText("README.md", readme, "Coach should initially be embedded inside Lurexa Learn");
forbidText("README.md", readme, "storybook/");
forbidText("README.md", readme, "workflow files install pnpm 9");
forbidText("README.md", readme, "Node.js 20 or later");

requireText("apps/learn-web/README.md", learnReadme, "http://localhost:3001");
requireText("apps/learn-web/README.md", learnReadme, "Verified MVP implementation");
requireText("apps/learn-web/README.md", learnReadme, "standalone Lurexa Coach");
forbidText("apps/learn-web/README.md", learnReadme, "http://localhost:3000");

for (const state of [
  "Concept",
  "Architecture",
  "Prototype",
  "Contract implemented",
  "MVP implemented",
  "Verified",
  "Deployed",
  "Production ready",
]) {
  requireText("Docs/Engineering/REPOSITORY_MATURITY_STATUS.md", maturity, state);
}
requireText("Docs/Engineering/REPOSITORY_MATURITY_STATUS.md", maturity, "Lurexa Campus | Institutional shell");
requireText("Docs/Engineering/REPOSITORY_MATURITY_STATUS.md", maturity, "Lurexa Marketplace | Future concept/capability");
requireText("Docs/Engineering/REPOSITORY_MATURITY_STATUS.md", maturity, "deployment/products.json");

requireText("ROADMAP.md", roadmap, "# Lurexa Roadmap & Operational Source of Truth");
requireText(
  "ROADMAP.md",
  roadmap,
  "Concept → Architecture → Prototype → Contract implemented → MVP implemented → Verified → Deployed → Production ready",
);
requireText("ROADMAP.md", roadmap, "8 Cloudflare Workers");
requireText("ROADMAP.md", roadmap, "Direct Gemini");
requireText("ROADMAP.md", roadmap, "ElevenLabs is removed and prohibited");
requireText("ROADMAP.md", roadmap, "Lurexa Campus");
requireText("ROADMAP.md", roadmap, "Marketplace");
requireText("ROADMAP.md", roadmap, "Production ready");
forbidText("ROADMAP.md", roadmap, "- [x] Marketplace/public APIs.");
forbidText("ROADMAP.md", roadmap, "- [x] Government/large-institution deployments.");
forbidText("ROADMAP.md", roadmap, "# Phase 11 — Linguistic and ecosystem expansion");
function forbidPattern(file, content, pattern, label) {
  if (pattern.test(content)) {
    throw new Error(`${file} contains redacted operational pattern: ${label}`);
  }
  checks.push(`${file}: excludes ${label}`);
}

forbidPattern("ROADMAP.md", roadmap, /\bbus_[A-Za-z0-9]{12,}\b/, "Dodo business ID");
forbidPattern("ROADMAP.md", roadmap, /\bRD\$[0-9,]+\s*\/\s*(?:section|session|review)\b/i, "internal teacher payroll rate");
forbidPattern("ROADMAP.md", roadmap, /\borg_lurexa_[a-z0-9_]+\b/i, "internal seed organization ID");

if (fs.existsSync(path.join(root, "Docs/Engineering/SUPERADMIN_BOOTSTRAP.md"))) {
  throw new Error("Docs/Engineering/SUPERADMIN_BOOTSTRAP.md must remain removed from the public repository.");
}
checks.push("public repo: excludes Docs/Engineering/SUPERADMIN_BOOTSTRAP.md");

const b2bPlaybook = read("Docs/Commercial/LUREXA_B2B_PILOT_CASE_STUDY_PLAYBOOK.md");
const strategyV2 = read("Docs/Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md");
const testingMatrix = read("Docs/Product/LUREXA_TESTING_MATRIX.md");
const envDocs = read("Docs/Engineering/ENVIRONMENT_VARIABLES.md");
const deployTopology = read("Docs/Engineering/DEPLOYMENT_TOPOLOGY.md");

for (const [docPath, content] of [
  ["Docs/Commercial/LUREXA_B2B_PILOT_CASE_STUDY_PLAYBOOK.md", b2bPlaybook],
  ["Docs/Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md", strategyV2],
  ["Docs/Product/LUREXA_TESTING_MATRIX.md", testingMatrix],
]) {
  forbidPattern(docPath, content, /\bRD\$[0-9,]+\s*\/\s*(?:section|session|review)\b/i, "internal teacher payroll rate");
  forbidPattern(docPath, content, /\$[0-9]+–\$[0-9]+\s*\/\s*(?:student|seat|educator|mo)\b/i, "internal B2B quote band");
}

forbidPattern("Docs/Engineering/ENVIRONMENT_VARIABLES.md", envDocs, /\bAIzaSy[A-Za-z0-9_-]{10,}\b/, "literal Firebase API key");
forbidPattern("Docs/Engineering/ENVIRONMENT_VARIABLES.md", envDocs, /1:\d{10,}:web:[a-f0-9]+/i, "literal Firebase Web App ID");
forbidPattern("Docs/Engineering/ENVIRONMENT_VARIABLES.md", envDocs, /\|\s*`\d{12}`\s*\|/, "literal Firebase Sender ID");
forbidPattern("Docs/Engineering/DEPLOYMENT_TOPOLOGY.md", deployTopology, /damianalbertocastro\.workers\.dev/i, "personal Cloudflare workers.dev subdomain");

console.log(`Documentation truth verification passed (${checks.length} checks).`);
