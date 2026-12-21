"use client";

import React from "react";
import { useI18n } from "@lurexa/i18n";
import { ProductMark, type LurexaProduct } from "./ProductMark";

export interface AppLoadingStateProps {
  product?: LurexaProduct;
  label?: string;
  className?: string;
}

export function AppLoadingState({ product, label, className = "" }: AppLoadingStateProps) {
  const { locale, t } = useI18n();

  const resolvedLabel =
    label ??
    (locale === "es"
      ? "Cargando experiencia…"
      : locale === "fr"
        ? "Chargement de l'espace…"
        : t("common.loading", "Loading…"));

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mx-auto w-full max-w-5xl px-4 py-10 sm:px-8 ${className}`}
    >
      <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] sm:p-8">
        <div className="flex items-center justify-between gap-4">
          {product ? <ProductMark product={product} size="sm" /> : <div className="h-6 w-32 animate-pulse rounded-lg bg-[var(--lx-canvas)] motion-reduce:animate-none" />}
          <span className="text-xs font-bold text-[var(--lx-muted)]">{resolvedLabel}</span>
        </div>
        <div className="mt-6 space-y-3">
          <div className="h-7 w-2/3 animate-pulse rounded-xl bg-[var(--lx-canvas)] motion-reduce:animate-none" />
          <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[var(--lx-canvas)] motion-reduce:animate-none" />
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
