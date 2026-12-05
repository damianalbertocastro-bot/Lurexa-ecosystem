import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { I18nProvider } from "@lurexa/i18n";
import {
  SUPPORTED_LOCALE_CODES,
  buildLocaleAlternates,
  isSupportedLocale,
  tServer,
} from "@lurexa/i18n/server";

const WEB_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org";

export function generateStaticParams() {
  return SUPPORTED_LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) return {};

  const title = tServer(locale, "landing.hero.headline", "Lurexa Learning Technologies");
  const description = tServer(
    locale,
    "landing.hero.subheadline",
    "The Lurexa intelligent learning ecosystem: connected products for learners, educators, institutions, learning intelligence, and content creation.",
  );

  return {
    title,
    description,
    alternates: {
      canonical: `${WEB_ORIGIN}/${locale}`,
      languages: buildLocaleAlternates(WEB_ORIGIN, "/"),
    },
    openGraph: {
      type: "website",
      siteName: "Lurexa Learning Technologies",
      locale,
      url: `${WEB_ORIGIN}/${locale}`,
      title,
      description,
    },
  };
}

export default async function LocalizedWebLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  return <I18nProvider initialLocale={locale}>{children}</I18nProvider>;
}
