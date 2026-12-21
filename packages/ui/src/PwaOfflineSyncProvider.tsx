"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@lurexa/i18n";

export interface OfflineSyncOutcome {
  syncedCount: number;
  failedCount?: number;
  remainingCount?: number;
}

export interface PwaOfflineSyncProviderProps {
  children?: React.ReactNode;
  onSync?: () => Promise<OfflineSyncOutcome>;
}

export function PwaOfflineSyncProvider({ children, onSync }: PwaOfflineSyncProviderProps) {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [isOnline, setIsOnline] = useState(true);
  const [syncNotice, setSyncNotice] = useState<{ kind: "success" | "warning"; text: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncingRef = useRef(false);
  const onSyncRef = useRef(onSync);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  const showNotice = useCallback((kind: "success" | "warning", text: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setSyncNotice({ kind, text });
    toastTimerRef.current = setTimeout(() => {
      setSyncNotice(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  const runSync = useCallback(async () => {
    const syncFn = onSyncRef.current;
    if (!syncFn || syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    syncingRef.current = true;
    try {
      const result = await syncFn();
      if (result.syncedCount > 0) {
        const msg = isEs
          ? `${result.syncedCount} ${result.syncedCount === 1 ? "registro sincronizado" : "registros sincronizados"} con Lurexa Core.`
          : isFr
            ? `${result.syncedCount} ${result.syncedCount === 1 ? "élément synchronisé" : "éléments synchronisés"} avec Lurexa Core.`
            : `${result.syncedCount} offline ${result.syncedCount === 1 ? "item" : "items"} synchronized to Lurexa Core.`;
        showNotice("success", msg);
      } else if ((result.failedCount ?? 0) > 0) {
        showNotice(
          "warning",
          isEs
            ? "Algunos registros están en cola para reintentar cuando la sesión y la red se estabilicen."
            : isFr
              ? "Certains éléments sont en file d'attente et seront synchronisés dès le retour d'une connexion stable."
              : "Some offline records are queued for retry once authentication and network stabilize.",
        );
      }
    } catch {
      showNotice(
        "warning",
        isEs
          ? "La sincronización se reintentará automáticamente al reconectarte."
          : isFr
            ? "La synchronisation reprendra automatiquement dès le retour de la connexion."
            : "Offline sync will retry automatically when connection stabilizes.",
      );
    } finally {
      syncingRef.current = false;
    }
  }, [isEs, isFr, showNotice]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(navigator.onLine);

    const registerSw = () => {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((err) => {
          console.warn("Service Worker registration failed:", err);
        });
    };

    let attachedLoadListener = false;
    if ("serviceWorker" in navigator) {
      if (document.readyState === "complete") {
        registerSw();
      } else {
        window.addEventListener("load", registerSw, { once: true });
        attachedLoadListener = true;
      }
    }

    const handleOnline = () => {
      setIsOnline(true);
      void runSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncNotice(null);
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && typeof event.data === "object" && (event.data as { type?: string }).type === "LUREXA_OFFLINE_SYNC_TRIGGER") {
        void runSync();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    if (navigator.onLine) {
      void runSync();
    }

    return () => {
      if (attachedLoadListener) {
        window.removeEventListener("load", registerSw);
      }
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [runSync]);

  return (
    <>
      {!isOnline && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-4 sm:right-auto md:bottom-4 z-50 max-w-md flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 shadow-xl backdrop-blur-md dark:border-amber-700/60 dark:bg-amber-950/95 dark:text-amber-100"
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
          <span>
            <strong>
              {isEs ? "Modo sin conexión:" : isFr ? "Mode hors ligne :" : "Working Offline:"}
            </strong>{" "}
            {isEs
              ? "Audio y lecciones guardadas disponibles. Tus evidencias se sincronizarán al reconectarte."
              : isFr
                ? "Audio et leçons en cache disponibles. Vos preuves seront synchronisées à la reconnexion."
                : "Static audio & lessons cached. Evidence will auto-sync upon reconnection."}
          </span>
        </aside>
      )}

      {syncNotice && (
        <aside
          role="status"
          aria-live="polite"
          className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-4 sm:right-auto md:bottom-4 z-50 max-w-md flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl backdrop-blur-md ${
            syncNotice.kind === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/95 dark:text-emerald-100"
              : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/95 dark:text-amber-100"
          }`}
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              syncNotice.kind === "success" ? "bg-emerald-500" : "bg-amber-500"
            }`}
            aria-hidden="true"
          />
          <span>
            <strong>
              {syncNotice.kind === "success"
                ? isEs
                  ? "Conexión restablecida:"
                  : isFr
                    ? "De retour en ligne :"
                    : "Back Online:"
                : isEs
                  ? "Sincronización pendiente:"
                  : isFr
                    ? "Synchronisation en attente :"
                    : "Sync Pending:"}
            </strong>{" "}
            {syncNotice.text}
          </span>
        </aside>
      )}

      {children}
    </>
  );
}
