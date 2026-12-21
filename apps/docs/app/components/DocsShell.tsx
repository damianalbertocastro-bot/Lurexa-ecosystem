"use client";

import Link from "next/link";
import { DocsMark } from "@lurexa/ui/DocsMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useLocale, useTranslation, localizePathname } from "@lurexa/i18n";

const sections = [
  ["Architecture", "/architecture"],
  ["Product", "/product"],
  ["Curriculum", "/curriculum"],
  ["Engineering", "/engineering"],
  ["Governance", "/governance"],
  ["Design", "/design"],
] as const;

export function DocsShell({ active, children }: { active?: string; children: React.ReactNode }) {
  const { locale } = useLocale();
  const { t } = useTranslation();

  const homeHref = localizePathname(locale, "/");
  const searchHref = localizePathname(locale, "/search");

  const getSectionLabel = (label: string) => {
    switch (label) {
      case "Architecture": return t("docs.navArchitecture");
      case "Product": return t("docs.navProduct");
      case "Curriculum": return t("docs.navCurriculum");
      case "Engineering": return t("docs.navEngineering");
      case "Governance": return t("docs.navGovernance");
      case "Design": return t("docs.navDesign");
      default: return label;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--lx-surface)] text-[var(--color-brand-navy)]">
      <header className="sticky top-0 z-50 border-b border-[var(--lx-surface)]/90 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1480px] items-center gap-4 px-5 py-3 sm:px-8">
          <Link href={homeHref} className="flex min-h-11 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]" aria-label="Lurexa Docs home">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-canvas)] to-[var(--lx-surface)] shadow-[0_8px_20px_rgba(69,63,175,.10)]"><DocsMark compact /></span>
            <span><b className="block text-lg font-black tracking-[-.055em]">Lurexa <span className="text-[var(--lx-secondary)]">Docs</span></b><span className="hidden text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)] sm:block">Ecosystem knowledge base</span></span>
          </Link>
          <nav className="hidden flex-1 items-center justify-center gap-1 xl:flex" aria-label="Documentation sections">
            {sections.map(([label, href]) => (
              <Link key={label} href={localizePathname(locale, href)} aria-current={active === label ? "page" : undefined} className={`rounded-xl px-3 py-2.5 text-sm font-extrabold transition ${active === label ? "bg-[var(--lx-surface)] text-[var(--lx-primary)]" : "text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--color-brand-navy)]"}`}>
                {getSectionLabel(label)}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href={searchHref} aria-label="Search Lurexa Docs" className="inline-flex min-h-11 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-extrabold text-[var(--lx-secondary)] transition hover:border-[var(--lx-border)] hover:bg-white">
              <span aria-hidden="true">⌕</span>
              <span className="ml-2 hidden sm:inline">{t("nav.search")}</span>
            </Link>
            {/* Unified Utility Capsule (Language + Theme + Ecosystem) */}
            <div className="flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="docs" compact className="border-0 bg-transparent shadow-none" />
            </div>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1480px] gap-2 overflow-x-auto px-5 pb-3 xl:hidden" aria-label="Documentation mobile sections">
          {sections.map(([label, href]) => (
            <Link key={label} href={localizePathname(locale, href)} aria-current={active === label ? "page" : undefined} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-extrabold ${active === label ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white" : "border-[var(--lx-border)] bg-white text-[var(--lx-primary)]"}`}>
              {getSectionLabel(label)}
            </Link>
          ))}
        </nav>
      </header>
      {children}
      <footer className="border-t border-[var(--lx-surface)] bg-white dark:border-[var(--lx-border)] dark:bg-[var(--lx-surface)]">
        <div className="mx-auto flex max-w-[1480px] flex-col gap-5 px-5 py-9 sm:px-8">
          <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <DocsMark />
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--lx-muted)]">A rendered and searchable view over the canonical repository documentation in <code>Docs/</code>.</p>
            </div>
            <div className="text-left md:text-right">
              <Link href={searchHref} className="text-sm font-extrabold text-[var(--lx-secondary)]">{t("docs.searchDocs")}</Link>
              <p className="mt-2 text-xs font-bold text-[var(--lx-muted)]">Lurexa Learning Technologies · Canonical-source documentation</p>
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
