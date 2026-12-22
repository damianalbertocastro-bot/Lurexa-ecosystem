import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type DocsContentModule = typeof import("../../apps/docs/lib/docs-content");

let docsContent: DocsContentModule;

describe("apps/docs build-time bundle (Cloudflare Workers safe)", () => {
  before(async () => {
    execFileSync(process.execPath, ["apps/docs/scripts/generate-docs-bundle.mjs"], {
      cwd: process.cwd(),
      stdio: "pipe",
    });
    docsContent = await import("../../apps/docs/lib/docs-content");
  });

  it("has zero runtime node:fs imports in docs-content.ts", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/docs/lib/docs-content.ts"), "utf8");
    assert.ok(!/from\s+["'](?:node:)?fs["']/.test(source), "docs-content.ts must not import fs at runtime");
    assert.ok(!/from\s+["'](?:node:)?path["']/.test(source), "docs-content.ts must not import path at runtime");
  });

  it("indexes canonical Docs/ markdown files and section lists", () => {
    const allDocs = docsContent.getAllDocs();
    assert.ok(allDocs.length >= 150, `Expected >= 150 docs, got ${allDocs.length}`);
    assert.ok(docsContent.getDocsBySection("Architecture").length > 0, "Expected Architecture docs");
    assert.ok(docsContent.getDocsBySection("Curriculum").length > 0, "Expected Curriculum docs");
  });

  it("looks up documents by slug and supports full-text search", () => {
    const bible = docsContent.getDocBySlug(["00-lurexa-bible"]);
    assert.ok(bible, "Expected 00-lurexa-bible doc");
    assert.equal(bible.relativePath, "Docs/00-Lurexa-Bible.md");

    const searchResults = docsContent.searchDocs("learner model");
    assert.ok(searchResults.length > 0, "Expected search results for 'learner model'");
  });

  it("resolves sibling, parent, anchor, malformed-percent, and out-of-tree markdown hrefs safely", () => {
    const sibling = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "./Capability%20Architecture.md#overview",
    );
    assert.equal(sibling, "/docs/architecture/capability-architecture#overview");

    const parent = docsContent.resolveCanonicalMarkdownHref(
      "Docs/Architecture/Learner Model Architecture.md",
      "../00-Lurexa-Bible.md#principles",
    );
    assert.equal(parent, "/docs/00-lurexa-bible#principles");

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
});
