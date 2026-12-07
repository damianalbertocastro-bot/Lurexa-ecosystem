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
    default: "Lurexa Learning Technologies",
    template: "%s | Lurexa",
  },
  description:
    "The Lurexa intelligent learning ecosystem: connected products for learners, educators, institutions, learning intelligence, and content creation.",
  applicationName: "Lurexa",
  manifest: "/manifest.json",
  alternates: {
    canonical: `${WEB_ORIGIN}/${DEFAULT_LOCALE}`,
    languages: buildLocaleAlternates(WEB_ORIGIN, "/"),
  },
  openGraph: {
    type: "website",
    siteName: "Lurexa Learning Technologies",
    title: "Lurexa Learning Technologies",
    description:
      "One learner. One evolving model. Connected intelligent learning products powered by Lurexa Core & Mind.",
    url: WEB_ORIGIN,
  },
  twitter: {
    card: "summary_large_image",
    title: "Lurexa Learning Technologies",
    description:
      "Connected intelligent learning products for learners, educators, and institutions.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lurexa",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={DEFAULT_LOCALE} dir="ltr" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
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
