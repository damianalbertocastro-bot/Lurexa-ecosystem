"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { CommandPalette } from "@lurexa/ui/CommandPalette";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale, useTranslation } from "@lurexa/i18n";
import { InsightRelatedExperiences } from "./InsightRelatedExperiences";

const nav = [
  ["Overview", "/"],
  ["Phonemic Heatmaps", "/cohorts"],
  ["Intervention Routing", "/interventions"],
  ["Milestone Reports", "/reports"],
] as const;

export function InsightShell({
  active,
  children,
}: {
  active: string;
  children: React.ReactNode;
}) {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const getNavLabel = (label: string) => {
    if (locale === "es") {
      switch (label) {
        case "Overview": return "Resumen";
        case "Phonemic Heatmaps": return "Mapas fonémicos";
        case "Intervention Routing": return "Intervenciones";
        case "Milestone Reports": return "Informes";
        default: return label;
      }
    }
    if (locale === "fr") {
      switch (label) {
        case "Overview": return "Aperçu";
        case "Phonemic Heatmaps": return "Cartes phonémiques";
        case "Intervention Routing": return "Interventions";
        case "Milestone Reports": return "Rapports";
        default: return label;
      }
    }
    return label;
  };
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<{ displayName: string | null; email: string | null } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [sidebarOpen]);

  useEffect(() => {
    let unsubscribe = () => {};
    void import("@lurexa/backend").then(({ AuthService }) => {
      unsubscribe = AuthService.onUserChanged((u) => {
        setUser(u ? { displayName: u.displayName, email: u.email } : null);
      });
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* SaaS Editorial Header Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle navigation drawer"
            aria-expanded={sidebarOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
          >
            ☰
          </button>

          {/* Logo Brand: Monogram + Wordmark + Badge */}
          <Link
            href="/"
            aria-label="Lurexa Insight home"
            className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-sm shadow-indigo-500/20 text-white">
              <ProductMark product="insight" compact size="sm" />
            </span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Lurexa
              </span>
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase text-indigo-600 border border-indigo-100 dark:bg-indigo-950/60 dark:border-indigo-800/60 dark:text-indigo-300">
                INSIGHT
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav
            className="hidden flex-1 items-center justify-center gap-1.5 lg:flex"
            aria-label="Lurexa Insight navigation"
          >
            {nav.map(([label, href]) => {
              const isActive = active === label;
              return (
                <Link
                  key={label}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-lg px-3.5 py-1.5 text-sm transition-colors ${
                    isActive
                      ? "bg-slate-100 text-slate-950 font-semibold dark:bg-slate-800 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  {getNavLabel(label)}
                </Link>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open search palette"
              className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-800 sm:inline-flex dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <span>{t("nav.search")}</span>
              <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 border border-slate-200 shadow-2xs dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300">
                {t("nav.searchShortcut")}
              </kbd>
            </button>

            {/* Unified Utility Capsule (Proposal 1 Approved) */}
            <div className="hidden md:flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800 p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-slate-200 dark:hover:bg-slate-700" />
              <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
              <EcosystemDropdown currentApp="insight" compact className="border-0 bg-transparent shadow-none" />
            </div>

            {user ? (
              <span className="hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs sm:inline-flex">
                {user.displayName || user.email || "Institutional Lead"}
              </span>
            ) : (
              <Link
                href="/login"
                className="rounded-xl border border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/70 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 shadow-2xs transition hover:bg-indigo-100 dark:hover:bg-indigo-900"
              >
                {t("nav.signIn", "Sign in")}
              </Link>
            )}
          </div>
        </div>

        {/* Mobile slide-out drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={locale === "es" ? "Menú de navegación" : locale === "fr" ? "Menu de navigation" : "Navigation menu"}
              className="flex h-full w-72 max-w-[85vw] flex-col bg-white p-6 shadow-2xl dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">
                    <ProductMark product="insight" inverse compact size="sm" />
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">Insight</span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setSidebarOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
              <nav className="mt-4 flex flex-col gap-1.5">
                {nav.map(([label, href]) => (
                  <Link
                    key={label}
                    href={href}
                    aria-current={active === label ? "page" : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      active === label
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {getNavLabel(label)}
                  </Link>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    setCommandPaletteOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>{t("nav.search")}</span>
                  <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 border border-slate-200 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300">
                    {t("nav.searchShortcut")}
                  </kbd>
                </button>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {locale === "es" ? "Idioma" : locale === "fr" ? "Langue" : "Language"}
                  </span>
                  <LanguageSelector variant="segmented" compact />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {locale === "es" ? "Tema" : locale === "fr" ? "Thème" : "Theme"}
                  </span>
                  <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-slate-100 shadow-none dark:bg-slate-800" />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {locale === "es" ? "Ecosistema" : locale === "fr" ? "Écosystème" : "Ecosystem"}
                  </span>
                  <EcosystemDropdown currentApp="insight" compact className="border-0 bg-transparent shadow-none" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile secondary tab bar */}
        <nav
          className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/80 px-4 py-2 lg:hidden dark:border-slate-800"
          aria-label="Mobile navigation"
        >
          {nav.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              aria-current={active === label ? "page" : undefined}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active === label
                  ? "bg-slate-200/80 text-slate-950 dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {getNavLabel(label)}
            </Link>
          ))}
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>

      <InsightRelatedExperiences />

      <footer className="mt-auto border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-5 py-10 sm:px-8">
          <div className="grid gap-7 md:grid-cols-[1fr_auto]">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-white">
                  <ProductMark product="insight" compact size="sm" />
                </span>
                <span className="font-bold text-slate-900 dark:text-white">Lurexa Insight</span>
              </div>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                {locale === "es"
                  ? "Analítica longitudinal entre productos, radar de velocidad MCER, diagnóstico lingüístico de español dominicano y calibración docente."
                  : locale === "fr"
                    ? "Analytique longitudinale multi-produits, radar de vélocité CECRL, diagnostics linguistiques de l'espagnol dominicain et calibration enseignante."
                    : "Cross-product longitudinal analytics, CEFR velocity radar, Dominican Spanish linguistic diagnostics, and educator grade calibration."}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
              <Link href="/" className="hover:text-slate-900 dark:hover:text-white">{getNavLabel("Overview")}</Link>
              <Link href="/cohorts" className="hover:text-slate-900 dark:hover:text-white">{getNavLabel("Phonemic Heatmaps")}</Link>
              <Link href="/interventions" className="hover:text-slate-900 dark:hover:text-white">{getNavLabel("Intervention Routing")}</Link>
              <Link href="/reports" className="hover:text-slate-900 dark:hover:text-white">{getNavLabel("Milestone Reports")}</Link>
              <a href={getEcosystemUrl("learn")} className="hover:text-indigo-600">Lurexa Learn ↗</a>
              <a href={getEcosystemUrl("teach")} className="hover:text-indigo-600">Lurexa Teach ↗</a>
              <a href={getEcosystemUrl("root")} className="hover:text-indigo-600">
                {locale === "es" ? "Ecosistema ↗" : locale === "fr" ? "Écosystème ↗" : "Ecosystem ↗"}
              </a>
            </div>
          </div>
          <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-200/80 pt-4 pr-14 sm:pr-16 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center">
            <span className="font-semibold">© {new Date().getFullYear()} Lurexa Learning Technologies.</span>
            <LegalFooter variant="inline" />
          </div>
        </div>
      </footer>

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
