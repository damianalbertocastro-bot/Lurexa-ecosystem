import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const HARDCODED_DARK_HEXES = [
  "#070e1c",
  "#050b16",
  "#0a1931",
  "#060c18",
  "#0b162c",
  "#081326",
  "#112240",
  "#0c182c",
  "#0c1a34",
  "#091428",
];

describe("Admin portal light/dark theme hygiene", () => {
  it("uses semantic --lx-* tokens instead of hardcoded dark hex backgrounds on the Admin landing page", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/admin-portal/app/page.tsx"), "utf8");

    for (const hex of HARDCODED_DARK_HEXES) {
      assert.ok(
        !source.toLowerCase().includes(hex),
        `apps/admin-portal/app/page.tsx must not hardcode dark background hex ${hex}`,
      );
    }

    assert.ok(source.includes("var(--lx-canvas)"), "Expected --lx-canvas token usage");
    assert.ok(source.includes("var(--lx-surface)"), "Expected --lx-surface token usage");
    assert.ok(source.includes("var(--lx-ink)"), "Expected --lx-ink token usage");
  });

  it("removes hardcoded bg-white classes from Admin educator workspace pages and layout", () => {
    const files = [
      "apps/admin-portal/app/educators/layout.tsx",
      "apps/admin-portal/app/educators/page.tsx",
      "apps/admin-portal/app/educators/review/page.tsx",
    ];

    for (const rel of files) {
      const source = readFileSync(resolve(process.cwd(), rel), "utf8");
      assert.ok(
        !/\bbg-white\b/.test(source),
        `${rel} must use semantic theme tokens instead of hardcoded bg-white`,
      );
    }
  });
});
