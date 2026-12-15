import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const REPO_ROOT = path.resolve(process.cwd());

function walkSourceFiles(relativeDir: string): string[] {
  const fullDir = path.join(REPO_ROOT, relativeDir);
  if (!fs.existsSync(fullDir)) return [];

  const collected: string[] = [];
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "dist") {
      continue;
    }
    const rel = path.join(relativeDir, entry.name);
    if (entry.isDirectory()) {
      collected.push(...walkSourceFiles(rel));
    } else if (/\.(ts|tsx|json)$/.test(entry.name)) {
      collected.push(rel);
    }
  }
  return collected;
}

function readWorkspaceFile(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

const BANNED_BUYER_COPY_REGEX =
  /\b(chatbot|chatbots|chat\s*bot|ai\s*bot|ai\s*companion|learning\s*companion|personal\s*companion|compañero\s+personal|chat\s*with\s*ai|talk\s*to\s*(our\s*)?ai|conversational\s*bot|voice\s*generator|voice\s*cloning|ai\s*roleplay|ai\s*tutor|tutor\s*ia|tuteur\s*ia|ai\s*chat|virtual\s*currency|store\s*credit|gift\s*voucher|human\s*credits)\b/i;

describe("Paddle domain copy & LMS positioning regression guard", () => {
  it("contains zero chatbot, companion, AI tutor, voice cloning, or stored-value phrases across apps/web, i18n, Help Center, and sibling public entry pages", () => {
    const filesToScan = new Set<string>([
      ...walkSourceFiles("apps/web/app"),
      ...walkSourceFiles("apps/web/components"),
      "apps/web/lib/legal-policies.ts",
      "apps/web/public/manifest.json",
      "packages/i18n/src/locales/en/common.ts",
      "packages/i18n/src/locales/es/common.ts",
      "packages/i18n/src/locales/fr/common.ts",
      "packages/ui/src/EcosystemSupportWidget.tsx",
      "apps/learn-web/app/layout.tsx",
      "apps/learn-web/app/page.tsx",
      "apps/learn-web/app/billing/page.tsx",
      "apps/learn-web/public/manifest.json",
      "apps/coach-web/app/layout.tsx",
      "apps/coach-web/app/page.tsx",
      "apps/coach-web/public/manifest.json",
      "apps/teach-web/app/layout.tsx",
      "apps/teach-web/app/page.tsx",
      "apps/teach-web/public/manifest.json",
    ]);

    const violations: string[] = [];

    for (const relPath of filesToScan) {
      const content = readWorkspaceFile(relPath);
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? "";
        const match = line.match(BANNED_BUYER_COPY_REGEX);
        if (match) {
          violations.push(`${relPath}:${i + 1} matched "${match[0]}" -> ${line.trim()}`);
        }
        if (line.includes("[INSERT")) {
          violations.push(`${relPath}:${i + 1} contains unresolved "[INSERT" placeholder`);
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `Found Paddle-prohibited or chatbot-trigger copy:\n${violations.join("\n")}`,
    );
  });

  it("publishes structured CEFR LMS metadata, EducationalApplication JSON-LD, and valid localized metadata keys in apps/web", () => {
    const rootLayout = readWorkspaceFile("apps/web/app/layout.tsx");
    assert.ok(
      rootLayout.includes("Structured CEFR English LMS"),
      "apps/web/app/layout.tsx must declare Structured CEFR English LMS positioning",
    );
    assert.ok(
      rootLayout.includes("144 human-authored"),
      "apps/web/app/layout.tsx metadata must highlight 144 human-authored CEFR lessons",
    );
    assert.ok(
      rootLayout.includes('"@type": "EducationalOrganization"') &&
        rootLayout.includes('applicationCategory: "EducationalApplication"'),
      "apps/web/app/layout.tsx must expose EducationalOrganization + EducationalApplication JSON-LD",
    );

    const localeLayout = readWorkspaceFile("apps/web/app/[locale]/layout.tsx");
    assert.ok(
      localeLayout.includes("landing.hero.metaTitle") &&
        localeLayout.includes("landing.hero.metaDescription"),
      "apps/web/app/[locale]/layout.tsx must read valid landing.hero.metaTitle/metaDescription keys",
    );
  });

  it("exposes public unauthenticated crawlable /pricing, /terms, /privacy, and /refund-policy routes on apps/web", () => {
    const proxySource = readWorkspaceFile("apps/web/proxy.ts");
    for (const route of ["/pricing", "/terms", "/privacy", "/refund-policy"]) {
      assert.ok(
        proxySource.includes(`"${route}"`),
        `apps/web/proxy.ts must pass ${route} through with HTTP 200`,
      );
    }

    const robotsSource = readWorkspaceFile("apps/web/app/robots.ts");
    assert.ok(robotsSource.includes('allow: "/"'), "apps/web/app/robots.ts must allow public crawling");
    for (const route of ["/pricing", "/terms", "/privacy", "/refund-policy"]) {
      assert.equal(
        robotsSource.includes(route),
        false,
        `apps/web/app/robots.ts must not disallow ${route}`,
      );
    }

    const pricingPage = readWorkspaceFile("apps/web/app/pricing/page.tsx");
    assert.ok(pricingPage.includes("PricingCards"), "apps/web/app/pricing/page.tsx must render PricingCards");
    assert.ok(pricingPage.includes("LegalFooter"), "apps/web/app/pricing/page.tsx must render LegalFooter");
  });

  it("enforces Paddle AUP guardrails on PricingCards.tsx and Help Center widget", () => {
    const pricingCards = readWorkspaceFile("apps/web/app/components/PricingCards.tsx");
    assert.ok(pricingCards.includes("18+"), "PricingCards.tsx must state 18+ requirement for paid accounts");
    assert.ok(pricingCards.includes("Paddle.com"), "PricingCards.tsx must disclose Paddle.com as Merchant of Record");
    assert.ok(
      pricingCards.includes("software curriculum access") &&
        pricingCards.includes("Prepaid Live Coaching Packs") &&
        pricingCards.includes("Async Teacher Review Packs"),
      "PricingCards.tsx must frame Lurexa Guided around software curriculum + workshops and use approved pack labels",
    );

    const supportWidget = readWorkspaceFile("packages/ui/src/EcosystemSupportWidget.tsx");
    assert.equal(supportWidget.includes("🤖"), false, "EcosystemSupportWidget must not display robot emoji");
    assert.ok(
      supportWidget.includes('useState<"faq" | "guide" | "feedback">("faq")'),
      "EcosystemSupportWidget must default to the FAQs tab",
    );
  });
});
