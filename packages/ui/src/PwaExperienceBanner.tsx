"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "@lurexa/i18n";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

export interface PwaExperienceBannerProps {
  appName: string;
  requiresMicrophone?: boolean;
  className?: string;
}

const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const IN_APP_BROWSER_RE = /FBAN|FBAV|Instagram|WhatsApp|Line|MicroMessenger|Musical_ly|TikTok/i;
const SUPPRESSED_PATH_PREFIXES = ["/login", "/signup", "/onboarding", "/offline"];

function isDismissedRecently(key: string): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    const timestamp = Number(raw);
    return Number.isFinite(timestamp) && Date.now() - timestamp < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function recordDismissal(key: string): void {
  try {
    window.localStorage.setItem(key, String(Date.now()));
  } catch {
    // localStorage may be unavailable inside restricted webviews
  }
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function PwaExperienceBanner({
  appName,
  requiresMicrophone = false,
  className = "",
}: PwaExperienceBannerProps) {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const [showInAppWarning, setShowInAppWarning] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [iosGuideExpanded, setIosGuideExpanded] = useState(false);

  const normalizedKey = appName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const inAppDismissKey = `lurexa-pwa-dismissed-inapp-${normalizedKey}`;
  const installDismissKey = `lurexa-pwa-dismissed-install-${normalizedKey}`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandaloneMode()) return;

    const pathname = window.location.pathname || "/";
    if (SUPPRESSED_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      return;
    }

    const ua = window.navigator.userAgent || "";
    const inApp = IN_APP_BROWSER_RE.test(ua);

    if (requiresMicrophone && inApp && !isDismissedRecently(inAppDismissKey)) {
      setShowInAppWarning(true);
    }

    const isIosSafari =
      /iPhone|iPad|iPod/i.test(ua) &&
      /Safari/i.test(ua) &&
      !/CriOS|FxiOS|EdgiOS/i.test(ua) &&
      !inApp;

    if (isIosSafari && !isDismissedRecently(installDismissKey)) {
      setShowIosInstall(true);
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      if (isDismissedRecently(installDismissKey)) return;
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosInstall(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [inAppDismissKey, installDismissKey, requiresMicrophone]);

  const dismissInApp = () => {
    recordDismissal(inAppDismissKey);
    setShowInAppWarning(false);
  };

  const dismissInstall = () => {
    recordDismissal(installDismissKey);
    setDeferredPrompt(null);
    setShowIosInstall(false);
  };

  const handleCopyLink = async () => {
    try {
      await window.navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      } else {
        dismissInstall();
      }
    } catch {
      dismissInstall();
    }
  };

  const showInstallPrompt = Boolean(deferredPrompt) || showIosInstall;
  if (!showInAppWarning && !showInstallPrompt) {
    return null;
  }

  return (
    <div className={className}>
      {showInAppWarning && (
        <aside
          role="region"
          aria-label={
            isEs
              ? "Aviso de navegador integrado"
              : isFr
                ? "Avis de navigateur intégré"
                : "In-app browser notice"
          }
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 md:hidden rounded-2xl border border-amber-400/50 bg-[var(--lx-surface)] p-3.5 text-[var(--lx-ink)] shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 shrink-0 text-base" aria-hidden="true">
              🎙️
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-extrabold leading-snug">
                {isEs
                  ? "Abre en Chrome o Safari para usar el micrófono"
                  : isFr
                    ? "Ouvrez dans Chrome ou Safari pour utiliser le micro"
                    : "Open in Chrome or Safari for microphone access"}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--lx-muted)]">
                {isEs
                  ? "Este navegador integrado puede bloquear la grabación de voz y el modo sin conexión."
                  : isFr
                    ? "Ce navigateur intégré peut bloquer l'enregistrement vocal et le mode hors ligne."
                    : "This in-app browser may block voice recording and offline lesson caching."}
              </p>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
              >
                {copiedLink
                  ? isEs
                    ? "Enlace copiado ✓"
                    : isFr
                      ? "Lien copié ✓"
                      : "Link copied ✓"
                  : isEs
                    ? "Copiar enlace"
                    : isFr
                      ? "Copier le lien"
                      : "Copy link"}
              </button>
            </div>
            <button
              type="button"
              onClick={dismissInApp}
              aria-label={isEs ? "Cerrar aviso" : isFr ? "Fermer l'avis" : "Dismiss notice"}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
            >
              ✕
            </button>
          </div>
        </aside>
      )}

      {!showInAppWarning && showInstallPrompt && (
        <aside
          role="region"
          aria-label={
            isEs
              ? `Instalar ${appName}`
              : isFr
                ? `Installer ${appName}`
                : `Install ${appName}`
          }
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] inset-x-3 z-30 md:hidden rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/98 p-3.5 text-[var(--lx-ink)] shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 shrink-0 text-base" aria-hidden="true">
              📲
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-extrabold leading-snug">
                {isEs
                  ? `Añade ${appName} a tu pantalla de inicio`
                  : isFr
                    ? `Ajoutez ${appName} à votre écran d'accueil`
                    : `Add ${appName} to your home screen`}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--lx-muted)]">
                {isEs
                  ? "Acceso rápido a pantalla completa y soporte para audio sin conexión."
                  : isFr
                    ? "Accès rapide en plein écran et audio hors ligne."
                    : "Fast full-screen access and offline audio caching."}
              </p>

              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
                >
                  {isEs ? "Instalar app" : isFr ? "Installer l'app" : "Install app"}
                </button>
              ) : (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    aria-expanded={iosGuideExpanded}
                    onClick={() => setIosGuideExpanded((prev) => !prev)}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-xs font-extrabold text-[var(--lx-primary)] transition hover:border-[var(--lx-primary)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
                  >
                    {iosGuideExpanded
                      ? isEs
                        ? "Ocultar pasos"
                        : isFr
                          ? "Masquer les étapes"
                          : "Hide steps"
                      : isEs
                        ? "Cómo añadir en iPhone"
                        : isFr
                          ? "Comment ajouter sur iPhone"
                          : "How to add on iPhone"}
                  </button>
                  {iosGuideExpanded && (
                    <ol className="list-decimal space-y-0.5 pl-4 text-[11px] text-[var(--lx-muted)]">
                      <li>
                        {isEs
                          ? "Toca el botón Compartir en Safari."
                          : isFr
                            ? "Touchez le bouton Partager dans Safari."
                            : "Tap the Share button in Safari."}
                      </li>
                      <li>
                        {isEs
                          ? "Selecciona «Añadir a pantalla de inicio»."
                          : isFr
                            ? "Sélectionnez « Sur l'écran d'accueil »."
                            : "Select “Add to Home Screen”."}
                      </li>
                    </ol>
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={dismissInstall}
              aria-label={isEs ? "Cerrar sugerencia" : isFr ? "Fermer la suggestion" : "Dismiss prompt"}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
            >
              ✕
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
