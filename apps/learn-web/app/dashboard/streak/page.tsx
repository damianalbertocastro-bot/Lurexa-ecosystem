"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

interface StreakSummary { gamification: { streakDays: number; lastActivityAt: string | null } }

export default function StreakPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<StreakSummary["gamification"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void authenticatedFetch("/api/learning?studentDashboard=1")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load streak.");
        const dashboard = (await response.json()) as StreakSummary;
        if (active) setSummary(dashboard.gamification);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load streak.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--learn-canvas)] p-4 sm:p-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-.06em] text-[var(--lx-ink)]">Your learning streak</h1>
            <p className="text-[var(--lx-muted)]">Small, consistent learning sessions build progress.</p>
          </div>
          <Button variant="secondary" onClick={() => router.push("/dashboard")}>Back to dashboard</Button>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-semibold text-[var(--lx-destructive)]"
          >
            {error}
          </div>
        ) : null}

        <Card title="Current streak" subtitle="Complete lessons on consecutive days to keep it going.">
          <div className="py-6 text-center">
            <p className="text-6xl">🔥</p>
            <p className="mt-3 text-4xl font-extrabold tracking-[-.06em] text-[var(--lx-warning)]">{summary?.streakDays ?? 0} days</p>
            <Badge variant="warning">Last activity: {summary?.lastActivityAt ? new Date(summary.lastActivityAt).toLocaleDateString() : "Start a lesson today"}</Badge>
          </div>
        </Card>
        <Card title="How streaks work">
          <p className="text-sm leading-6 text-[var(--lx-muted)]">A day counts when a lesson is completed. Keep learning each day to grow the streak; after a missed day, the next completed lesson starts a new one.</p>
        </Card>
      </div>
    </div>
  );
}
