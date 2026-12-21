"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { CommandPalette } from "@lurexa/ui/CommandPalette";
import { Button } from "@lurexa/ui/button";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useLocale, useTranslation } from "@lurexa/i18n";
import { StudioRelatedExperiences } from "./StudioRelatedExperiences";

const nav = [
  ["Dashboard", "/"],
  ["Author Workbench", "/author"],
  ["Governed Catalog", "/catalog"],
  ["CEFR Linter", "/linter"],
  ["Profile", "/profile"],
] as const;

export function StudioShell({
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
        case "Dashboard": return "Panel";
        case "Author Workbench": return "Mesa de autoría";
        case "Governed Catalog": return "Catálogo";
        case "CEFR Linter": return "Verificador MCER";
        case "Profile": return "Perfil";
        default: return label;
      }
    }
    if (locale === "fr") {
      switch (label) {
        case "Dashboard": return "Tableau de bord";
        case "Author Workbench": return "Atelier d’auteur";
        case "Governed Catalog": return "Catalogue";
        case "CEFR Linter": return "Analyseur CECRL";
        case "Profile": return "Profil";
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
    <div className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-5 py-3 sm:px-8">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle navigation drawer"
            aria-expanded={sidebarOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-0 text-[var(--lx-ink)] lg:hidden"
          >
            ☰
          </Button>

          <Link
            href="/"
            aria-label="Lurexa Studio home"
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-primary)]"
          >
            <span className="hidden sm:inline-flex">
              <ProductMark product="studio" />
            </span>
            <span className="inline-flex sm:hidden">
              <ProductMark product="studio" compact />
            </span>
          </Link>

          <nav
            className="hidden flex-1 items-center justify-center gap-1 lg:flex"
            aria-label="Lurexa Studio navigation"
          >
            {nav.map(([label, href]) => (
              <Link
                key={label}
                href={href}
                aria-current={active === label ? "page" : undefined}
                className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-black transition ${
                  active === label
                    ? "bg-[var(--lx-canvas)] text-[var(--lx-primary)] shadow-xs"
                    : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {getNavLabel(label)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open search palette"
              className="hidden items-center gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-muted)] shadow-xs transition hover:border-[var(--lx-border)] hover:text-[var(--lx-ink)] xl:inline-flex"
            >
              <span>{t("nav.search")}</span>
              <kbd className="rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 shadow-xs dark:bg-slate-800">
                {t("nav.searchShortcut")}
              </kbd>
            </Button>

            {/* Unified Utility Capsule (Proposal 1 Approved) */}
            <div className="hidden md:flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="studio" compact className="border-0 bg-transparent shadow-none" />
            </div>

            <Link
              href="/author"
              className="inline-flex min-h-9 shrink-0 whitespace-nowrap items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 py-1.5 text-xs font-black text-white shadow-xs transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              + {t("nav.newAsset")}
            </Link>

            {user ? (
              <Link
                href="/profile"
                className="hidden shrink-0 whitespace-nowrap rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-ink)] shadow-2xs transition hover:bg-[var(--lx-canvas)] sm:inline-flex"
              >
                {user.displayName || "Profile"}
              </Link>
            ) : (
              <Link
                href="/login"
                className="shrink-0 whitespace-nowrap rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-ink)] shadow-2xs transition hover:border-[var(--lx-primary)] hover:text-[var(--lx-primary)]"
              >
                {t("nav.signIn", "Sign in")}
              </Link>
            )}
          </div>
        </div>

        {/* Mobile slide-out drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" aria-hidden="true" />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={locale === "es" ? "Menú de navegación" : locale === "fr" ? "Menu de navigation" : "Navigation menu"}
              className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-4">
                <ProductMark product="studio" size="sm" />
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Close navigation drawer"
                  onClick={() => setSidebarOpen(false)}
                  className="h-9 w-9 rounded-lg p-0 text-xs text-[var(--lx-ink)]"
                >
                  <span aria-hidden="true">✕</span>
                </Button>
              </div>
              <nav className="mt-4 flex flex-col gap-1.5" aria-label="Studio drawer navigation">
                {nav.map(([label, href]) => (
                  <Link
                    key={label}
                    href={href}
                    aria-current={active === label ? "page" : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                      active === label
                        ? "bg-[var(--lx-primary)] text-white"
                        : "text-[var(--lx-ink)] hover:bg-[var(--lx-canvas)]"
                    }`}
                  >
                    {getNavLabel(label)}
                  </Link>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-3 border-t border-[var(--lx-border)] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setSidebarOpen(false);
                    setCommandPaletteOpen(true);
                  }}
                  className="w-full justify-between rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-semibold text-[var(--lx-ink)]"
                >
                  <span>{t("nav.search")}</span>
                  <kbd className="rounded bg-[var(--lx-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--lx-muted)]">
                    {t("nav.searchShortcut")}
                  </kbd>
                </Button>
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
                  <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-[var(--lx-canvas)] shadow-none" />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                    {locale === "es" ? "Ecosistema" : locale === "fr" ? "Écosystème" : "Ecosystem"}
                  </span>
                  <EcosystemDropdown currentApp="studio" compact className="border-0 bg-transparent shadow-none" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Navigation */}
        <nav
          className="flex items-center gap-1 overflow-x-auto border-t border-[var(--lx-border)] px-4 py-2 lg:hidden"
          aria-label="Mobile navigation"
        >
          {nav.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              aria-current={active === label ? "page" : undefined}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                active === label
                  ? "bg-[var(--lx-canvas)] text-[var(--lx-primary)]"
                  : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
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

      <StudioRelatedExperiences />

      <LegalFooter variant="bar" className="mt-auto" />

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
