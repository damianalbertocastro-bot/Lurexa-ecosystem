import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { I18nProvider } from "@lurexa/i18n";
import {
  SUPPORTED_LOCALE_CODES,
  buildLocaleAlternates,
  isSupportedLocale,
} from "@lurexa/i18n/server";

const DOCS_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_DOCS_URL ?? "https://docs.lurexa.org";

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

  return {
    alternates: {
      canonical: `${DOCS_ORIGIN}/${locale}`,
      languages: buildLocaleAlternates(DOCS_ORIGIN, "/"),
    },
    openGraph: {
      type: "website",
      siteName: "Lurexa Docs",
      title: "Lurexa Docs",
      description: "Authoritative ecosystem documentation for Lurexa Core, Mind, Curriculum, Products, and Engineering.",
      locale,
      url: `${DOCS_ORIGIN}/${locale}`,
    },
  };
}

export default async function LocalizedDocsLayout({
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
