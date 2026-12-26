import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PUBLIC_DOCS_ALLOWLIST, PUBLIC_DOC_SECTIONS } from "../../apps/docs/lib/public-docs-allowlist.mjs";

type DocsContentModule = typeof import("../../apps/docs/lib/docs-content");

let docsContent: DocsContentModule;

const EXCLUDED_INTERNAL_DOCS = [
  { relativePath: "Docs/Engineering/ENVIRONMENT_VARIABLES.md", slug: ["engineering", "environment-variables"] },
  { relativePath: "Docs/Engineering/DEPLOYMENT_TOPOLOGY.md", slug: ["engineering", "deployment-topology"] },
  { relativePath: "Docs/Engineering/SUPERADMIN_BOOTSTRAP.md", slug: ["engineering", "superadmin-bootstrap"] },
  { relativePath: "Docs/Engineering/LUREXA_RUNTIME_AUTHORIZATION_AUDIT.md", slug: ["engineering", "lurexa-runtime-authorization-audit"] },
  { relativePath: "Docs/Engineering/LUREXA_COMMERCIAL_PRODUCTION_READINESS_RUNBOOK.md", slug: ["engineering", "lurexa-commercial-production-readiness-runbook"] },
  { relativePath: "Docs/Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md", slug: ["commercial", "lurexa-commercial-strategy-and-roadmap-v2"] },
  { relativePath: "Docs/Commercial/LUREXA_B2B_PILOT_CASE_STUDY_PLAYBOOK.md", slug: ["commercial", "lurexa-b2b-pilot-case-study-playbook"] },
  { relativePath: "Docs/lurexa-master-directive-v2_1.md", slug: ["lurexa-master-directive-v2-1"] },
  { relativePath: "Docs/LUREXA_PROJECT_CURRENT_STATE_REPORT.md", slug: ["lurexa-project-current-state-report"] },
  { relativePath: "Docs/00-Lurexa-Bible.md", slug: ["00-lurexa-bible"] },
  { relativePath: "Docs/Curriculum/Linguistic-Intelligence/02-DOMINICAN-ENGLISH-ERROR-CORPUS.md", slug: ["curriculum", "linguistic-intelligence", "02-dominican-english-error-corpus"] },
  { relativePath: "Docs/Product/LUREXA_ENFORCEMENT_ARCHITECTURE.md", slug: ["product", "lurexa-enforcement-architecture"] },
  { relativePath: "Docs/Product/LUREXA_COMMERCIAL_BILLING_ARCHITECTURE.md", slug: ["product", "lurexa-commercial-billing-architecture"] },
];

const SENSITIVE_PATTERN = /AIzaSy|workers\.dev|945367564620|super_admin|RD\$8,000|GEMINI_API_KEY|FIREBASE_SERVICE_ACCOUNT_JSON|PADDLE_API_KEY|CLOUDFLARE_API_TOKEN|file:\/\/\/c:\/Users|BEGIN PRIVATE KEY/i;

describe("apps/docs build-time public allowlist bundle (Cloudflare Workers safe)", () => {
  before(async () => {
    execFileSync(process.execPath, ["apps/docs/scripts/generate-docs-bundle.mjs"], {
      cwd: process.cwd(),
      stdio: "pipe",
    });
    docsContent = await import("../../apps/docs/lib/docs-content");
  });

  it("has zero runtime node:fs or node:path imports in docs-content.ts", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/docs/lib/docs-content.ts"), "utf8");
    assert.ok(!/from\s+["'](?:node:)?fs["']/.test(source), "docs-content.ts must not import fs at runtime");
    assert.ok(!/from\s+["'](?:node:)?path["']/.test(source), "docs-content.ts must not import path at runtime");
  });

  it("bundles strictly the explicit PUBLIC_DOCS_ALLOWLIST across all public sections", () => {
    const allDocs = docsContent.getAllDocs();
    assert.equal(allDocs.length, PUBLIC_DOCS_ALLOWLIST.length, `Expected exactly ${PUBLIC_DOCS_ALLOWLIST.length} public docs, got ${allDocs.length}`);

    const bundledPaths = new Set(allDocs.map((doc) => doc.relativePath));
    for (const entry of PUBLIC_DOCS_ALLOWLIST) {
      assert.ok(bundledPaths.has(`Docs/${entry}`), `Expected allowlisted doc Docs/${entry}`);
    }

    for (const section of PUBLIC_DOC_SECTIONS) {
      assert.ok(docsContent.getDocsBySection(section).length > 0, `Expected at least 1 public doc in section '${section}'`);
    }
  });

  it("excludes internal operational, commercial, security, and proprietary IP docs", () => {
    const bundledPaths = new Set(docsContent.getAllDocs().map((doc) => doc.relativePath));

    for (const excluded of EXCLUDED_INTERNAL_DOCS) {
      assert.ok(!bundledPaths.has(excluded.relativePath), `Internal doc must NOT be bundled: ${excluded.relativePath}`);
      assert.equal(docsContent.getDocBySlug(excluded.slug), null, `Internal slug must return null: ${excluded.slug.join("/")}`);
    }

    assert.equal(docsContent.searchDocs("super_admin").length, 0, "Expected 0 results for 'super_admin'");
    assert.equal(docsContent.searchDocs("workers.dev").length, 0, "Expected 0 results for 'workers.dev'");
    assert.equal(docsContent.searchDocs("RD$8,000").length, 0, "Expected 0 results for 'RD$8,000'");
  });

  it("contains zero sensitive infrastructure, credential, or payroll strings in bundled content", () => {
    for (const doc of docsContent.getAllDocs()) {
      const match = doc.content.match(SENSITIVE_PATTERN);
      assert.equal(
        match,
        null,
        `Sensitive pattern '${match?.[0]}' found in publicly allowlisted doc ${doc.relativePath}`,
      );
    }
  });

  it("looks up allowlisted documents by slug and supports full-text search", () => {
    const privacy = docsContent.getDocBySlug(["legal", "privacy-policy"]);
    assert.ok(privacy, "Expected legal/privacy-policy doc");
    assert.equal(privacy.relativePath, "Docs/Legal/PRIVACY_POLICY.md");

    const searchResults = docsContent.searchDocs("learner model");
    assert.ok(searchResults.length > 0, "Expected search results for 'learner model'");
  });

  it("resolves allowlisted markdown hrefs and leaves excluded/malformed/out-of-tree hrefs unlinked", () => {
    const sibling = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "./Capability%20Architecture.md#overview",
    );
    assert.equal(sibling, "/docs/architecture/capability-architecture#overview");

    const crossFolder = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "../Product/Product%20Portfolio%20and%20Boundaries.md#portfolio-model",
    );
    assert.equal(crossFolder, "/docs/product/product-portfolio-and-boundaries#portfolio-model");

    const excludedDoc = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "../Engineering/ENVIRONMENT_VARIABLES.md",
    );
    assert.ok(!excludedDoc.startsWith("/docs/"), "Excluded internal doc must not resolve to a public /docs/ route");

    const outOfTree = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "../../README.md",
    );
    assert.equal(outOfTree, "../../README.md");

    const malformed = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "./bad%E0%A4%A.md",
    );
    assert.equal(malformed, "./bad%E0%A4%A.md");
  });

  it("keeps inline-code placeholders free of markdown emphasis delimiters and returns hard 404s for non-allowlisted routes", () => {
    const renderer = readFileSync(resolve(process.cwd(), "apps/docs/app/components/MarkdownDocument.tsx"), "utf8");
    assert.ok(!renderer.includes("@@LUREXA_CODE_"), "Inline code placeholder must not contain underscores");
    assert.ok(renderer.includes("@@LUREXACODE"), "Expected underscore-free inline code placeholder");

    const slugPage = readFileSync(resolve(process.cwd(), "apps/docs/app/[locale]/docs/[...slug]/page.tsx"), "utf8");
    const sectionPage = readFileSync(resolve(process.cwd(), "apps/docs/app/[locale]/[section]/page.tsx"), "utf8");
    assert.ok(slugPage.includes("export const dynamicParams = false;"), "Docs slug route must set dynamicParams = false");
    assert.ok(sectionPage.includes("export const dynamicParams = false;"), "Docs section route must set dynamicParams = false");
  });

  it("keeps apps/docs/wrangler.toml free of [build] hooks that wipe StaticAssetsIncrementalCache", () => {
    const wrangler = readFileSync(resolve(process.cwd(), "apps/docs/wrangler.toml"), "utf8");
    assert.ok(!wrangler.includes("[build]"), "apps/docs/wrangler.toml must not define a [build] block that re-runs during wrangler deploy");
    assert.ok(!wrangler.includes("opennextjs-cloudflare build"), "apps/docs/wrangler.toml must not invoke opennextjs-cloudflare build after populateStaticAssetsIncrementalCache()");
  });
});
