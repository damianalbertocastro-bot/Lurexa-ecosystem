import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import { TeachAuthProvider } from "./components/TeachAuthProvider";
import { ToastProvider } from "@lurexa/ui/Toast";
import { SkipToContent } from "@lurexa/ui/SkipToContent";
import { EcosystemSupportWidget } from "@lurexa/ui/EcosystemSupportWidget";
import { WebVitalsReporter } from "@lurexa/ui/WebVitalsReporter";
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
  themeColor: "#0a1c55",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(TEACH_ORIGIN),
  title: { default: "Lurexa Teach | Proprietary Educator LMS & Micro-Credentials", template: "%s | Lurexa Teach" },
  description: "6 proprietary educator development courses (T1–T5 + Contrastive Phonology), CEFR proficiency growth, structured classroom practice, and verifiable Lurexa credentials.",
  manifest: "/manifest.json",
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
          <WebVitalsReporter surface="teach-web" endpoint="/api/telemetry/web-vitals" />
          <ToastProvider>
            <TeachAuthProvider>
              {children}
              <EcosystemSupportWidget />
            </TeachAuthProvider>
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
