"use client";

import React, { useMemo } from "react";
import { Badge } from "@lurexa/ui/Badge";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";

const ELIGIBLE_FUTURE_EDUCATOR_CEFR = new Set(["B1", "B2", "C1", "C2"]);

/**
 * Pure eligibility check for the v2.0 B1+ Future Educator Path bridge.
 * Only learners at B1, B2, C1, or C2 qualify — A1, A2, PRE_A1, or unknown return false.
 */
export function isEligibleForFutureEducatorBridge(cefrLevel?: string | null): boolean {
  if (!cefrLevel) return false;
  const normalized = cefrLevel.trim().toUpperCase();
  return ELIGIBLE_FUTURE_EDUCATOR_CEFR.has(normalized);
}

export interface FutureEducatorBridgeCardProps {
  cefrLevel?: string | null;
  isUltraOrGuided?: boolean;
  compact?: boolean;
}

export const FutureEducatorBridgeCard: React.FC<FutureEducatorBridgeCardProps> = ({
  cefrLevel,
  isUltraOrGuided = false,
  compact = false,
}) => {
  const teachUrl = useMemo(() => resolveLurexaPublicUrls().teach, []);

  if (!isEligibleForFutureEducatorBridge(cefrLevel)) {
    return null;
  }

  const normalizedLevel = cefrLevel!.trim().toUpperCase();
  const isB1 = normalizedLevel === "B1";

  return (
    <article
      aria-labelledby="future-educator-bridge-heading"
      className={`relative overflow-hidden rounded-3xl border border-[var(--lx-secondary)]/30 bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-surface)] to-[var(--lx-canvas)] shadow-[var(--lx-card-shadow)] ${
        compact ? "p-5" : "p-6 sm:p-7"
      }`}
    >
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[var(--lx-secondary)]/10 blur-3xl"
        aria-hidden="true"
      />

      <div className={`relative z-10 flex flex-col justify-between gap-5 ${compact ? "" : "lg:flex-row lg:items-center"}`}>
        <div className="space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <ProductMark product="teach" size="sm" />
            <Badge variant="info">CEFR {normalizedLevel} Unlocked</Badge>
            {isUltraOrGuided ? (
              <Badge variant="success">25% Teach Pro Add-On Discount</Badge>
            ) : (
              <Badge variant="default">Separate Educator Product · Shared SSO</Badge>
            )}
          </div>

          <h2
            id="future-educator-bridge-heading"
            className={`font-black tracking-tight text-[var(--lx-ink)] ${
              compact ? "text-lg" : "text-xl sm:text-2xl"
            }`}
          >
            Start Your Future Educator Path (Pre-Service / Assistant Track)
          </h2>

          <p className="text-sm leading-6 text-[var(--lx-muted)]">
            {isB1
              ? "Reaching B1 unlocks your bridge into Lurexa Teach. Start classroom-ready pedagogy while you keep building toward B2 English mastery in Lurexa Learn."
              : `With ${normalizedLevel} English proficiency, you can pursue independent educator certification and verified credentials in Lurexa Teach with your single Lurexa identity.`}
          </p>

          <div className={`grid gap-2.5 ${compact ? "grid-cols-1" : "sm:grid-cols-2"}`}>
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 p-3.5">
              <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-secondary)]">
                At B1 · Pre-Service &amp; Assistant
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--lx-ink)]">
                Begin <strong>Teach Starter</strong> &amp; <strong>T1</strong> Pre-Service / Assistant readiness while continuing <strong>B2 English mastery</strong> in Lurexa Learn.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 p-3.5">
              <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                At B2+ · Independent Certification
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--lx-ink)]">
                Unlock full <strong>T2–T5</strong> independent educator certification and verified{" "}
                <code className="rounded bg-[var(--lx-canvas)] px-1 py-0.5 font-mono text-[11px] font-bold">
                  LTX-...
                </code>{" "}
                credentials.
              </p>
            </div>
          </div>

          <p className="text-xs leading-5 text-[var(--lx-muted)]">
            {isUltraOrGuided ? (
              <>
                <strong className="text-[var(--lx-ink)]">Active Ultra / Guided benefit:</strong>{" "}
                You qualify for a <strong>25% add-on discount on Lurexa Teach Pro</strong> (explicit optional add-on — never bundled automatically).
              </>
            ) : (
              <>
                Active <strong>Ultra</strong> &amp; <strong>Guided</strong> learners receive a{" "}
                <strong>25% add-on discount on Lurexa Teach Pro</strong> (explicit optional add-on, never bundled automatically).
              </>
            )}
          </p>
        </div>

        <div className={`flex flex-shrink-0 flex-col gap-2 ${compact ? "pt-1" : "lg:items-end"}`}>
          <a
            href={teachUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold tracking-[-.01em] text-white shadow-[0_12px_24px_rgba(50,63,184,.22)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_30px_rgba(50,63,184,.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
          >
            Open Lurexa Teach →
          </a>
          <span className="text-[11px] font-medium text-[var(--lx-muted)]">
            Launches teach.lurexa.org · Shared .lurexa.org SSO
          </span>
        </div>
      </div>
    </article>
  );
};
