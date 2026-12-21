"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { CommandPalette } from "@lurexa/ui/CommandPalette";
import {
  LearnerMobileBottomBar,
  type LearnerBottomBarTab,
} from "@lurexa/ui/navigation";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useTeachAuth } from "./TeachAuthProvider";
import { Button } from "@lurexa/ui/button";
import { TeachRelatedExperiences } from "./TeachRelatedExperiences";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useLocale, useTranslation } from "@lurexa/i18n";

const ecosystemUrl = getEcosystemUrl("root");
const nav = [
  ["Home", "/"],
  ["Dashboard", "/dashboard"],
  ["Learning", "/courses"],
  ["Growth Plan", "/growth-plan"],
  ["Evidence", "/growth"],
  ["Community", "/community"],
  ["Assessment", "/assessment"],
  ["Credentials", "/certifications"],
] as const;

export function TeachShell({ active, children }: { active: string; children: React.ReactNode }) {
  const { user, profile, isApprover, canReviewEvidence, canAssessEducators, loading, logout } = useTeachAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { locale } = useLocale();
  const { t } = useTranslation();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const signOut = async () => {
    await logout();
    router.replace("/");
  };
  const getNavLabel = (label: string) => {
    switch (label) {
      case "Home": return t("nav.home");
      case "Dashboard": return t("nav.dashboard");
      case "Learning": return t("nav.learning");
      case "Growth Plan": return t("nav.growthPlan");
      case "Evidence": return t("nav.evidence");
      case "Community": return t("nav.community");
      case "Assessment": return t("nav.assessment");
      case "Credentials": return t("nav.credentials");
      default: return label;
    }
  };

  const visibleNav = [
    ...nav.filter(([label]) => !(user && label === "Home")),
    ...(isApprover ? [["Approvals", "/admin/approvals"] as const] : []),
    ...(canReviewEvidence ? [["Review", "/review"] as const] : []),
    ...(canAssessEducators ? [["Assessors", "/assessment/review"] as const] : []),
  ];

  const showMobileBottomBar = active !== "Home" || Boolean(user);
  const teachTabs: LearnerBottomBarTab[] = [
    {
      id: "dashboard",
      label: t("nav.dashboard", "Dashboard"),
      href: "/dashboard",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z" />
        </svg>
      ),
    },
    {
      id: "courses",
      label: locale === "es" ? "Cursos" : locale === "fr" ? "Cours" : "Courses",
      href: "/courses",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
    },
    {
      id: "community",
      label: locale === "es" ? "Comunidad" : locale === "fr" ? "Communauté" : "Community",
      href: "/community",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87m8-4a3 3 0 11-6 0 3 3 0 016 0zM7 10a3 3 0 100-6 3 3 0 000 6z" />
        </svg>
      ),
    },
    {
      id: "certifications",
      label: locale === "es" ? "Credenciales" : locale === "fr" ? "Certificats" : "Credentials",
      href: "/certifications",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--teach-mist)] text-[var(--teach-ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/95 backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6 lg:px-8">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle navigation drawer"
            aria-expanded={sidebarOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-0 text-[var(--lx-ink)] 2xl:hidden"
          >
            ☰
          </Button>

          <Link
            href={user ? "/dashboard" : "/"}
            aria-label="Lurexa Teach home"
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]"
          >
            <span className="hidden sm:inline-flex">
              <ProductMark product="teach" />
            </span>
            <span className="inline-flex sm:hidden">
              <ProductMark product="teach" compact />
            </span>
          </Link>

          <nav
            className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 overflow-x-auto scrollbar-none 2xl:flex"
            aria-label="Lurexa Teach navigation"
          >
            {visibleNav.map(([label, href]) => (
              <Link
                key={label}
                href={href}
                aria-current={active === label ? "page" : undefined}
                className={`shrink-0 whitespace-nowrap rounded-xl px-1.5 py-2 text-[11px] font-black transition xl:px-2 2xl:px-2.5 2xl:text-xs ${
                  active === label
                    ? "bg-[var(--lx-canvas)] text-[var(--lx-primary)] shadow-xs border border-[var(--lx-border)]"
                    : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {getNavLabel(label)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open search palette"
              className="hidden items-center gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-xs transition hover:border-[var(--lx-primary)] 2xl:inline-flex"
            >
              <span>{t("nav.search")}</span>
              <kbd className="rounded bg-[var(--lx-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--lx-muted)] border border-[var(--lx-border)]">
                {t("nav.searchShortcut")}
              </kbd>
            </Button>

            {/* Unified Utility Capsule (Proposal 1 Approved) */}
            <div className="hidden md:flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="teach" compact className="border-0 bg-transparent shadow-none" />
            </div>

            {!loading && user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  aria-label="My profile"
                  className="inline-flex min-h-9 shrink-0 whitespace-nowrap items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 text-xs font-extrabold text-slate-950 dark:text-white hover:border-[var(--lx-primary)] transition"
                >
                  <span className="sm:hidden" aria-hidden="true">◉</span>
                  <span className="hidden sm:inline">{profile?.displayName || t("nav.profile")}</span>
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={signOut}
                  aria-label="Sign out"
                  className="min-h-9 shrink-0 whitespace-nowrap rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 text-xs font-extrabold text-slate-950 dark:text-white hover:bg-[var(--lx-canvas)] transition"
                >
                  {t("nav.signOut")}
                </Button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-9 shrink-0 whitespace-nowrap items-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-3.5 text-xs font-extrabold text-white shadow-md transition hover:opacity-90"
              >
                {t("nav.signIn")}
              </Link>
            )}
          </div>
        </div>

        <nav
          className="mx-auto flex max-w-[1440px] gap-2 overflow-x-auto scrollbar-none px-5 pb-3 lg:hidden"
          aria-label="Lurexa Teach mobile navigation"
        >
          {visibleNav.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              aria-current={active === label ? "page" : undefined}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-extrabold ${
                active === label
                  ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white"
                  : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)]"
              }`}
            >
              {getNavLabel(label)}
            </Link>
          ))}
        </nav>
      </header>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex 2xl:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={locale === "es" ? "Menú de navegación" : locale === "fr" ? "Menu de navigation" : "Navigation menu"}
            className="relative flex h-[100dvh] w-72 max-w-[85vw] flex-col overflow-y-auto bg-[var(--lx-surface)] p-6 shadow-2xl border-r border-[var(--lx-border)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--lx-border)]">
              <ProductMark product="teach" size="sm" />
              <Button
                type="button"
                variant="ghost"
                aria-label="Close navigation drawer"
                onClick={() => setSidebarOpen(false)}
                className="h-9 w-9 rounded-lg p-0 text-xs text-slate-900 dark:text-white"
              >
                <span aria-hidden="true">✕</span>
              </Button>
            </div>
            <nav className="mt-4 flex flex-col gap-1.5" aria-label="Lurexa Teach drawer navigation">
              {visibleNav.map(([label, href]) => (
                <Link
                  key={label}
                  href={href}
                  aria-current={active === label ? "page" : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                    active === label
                      ? "bg-[var(--lx-primary)] text-white"
                      : "text-slate-900 dark:text-slate-100 hover:bg-[var(--lx-canvas)]"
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
                <kbd className="rounded bg-[var(--lx-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--lx-muted)] border border-[var(--lx-border)]">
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
                <EcosystemDropdown currentApp="teach" compact className="border-0 bg-transparent shadow-none" />
              </div>
              {!loading && user ? (
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href="/profile"
                    onClick={() => setSidebarOpen(false)}
                    className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs font-extrabold text-[var(--lx-ink)]"
                  >
                    {t("nav.profile")}
                  </Link>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setSidebarOpen(false);
                      void signOut();
                    }}
                    className="min-h-9 flex-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 text-xs font-extrabold text-[var(--lx-ink)]"
                  >
                    {t("nav.signOut")}
                  </Button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setSidebarOpen(false)}
                  className="inline-flex min-h-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-4 text-xs font-extrabold text-white"
                >
                  {t("nav.signIn")}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 w-full">
        {children}
        <TeachRelatedExperiences />
      </div>

      <footer
        className={`mt-auto border-t border-[var(--lx-border)] bg-[var(--lx-surface)] ${
          showMobileBottomBar ? "pb-24 md:pb-0" : ""
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-5 py-10 sm:px-8">
          <div className="grid gap-7 md:grid-cols-[1fr_auto]">
            <div>
              <ProductMark product="teach" />
              <p className="mt-4 max-w-xl text-sm leading-6 text-[var(--lx-muted)]">
                {locale === "es"
                  ? "Desarrolla tu inglés, tu práctica docente, tus evidencias y tu red profesional en una sola experiencia conectada."
                  : locale === "fr"
                    ? "Développez votre anglais, votre pratique pédagogique, vos preuves et votre réseau dans un seul espace connecté."
                    : "Grow your language, teaching practice, professional evidence, and professional network in one connected educator-development experience."}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-bold text-[var(--lx-muted)]">
              <Link href="/growth-plan">{t("nav.growthPlan")}</Link>
              <Link href="/courses">{locale === "es" ? "Formación profesional" : locale === "fr" ? "Formation continue" : "Professional learning"}</Link>
              <Link href="/growth">{t("nav.evidence")}</Link>
              <Link href="/community">{t("nav.community")}</Link>
              <Link href="/assessment">{t("nav.assessment")}</Link>
              <Link href="/certifications">{locale === "es" ? "Credenciales" : locale === "fr" ? "Certificats" : "Credentials"}</Link>
              <Link href="/billing">{locale === "es" ? "Planes y facturación" : locale === "fr" ? "Offres et facturation" : "Plans & Billing"}</Link>
              <a href={ecosystemUrl}>{locale === "es" ? "Ecosistema Lurexa ↗" : locale === "fr" ? "Écosystème Lurexa ↗" : "Lurexa ecosystem ↗"}</a>
            </div>
          </div>
          <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--lx-border)]/70 pt-4 text-xs text-[var(--lx-muted)] sm:flex-row sm:items-center sm:pr-16">
            <span className="font-semibold">© {new Date().getFullYear()} Lurexa Learning Technologies.</span>
            <LegalFooter variant="inline" />
          </div>
        </div>
      </footer>

      {showMobileBottomBar && (
        <LearnerMobileBottomBar
          tabs={teachTabs}
          activeHref={pathname}
          onNavigate={(href) => router.push(href)}
        />
      )}

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={(href) => router.push(href)}
      />
    </div>
  );
}
