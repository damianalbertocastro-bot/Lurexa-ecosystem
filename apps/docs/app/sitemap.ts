import type { MetadataRoute } from "next";
import {
  buildLocaleAlternates,
  localizePathname,
  SUPPORTED_LOCALE_CODES,
} from "@lurexa/i18n/server";
import { getAllDocs } from "../lib/docs-content";

const DOCS_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_DOCS_URL ?? "https://docs.lurexa.org").replace(/\/+$/, "");
const SECTIONS = ["/architecture", "/product", "/curriculum", "/engineering", "/governance", "/design", "/legal"];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  // Root localized homepages
  const homeAlternates = { languages: buildLocaleAlternates(DOCS_ORIGIN, "/") };
  for (const locale of SUPPORTED_LOCALE_CODES) {
    entries.push({
      url: `${DOCS_ORIGIN}/${locale}`,
      lastModified,
      changeFrequency: "weekly",
      priority: locale === "en" ? 1 : 0.9,
      alternates: homeAlternates,
    });
  }

  // Section indexes
  for (const section of SECTIONS) {
    const alternates = { languages: buildLocaleAlternates(DOCS_ORIGIN, section) };
    for (const locale of SUPPORTED_LOCALE_CODES) {
      entries.push({
        url: `${DOCS_ORIGIN}${localizePathname(locale, section)}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates,
      });
    }
  }

  // Canonical markdown documents
  for (const doc of getAllDocs()) {
    const alternates = { languages: buildLocaleAlternates(DOCS_ORIGIN, doc.href) };
    for (const locale of SUPPORTED_LOCALE_CODES) {
      entries.push({
        url: `${DOCS_ORIGIN}${localizePathname(locale, doc.href)}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.7,
        alternates,
      });
    }
  }

  return entries;
}
