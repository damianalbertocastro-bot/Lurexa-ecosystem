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
import { useTranslation } from "@lurexa/i18n";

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
  const { t } = useTranslation();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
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
        <div className="mx-auto flex max-w-[1440px] items-center gap-5 px-5 py-3 sm:px-8">
          <Link
            href="/"
            aria-label="Lurexa Studio home"
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-primary)]"
          >
            <ProductMark product="studio" className="hidden sm:inline-flex" />
            <ProductMark product="studio" compact className="sm:hidden" />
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
                className={`rounded-xl px-3.5 py-2 text-xs font-black transition ${
                  active === label
                    ? "bg-[var(--lx-canvas)] text-[var(--lx-primary)] shadow-xs"
                    : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open search palette"
              className="hidden items-center gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-muted)] shadow-xs transition hover:border-[var(--lx-border)] hover:text-[var(--lx-ink)] sm:inline-flex"
            >
              <span>{t("nav.search")}</span>
              <kbd className="rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 shadow-xs dark:bg-slate-800">
                {t("nav.searchShortcut")}
              </kbd>
            </Button>

            {/* Unified Utility Capsule (Proposal 1 Approved) */}
            <div className="flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="studio" compact className="border-0 bg-transparent shadow-none" />
            </div>

            <Link
              href="/author"
              className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 py-1.5 text-xs font-black text-white shadow-xs transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              + {t("nav.newAsset")}
            </Link>

            {user ? (
              <Link
                href="/profile"
                className="hidden rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-ink)] shadow-2xs transition hover:bg-[var(--lx-canvas)] sm:inline-flex"
              >
                {user.displayName || "Profile"}
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-ink)] shadow-2xs transition hover:border-[var(--lx-primary)] hover:text-[var(--lx-primary)]"
              >
                {t("nav.signIn", "Sign in")}
              </Link>
            )}
          </div>
        </div>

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
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <LegalFooter variant="bar" className="mt-auto" />

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
