"use client";

import React from "react";
import { useI18n } from "@lurexa/i18n";

export const CANONICAL_LEGAL_URLS = {
  terms: "https://lurexa.org/terms",
  privacy: "https://lurexa.org/privacy",
  refundPolicy: "https://lurexa.org/refund-policy",
  supportMailto: "mailto:support@lurexa.org",
  supportEmail: "support@lurexa.org",
} as const;

export interface LegalFooterProps {
  /**
   * Use relative paths (/terms, /privacy, /refund-policy) when rendered inside apps/web (lurexa.org).
   * Subdomains always render absolute https://lurexa.org/... links for Paddle & cross-domain crawlability.
   */
  isRootDomain?: boolean;
  /**
   * "bar" renders a complete semantic <footer> bar.
   * "inline" renders a semantic <nav> row meant to embed inside an existing app <footer>.
   */
  variant?: "bar" | "inline";
  /**
   * High-contrast styling for dark/navy footer surfaces.
   */
  inverse?: boolean;
  className?: string;
}

export function LegalFooter({
  isRootDomain = false,
  variant = "bar",
  inverse = false,
  className = "",
}: LegalFooterProps) {
  const { locale } = useI18n();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const termsHref = isRootDomain ? "/terms" : CANONICAL_LEGAL_URLS.terms;
  const privacyHref = isRootDomain ? "/privacy" : CANONICAL_LEGAL_URLS.privacy;
  const refundHref = isRootDomain ? "/refund-policy" : CANONICAL_LEGAL_URLS.refundPolicy;

  const labels = {
    navAria: isEs
      ? "Políticas legales y soporte de Lurexa"
      : isFr
        ? "Politiques légales et support Lurexa"
        : "Lurexa legal policies and support",
    terms: isEs
      ? "Términos de Servicio"
      : isFr
        ? "Conditions d'utilisation"
        : "Terms of Service",
    privacy: isEs
      ? "Política de Privacidad"
      : isFr
        ? "Politique de confidentialité"
        : "Privacy Policy",
    refund: isEs
      ? "Política de Reembolsos"
      : isFr
        ? "Politique de remboursement"
        : "Refund Policy",
    rights: isEs
      ? "Todos los derechos reservados."
      : isFr
        ? "Tous droits réservés."
        : "All rights reserved.",
  };

  const linkClass = inverse
    ? "font-semibold text-slate-300 transition hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-sm"
    : "font-semibold text-[var(--lx-muted)] transition hover:text-[var(--lx-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] rounded-sm";

  const separatorClass = inverse ? "text-slate-600 select-none" : "text-[var(--lx-border)] select-none";

  const linksNav = (
    <nav
      aria-label={labels.navAria}
      className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs ${variant === "inline" ? className : ""}`}
    >
      <a href={termsHref} className={linkClass}>
        {labels.terms}
      </a>
      <span className={separatorClass} aria-hidden="true">
        ·
      </span>
      <a href={privacyHref} className={linkClass}>
        {labels.privacy}
      </a>
      <span className={separatorClass} aria-hidden="true">
        ·
      </span>
      <a href={refundHref} className={linkClass}>
        {labels.refund}
      </a>
      <span className={separatorClass} aria-hidden="true">
        ·
      </span>
      <a href={CANONICAL_LEGAL_URLS.supportMailto} className={linkClass}>
        {CANONICAL_LEGAL_URLS.supportEmail}
      </a>
    </nav>
  );

  if (variant === "inline") {
    return linksNav;
  }

  return (
    <footer
      className={`w-full border-t ${
        inverse
          ? "border-white/10 bg-slate-950 text-slate-400"
          : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)]"
      } ${className}`}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-5 py-5 text-xs sm:flex-row sm:items-center sm:px-8">
        <p className={inverse ? "font-semibold text-slate-300" : "font-semibold text-[var(--lx-muted)]"}>
          © 2026 Lurexa Learning Technologies. {labels.rights}
        </p>
        {linksNav}
      </div>
    </footer>
  );
}
