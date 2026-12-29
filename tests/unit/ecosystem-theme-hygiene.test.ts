import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const PRODUCTS = [
  { app: "web", product: "master" },
  { app: "learn-web", product: "learn" },
  { app: "coach-web", product: "coach" },
  { app: "teach-web", product: "teach" },
  { app: "admin-portal", product: "admin" },
  { app: "insight-web", product: "insight" },
  { app: "studio-web", product: "studio" },
  { app: "docs", product: "docs" },
] as const;

describe("Ecosystem unified theme & product personality hygiene", () => {
  it("declares data-product and LUREXA_THEME_INIT_SCRIPT in all 8 web app layouts", () => {
    for (const { app, product } of PRODUCTS) {
      const layoutPath = `apps/${app}/app/layout.tsx`;
      const source = readFileSync(resolve(process.cwd(), layoutPath), "utf8");
      assert.ok(
        source.includes(`data-product="${product}"`),
        `${layoutPath} must declare data-product="${product}"`,
      );
      assert.ok(
        source.includes("LUREXA_THEME_INIT_SCRIPT"),
        `${layoutPath} must use LUREXA_THEME_INIT_SCRIPT`,
      );
    }
  });

  it("defines light and dark personality token blocks in theme.css without inverting --color-brand-navy", () => {
    const css = readFileSync(resolve(process.cwd(), "packages/tokens/src/theme.css"), "utf8");

    assert.ok(css.includes("--lx-surface-tint:"), "Expected --lx-surface-tint token");
    assert.ok(css.includes("--lx-surface-elevated:"), "Expected --lx-surface-elevated token");
    assert.ok(css.includes("--lx-primary-text:"), "Expected --lx-primary-text token");

    for (const { product } of PRODUCTS) {
      assert.ok(
        css.includes(`[data-product="${product}"]`),
        `theme.css must define light selector for data-product="${product}"`,
      );
      assert.ok(
        css.includes(`[data-product="${product}"][data-theme="dark"]`),
        `theme.css must define dark selector for data-product="${product}"`,
      );
    }

    const darkBlockMatch = css.match(/\[data-theme="dark"\],\s*\.dark\s*\{([^}]*)\}/);
    assert.ok(darkBlockMatch, "Expected base dark theme block");
    assert.ok(
      !/--color-brand-navy\s*:/.test(darkBlockMatch[1]),
      "Base dark block must not override --color-brand-navy",
    );
  });

  it("removes forced-dark bands and undefined --color-brand-navy-light across landing pages and primary shells", () => {
    const files = [
      "apps/learn-web/app/page.tsx",
      "apps/coach-web/app/page.tsx",
      "apps/teach-web/app/page.tsx",
      "apps/admin-portal/app/page.tsx",
      "apps/admin-portal/app/dashboard/page.tsx",
      "apps/docs/app/page.tsx",
      "apps/docs/app/[locale]/page.tsx",
      "apps/docs/app/[locale]/[section]/page.tsx",
    ];
    const forbidden = [
      "bg-slate-950",
      "bg-[#0a1931]",
      "from-[#0a1931]",
      "from-indigo-950",
      "from-indigo-900",
      "bg-[var(--color-brand-navy)]",
      "--color-brand-navy-light",
    ];

    for (const rel of files) {
      const source = readFileSync(resolve(process.cwd(), rel), "utf8");
      for (const token of forbidden) {
        assert.ok(
          !source.includes(token),
          `${rel} must not contain forced-dark or undefined token "${token}"`,
        );
      }
    }
  });

  it("removes inline black text hacks and adaptive --color-brand-navy text traps in Teach and Learn", () => {
    const files = [
      "apps/teach-web/app/page.tsx",
      "apps/teach-web/app/dashboard/page.tsx",
      "apps/teach-web/app/courses/page.tsx",
      "apps/teach-web/app/assessment/page.tsx",
      "apps/teach-web/app/growth/page.tsx",
      "apps/teach-web/app/growth-plan/page.tsx",
      "apps/teach-web/app/certifications/page.tsx",
      "apps/teach-web/app/components/TeachPrivate.tsx",
      "apps/learn-web/app/teacher/components/TeacherWorkspaceBanner.tsx",
      "apps/learn-web/app/dashboard/components/VisualStreakTracker.tsx",
    ];

    for (const rel of files) {
      const source = readFileSync(resolve(process.cwd(), rel), "utf8");
      assert.ok(
        !source.includes('color: "#000000"'),
        `${rel} must not inline color: "#000000"`,
      );
      assert.ok(!source.includes("!text-black"), `${rel} must not use !text-black`);
      assert.ok(
        !source.includes("text-[var(--color-brand-navy)]"),
        `${rel} must use text-[var(--lx-ink)] instead of text-[var(--color-brand-navy)]`,
      );
    }
  });

  it("removes hardcoded bg-white cards from Coach login and Teach landing page", () => {
    for (const rel of [
      "apps/coach-web/app/login/page.tsx",
      "apps/teach-web/app/page.tsx",
    ]) {
      const source = readFileSync(resolve(process.cwd(), rel), "utf8");
      assert.ok(
        !/\bbg-white\b/.test(source),
        `${rel} must use semantic surface tokens instead of hardcoded bg-white`,
      );
    }
  });

  it("wires accessible semantic text tokens and shared theme preference helpers in @lurexa/ui", () => {
    const badge = readFileSync(resolve(process.cwd(), "packages/ui/src/Badge.tsx"), "utf8");
    assert.ok(badge.includes("--lx-success-text"), "Badge must use --lx-success-text");
    assert.ok(badge.includes("--lx-warning-text"), "Badge must use --lx-warning-text");
    assert.ok(badge.includes("--lx-info-text"), "Badge must use --lx-info-text");

    const input = readFileSync(resolve(process.cwd(), "packages/ui/src/Input.tsx"), "utf8");
    assert.ok(input.includes("--lx-destructive-text"), "Input must use --lx-destructive-text");

    const toggle = readFileSync(resolve(process.cwd(), "packages/ui/src/ThemeToggle.tsx"), "utf8");
    assert.ok(
      toggle.includes("./theme-preference") &&
        toggle.includes("readStoredTheme") &&
        toggle.includes("persistTheme"),
      "ThemeToggle must import readStoredTheme and persistTheme from ./theme-preference",
    );
  });
});
