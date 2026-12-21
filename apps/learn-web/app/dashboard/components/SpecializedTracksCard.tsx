"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CAREER_TRACK_ROADMAP_PREVIEWS,
  SPECIALIZED_INDUSTRY_TRACKS,
  compareCefrRank,
  type SpecializedIndustryTrack,
} from "@lurexa/backend";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import type { CefrLevel } from "@lurexa/types";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

interface SpecializedTracksCardProps {
  userCefrLevel?: string;
}

interface TrackCardSnapshot {
  track: SpecializedIndustryTrack;
  isUnlocked: boolean;
  status: "unlocked" | "locked_level" | "locked_tier";
  badgeLabel: string;
  progressPercent: number;
  completedModules: number;
}

function buildFallbackSnapshots(userCefrLevel: string): TrackCardSnapshot[] {
  const level = (userCefrLevel.toUpperCase() || "A1") as CefrLevel;
  return SPECIALIZED_INDUSTRY_TRACKS.map((track) => {
    const meetsCefr = compareCefrRank(level, track.minimumCefrLevel) >= 0;
    return {
      track,
      isUnlocked: meetsCefr,
      status: meetsCefr ? "unlocked" : "locked_level",
      badgeLabel: meetsCefr ? `Eligible (${track.minimumCefrLevel}+)` : `Requires ${track.minimumCefrLevel}`,
      progressPercent: 0,
      completedModules: 0,
    };
  });
}

export const SpecializedTracksCard: React.FC<SpecializedTracksCardProps> = ({
  userCefrLevel = "A1",
}) => {
  const [liveState, setLiveState] = useState<{
    cefrLevel: string;
    snapshots: TrackCardSnapshot[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void authenticatedFetch("/api/learning/tracks", { method: "GET" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as {
          learner?: { cefrLevel?: string };
          tracks?: Array<{
            track: SpecializedIndustryTrack;
            access: {
              isUnlocked: boolean;
              status: "unlocked" | "locked_level" | "locked_tier";
              badgeLabel: string;
            };
            progress: {
              progressPercent?: number;
              percent?: number;
              completedModules: number;
            };
          }>;
        };
        if (cancelled || !Array.isArray(data.tracks)) return;
        setLiveState({
          cefrLevel: data.learner?.cefrLevel ?? userCefrLevel,
          snapshots: data.tracks.map((item) => {
            const rawPercent = item.progress.progressPercent ?? item.progress.percent ?? 0;
            const progressPercent = Number.isFinite(rawPercent)
              ? Math.min(100, Math.max(0, Math.round(rawPercent)))
              : 0;
            return {
              track: item.track,
              isUnlocked: item.access.isUnlocked,
              status: item.access.status,
              badgeLabel: item.access.badgeLabel,
              progressPercent,
              completedModules: item.progress.completedModules,
            };
          }),
        });
      })
      .catch(() => {
        // Keep graceful fallback derived from dashboard userCefrLevel prop
      });
    return () => {
      cancelled = true;
    };
  }, [userCefrLevel]);

  const effectiveCefr = liveState?.cefrLevel ?? userCefrLevel;
  const snapshots = useMemo(
    () => liveState?.snapshots ?? buildFallbackSnapshots(userCefrLevel),
    [liveState, userCefrLevel],
  );

  const unlockedCount = useMemo(
    () => snapshots.filter((item) => item.isUnlocked).length,
    [snapshots],
  );

  return (
    <Card
      className="border-0 bg-[var(--lx-surface)] shadow-lg shadow-slate-200/60 dark:shadow-none"
      title="Career & Industry Tracks"
      subtitle={`Workplace English for DR & LATAM careers (Your CEFR: ${effectiveCefr} · ${unlockedCount}/${snapshots.length} active)`}
      action={
        <Link
          href="/learn/tracks"
          className="inline-flex min-h-9 items-center justify-center rounded-xl px-3 py-1.5 text-xs font-bold text-[var(--lx-primary)] transition hover:bg-[var(--lx-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
        >
          View all ({snapshots.length}) →
        </Link>
      }
    >
      <div className="grid gap-3 pt-2 sm:grid-cols-2">
        {snapshots.map(({ track, isUnlocked, status, badgeLabel, progressPercent, completedModules }) => (
          <Link
            key={track.id}
            href={status === "locked_tier" ? "/billing?recommendedTier=ULTRA" : `/learn/tracks/${track.slug}`}
            className={`group flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 ${
              isUnlocked
                ? "border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 hover:-translate-y-0.5 hover:border-[var(--lx-primary)]/50 hover:bg-[var(--lx-canvas)] hover:shadow-xs"
                : "border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)]/30 hover:border-[var(--lx-primary)]/40"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="info">{track.targetIndustry}</Badge>
                <span
                  className={`text-[10px] font-bold ${
                    isUnlocked
                      ? "text-emerald-600 dark:text-emerald-400"
                      : status === "locked_level"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-[var(--lx-muted)]"
                  }`}
                >
                  {badgeLabel}
                </span>
              </div>
              <h4 className="mt-2.5 text-xs font-bold text-[var(--lx-ink)] group-hover:text-[var(--lx-primary)] transition-colors">
                {track.title}
              </h4>
              <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[var(--lx-muted)]">
                {track.description}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--lx-border)] pt-2.5 text-[10px] font-bold text-[var(--lx-primary)]">
              <span>
                {isUnlocked
                  ? `${completedModules}/${track.modules.length} modules (${progressPercent}%)`
                  : status === "locked_level"
                    ? `CEFR ${track.minimumCefrLevel}+ or Test-Out`
                    : `${track.modules.length} modules · Upgrade to Ultra`}
              </span>
              <span className="group-hover:translate-x-0.5 transition-transform" aria-hidden="true">
                →
              </span>
            </div>
          </Link>
        ))}
      </div>
      {CAREER_TRACK_ROADMAP_PREVIEWS.length > 0 ? (
        <p className="mt-3 text-[11px] text-[var(--lx-muted)]">
          Coming soon: {CAREER_TRACK_ROADMAP_PREVIEWS.map((item) => item.title).join(" & ")}.
        </p>
      ) : null}
    </Card>
  );
};
