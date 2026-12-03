"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

export interface OfflineSyncOutcome {
  syncedCount: number;
  failedCount?: number;
  remainingCount?: number;
}

export interface PwaOfflineSyncProviderProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- React 18/19 monorepo cross-version compatibility until @types/react is aligned via pnpm catalog
  children?: any;
  onSync?: () => Promise<OfflineSyncOutcome>;
}

export function PwaOfflineSyncProvider({ children, onSync }: PwaOfflineSyncProviderProps) {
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
        const label = result.syncedCount === 1 ? "item" : "items";
        showNotice("success", `${result.syncedCount} offline ${label} synchronized to Lurexa Core.`);
      } else if ((result.failedCount ?? 0) > 0) {
        showNotice("warning", "Some offline records are queued for retry once authentication and network stabilize.");
      }
    } catch {
      showNotice("warning", "Offline sync will retry automatically when connection stabilizes.");
    } finally {
      syncingRef.current = false;
    }
  }, [showNotice]);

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
          className="fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 shadow-xl backdrop-blur-md"
        >
          <span className="flex h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
          <span>
            <strong>Working Offline:</strong> Static audio &amp; lessons cached. Evidence will auto-sync upon reconnection.
          </span>
        </aside>
      )}

      {syncNotice && (
        <aside
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl ${
            syncNotice.kind === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          <span
            className={`flex h-2.5 w-2.5 rounded-full ${
              syncNotice.kind === "success" ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span>
            <strong>{syncNotice.kind === "success" ? "Back Online:" : "Sync Pending:"}</strong> {syncNotice.text}
          </span>
        </aside>
      )}

      {children}
    </>
  );
}
