"use client";

import React, { useCallback, useEffect } from "react";
import { AuthService, OfflineSyncService } from "@lurexa/backend";
import { PwaOfflineSyncProvider, type OfflineSyncOutcome } from "@lurexa/ui/PwaOfflineSyncProvider";

export function LearnPwaSyncProvider({ children }: { children: React.ReactNode }) {
  const handleSync = useCallback(async (): Promise<OfflineSyncOutcome> => {
    const result = await OfflineSyncService.processPendingSyncQueue();
    return {
      syncedCount: result.syncedMutations + result.syncedEvidence + result.syncedDeltas,
      failedCount: result.failedCount,
      remainingCount: result.remainingCount,
    };
  }, []);

  // Automatically flush queued offline records once Firebase auth session initializes
  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged((user) => {
      if (user && !AuthService.isGuestUser(user) && typeof navigator !== "undefined" && navigator.onLine) {
        void OfflineSyncService.processPendingSyncQueue();
      }
    });
    return unsubscribe;
  }, []);

  return <PwaOfflineSyncProvider onSync={handleSync}>{children}</PwaOfflineSyncProvider>;
}
