import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { DocsRelatedExperiences } from "./components/DocsRelatedExperiences";
import { SkipToContent } from "@lurexa/ui/SkipToContent";
import { EcosystemSupportWidget } from "@lurexa/ui/EcosystemSupportWidget";
import { I18nProvider } from "@lurexa/i18n";
import { resolveServerLocale } from "@lurexa/i18n/server";
import "./globals.css";

const geistSans = localFont({ src: "./fonts/GeistVF.woff", variable: "--font-geist-sans", display: "swap" });
const geistMono = localFont({ src: "./fonts/GeistMonoVF.woff", variable: "--font-geist-mono", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#0a1c55",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: { default: "Lurexa Docs", template: "%s | Lurexa Docs" },
  description: "Guidance for building connected learning experiences with Lurexa.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const locale = resolveServerLocale(cookieStore);

  return (
    <html lang={locale} dir="ltr" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <I18nProvider initialLocale={locale}>
          <SkipToContent targetId="main-content" />
          {children}
          <DocsRelatedExperiences />
          <EcosystemSupportWidget />
        </I18nProvider>
      </body>
    </html>
  );
}
