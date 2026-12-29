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
  const isFr = locale === "fr";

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
  ) : isFr ? (
    <>
      <a href={termsHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Conditions d&apos;utilisation
      </a>
      ,{" "}
      <a href={privacyHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Politique de confidentialité
      </a>{" "}
      et{" "}
      <a href={refundHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Politique de remboursement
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
            Al continuar con Google, confirmas que tienes <strong>18 años o más</strong>, o{" "}
            <strong>16–17 años</strong> (acceso gratuito <em>Basic</em>; tutor 18+ o DPA escolar para planes de pago), o{" "}
            <strong>10–15 años</strong> con consentimiento verificable de tutor 18+ o DPA escolar (menores de{" "}
            <strong>10 años</strong> no permitidos), y aceptas nuestros {legalLinks}.
          </>
        ) : isFr ? (
          <>
            En continuant avec Google, vous confirmez avoir <strong>18 ans ou plus</strong>, ou{" "}
            <strong>16–17 ans</strong> (accès gratuit <em>Basic</em> ; tuteur 18+ ou DPA scolaire pour les offres
            payantes), ou <strong>10–15 ans</strong> avec accord vérifiable d&apos;un tuteur 18+ ou DPA scolaire (moins
            de <strong>10 ans</strong> non autorisés), et acceptez nos {legalLinks}.
          </>
        ) : (
          <>
            By continuing with Google, you confirm you are <strong>18+</strong>, or <strong>16–17</strong> (free{" "}
            <em>Basic</em> self-start; 18+ guardian or School DPA required for paid tiers), or{" "}
            <strong>10–15</strong> with verified 18+ guardian consent or School DPA (under <strong>10</strong> not
            permitted), and accept our {legalLinks}.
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
              Confirmo que tengo <strong>18 años o más</strong> (o realizo esta compra como padre/madre, tutor legal
              18+ o centro educativo autorizado con DPA para un estudiante de <strong>10 a 17 años</strong>; menores de{" "}
              <strong>10 años</strong> no permitidos) y acepto los {legalLinks}. Los pedidos internacionales son
              procesados por <strong>Paddle.com</strong> como Merchant of Record.
            </>
          ) : isFr ? (
            <>
              Je confirme avoir <strong>18 ans ou plus</strong> (ou effectuer cet achat en qualité de parent, tuteur
              légal 18+ ou établissement autorisé avec DPA pour un apprenant de <strong>10 à 17 ans</strong> ; moins de{" "}
              <strong>10 ans</strong> non autorisés) et j&apos;accepte nos {legalLinks}. Les paiements internationaux
              sont traités par <strong>Paddle.com</strong> en qualité de Merchant of Record.
            </>
          ) : (
            <>
              I confirm that I am <strong>18+</strong> (or purchasing as a verified 18+ parent/legal guardian or
              authorized school under a DPA for a learner aged <strong>10–17</strong>; children under{" "}
              <strong>10</strong> are not permitted) and agree to the {legalLinks}. International card/Apple Pay/Google
              Pay/PayPal orders are processed by <strong>Paddle.com</strong> as Merchant of Record.
            </>
          )
        ) : isEs ? (
          <>
            Confirmo que tengo <strong>18 años o más</strong>, o <strong>16–17 años</strong> (<em>Basic</em> gratuito;
            tutor 18+ o DPA escolar para planes de pago), o <strong>10–15 años</strong> con consentimiento verificable
            de tutor 18+ o DPA escolar (menores de <strong>10 años</strong> no permitidos), y acepto los {legalLinks}.
          </>
        ) : isFr ? (
          <>
            Je confirme avoir <strong>18 ans ou plus</strong>, ou <strong>16–17 ans</strong> (<em>Basic</em> gratuit ;
            tuteur 18+ ou DPA scolaire pour les offres payantes), ou <strong>10–15 ans</strong> avec consentement
            vérifiable d&apos;un tuteur 18+ ou DPA scolaire (moins de <strong>10 ans</strong> non autorisés), et
            j&apos;accepte nos {legalLinks}.
          </>
        ) : (
          <>
            I confirm that I am <strong>18+</strong>, or <strong>16–17</strong> (free <em>Basic</em> self-start; 18+
            guardian or School DPA required for paid tiers), or <strong>10–15</strong> with verified 18+ guardian
            consent or School DPA (under <strong>10</strong> not permitted), and I agree to the {legalLinks}.
          </>
        )}
      </span>
    </label>
  );
}
