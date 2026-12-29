"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { CommandPalette } from "@lurexa/ui/CommandPalette";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import {
  LearnerMobileBottomBar,
  type LearnerBottomBarTab,
} from "@lurexa/ui/navigation";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";
import { AuthService, type AuthenticatedUser } from "@lurexa/backend";
import { useLocale, useTranslation } from "@lurexa/i18n";
import { MicIcon } from "@lurexa/ui/LurexaIcons";

const navItems = [
  { label: "Home", href: "/" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Speaking Studio", href: "/practice" },
  { label: "Pronunciation", href: "/pronunciation" },
  { label: "History", href: "/history" },
  { label: "Educators", href: "/educator" },
  { label: "Profile", href: "/profile" },
] as const;

export function CoachShell({
  children,
  active,
  inverse = false,
}: {
  children: React.ReactNode;
  active?: string;
  inverse?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const urls = resolveLurexaPublicUrls();
  const { locale } = useLocale();
  const { t } = useTranslation();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-coach-account-menu]")) {
        setMobileMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    if (mobileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    try {
      await AuthService.logout();
      router.push("/login");
    } catch {
      router.push("/login");
    }
  };

  const getNavLabel = (label: string) => {
    switch (label) {
      case "Home": return t("nav.home");
      case "Dashboard": return t("nav.dashboard");
      case "Speaking Studio": return t("nav.speakingStudio");
      case "Pronunciation": return t("nav.pronunciation");
      case "History": return t("nav.history");
      case "Educators": return t("nav.educators");
      case "Profile": return t("nav.profile");
      default: return label;
    }
  };

  const visibleNavItems = navItems.filter((item) => {
    if (currentUser && item.href === "/") return false;
    return true;
  });

  const showMobileBottomBar = active !== "Home" || Boolean(currentUser);
  const coachTabs: LearnerBottomBarTab[] = [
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
      id: "practice",
      label: locale === "es" ? "Práctica" : locale === "fr" ? "Pratique" : "Practice",
      href: "/practice",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      ),
    },
    {
      id: "pronunciation",
      label: locale === "es" ? "Fonética" : locale === "fr" ? "Phonétique" : "Pronunciation",
      href: "/pronunciation",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h2l2-5 3 10 3-8 2 3h4" />
        </svg>
      ),
    },
    {
      id: "profile",
      label: t("nav.profile", "Profile"),
      href: "/profile",
      icon: ({ active: isOn, className = "w-6 h-6" }) => (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={isOn ? 2.4 : 1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)] flex flex-col justify-between transition-colors duration-200">
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
          inverse
            ? "border-white/10 bg-slate-950/90 text-white"
            : "border-[var(--lx-border)] bg-[var(--lx-surface)]/95 text-[var(--lx-ink)]"
        }`}
      >
        <div className="mx-auto flex w-full max-w-[1720px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8 py-3">
          {/* Brand Logo & Main Nav */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            <Link href={currentUser ? "/dashboard" : "/"} aria-label="Lurexa Coach Home" className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex">
                <ProductMark product="coach" inverse={inverse} size="md" />
              </span>
              <span className="inline-flex sm:hidden">
                <ProductMark product="coach" inverse={inverse} compact size="sm" />
              </span>
            </Link>

            <nav aria-label="Coach desktop navigation" className="hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto scrollbar-none md:flex">
              {visibleNavItems.map((item) => {
                const isActive = active === item.label;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`shrink-0 whitespace-nowrap rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition 2xl:px-2.5 2xl:text-xs ${
                      isActive
                        ? inverse
                          ? "bg-white/15 text-[var(--lx-accent)]"
                          : "bg-[var(--lx-primary)]/10 text-[var(--lx-primary)]"
                        : inverse
                        ? "text-slate-300 hover:bg-white/10 hover:text-white"
                        : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                    }`}
                  >
                    {getNavLabel(item.label)}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Action Area (Proposal 1 Approved) */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className={`hidden items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition 2xl:inline-flex ${
                inverse
                  ? "border-white/15 bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white"
                  : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]"
              }`}
            >
              <span>{t("nav.search")}</span>
              <kbd className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                inverse
                  ? "border-white/20 bg-white/10 text-slate-300"
                  : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)]"
              }`}>
                {t("nav.searchShortcut")}
              </kbd>
            </button>

            {/* Unified Utility Capsule (Language + Theme + Ecosystem) */}
            <div className={`hidden md:flex items-center gap-1 rounded-xl border p-1 shadow-2xs ${
              inverse ? "border-white/15 bg-white/10" : "border-[var(--lx-border)] bg-[var(--lx-canvas)]"
            }`}>
              <LanguageSelector variant="segmented" compact inverse={inverse} />
              <div className={`h-4 w-px ${inverse ? "bg-white/15" : "bg-[var(--lx-border)]"}`} aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
              <div className={`h-4 w-px ${inverse ? "bg-white/15" : "bg-[var(--lx-border)]"}`} aria-hidden="true" />
              <EcosystemDropdown currentApp="coach" compact inverse={inverse} className="border-0 bg-transparent shadow-none" />
            </div>

            <Link
              href="/practice"
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-110 active:scale-95"
            >
              <MicIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("nav.quickPractice")}</span>
              <span className="sm:hidden">
                {locale === "es" ? "Práctica" : locale === "fr" ? "Pratique" : "Practice"}
              </span>
            </Link>

            {/* Desktop Profile & Sign out */}
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              <Link
                href="/profile"
                aria-label="Learner Profile"
                className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl border px-2 py-1.5 text-xs font-extrabold transition ${
                  active === "Profile"
                    ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 text-[var(--lx-primary)]"
                    : inverse
                    ? "border-white/15 bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/60 hover:bg-[var(--lx-canvas)] shadow-xs"
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--lx-primary)] text-[11px] font-black text-white">
                  {currentUser?.displayName ? currentUser.displayName.slice(0, 1).toUpperCase() : (currentUser?.email ? currentUser.email.slice(0, 1).toUpperCase() : "👤")}
                </span>
                <span className="hidden font-bold 2xl:inline">
                  {currentUser?.displayName || (currentUser?.email ? currentUser.email.split("@")[0] : t("nav.profile"))}
                </span>
              </Link>

              {currentUser ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    inverse ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  {t("nav.signOut")}
                </button>
              ) : (
                <Link
                  href="/login"
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    inverse ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  {t("nav.signIn")}
                </Link>
              )}
            </div>

            {/* Mobile Account Popover Menu */}
            <div data-coach-account-menu className="relative md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="User account controls"
                aria-expanded={mobileMenuOpen}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--lx-primary)] text-[11px] font-black text-white shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {currentUser?.displayName ? currentUser.displayName.slice(0, 1).toUpperCase() : (currentUser?.email ? currentUser.email.slice(0, 1).toUpperCase() : "👤")}
              </button>
              {mobileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 shadow-2xl z-50 animate-scale-in text-xs font-extrabold text-[var(--lx-ink)]">
                  <div className="px-2 py-1.5 border-b border-[var(--lx-border)] mb-2 text-[11px] text-[var(--lx-muted)] truncate">
                    {currentUser?.displayName || currentUser?.email || (locale === "es" ? "Cuenta" : locale === "fr" ? "Compte" : "Account")}
                  </div>
                  <div className="flex flex-col gap-2 pb-2.5 mb-1.5 border-b border-[var(--lx-border)] font-bold">
                    <div className="flex items-center justify-between gap-2 px-1 py-0.5">
                      <span className="text-[11px] text-[var(--lx-muted)]">
                        {locale === "es" ? "Idioma" : locale === "fr" ? "Langue" : "Language"}
                      </span>
                      <LanguageSelector variant="segmented" compact />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-1 py-0.5">
                      <span className="text-[11px] text-[var(--lx-muted)]">
                        {locale === "es" ? "Tema" : locale === "fr" ? "Thème" : "Theme"}
                      </span>
                      <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-[var(--lx-canvas)] shadow-none" />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-1 py-0.5">
                      <span className="text-[11px] text-[var(--lx-muted)]">
                        {locale === "es" ? "Ecosistema" : locale === "fr" ? "Écosystème" : "Ecosystem"}
                      </span>
                      <EcosystemDropdown currentApp="coach" compact className="border-0 bg-transparent shadow-none" />
                    </div>
                  </div>
                  <Link
                    href="/history"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[var(--lx-canvas)] transition"
                  >
                    <span>🕒</span>
                    <span>{t("nav.history")}</span>
                  </Link>
                  <Link
                    href="/educator"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[var(--lx-canvas)] transition"
                  >
                    <span>🎓</span>
                    <span>{t("nav.educators")}</span>
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[var(--lx-canvas)] transition"
                  >
                    <span>👤</span>
                    <span>{t("nav.profile")}</span>
                  </Link>
                  {currentUser ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void handleSignOut();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition text-left"
                    >
                      <span>🚪</span>
                      <span>{t("nav.signOut")}</span>
                    </button>
                  ) : (
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[var(--lx-canvas)] transition"
                    >
                      <span>🔑</span>
                      <span>{t("nav.signIn")}</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Horizontal Sub-Navigation (public Home only; app screens use bottom bar) */}
        {!showMobileBottomBar && (
          <nav
            aria-label="Coach mobile navigation"
            className="mx-auto flex w-full max-w-[1720px] gap-1 overflow-x-auto scrollbar-none px-4 pb-2.5 pt-0.5 md:hidden"
          >
            {visibleNavItems.map((item) => {
              const isActive = active === item.label;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? inverse
                        ? "bg-white/20 text-[var(--lx-accent)]"
                        : "bg-[var(--lx-primary)]/10 text-[var(--lx-primary)]"
                      : inverse
                      ? "text-slate-300"
                      : "text-[var(--lx-muted)]"
                  }`}
                >
                  {getNavLabel(item.label)}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <div className="flex-1">{children}</div>

      {/* Global Footer */}
      <footer
        className={`border-t border-[var(--lx-border)] bg-[var(--lx-surface)] pt-10 text-xs text-[var(--lx-muted)] ${
          showMobileBottomBar ? "pb-24 md:pb-10" : "pb-10"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 sm:px-8">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-3">
              <ProductMark product="coach" size="sm" />
              <span>© {new Date().getFullYear()} Lurexa Learning Technologies. {t("common.allRightsReserved")}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-bold">
              <Link href="/placement" className="hover:text-[var(--lx-primary)] transition">
                {locale === "es" ? "Diagnóstico de nivel" : locale === "fr" ? "Placement diagnostique" : "Diagnostic Placement"}
              </Link>
              <Link href="/practice" className="hover:text-[var(--lx-primary)] transition">
                {t("nav.speakingStudio")}
              </Link>
              <a href={urls.ecosystem} className="hover:text-[var(--lx-primary)] transition">
                {locale === "es" ? "Ecosistema" : locale === "fr" ? "Écosystème" : "Ecosystem"}
              </a>
              <a href={urls.learn} className="hover:text-[var(--lx-primary)] transition">
                Lurexa Learn
              </a>
              <a href={urls.teach} className="hover:text-[var(--lx-primary)] transition">
                Lurexa Teach
              </a>
              <Link href="/login" className="hover:text-[var(--lx-primary)] transition">
                {t("nav.signIn")}
              </Link>
            </div>
          </div>
          <div className="flex justify-center border-t border-[var(--lx-border)]/70 pt-4 sm:justify-end sm:pr-16">
            <LegalFooter variant="inline" />
          </div>
        </div>
      </footer>
      {showMobileBottomBar && (
        <LearnerMobileBottomBar
          tabs={coachTabs}
          activeHref={pathname}
          onNavigate={(href) => router.push(href)}
        />
      )}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
