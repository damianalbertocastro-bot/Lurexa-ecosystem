"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { MicIcon, ShieldCheckIcon, TargetIcon } from "@lurexa/ui/LurexaIcons";
import { ProductMark } from "@lurexa/ui/ProductMark";
import type { ProductBridgeV1 } from "@lurexa/types";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

export const CoachPracticeCard: React.FC = () => {
  const router = useRouter();
  const [bridging, setBridging] = useState(false);
  const [bridgeError, setBridgeError] = useState<string | null>(null);

  const startCoachPractice = async () => {
    setBridging(true);
    setBridgeError(null);
    try {
      const response = await authenticatedFetch("/api/product-bridge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          destination: "coach",
          purpose: "targeted_practice",
          destinationRef: "/coach",
          contextRef: "learner-context:coach_session_adaptation",
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error ?? "Unable to create a secure Coach handoff.");
      }
      const bridge = await response.json() as ProductBridgeV1;
      router.push(`/coach?bridge=${encodeURIComponent(bridge.bridgeId)}`);
    } catch (error) {
      setBridgeError(error instanceof Error ? error.message : "Unable to continue to Coach.");
    } finally {
      setBridging(false);
    }
  };

  return (
    <article className="relative overflow-hidden rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-8">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[var(--lx-accent)] to-[var(--lx-primary)]" aria-hidden="true" />

      <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div className="space-y-3 max-w-xl pl-2">
          <div className="flex flex-wrap items-center gap-3">
            <ProductMark product="coach" />
            <Badge variant="info">Speaking & Pronunciation</Badge>
          </div>

          <h2 className="text-xl font-extrabold tracking-tight text-[var(--lx-ink)] sm:text-2xl">
            Practice speaking without pressure.
          </h2>

          <p className="text-sm leading-6 text-[var(--lx-muted)]">
            Build conversational confidence and pronunciation control. Coach adapts around what Lurexa already knows about your English without asking you to start over.
          </p>

          <div className="flex flex-wrap gap-2 pt-1 text-xs text-[var(--lx-muted)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] px-3 py-1 font-medium">
              <MicIcon size={13} className="text-[var(--lx-accent)]" /> Dominican English Transfer
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] px-3 py-1 font-medium">
              <TargetIcon size={13} className="text-[var(--lx-primary-text)]" /> Intelligibility & Fluency
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] px-3 py-1 font-medium">
              <ShieldCheckIcon size={13} className="text-[var(--lx-success-text)]" /> Private, purpose-scoped handoff
            </span>
          </div>
          {bridgeError ? <p role="alert" className="text-xs font-semibold text-[var(--lx-destructive-text)]">{bridgeError}</p> : null}
        </div>

        <div className="flex-shrink-0 pl-2 md:pl-0">
          <Button
            variant="primary"
            className="w-full sm:w-auto font-bold shadow-sm"
            disabled={bridging}
            onClick={startCoachPractice}
          >
            {bridging ? "Connecting securely…" : "Continue in Coach →"}
          </Button>
        </div>
      </div>
    </article>
  );
};
