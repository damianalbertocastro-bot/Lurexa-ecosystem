"use client";

import React from "react";
import Link from "next/link";
import { Modal } from "@lurexa/ui/Modal";
import { V2_PPP_PRICING_CATALOG, type SubscriptionTier } from "@lurexa/types";

export interface TierUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureName?: string;
  requiredTier?: SubscriptionTier;
  currentTier?: SubscriptionTier | string;
}

export function TierUpgradeModal({
  isOpen,
  onClose,
  featureName = "this premium capability",
  requiredTier = "ultra",
  currentTier = "basic",
}: TierUpgradeModalProps) {
  const isUltra = String(requiredTier).toLowerCase() === "ultra";
  const tierName = isUltra ? "Lurexa Ultra" : "Lurexa Plus";
  const ultraCatalog = V2_PPP_PRICING_CATALOG.ultra;
  const learnPlusCatalog = V2_PPP_PRICING_CATALOG.learn_plus;
  const tierPrice = isUltra
    ? `RD$${ultraCatalog.drMonthlyDop}/mo · $${ultraCatalog.usMonthlyUsd?.toFixed(2)}/mo`
    : `from RD$${learnPlusCatalog.drMonthlyDop}/mo · $${learnPlusCatalog.usMonthlyUsd?.toFixed(2)}/mo`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Subscription Tier Required">
      <div className="space-y-5">
        {/* Tier Indicator Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-500">
              Current Tier: {String(currentTier).toUpperCase()}
            </span>
            <h3 className="mt-1 text-base font-semibold text-[var(--lx-ink)]">
              Unlock {featureName}
            </h3>
          </div>
          <div className="rounded-full bg-gradient-to-r from-amber-500 to-indigo-600 px-3 py-1 text-xs font-extrabold uppercase text-white shadow-sm">
            {tierName} • {tierPrice}
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="space-y-3">
          <p className="text-sm text-[var(--lx-ink-muted)]">
            {isUltra
              ? `Lurexa Ultra (${tierPrice}) unlocks the full adaptive Learn + Coach ecosystem, all 6 Career Tracks, and persistent cross-product intelligence:`
              : `Upgrade to Lurexa Learn Plus or Coach Plus (${tierPrice}) for dedicated single-product mastery and structured Dominican-to-English practice:`}
          </p>

          <ul className="space-y-2 text-xs text-[var(--lx-ink)]">
            {isUltra ? (
              <>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500">✓</span>
                  <span>
                    <strong>All 6 Career &amp; Industry Tracks:</strong> Full workplace modules, AI roleplays, and Coach voice simulations
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500">✓</span>
                  <span>
                    <strong>360 voice minutes/mo including up to 60 mins of live audio:</strong> Google Cloud TTS Chirp 3: HD + Neural2 plus real-time Gemini Live sessions
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500">✓</span>
                  <span>
                    <strong>Universal Learner Model:</strong> Real-time cross-product sync between Lurexa Learn and Lurexa Coach
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500">✓</span>
                  <span>
                    <strong>2,500 AI turns/mo, Unlimited Offline Modules &amp; B1/B2 Capstones:</strong> Study anywhere with verified oral project evaluation
                  </span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500">✓</span>
                  <span>
                    <strong>Lurexa Learn Plus (RD$430/mo · $12.99/mo):</strong> Full A1–C2 curriculum, 1,000 AI turns/mo, 60 Google Cloud TTS Neural2 voice mins/mo, and 1 offline module
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500">✓</span>
                  <span>
                    <strong>Lurexa Coach Plus (RD$490/mo · $14.99/mo):</strong> 300 AI turns/mo, 180 Google Cloud TTS Chirp 3: HD + Neural2 voice mins/mo, and BPO &amp; Hospitality packs
                  </span>
                </li>
              </>
            )}
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-[var(--lx-border)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--lx-border)] px-4 py-2 text-sm font-medium text-[var(--lx-ink-muted)] hover:bg-[var(--lx-canvas)]"
          >
            Cancel
          </button>
          <Link
            href={`/billing?recommendedTier=${isUltra ? "ultra" : "plus"}`}
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            View {isUltra ? "Ultra" : "Plus"} Plans →
          </Link>
        </div>
      </div>
    </Modal>
  );
}
