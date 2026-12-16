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
  /\b(chatbot|chatbots|chat\s*bot|ai\s*bot|voice\s*bot|ai\s*companion|learning\s*companion|digital\s*companion|personal\s*companion|compañero\s+personal|chat\s*with\s*ai|talk\s*to\s*(our\s*)?ai|conversational\s*bot|voice\s*generator|voice\s*cloning|ai\s*roleplay|ai\s*tutor|tutor\s*ia|tuteur\s*ia|ai\s*chat|virtual\s*currency|store\s*credit|gift\s*voucher|wallet|human\s*credits)\b/i;

const PUBLIC_BRAND_FILES = [
  ...walkSourceFiles("apps/web/app"),
  ...walkSourceFiles("apps/web/components"),
  "apps/web/public/manifest.json",
  "packages/i18n/src/locales/en/common.ts",
  "packages/i18n/src/locales/es/common.ts",
  "packages/i18n/src/locales/fr/common.ts",
  "apps/learn-web/app/layout.tsx",
  "apps/learn-web/app/page.tsx",
  "apps/learn-web/public/manifest.json",
  "apps/coach-web/app/layout.tsx",
  "apps/coach-web/app/page.tsx",
  "apps/coach-web/public/manifest.json",
  "apps/teach-web/app/layout.tsx",
  "apps/teach-web/app/page.tsx",
  "apps/teach-web/public/manifest.json",
  "apps/studio-web/app/layout.tsx",
  "apps/insight-web/app/layout.tsx",
] as const;

describe("Paddle domain copy & ecosystem identity regression guard", () => {
  it("contains zero banned Paddle trigger terms across apps/web, i18n, Help Center, and sibling public entry pages", () => {
    const filesToScan = new Set<string>([
      ...PUBLIC_BRAND_FILES,
      "apps/web/lib/legal-policies.ts",
      "packages/ui/src/EcosystemSupportWidget.tsx",
      "apps/learn-web/app/billing/page.tsx",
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

  it("contains zero LMS brand regressions across public apps/web, i18n, and sibling public metadata", () => {
    const violations: string[] = [];

    for (const relPath of new Set<string>(PUBLIC_BRAND_FILES)) {
      const content = readWorkspaceFile(relPath);
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? "";
        if (/\bLMS\b/.test(line)) {
          violations.push(`${relPath}:${i + 1} matched "LMS" -> ${line.trim()}`);
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `Found prohibited "LMS" regression copy:\n${violations.join("\n")}`,
    );
  });

  it("renders strictly the 6 live deployed products in the apps/web hero orbital diagram with zero Campus nodes", () => {
    const homeClient = readWorkspaceFile("apps/web/app/components/HomeClient.tsx");
    const productOrderMatch = homeClient.match(/const\s+productOrder\b[^=]*=\s*\[([\s\S]*?)\]/);
    assert.ok(productOrderMatch, "HomeClient.tsx must declare productOrder for the hero orbital diagram");

    const orderedProducts = Array.from(productOrderMatch[1]?.matchAll(/"([a-z]+)"/g) ?? [], (m) => m[1]);
    assert.deepEqual(
      orderedProducts,
      ["learn", "coach", "teach", "admin", "insight", "studio"],
      "Hero orbital diagram must contain strictly the 6 live deployed products in order",
    );
    assert.equal(
      orderedProducts.includes("campus"),
      false,
      "Hero orbital diagram must not render undeployed Campus node",
    );
    assert.equal(
      homeClient.includes('"/brand/lurexa-campus.svg"'),
      false,
      "HomeClient.tsx must not reference /brand/lurexa-campus.svg",
    );

    const pageCss = readWorkspaceFile("apps/web/app/page.module.css");
    assert.equal(
      /\.node6\b/.test(pageCss),
      false,
      "apps/web/app/page.module.css must rebalance orbital positions to 6 nodes (.node0-.node5) with no .node6",
    );
  });

  it("preserves exact canonical Hero identity strings and aligned ecosystem metadata in apps/web", () => {
    const homeClient = readWorkspaceFile("apps/web/app/components/HomeClient.tsx");
    const enCommon = readWorkspaceFile("packages/i18n/src/locales/en/common.ts");

    const requiredHeroStrings = [
      "LUREXA LEARNING TECHNOLOGIES",
      "Learning grows when everything connects.",
      "Lurexa is an intelligent English learning ecosystem where each product understands the learner, preserves persistent pedagogical evidence, and accelerates conversational fluency.",
      "One learner. One evolving model. Every experience adapts around it.",
      "Why Lurexa",
      "View Plans & Pricing",
    ];

    for (const phrase of requiredHeroStrings) {
      assert.ok(
        homeClient.includes(phrase),
        `apps/web/app/components/HomeClient.tsx must preserve verbatim hero string: "${phrase}"`,
      );
    }

    assert.ok(
      homeClient.includes('"Learn."') &&
        homeClient.includes('"Connect."') &&
        homeClient.includes('"Grow."'),
      "HomeClient.tsx center hub badge must preserve Learn. Connect. Grow.",
    );

    assert.ok(
      enCommon.includes('titleBefore: "Learning grows when "') &&
        enCommon.includes('titleHighlight: "everything connects."') &&
        enCommon.includes('microcopy: "One learner. One evolving model. Every experience adapts around it."'),
      "packages/i18n/src/locales/en/common.ts must preserve canonical English hero strings",
    );

    const rootLayout = readWorkspaceFile("apps/web/app/layout.tsx");
    assert.ok(
      rootLayout.includes(
        "Lurexa Learning Technologies — An intelligent, AI-assisted English learning and education ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin.",
      ),
      "apps/web/app/layout.tsx must align metadata description with canonical 6-product ecosystem positioning",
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
      pricingCards.includes("software ecosystem access") &&
        pricingCards.includes("Prepaid Live Coaching Pack") &&
        pricingCards.includes("Async Teacher Review Pack") &&
        pricingCards.includes("Paquete de Coaching en Vivo") &&
        pricingCards.includes("Paquete de Revisión Docente"),
      "PricingCards.tsx must frame Lurexa Guided around software ecosystem access + workshops and use approved EN/ES pack labels",
    );

    const supportWidget = readWorkspaceFile("packages/ui/src/EcosystemSupportWidget.tsx");
    assert.equal(supportWidget.includes("🤖"), false, "EcosystemSupportWidget must not display robot emoji");
    assert.ok(
      supportWidget.includes('useState<"faq" | "guide" | "feedback">("faq")'),
      "EcosystemSupportWidget must default to the FAQs tab",
    );
  });
});
