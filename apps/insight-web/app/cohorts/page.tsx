"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService } from "@lurexa/backend";
import { Badge } from "@lurexa/ui/Badge";
import { Card } from "@lurexa/ui/card";
import { InsightShell } from "../components/InsightShell";
import { CohortPhonemicHeatmapPanel } from "../components/CohortPhonemicHeatmapPanel";

interface OrgAnalyticsSummary {
  organizationId: string;
  organizationName: string;
  error?: string;
}

export default function CohortHeatmapPage() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [organizationId, setOrganizationId] = useState<string | undefined>(undefined);
  const [organizationName, setOrganizationName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setAuthToken(null);
        setOrganizationId(undefined);
        setOrganizationName(null);
        setAuthRequired(true);
        setError(null);
        setLoading(false);
        return;
      }

      setAuthRequired(false);
      setLoading(true);
      setError(null);
      try {
        const token = await user.getIdToken();
        setAuthToken(token);
        const res = await fetch("/api/analytics", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const data = (await res.json()) as OrgAnalyticsSummary;
        if (!res.ok) {
          throw new Error(data.error || "Unable to verify institutional organization membership.");
        }
        setOrganizationId(data.organizationId);
        setOrganizationName(data.organizationName);
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to verify institutional organization membership.",
        );
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  return (
    <InsightShell active="Phonemic Heatmaps">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Header */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="text-xs font-semibold text-[var(--lx-primary)] hover:underline"
              >
                ← Overview
              </Link>
              <span className="text-[var(--lx-muted)]">/</span>
              <span className="text-xs font-medium text-[var(--lx-muted)]">Phonemic Heatmaps</span>
              {organizationName ? <Badge variant="info">{organizationName}</Badge> : null}
              <Badge variant="success">Core Authenticated API</Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--lx-ink)]">
              Cohort-Wide Contrastive Phonemic Heatmap
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-[var(--lx-muted)]">
              Multi-L1 transfer diagnostics aggregated through Lurexa Core privacy thresholds to guide communicative intelligibility, spoken clarity, and targeted classroom coaching — never accent erasure.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/interventions"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-xs font-semibold text-[var(--lx-ink)] shadow-2xs transition hover:border-[var(--lx-secondary)]/50"
            >
              Intervention Routing →
            </Link>
          </div>
        </section>

        {loading ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-semibold text-[var(--lx-muted)]">
              Verifying Core institutional access and loading cohort phonemic diagnostics…
            </p>
          </Card>
        ) : authRequired ? (
          <Card className="p-8 space-y-4">
            <h2 className="text-lg font-bold text-[var(--lx-ink)]">
              Sign in with an Institutional Account
            </h2>
            <p className="text-sm text-[var(--lx-muted)]">
              Lurexa Insight never renders unauthenticated or fabricated phonemic heatmaps. Sign in with an authorized organization manager, teacher, analyst, or admin account to view live cohort data.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] focus-visible:ring-offset-2"
            >
              Sign in to Lurexa Insight →
            </Link>
          </Card>
        ) : error ? (
          <Card className="p-8 space-y-3 border-[var(--lx-warning)]/40">
            <h2 className="text-lg font-bold text-[var(--lx-ink)]">Institutional Access Required</h2>
            <p className="text-sm text-[var(--lx-warning)]" role="alert">
              {error}
            </p>
          </Card>
        ) : (
          <CohortPhonemicHeatmapPanel
            organizationId={organizationId}
            authToken={authToken}
          />
        )}
      </div>
    </InsightShell>
  );
}
