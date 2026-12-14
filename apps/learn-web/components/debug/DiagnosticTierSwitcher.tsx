"use client";

import React, { useState } from "react";
import type { SubscriptionTier } from "@lurexa/types";
import { UserService } from "@lurexa/backend";

export interface DiagnosticTierSwitcherProps {
  userId?: string;
  currentTier?: SubscriptionTier | string;
  organizationId?: string;
  onTierChanged?: (newTier: SubscriptionTier) => void;
}

export function DiagnosticTierSwitcher({
  userId,
  currentTier = "basic",
  onTierChanged,
}: DiagnosticTierSwitcherProps) {
  const normalizedInitial = String(currentTier).toLowerCase();
  const initialTier =
    normalizedInitial === "ultra" || normalizedInitial === "plus" || normalizedInitial === "basic"
      ? normalizedInitial
      : "basic";
  const [activeTier, setActiveTier] = useState<string>(initialTier);
  const [updating, setUpdating] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Strictly development-only diagnostic tool; never enabled in production.
  if (process.env.NODE_ENV === "production") {
    return null;
  }

  const handleTierChange = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextTier = event.target.value as SubscriptionTier;
    setActiveTier(nextTier);
    setSuccessMsg(null);

    if (!userId) {
      onTierChanged?.(nextTier);
      return;
    }

    setUpdating(true);
    try {
      await UserService.updateUserProfile(userId, {
        subscriptionTier: nextTier,
        ...(nextTier === "ultra" ? { unlockedModules: ["ALL"] } : {}),
      });
      setSuccessMsg(`Switched to ${nextTier.toUpperCase()}`);
      onTierChanged?.(nextTier);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error("Failed to switch diagnostic subscription tier:", err);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 items-center rounded-full bg-indigo-500/20 px-2 text-xs font-bold uppercase tracking-wider text-indigo-500">
            🛠️ Tester Diagnostic
          </span>
          <span className="text-xs text-[var(--lx-ink-muted)]">
            Instant Tier Gating Switcher
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="diagnostic-tier-select" className="text-xs font-semibold text-[var(--lx-ink)]">
            Active Tier:
          </label>
          <select
            id="diagnostic-tier-select"
            value={activeTier}
            onChange={handleTierChange}
            disabled={updating}
            className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-bold text-[var(--lx-ink)] shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="basic">Basic (40 AI turns, 15 Neural2 voice mins, 3 trial modules)</option>
            <option value="plus">Plus (Learn Plus: 1,000 turns / 60m · Coach Plus: 300 turns / 180m Chirp 3 HD)</option>
            <option value="ultra">Ultra (2,500 turns, 360m voice + 60m Gemini Live, All 6 Career Tracks, Sync)</option>
          </select>
        </div>
      </div>

      {successMsg && (
        <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          ✓ {successMsg} — UI permissions updated in real time.
        </p>
      )}
    </div>
  );
}
