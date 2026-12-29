"use client";

import { useState, type ReactNode } from "react";
import { getEcosystemUrl, type EcosystemAppKey } from "@lurexa/config/domains";
import { MasterMark } from "./MasterMark";
import { EcosystemDropdown } from "./EcosystemDropdown";
import { LanguageSelector } from "./LanguageSelector";

export interface NavbarLink {
  label: string;
  href: string;
  active?: boolean;
}

export interface NavbarProps {
  currentApp?: EcosystemAppKey;
  brandHref?: string;
  brandTitle?: string;
  brandSubtitle?: string;
  brandMark?: ReactNode;
  navLinks?: NavbarLink[];
  rightSlot?: ReactNode;
  inverse?: boolean;
  className?: string;
}

export function Navbar({
  currentApp,
  brandHref,
  brandTitle = "Lurexa",
  brandSubtitle,
  brandMark,
  navLinks = [],
  rightSlot,
  inverse = false,
  className = "",
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const rootUrl = getEcosystemUrl("root");
  const resolvedBrandHref = brandHref ?? (currentApp && currentApp !== "root" ? "/" : rootUrl);

  const containerClasses = inverse
    ? "border-white/10 bg-[var(--color-brand-navy)]/90 text-white"
    : "border-[var(--lx-border)]/90 bg-[var(--lx-surface)]/92 text-[var(--lx-ink)]";

  return (
    <header className={`sticky top-0 z-40 border-b backdrop-blur-xl ${containerClasses} ${className}`}>
      <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <a
            href={resolvedBrandHref}
            className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] focus-visible:ring-offset-2"
            aria-label={`${brandTitle} home`}
          >
            {brandMark ?? <MasterMark compact size="md" inverse={inverse} />}
            <span className="leading-tight">
              <b className="block text-lg font-black tracking-[-0.04em]">{brandTitle}</b>
              {brandSubtitle && (
                <span className="hidden text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-70 sm:block">
                  {brandSubtitle}
                </span>
              )}
            </span>
          </a>
        </div>

        {navLinks.length > 0 && (
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main Navigation">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition motion-reduce:transition-none ${
                  link.active
                    ? inverse
                      ? "bg-white/20 text-white"
                      : "bg-[var(--lx-surface-tint)] text-[var(--lx-primary-text)]"
                    : inverse
                    ? "text-indigo-100 hover:bg-white/10 hover:text-white"
                    : "text-[var(--lx-muted)] hover:bg-[var(--lx-surface-elevated)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}

        {/* Desktop Controls (>= sm) */}
        <div className="hidden sm:flex items-center gap-2 sm:gap-2.5">
          <div className={`flex items-center gap-1 rounded-xl border p-1 shadow-2xs ${
            inverse ? "border-white/15 bg-white/10" : "border-[var(--lx-border)] bg-[var(--lx-surface)]/95"
          }`}>
            <LanguageSelector variant="segmented" compact inverse={inverse} />
            <div className={`h-4 w-px ${inverse ? "bg-white/15" : "bg-[var(--lx-border)]"}`} aria-hidden="true" />
            <EcosystemDropdown currentApp={currentApp} compact inverse={inverse} className="border-0 bg-transparent shadow-none" />
          </div>
          {rightSlot}
        </div>

        {/* Mobile Controls (< sm) */}
        <div className="flex sm:hidden items-center gap-2">
          {rightSlot}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border text-sm transition ${
              inverse
                ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)]"
            }`}
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer (< sm) */}
      {mobileMenuOpen && (
        <div className={`sm:hidden border-t px-4 py-4 shadow-xl backdrop-blur-xl ${
          inverse ? "border-white/10 bg-[var(--color-brand-navy)]/98 text-white" : "border-[var(--lx-border)] bg-[var(--lx-surface)]/98 text-[var(--lx-ink)]"
        }`}>
          <div className="flex flex-col gap-3">
            <div className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
              inverse ? "border-white/15 bg-white/10" : "border-[var(--lx-border)] bg-[var(--lx-canvas)]"
            }`}>
              <span className="text-xs font-bold opacity-75">Language</span>
              <LanguageSelector variant="segmented" compact inverse={inverse} />
            </div>
            <div className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
              inverse ? "border-white/15 bg-white/10" : "border-[var(--lx-border)] bg-[var(--lx-canvas)]"
            }`}>
              <span className="text-xs font-bold opacity-75">Ecosystem</span>
              <EcosystemDropdown currentApp={currentApp} compact inverse={inverse} className="border-0 bg-transparent shadow-none" />
            </div>
            {navLinks.length > 0 && (
              <div className={`flex flex-col gap-1 pt-2 border-t ${inverse ? "border-white/15" : "border-[var(--lx-border)]"}`}>
                {navLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                      inverse ? "hover:bg-white/10" : "hover:bg-[var(--lx-surface-elevated)]"
                    }`}
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
