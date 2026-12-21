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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8ff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1128" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(WEB_ORIGIN),
  title: {
    default: "Lurexa Learning Technologies — Intelligent English Learning Ecosystem",
    template: "%s | Lurexa",
  },
  description:
    "Lurexa Learning Technologies — An intelligent, AI-assisted English learning and education ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin.",
  keywords: [
    "Lurexa Learning Technologies",
    "English learning ecosystem",
    "CEFR English curriculum",
    "AI-assisted English learning",
    "Dominican Spanish English pronunciation",
    "workplace English training",
    "educator professional development",
  ],
  applicationName: "Lurexa",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  alternates: {
    canonical: `${WEB_ORIGIN}/${DEFAULT_LOCALE}`,
    languages: buildLocaleAlternates(WEB_ORIGIN, "/"),
  },
  openGraph: {
    type: "website",
    siteName: "Lurexa Learning Technologies",
    title: "Lurexa Learning Technologies — Intelligent English Learning Ecosystem",
    description:
      "Lurexa Learning Technologies — An intelligent, AI-assisted English learning and education ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin.",
    url: WEB_ORIGIN,
  },
  twitter: {
    card: "summary_large_image",
    title: "Lurexa Learning Technologies — Intelligent English Learning Ecosystem",
    description:
      "Lurexa Learning Technologies — An intelligent, AI-assisted English learning and education ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin.",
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
        "Lurexa Learning Technologies — An intelligent, AI-assisted English learning and education ecosystem connecting Learn (144 authored CEFR lessons and 6 workplace Career Tracks), Coach (48 speaking and pronunciation packs), Teach (6 proprietary educator PD courses), Studio, Insight, and Admin.",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Santo Domingo",
        addressRegion: "Distrito Nacional",
        addressCountry: "DO",
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "Lurexa Learning Ecosystem",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, PWA",
      url: WEB_ORIGIN,
      description:
        "An intelligent, AI-assisted English learning and education ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin with persistent CEFR mastery evidence, commercial Google Cloud speech synthesis, and human educator oversight.",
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
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("lurexa-theme")||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="antialiased bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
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
