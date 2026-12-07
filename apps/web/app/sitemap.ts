import type { MetadataRoute } from "next";
import { buildLocaleAlternates, SUPPORTED_LOCALE_CODES } from "@lurexa/i18n/server";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const alternates = { languages: buildLocaleAlternates(WEB_ORIGIN, "/") };

  return SUPPORTED_LOCALE_CODES.map((locale) => ({
    url: `${WEB_ORIGIN}/${locale}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: locale === "en" ? 1 : 0.9,
    alternates,
  }));
}
