"use client";

import React from "react";
import { useI18n } from "@lurexa/i18n";
import { CANONICAL_LEGAL_URLS } from "./LegalFooter";

export interface PolicyConsentCheckboxProps {
  id?: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  mode?: "signup" | "checkout" | "oauth_notice";
  isRootDomain?: boolean;
  required?: boolean;
  className?: string;
}

export function PolicyConsentCheckbox({
  id = "lurexa-policy-consent",
  checked = false,
  onChange,
  mode = "signup",
  isRootDomain = false,
  required = true,
  className = "",
}: PolicyConsentCheckboxProps) {
  const { locale } = useI18n();
  const isEs = locale === "es";

  const termsHref = isRootDomain ? "/terms" : CANONICAL_LEGAL_URLS.terms;
  const privacyHref = isRootDomain ? "/privacy" : CANONICAL_LEGAL_URLS.privacy;
  const refundHref = isRootDomain ? "/refund-policy" : CANONICAL_LEGAL_URLS.refundPolicy;

  const linkClass =
    "font-extrabold text-[var(--lx-primary)] underline decoration-[var(--lx-primary)]/40 underline-offset-2 transition hover:decoration-[var(--lx-primary)]";

  const legalLinks = isEs ? (
    <>
      <a href={termsHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Términos de Servicio
      </a>
      ,{" "}
      <a href={privacyHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Política de Privacidad
      </a>{" "}
      y{" "}
      <a href={refundHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Política de Reembolsos
      </a>
    </>
  ) : (
    <>
      <a href={termsHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Terms of Service
      </a>
      ,{" "}
      <a href={privacyHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Privacy Policy
      </a>
      , and{" "}
      <a href={refundHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Refund Policy
      </a>
    </>
  );

  if (mode === "oauth_notice") {
    return (
      <p className={`text-[11px] leading-relaxed text-[var(--lx-muted)] ${className}`}>
        {isEs ? (
          <>
            Al continuar con Google, confirmas que tienes <strong>18 años o más</strong> (o entre{" "}
            <strong>13 y 17 años</strong> con consentimiento verificable de tu padre/madre, tutor legal o centro
            educativo; menores de 13 años no pueden autorregistrarse) y aceptas nuestros {legalLinks}.
          </>
        ) : (
          <>
            By continuing with Google, you confirm you are <strong>18+</strong> (or{" "}
            <strong>13–17 with parent/legal guardian or school consent</strong>; children under 13 cannot
            self-register) and accept our {legalLinks}.
          </>
        )}
      </p>
    );
  }

  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
        checked
          ? "border-[var(--lx-primary)]/50 bg-[var(--lx-primary)]/5"
          : "border-[var(--lx-border)] bg-[var(--lx-canvas)] hover:border-[var(--lx-primary)]/40"
      } ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        required={required}
        onChange={(event) => onChange?.(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--lx-border)] accent-[var(--lx-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
      />
      <span className="text-[11px] leading-relaxed text-[var(--lx-ink)]">
        {mode === "checkout" ? (
          isEs ? (
            <>
              Confirmo que tengo <strong>18 años o más</strong> (o realizo esta compra con consentimiento verificable
              de padre/madre, tutor legal o centro educativo para un estudiante de <strong>13 a 17 años</strong>;
              menores de 13 años no pueden autorregistrarse) y acepto los {legalLinks}. Los pedidos internacionales
              son procesados por <strong>Paddle.com</strong> como Merchant of Record.
            </>
          ) : (
            <>
              I confirm that I am <strong>18+</strong> (or purchasing with verifiable parent/legal guardian or
              authorized school consent for a learner aged <strong>13–17</strong>; children under 13 cannot
              self-register) and agree to the {legalLinks}. International card/Apple Pay/Google Pay/PayPal orders are
              processed by <strong>Paddle.com</strong> as Merchant of Record.
            </>
          )
        ) : isEs ? (
          <>
            Confirmo que tengo <strong>18 años o más</strong>, o entre <strong>13 y 17 años</strong> con
            consentimiento verificable de padre/madre, tutor legal o centro educativo (los menores de 13 años no pueden
            autorregistrarse), y acepto los {legalLinks}.
          </>
        ) : (
          <>
            I confirm that I am <strong>18+</strong>, or <strong>13–17 with parent/legal guardian or school consent</strong>{" "}
            (children under 13 cannot self-register), and I agree to the {legalLinks}.
          </>
        )}
      </span>
    </label>
  );
}
