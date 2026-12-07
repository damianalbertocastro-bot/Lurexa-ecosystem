import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  negotiateAcceptLanguage,
  extractLocaleFromPathname,
  stripLocaleFromPathname,
  localizePathname,
  buildLocaleAlternates,
} from "../../packages/i18n/src/constants";
import { getDictionary } from "../../packages/i18n/src/locales";

describe("@lurexa/i18n URL-prefixed locale helpers & copy parity", () => {
  it("negotiates Accept-Language headers using q-weights and regional subtags", () => {
    assert.equal(negotiateAcceptLanguage("es-DO,es;q=0.9,en;q=0.8"), "es");
    assert.equal(negotiateAcceptLanguage("de-DE,fr-CA;q=0.8,en;q=0.7"), "fr");
    assert.equal(negotiateAcceptLanguage("pt-BR;q=0.9,en-US;q=0.8"), "en");
    assert.equal(negotiateAcceptLanguage("ja-JP,ko-KR;q=0.8"), null);
    assert.equal(negotiateAcceptLanguage(""), null);
  });

  it("extracts, strips, and localizes internal URL pathnames cleanly", () => {
    assert.equal(extractLocaleFromPathname("/es/architecture"), "es");
    assert.equal(extractLocaleFromPathname("/fr"), "fr");
    assert.equal(extractLocaleFromPathname("/architecture"), null);

    assert.equal(stripLocaleFromPathname("/es/docs/readme"), "/docs/readme");
    assert.equal(stripLocaleFromPathname("/en"), "/");
    assert.equal(stripLocaleFromPathname("/search"), "/search");

    assert.equal(localizePathname("fr", "/"), "/fr");
    assert.equal(localizePathname("es", "/en/architecture"), "/es/architecture");
    assert.equal(localizePathname("en", "/docs/00-lurexa-bible"), "/en/docs/00-lurexa-bible");
  });

  it("builds hreflang alternates with x-default pointing to /en", () => {
    const alternates = buildLocaleAlternates("https://docs.lurexa.org/", "/architecture");
    assert.deepEqual(alternates, {
      en: "https://docs.lurexa.org/en/architecture",
      es: "https://docs.lurexa.org/es/architecture",
      fr: "https://docs.lurexa.org/fr/architecture",
      "x-default": "https://docs.lurexa.org/en/architecture",
    });
  });

  it("keeps es and fr pricing copy aligned with canonical en tiers", () => {
    const en = getDictionary("en").landing.pricing;
    const es = getDictionary("es").landing.pricing;
    const fr = getDictionary("fr").landing.pricing;

    for (const key of ["dualF1", "dualF2", "dualF3", "dualF4", "dualF5", "businessF3", "businessF4", "businessF5"] as const) {
      assert.ok(en[key].length > 5, `en.${key} should be non-empty`);
      assert.ok(es[key].length > 5, `es.${key} should be non-empty`);
      assert.ok(fr[key].length > 5, `fr.${key} should be non-empty`);
    }
    assert.match(en.dualF3, /300/);
    assert.match(es.dualF3, /300/);
    assert.match(fr.dualF3, /300/);
  });
});
