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
    <div className="flex min-h-screen flex-col justify-between bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      {/* SaaS Editorial Header Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle navigation drawer"
            aria-expanded={sidebarOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] text-[var(--lx-ink)] hover:bg-[var(--lx-surface-tint)] lg:hidden"
          >
            ☰
          </button>

          {/* Logo Brand: Monogram + Wordmark + Badge */}
          <Link
            href="/"
            aria-label="Lurexa Insight home"
            className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] shadow-sm text-white">
              <ProductMark product="insight" compact size="sm" />
            </span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-[var(--lx-ink)]">
                Lurexa
              </span>
              <span className="rounded-md border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase text-[var(--lx-primary-text)]">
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
                      ? "bg-[var(--lx-surface-tint)] text-[var(--lx-ink)] font-semibold"
                      : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)] font-medium"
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
              className="hidden items-center gap-2 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] px-3 py-1.5 text-xs text-[var(--lx-muted)] shadow-2xs transition hover:border-[var(--lx-primary)] hover:text-[var(--lx-ink)] sm:inline-flex"
            >
              <span>{t("nav.search")}</span>
              <kbd className="rounded border border-[var(--lx-border)] bg-[var(--lx-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--lx-muted)] shadow-2xs">
                {t("nav.searchShortcut")}
              </kbd>
            </button>

            {/* Unified Utility Capsule (Proposal 1 Approved) */}
            <div className="hidden md:flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="insight" compact className="border-0 bg-transparent shadow-none" />
            </div>

            {user ? (
              <span className="hidden rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-bold text-[var(--lx-ink)] shadow-2xs sm:inline-flex">
                {user.displayName || user.email || "Institutional Lead"}
              </span>
            ) : (
              <Link
                href="/login"
                className="rounded-xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] px-3 py-1.5 text-xs font-bold text-[var(--lx-primary-text)] shadow-2xs transition hover:bg-[var(--lx-surface-elevated)]"
              >
                {t("nav.signIn", "Sign in")}
              </Link>
            )}
          </div>
        </div>

        {/* Mobile secondary tab bar */}
        <nav
          className="flex items-center gap-1 overflow-x-auto scrollbar-none border-t border-[var(--lx-border)] px-4 py-2 lg:hidden"
          aria-label="Mobile navigation"
        >
          {nav.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              aria-current={active === label ? "page" : undefined}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active === label
                  ? "bg-[var(--lx-surface-tint)] text-[var(--lx-ink)]"
                  : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
              }`}
            >
              {getNavLabel(label)}
            </Link>
          ))}
        </nav>
      </header>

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
            className="flex h-[100dvh] w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-4">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--lx-primary)] text-white">
                  <ProductMark product="insight" inverse compact size="sm" />
                </span>
                <span className="font-bold text-[var(--lx-ink)]">Insight</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setSidebarOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs text-[var(--lx-muted)] hover:bg-[var(--lx-surface-elevated)] hover:text-[var(--lx-ink)]"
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
                      ? "bg-[var(--lx-surface-tint)] text-[var(--lx-primary-text)]"
                      : "text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)]"
                  }`}
                >
                  {getNavLabel(label)}
                </Link>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-3 border-t border-[var(--lx-border)] pt-4">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setCommandPaletteOpen(true);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--lx-ink)]"
              >
                <span>{t("nav.search")}</span>
                <kbd className="rounded border border-[var(--lx-border)] bg-[var(--lx-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--lx-muted)]">
                  {t("nav.searchShortcut")}
                </kbd>
              </button>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                  {locale === "es" ? "Idioma" : locale === "fr" ? "Langue" : "Language"}
                </span>
                <LanguageSelector variant="segmented" compact />
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                  {locale === "es" ? "Tema" : locale === "fr" ? "Thème" : "Theme"}
                </span>
                <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-[var(--lx-surface-elevated)] shadow-none hover:bg-[var(--lx-surface-tint)]" />
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                  {locale === "es" ? "Ecosistema" : locale === "fr" ? "Écosystème" : "Ecosystem"}
                </span>
                <EcosystemDropdown currentApp="insight" compact className="border-0 bg-transparent shadow-none" />
              </div>
            </div>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>

      <InsightRelatedExperiences />

      <footer className="mt-auto border-t border-[var(--lx-border)] bg-[var(--lx-surface)]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-5 py-10 sm:px-8">
          <div className="grid gap-7 md:grid-cols-[1fr_auto]">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--lx-primary)] text-white">
                  <ProductMark product="insight" compact size="sm" />
                </span>
                <span className="font-bold text-[var(--lx-ink)]">Lurexa Insight</span>
              </div>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--lx-muted)]">
                {locale === "es"
                  ? "Analítica longitudinal entre productos, radar de velocidad MCER, diagnóstico lingüístico de español dominicano y calibración docente."
                  : locale === "fr"
                    ? "Analytique longitudinale multi-produits, radar de vélocité CECRL, diagnostics linguistiques de l'espagnol dominicain et calibration enseignante."
                    : "Cross-product longitudinal analytics, CEFR velocity radar, Dominican Spanish linguistic diagnostics, and educator grade calibration."}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold text-[var(--lx-muted)]">
              <Link href="/" className="hover:text-[var(--lx-ink)]">{getNavLabel("Overview")}</Link>
              <Link href="/cohorts" className="hover:text-[var(--lx-ink)]">{getNavLabel("Phonemic Heatmaps")}</Link>
              <Link href="/interventions" className="hover:text-[var(--lx-ink)]">{getNavLabel("Intervention Routing")}</Link>
              <Link href="/reports" className="hover:text-[var(--lx-ink)]">{getNavLabel("Milestone Reports")}</Link>
              <a href={getEcosystemUrl("learn")} className="hover:text-[var(--lx-primary-text)]">Lurexa Learn ↗</a>
              <a href={getEcosystemUrl("teach")} className="hover:text-[var(--lx-primary-text)]">Lurexa Teach ↗</a>
              <a href={getEcosystemUrl("root")} className="hover:text-[var(--lx-primary-text)]">
                {locale === "es" ? "Ecosistema ↗" : locale === "fr" ? "Écosystème ↗" : "Ecosystem ↗"}
              </a>
            </div>
          </div>
          <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--lx-border)] pt-4 pr-14 sm:pr-16 text-xs text-[var(--lx-muted)] sm:flex-row sm:items-center">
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
