import type { Metadata, Viewport } from "next";
import { LUREXA_THEME_INIT_SCRIPT } from "@lurexa/ui/theme-preference";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import { TeachAuthProvider } from "./components/TeachAuthProvider";
import { ToastProvider } from "@lurexa/ui/Toast";
import { SkipToContent } from "@lurexa/ui/SkipToContent";
import { EcosystemSupportWidget } from "@lurexa/ui/EcosystemSupportWidget";
import { WebVitalsReporter } from "@lurexa/ui/WebVitalsReporter";
import { PwaOfflineSyncProvider } from "@lurexa/ui/PwaOfflineSyncProvider";
import { PwaExperienceBanner } from "@lurexa/ui/PwaExperienceBanner";
import { I18nProvider } from "@lurexa/i18n";
import { resolveServerLocale } from "@lurexa/i18n/server";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-sans",
});

const TEACH_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_TEACH_URL ?? "https://teach.lurexa.org";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a18" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(TEACH_ORIGIN),
  title: { default: "Lurexa Teach | Educator Professional Development & Credentials", template: "%s | Lurexa Teach" },
  description: "Educator-development pathways across 6 proprietary courses (T1–T5 + Contrastive Phonology), classroom practice simulation, reflection, and portfolios awarding private Lurexa PD certificates.",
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
    title: "Lurexa Teach",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const locale = resolveServerLocale(cookieStore);

  return (
    <html lang={locale} dir="ltr" data-scroll-behavior="smooth" className={`${inter.variable} antialiased`} suppressHydrationWarning data-product="teach">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: LUREXA_THEME_INIT_SCRIPT,
          }}
        />
      </head>
      <body>
        <I18nProvider initialLocale={locale}>
          <SkipToContent targetId="main-content" />
          <WebVitalsReporter surface="teach-web" endpoint="/api/telemetry/web-vitals" />
          <PwaOfflineSyncProvider>
            <ToastProvider>
              <TeachAuthProvider>
                {children}
                <PwaExperienceBanner appName="Lurexa Teach" />
                <EcosystemSupportWidget />
              </TeachAuthProvider>
            </ToastProvider>
          </PwaOfflineSyncProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
