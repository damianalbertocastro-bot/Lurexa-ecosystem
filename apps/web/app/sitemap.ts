import type { MetadataRoute } from "next";
import { buildLocaleAlternates, SUPPORTED_LOCALE_CODES } from "@lurexa/i18n/server";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const alternates = { languages: buildLocaleAlternates(WEB_ORIGIN, "/") };

  const localeEntries: MetadataRoute.Sitemap = SUPPORTED_LOCALE_CODES.map((locale) => ({
    url: `${WEB_ORIGIN}/${locale}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: locale === "en" ? 1 : 0.9,
    alternates,
  }));

  const publicEntries: MetadataRoute.Sitemap = [
    "/pricing",
    "/terms",
    "/privacy",
    "/refund-policy",
  ].map((path) => ({
    url: `${WEB_ORIGIN}${path}`,
    lastModified,
    changeFrequency: path === "/pricing" ? ("weekly" as const) : ("monthly" as const),
    priority: path === "/pricing" ? 0.9 : 0.7,
  }));

  return [...localeEntries, ...publicEntries];
}
