import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SkipToContent } from "@lurexa/ui/SkipToContent";
import { EcosystemSupportWidget } from "@lurexa/ui/EcosystemSupportWidget";
import { WebVitalsReporter } from "@lurexa/ui/WebVitalsReporter";
import { I18nProvider } from "@lurexa/i18n";
import { buildLocaleAlternates, DEFAULT_LOCALE } from "@lurexa/i18n/server";
import "./globals.css";

const geistSans = localFont({ src: "./fonts/GeistVF.woff", variable: "--font-geist-sans", display: "swap" });
const geistMono = localFont({ src: "./fonts/GeistMonoVF.woff", variable: "--font-geist-mono", display: "swap" });

const WEB_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org";

export const viewport: Viewport = {
  themeColor: "#0a1c55",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(WEB_ORIGIN),
  title: {
    default: "Lurexa | Structured CEFR English LMS & Workplace Curriculum",
    template: "%s | Lurexa",
  },
  description:
    "Proprietary CEFR A1–C2 English LMS featuring 144 human-authored lessons, 6 workplace Career Tracks, 48 pre-scripted speaking & pronunciation scenarios, and 6 educator development courses.",
  keywords: [
    "CEFR English LMS",
    "structured English curriculum",
    "workplace English training",
    "BPO English curriculum",
    "Dominican Spanish English pronunciation",
    "educator professional development",
    "Lurexa Learning Technologies",
  ],
  applicationName: "Lurexa",
  manifest: "/manifest.json",
  alternates: {
    canonical: `${WEB_ORIGIN}/${DEFAULT_LOCALE}`,
    languages: buildLocaleAlternates(WEB_ORIGIN, "/"),
  },
  openGraph: {
    type: "website",
    siteName: "Lurexa Learning Technologies",
    title: "Lurexa | Structured CEFR English LMS & Workplace Curriculum",
    description:
      "144 human-authored CEFR lessons (A1–C2), 6 workplace Career Tracks, 48 pre-scripted speaking & pronunciation simulations, and 6 proprietary educator courses.",
    url: WEB_ORIGIN,
  },
  twitter: {
    card: "summary_large_image",
    title: "Lurexa | Structured CEFR English LMS & Workplace Curriculum",
    description:
      "Structured CEFR A1–C2 English LMS with 144 lessons, 6 workplace Career Tracks, 48 speaking scenarios, and 6 educator courses.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lurexa",
  },
};

const LUREXA_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      name: "Lurexa Learning Technologies",
      url: WEB_ORIGIN,
      email: "support@lurexa.org",
      description:
        "Structured CEFR A1–C2 English LMS and workplace curriculum platform with 144 human-authored lessons, 6 workplace Career Tracks, 48 guided speaking scenarios, and 6 proprietary educator courses.",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Santo Domingo",
        addressRegion: "Distrito Nacional",
        addressCountry: "DO",
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "Lurexa English LMS",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, PWA",
      url: WEB_ORIGIN,
      description:
        "Proprietary CEFR A1–C2 English learning management system with 144 structured lessons, 6 Career Tracks, 48 guided pronunciation simulations using commercial Google Cloud TTS, and 6 educator development courses.",
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "USD",
        lowPrice: "0",
        highPrice: "69.00",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={DEFAULT_LOCALE} dir="ltr" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(LUREXA_JSON_LD).replace(/</g, "\\u003c"),
          }}
        />
        <I18nProvider initialLocale={DEFAULT_LOCALE}>
          <SkipToContent targetId="main-content" />
          <WebVitalsReporter surface="web" endpoint="/api/telemetry/web-vitals" />
          {children}
          <EcosystemSupportWidget />
        </I18nProvider>
      </body>
    </html>
  );
}
