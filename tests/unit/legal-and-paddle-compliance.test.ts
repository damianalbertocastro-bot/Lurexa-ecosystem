import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  LEGAL_OPERATOR,
  LEGAL_POLICIES,
  getAllLegalPolicySlugs,
  getLegalAddress,
  type LegalLocale,
  type LegalPolicyDocument,
} from "../../apps/web/lib/legal-policies";
import { CANONICAL_LEGAL_URLS } from "../../packages/ui/src/LegalFooter";

const REPO_ROOT = path.resolve(process.cwd());

function readWorkspaceFile(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

function serializeDocument(doc: LegalPolicyDocument): string {
  const parts: string[] = [
    doc.title,
    doc.subtitle,
    doc.effectiveDate,
    doc.operatorValue,
    doc.contactEmail,
    ...doc.summaryPoints,
  ];
  for (const section of doc.sections) {
    parts.push(section.heading, ...section.paragraphs);
    if (section.bullets) {
      parts.push(...section.bullets);
    }
    if (section.table) {
      parts.push(...section.table.headers);
      for (const row of section.table.rows) {
        parts.push(row.provider, row.services, row.purpose, row.region);
      }
    }
  }
  return parts.join("\n");
}

describe("Legal policies & Paddle Merchant of Record compliance", () => {
  it("contains zero placeholder brackets or Support.lurexa.org typos in legal-policies.ts and Docs/Legal/", () => {
    const filesToCheck = [
      "apps/web/lib/legal-policies.ts",
      "Docs/Legal/TERMS_OF_SERVICE.md",
      "Docs/Legal/PRIVACY_POLICY.md",
      "Docs/Legal/REFUND_POLICY.md",
    ];

    for (const file of filesToCheck) {
      const content = readWorkspaceFile(file);
      assert.equal(
        content.includes("[INSERT"),
        false,
        `${file} must not contain unresolved [INSERT placeholders`,
      );
      assert.equal(
        content.includes("Support.lurexa.org"),
        false,
        `${file} must not contain Support.lurexa.org typo`,
      );
    }
  });

  it("exports complete English and Spanish legal modules with required operator, Paddle, 14-day, and 24-hour clauses", () => {
    const locales: readonly LegalLocale[] = ["en", "es"];
    const slugs = getAllLegalPolicySlugs();
    assert.deepEqual([...slugs], ["terms", "privacy", "refund-policy"]);

    for (const locale of locales) {
      const combined = slugs.map((slug) => serializeDocument(LEGAL_POLICIES[slug][locale])).join("\n\n");

      assert.ok(
        combined.includes("Damian Alberto Castro Castro"),
        `${locale} legal policies must name Damian Alberto Castro Castro`,
      );
      assert.ok(
        combined.includes("support@lurexa.org"),
        `${locale} legal policies must include support@lurexa.org`,
      );
      assert.ok(
        combined.includes("privacy@lurexa.org"),
        `${locale} legal policies must include privacy@lurexa.org`,
      );
      assert.ok(
        combined.includes("Paddle.com"),
        `${locale} legal policies must reference Paddle.com as Merchant of Record`,
      );
      assert.ok(
        combined.includes("14"),
        `${locale} legal policies must include 14-day Paddle refund/withdrawal window`,
      );
      assert.ok(
        combined.includes("24"),
        `${locale} legal policies must include 24-hour live coaching cancellation policy`,
      );

      // Verify specific critical clauses in Refund Policy and Terms
      const refundText = serializeDocument(LEGAL_POLICIES["refund-policy"][locale]);
      assert.ok(
        refundText.includes("https://www.paddle.com/legal/refund-policy"),
        `${locale} Refund Policy must link Paddle's Global Refund Policy`,
      );
      assert.equal(
        /all sales are? final/i.test(refundText),
        false,
        `${locale} Refund Policy must never claim "All sales final" over Paddle orders`,
      );

      const termsText = serializeDocument(LEGAL_POLICIES.terms[locale]);
      assert.ok(
        termsText.includes("60"),
        `${locale} Terms of Service must state 60-day expiration for standalone prepaid packs`,
      );
      assert.ok(
        termsText.includes("MINERD"),
        `${locale} Terms of Service must include Lurexa Teach MINERD/MESCYT disclaimer`,
      );
    }
  });

  it("resolves legal address cleanly without placeholders when NEXT_PUBLIC_LEGAL_ADDRESS is unset", () => {
    const previous = process.env.NEXT_PUBLIC_LEGAL_ADDRESS;
    try {
      delete process.env.NEXT_PUBLIC_LEGAL_ADDRESS;
      assert.equal(getLegalAddress("en"), LEGAL_OPERATOR.defaultAddress);
      assert.equal(getLegalAddress("es"), LEGAL_OPERATOR.defaultAddressEs);
      assert.equal(getLegalAddress("en").includes("[INSERT"), false);
    } finally {
      if (previous !== undefined) {
        process.env.NEXT_PUBLIC_LEGAL_ADDRESS = previous;
      }
    }
  });

  it("has zero Paddle-prohibited phrases across buyer-facing pricing, billing, coaching, and legal copy", () => {
    const buyerFacingFiles = [
      "apps/web/lib/legal-policies.ts",
      "Docs/Legal/TERMS_OF_SERVICE.md",
      "Docs/Legal/PRIVACY_POLICY.md",
      "Docs/Legal/REFUND_POLICY.md",
      "apps/web/app/components/PricingCards.tsx",
      "apps/learn-web/app/billing/page.tsx",
      "apps/learn-web/app/coaching/page.tsx",
      "apps/learn-web/app/teacher/billing/page.tsx",
      "apps/teach-web/app/billing/page.tsx",
      "apps/teach-web/app/certifications/page.tsx",
    ];

    const prohibitedPatterns: ReadonlyArray<{ label: string; regex: RegExp }> = [
      { label: "virtual currency", regex: /virtual\s+currency/i },
      { label: "store credit", regex: /store\s+credit/i },
      { label: "gift voucher", regex: /gift\s+voucher/i },
      { label: "wallet credit", regex: /wallet\s+credit/i },
      { label: "human credits (buyer copy)", regex: /"[^"]*human credits[^"]*"|>[^<]*human credits[^<]*</i },
    ];

    for (const file of buyerFacingFiles) {
      const content = readWorkspaceFile(file);
      for (const { label, regex } of prohibitedPatterns) {
        assert.equal(
          regex.test(content),
          false,
          `${file} must not contain Paddle-prohibited phrase "${label}"`,
        );
      }
    }
  });

  it("exposes public unauthenticated legal routes in apps/web/proxy.ts and canonical footer URLs across all 8 web apps", () => {
    const proxySource = readWorkspaceFile("apps/web/proxy.ts");
    assert.ok(proxySource.includes('"/terms"'), "apps/web/proxy.ts must bypass redirect for /terms");
    assert.ok(proxySource.includes('"/privacy"'), "apps/web/proxy.ts must bypass redirect for /privacy");
    assert.ok(
      proxySource.includes('"/refund-policy"'),
      "apps/web/proxy.ts must bypass redirect for /refund-policy",
    );

    assert.equal(CANONICAL_LEGAL_URLS.terms, "https://lurexa.org/terms");
    assert.equal(CANONICAL_LEGAL_URLS.privacy, "https://lurexa.org/privacy");
    assert.equal(CANONICAL_LEGAL_URLS.refundPolicy, "https://lurexa.org/refund-policy");
    assert.equal(CANONICAL_LEGAL_URLS.supportMailto, "mailto:support@lurexa.org");

    const eightAppFooterTargets = [
      "apps/web/app/components/HomeClient.tsx",
      "apps/learn-web/app/billing/page.tsx",
      "apps/coach-web/app/components/CoachShell.tsx",
      "apps/teach-web/app/components/TeachShell.tsx",
      "apps/studio-web/app/components/StudioShell.tsx",
      "apps/insight-web/app/components/InsightShell.tsx",
      "apps/admin-portal/app/page.tsx",
      "apps/docs/app/components/DocsShell.tsx",
    ];

    for (const file of eightAppFooterTargets) {
      const source = readWorkspaceFile(file);
      assert.ok(
        source.includes("LegalFooter"),
        `${file} must wire shared LegalFooter component`,
      );
    }
  });
});
