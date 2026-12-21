"use client";

import React from "react";
import { useI18n } from "@lurexa/i18n";
import { Button } from "./button";
import { ProductMark, type LurexaProduct } from "./ProductMark";

export interface AppErrorStateProps {
  product?: LurexaProduct;
  title?: string;
  description?: string;
  digest?: string;
  onRetry?: () => void;
  homeHref?: string;
  homeLabel?: string;
  className?: string;
}

export function AppErrorState({
  product,
  title,
  description,
  digest,
  onRetry,
  homeHref = "/",
  homeLabel,
  className = "",
}: AppErrorStateProps) {
  const { locale } = useI18n();

  const copy =
    locale === "es"
      ? {
          title: "No pudimos cargar esta vista.",
          description: "Ocurrió un problema inesperado. Puedes reintentar ahora o volver al inicio.",
          retry: "Reintentar",
          home: "Volver al inicio",
          ref: "Referencia",
        }
      : locale === "fr"
        ? {
            title: "Impossible d'afficher cette vue.",
            description: "Une erreur inattendue est survenue. Réessayez maintenant ou revenez à l'accueil.",
            retry: "Réessayer",
            home: "Retour à l'accueil",
            ref: "Référence",
          }
        : {
            title: "We could not load this page.",
            description: "Something unexpected interrupted this view. Try again or return safely to your workspace.",
            retry: "Try again",
            home: "Return home",
            ref: "Reference",
          };

  return (
    <section
      role="alert"
      className={`mx-auto my-10 w-full max-w-2xl px-4 sm:px-6 ${className}`}
    >
      <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] sm:p-8">
        {product && (
          <div className="mb-4">
            <ProductMark product={product} size="sm" />
          </div>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--lx-ink)]">
          {title ?? copy.title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">
          {description ?? copy.description}
        </p>
        {digest && (
          <p className="mt-3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 font-mono text-xs text-[var(--lx-muted)]">
            {copy.ref}: {digest}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {onRetry && (
            <Button type="button" variant="primary" onClick={onRetry}>
              {copy.retry}
            </Button>
          )}
          <a
            href={homeHref}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 py-2.5 text-sm font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
          >
            {homeLabel ?? copy.home}
          </a>
        </div>
      </div>
    </section>
  );
}
