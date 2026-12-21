import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import { ToastProvider } from "@lurexa/ui/Toast";
import { CoachPwaSyncProvider } from "./components/CoachPwaSyncProvider";
import { SkipToContent } from "@lurexa/ui/SkipToContent";
import { EcosystemSupportWidget } from "@lurexa/ui/EcosystemSupportWidget";
import { WebVitalsReporter } from "@lurexa/ui/WebVitalsReporter";
import { PwaExperienceBanner } from "@lurexa/ui/PwaExperienceBanner";
import { I18nProvider } from "@lurexa/i18n";
import { resolveServerLocale } from "@lurexa/i18n/server";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-sans",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8ff" },
    { media: "(prefers-color-scheme: dark)", color: "#071d67" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const COACH_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? "https://coach.lurexa.org";

export const metadata: Metadata = {
  metadataBase: new URL(COACH_ORIGIN),
  title: {
    default: "Lurexa Coach | Speaking & Pronunciation Practice Simulations",
    template: "%s | Lurexa Coach",
  },
  description:
    "Speaking sessions, pronunciation practice, 48 structured workplace and CEFR simulation packs, and Spanish-to-English phonological intelligibility feedback powered by commercial Google Cloud speech synthesis.",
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
    title: "Lurexa Coach",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const locale = resolveServerLocale(cookieStore);

  return (
    <html lang={locale} dir="ltr" data-scroll-behavior="smooth" className={`${inter.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("lurexa-theme")||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <I18nProvider initialLocale={locale}>
          <SkipToContent targetId="main-content" />
          <WebVitalsReporter surface="coach-web" endpoint="/api/telemetry/web-vitals" />
          <CoachPwaSyncProvider>
            <ToastProvider>
              {children}
              <PwaExperienceBanner appName="Lurexa Coach" requiresMicrophone />
              <EcosystemSupportWidget />
            </ToastProvider>
          </CoachPwaSyncProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
