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

  const title = tServer(
    locale,
    "landing.hero.metaTitle",
    "Lurexa | Structured CEFR English LMS & Workplace Curriculum",
  );
  const description = tServer(
    locale,
    "landing.hero.metaDescription",
    "Proprietary CEFR A1–C2 English LMS featuring 144 human-authored lessons, 6 workplace Career Tracks, 48 guided speaking & pronunciation simulations, and 6 educator development courses.",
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
    twitter: {
      card: "summary_large_image",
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
