"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DocsMark } from "@lurexa/ui/DocsMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useLocale, useTranslation, localizePathname } from "@lurexa/i18n";
import { DocsRelatedExperiences } from "./DocsRelatedExperiences";

const sections = [
  ["Architecture", "/architecture"],
  ["Product", "/product"],
  ["Curriculum", "/curriculum"],
  ["Engineering", "/engineering"],
  ["Governance", "/governance"],
  ["Design", "/design"],
  ["Legal", "/legal"],
] as const;

export function DocsShell({ active, showRelated = true, children }: { active?: string; showRelated?: boolean; children: React.ReactNode }) {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const [mobileUtilityOpen, setMobileUtilityOpen] = useState(false);
  const mobileUtilityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileUtilityOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (mobileUtilityRef.current && !mobileUtilityRef.current.contains(e.target as Node)) {
        setMobileUtilityOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileUtilityOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileUtilityOpen]);

  const homeHref = localizePathname(locale, "/");
  const searchHref = localizePathname(locale, "/search");
  const languageLabel = locale === "es" ? "Idioma" : locale === "fr" ? "Langue" : "Language";
  const themeLabel = locale === "es" ? "Tema" : locale === "fr" ? "Thème" : "Theme";
  const ecosystemLabel = locale === "es" ? "Ecosistema" : locale === "fr" ? "Écosystème" : "Ecosystem";

  const getSectionLabel = (label: string) => {
    switch (label) {
      case "Architecture": return t("docs.navArchitecture");
      case "Product": return t("docs.navProduct");
      case "Curriculum": return t("docs.navCurriculum");
      case "Engineering": return t("docs.navEngineering");
      case "Governance": return t("docs.navGovernance");
      case "Design": return t("docs.navDesign");
      case "Legal": return locale === "es" ? "Legal" : locale === "fr" ? "Mentions légales" : "Legal";
      default: return label;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      <header className="sticky top-0 z-50 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1480px] items-center gap-4 px-5 py-3 sm:px-8">
          <Link href={homeHref} className="flex min-h-11 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]" aria-label="Lurexa Docs home">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-canvas)] to-[var(--lx-surface)] shadow-[0_8px_20px_rgba(69,63,175,.10)]"><DocsMark compact /></span>
            <span><b className="block text-lg font-black tracking-[-.055em]">Lurexa <span className="text-[var(--lx-secondary)]">Docs</span></b><span className="hidden text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)] sm:block">{locale === "es" ? "Base de conocimiento del ecosistema" : locale === "fr" ? "Base de connaissances de l'écosystème" : "Ecosystem knowledge base"}</span></span>
          </Link>
          <nav className="hidden flex-1 items-center justify-center gap-1 xl:flex" aria-label="Documentation sections">
            {sections.map(([label, href]) => (
              <Link key={label} href={localizePathname(locale, href)} aria-current={active === label ? "page" : undefined} className={`rounded-xl px-3 py-2.5 text-sm font-extrabold transition ${active === label ? "bg-[var(--lx-canvas)] text-[var(--lx-primary)]" : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"}`}>
                {getSectionLabel(label)}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href={searchHref} aria-label="Search Lurexa Docs" className="inline-flex min-h-11 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-extrabold text-[var(--lx-secondary)] transition hover:border-[var(--lx-border)] hover:bg-[var(--lx-surface)]">
              <span aria-hidden="true">⌕</span>
              <span className="ml-2 hidden sm:inline">{t("nav.search")}</span>
            </Link>
            {/* Unified Utility Capsule (Language + Theme + Ecosystem) */}
            <div className="hidden sm:flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="docs" compact className="border-0 bg-transparent shadow-none" />
            </div>
            {/* Mobile Compact Utility Popover */}
            <div ref={mobileUtilityRef} className="relative sm:hidden">
              <button
                type="button"
                onClick={() => setMobileUtilityOpen((prev) => !prev)}
                aria-expanded={mobileUtilityOpen}
                aria-label={locale === "es" ? "Controles de idioma, tema y ecosistema" : locale === "fr" ? "Paramètres de langue, thème et écosystème" : "Language, theme, and ecosystem controls"}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-base font-bold text-[var(--lx-ink)] shadow-2xs transition hover:bg-[var(--lx-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]"
              >
                <span aria-hidden="true">⚙</span>
              </button>
              {mobileUtilityOpen && (
                <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 shadow-2xl z-50 animate-scale-in">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 px-1 py-1">
                      <span className="text-[11px] font-bold text-[var(--lx-muted)]">{languageLabel}</span>
                      <LanguageSelector variant="segmented" compact />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-1 py-1">
                      <span className="text-[11px] font-bold text-[var(--lx-muted)]">{themeLabel}</span>
                      <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-[var(--lx-canvas)] shadow-none" />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-1 py-1">
                      <span className="text-[11px] font-bold text-[var(--lx-muted)]">{ecosystemLabel}</span>
                      <EcosystemDropdown currentApp="docs" compact className="border-0 bg-transparent shadow-none" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1480px] gap-2 overflow-x-auto px-5 pb-3 xl:hidden" aria-label="Documentation mobile sections">
          {sections.map(([label, href]) => (
            <Link key={label} href={localizePathname(locale, href)} aria-current={active === label ? "page" : undefined} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-extrabold ${active === label ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white" : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-primary)]"}`}>
              {getSectionLabel(label)}
            </Link>
          ))}
        </nav>
      </header>
      {children}
      {showRelated && <DocsRelatedExperiences />}
      <footer className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)]">
        <div className="mx-auto flex max-w-[1480px] flex-col gap-5 px-5 py-9 sm:px-8">
          <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <DocsMark />
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--lx-muted)]">
                {locale === "es" ? (
                  <>Guías públicas seleccionadas sobre arquitectura, producto, pedagogía, diseño y políticas de Lurexa.</>
                ) : locale === "fr" ? (
                  <>Guides publics sélectionnés sur l’architecture, les produits, la pédagogie, le design et les politiques de Lurexa.</>
                ) : (
                  <>Curated public guides covering Lurexa architecture, products, pedagogy, design standards, and policies.</>
                )}
              </p>
            </div>
            <div className="text-left md:text-right">
              <Link href={searchHref} className="text-sm font-extrabold text-[var(--lx-secondary)]">{t("docs.searchDocs")}</Link>
              <p className="mt-2 text-xs font-bold text-[var(--lx-muted)]">
                {locale === "es"
                  ? "Lurexa Learning Technologies · Documentación pública seleccionada"
                  : locale === "fr"
                    ? "Lurexa Learning Technologies · Documentation publique sélectionnée"
                    : "Lurexa Learning Technologies · Curated public documentation"}
              </p>
            </div>
          </div>
          <div className="flex justify-start border-t border-[var(--lx-border)]/70 pt-4 md:justify-end">
            <LegalFooter variant="inline" />
          </div>
        </div>
      </footer>
    </div>
  );
}
