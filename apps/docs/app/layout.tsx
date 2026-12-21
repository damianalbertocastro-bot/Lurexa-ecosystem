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

const DOCS_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_DOCS_URL ?? "https://docs.lurexa.org";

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
  metadataBase: new URL(DOCS_ORIGIN),
  title: { default: "Lurexa Docs", template: "%s | Lurexa Docs" },
  description: "Guidance for building connected learning experiences with Lurexa.",
  applicationName: "Lurexa Docs",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lurexa Docs",
  },
  alternates: {
    canonical: `${DOCS_ORIGIN}/${DEFAULT_LOCALE}`,
    languages: buildLocaleAlternates(DOCS_ORIGIN, "/"),
  },
  openGraph: {
    type: "website",
    siteName: "Lurexa Docs",
    title: "Lurexa Docs",
    description: "Authoritative ecosystem documentation for Lurexa Core, Mind, Curriculum, Products, and Engineering.",
    url: DOCS_ORIGIN,
  },
  twitter: {
    card: "summary_large_image",
    title: "Lurexa Docs",
    description: "Authoritative ecosystem documentation for Lurexa Learning Technologies.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={DEFAULT_LOCALE} dir="ltr" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("lurexa-theme")||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <I18nProvider initialLocale={DEFAULT_LOCALE}>
          <SkipToContent targetId="main-content" />
          <WebVitalsReporter surface="docs" endpoint="/api/telemetry/web-vitals" />
          {children}
          <EcosystemSupportWidget />
        </I18nProvider>
      </body>
    </html>
  );
}
