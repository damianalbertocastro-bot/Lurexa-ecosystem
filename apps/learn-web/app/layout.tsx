import type { Metadata, Viewport } from "next";
import { LUREXA_THEME_INIT_SCRIPT } from "@lurexa/ui/theme-preference";
import React from "react";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import { TeacherGuidanceBanner } from "./components/TeacherGuidanceBanner";
import { LearnPwaSyncProvider } from "./components/LearnPwaSyncProvider";
import { LearnerLocaleSync } from "./components/LearnerLocaleSync";
import { ToastProvider } from "@lurexa/ui/Toast";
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
    { media: "(prefers-color-scheme: light)", color: "#f7f9ff" },
    { media: "(prefers-color-scheme: dark)", color: "#070e1f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const LEARN_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_LEARN_URL ?? "https://learn.lurexa.org";

export const metadata: Metadata = {
  metadataBase: new URL(LEARN_ORIGIN),
  title: { default: "Lurexa Learn | Adaptive CEFR English Learning (A1–C2)", template: "%s | Lurexa Learn" },
  description: "Courses, instructional classes, enrollments, assignments, assessments, and progress across 144 authored CEFR English lessons (A1–C2) and 6 workplace Career Tracks with curriculum-bound AI study guidance.",
  applicationName: "Lurexa Learn",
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
    title: "Lurexa Learn",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const locale = resolveServerLocale(cookieStore);

  return (
    <html lang={locale} dir="ltr" data-scroll-behavior="smooth" className={`${inter.variable} overflow-x-clip w-full max-w-full`} suppressHydrationWarning data-product="learn">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: LUREXA_THEME_INIT_SCRIPT,
          }}
        />
      </head>
      <body className="antialiased bg-[var(--lx-canvas)] text-[var(--lx-ink)] overflow-x-clip w-full max-w-full">
        <I18nProvider initialLocale={locale}>
          <LearnerLocaleSync />
          <SkipToContent targetId="main-content" />
          <WebVitalsReporter surface="learn-web" endpoint="/api/telemetry/web-vitals" />
          <LearnPwaSyncProvider>
            <ToastProvider>
              {children}
              <TeacherGuidanceBanner />
              <PwaExperienceBanner appName="Lurexa Learn" requiresMicrophone />
              <EcosystemSupportWidget />
            </ToastProvider>
          </LearnPwaSyncProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
