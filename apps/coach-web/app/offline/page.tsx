"use client";

import React from "react";
import Link from "next/link";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { useLocale } from "@lurexa/i18n";

export default function CoachOfflinePage() {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const copy = isEs
    ? {
        eyebrow: "Sin conexión",
        title: "Estás desconectado por el momento",
        body: "Las sesiones de voz en vivo requieren conexión a internet. Los audios guardados en caché siguen disponibles y tus registros pendientes se sincronizarán al reconectarte.",
        retry: "Reintentar conexión",
        dashboard: "Ir al panel",
        home: "Ir al inicio",
      }
    : isFr
      ? {
          eyebrow: "Hors ligne",
          title: "Vous êtes actuellement hors ligne",
          body: "Les sessions vocales en direct nécessitent une connexion internet. Les audios en cache restent disponibles et vos éléments en attente seront synchronisés à la reconnexion.",
          retry: "Réessayer la connexion",
          dashboard: "Ouvrir le tableau de bord",
          home: "Retour à l'accueil",
        }
      : {
          eyebrow: "Offline",
          title: "You're currently offline",
          body: "Live speaking simulations require an internet connection. Cached reference audio remains available, and any queued evidence will sync automatically when you reconnect.",
          retry: "Retry connection",
          dashboard: "Go to dashboard",
          home: "Go to home",
        };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[var(--lx-canvas)] px-5 py-10 text-center text-[var(--lx-ink)]"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-xl sm:p-9">
        <div className="mb-6 flex justify-center">
          <ProductMark product="coach" size="md" />
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
          <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
          {copy.eyebrow}
        </span>

        <h1 className="mt-4 text-2xl font-black tracking-tight text-[var(--lx-ink)]">
          {copy.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--lx-muted)]">{copy.body}</p>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 text-sm font-extrabold text-white shadow-md transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
          >
            {copy.retry}
          </button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
            >
              {copy.dashboard}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
            >
              {copy.home}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
