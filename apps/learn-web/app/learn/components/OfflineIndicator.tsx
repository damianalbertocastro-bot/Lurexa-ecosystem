"use client";

import React, { useState, useEffect } from "react";
import { useToast } from "@lurexa/ui/Toast";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import { OfflineSyncService } from "@lurexa/backend";
import { useLocale } from "@lurexa/i18n";

export function OfflineIndicator() {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine
  );
  const [syncing, setSyncing] = useState(false);
  const { toast } = useToast();
  const { playSuccess } = useSoundEffects();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = async () => {
      setIsOnline(true);
      setSyncing(true);
      try {
        const result = await OfflineSyncService.processPendingSyncQueue();
        const totalSynced = result.syncedMutations + result.syncedEvidence + result.syncedDeltas;
        if (totalSynced > 0) {
          playSuccess();
          toast({
            variant: "success",
            title: isEs ? "Conexión restablecida" : isFr ? "De retour en ligne" : "Back online",
            description: isEs
              ? `Se sincronizaron ${totalSynced} actualizaciones de aprendizaje con Lurexa Core.`
              : isFr
                ? `${totalSynced} mises à jour d'apprentissage synchronisées avec Lurexa Core.`
                : `Synchronized ${totalSynced} offline learning updates with Lurexa Core.`,
          });
        }
      } catch (err) {
        console.warn("Offline sync error", err);
      } finally {
        setSyncing(false);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast({
        variant: "info",
        title: isEs ? "Modo sin conexión activo" : isFr ? "Mode hors ligne actif" : "Offline mode active",
        description: isEs
          ? "Puedes seguir practicando. Tu progreso se guarda de forma segura en este dispositivo."
          : isFr
            ? "Vous pouvez continuer à pratiquer. Votre progression est sauvegardée sur cet appareil."
            : "You can continue practicing. Progress is stored safely on your device.",
      });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [isEs, isFr, playSuccess, toast]);

  if (isOnline && !syncing) return null;

  return (
    <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-auto sm:right-5 md:bottom-5 z-50 animate-fade-slide-up">
      {!isOnline ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-[var(--lx-surface)] px-4 py-2.5 shadow-xl backdrop-blur-md">
          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500 animate-pulse motion-reduce:animate-none" />
          <span className="text-xs font-black text-amber-700 dark:text-amber-300">
            {isEs
              ? "Modo sin conexión — Cambios guardados localmente"
              : isFr
                ? "Mode hors ligne — Modifications enregistrées localement"
                : "Offline Mode — Changes Saved Locally"}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-2xl border border-indigo-500/30 bg-[var(--lx-surface)] px-4 py-2.5 shadow-xl backdrop-blur-md">
          <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-500 animate-spin motion-reduce:animate-none" />
          <span className="text-xs font-black text-indigo-700 dark:text-indigo-300">
            {isEs
              ? "Sincronizando progreso…"
              : isFr
                ? "Synchronisation de la progression…"
                : "Syncing Offline Progress…"}
          </span>
        </div>
      )}
    </div>
  );
}
