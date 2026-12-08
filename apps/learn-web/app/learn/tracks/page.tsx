"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CAREER_TRACK_ROADMAP_PREVIEWS,
  SPECIALIZED_INDUSTRY_TRACKS,
  type CareerTrackRoadmapPreview,
  type SpecializedIndustryTrack,
} from "@lurexa/backend";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import type { CefrLevel, SubscriptionTier } from "@lurexa/types";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

interface TrackAccessView {
  isUnlocked: boolean;
  status: "unlocked" | "locked_level" | "locked_tier";
  badgeLabel: string;
  badgeVariant: "success" | "warning" | "info" | "default";
  reason: string;
  actionText: string;
  actionHref: string;
  canTakeReadinessTest: boolean;
  canSelectAsPlusTrack: boolean;
  unlockedViaReadinessTest: boolean;
}

interface TrackProgressView {
  completedModules: number;
  totalModules: number;
  percent: number;
  completedLessonIds: string[];
  nextLessonId: string | null;
}

interface TrackCatalogItem {
  track: SpecializedIndustryTrack;
  access: TrackAccessView;
  progress: TrackProgressView;
}

interface LearnerAccessSummary {
  cefrLevel: CefrLevel;
  effectiveTier: SubscriptionTier;
  hasBusinessLearnAccess: boolean;
  nativeDialect: string;
  selectedPlusTrackId: string;
  passedReadinessTrackIds: string[];
}

interface TracksCatalogApiResponse {
  learner: LearnerAccessSummary;
  tracks: TrackCatalogItem[];
  roadmapPreviews: CareerTrackRoadmapPreview[];
  error?: string;
}

function buildUnauthenticatedCatalog(): TrackCatalogItem[] {
  return SPECIALIZED_INDUSTRY_TRACKS.map((track) => ({
    track,
    access: {
      isUnlocked: false,
      status: "locked_tier",
      badgeLabel: `CEFR ${track.minimumCefrLevel}–${track.targetCefrLevel}`,
      badgeVariant: "info",
      reason: "Sign in to check your CEFR eligibility, Plus/Ultra plan access, and saved track progress.",
      actionText: "Preview Syllabus & Readiness →",
      actionHref: `/learn/tracks/${track.slug}`,
      canTakeReadinessTest: false,
      canSelectAsPlusTrack: false,
      unlockedViaReadinessTest: false,
    },
    progress: {
      completedModules: 0,
      totalModules: track.modules.length,
      percent: 0,
      completedLessonIds: [],
      nextLessonId: track.modules[0] ? `${track.modules[0].id}-lesson` : null,
    },
  }));
}

export default function SpecializedTracksPage() {
  const [selectedIndustry, setSelectedIndustry] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [learner, setLearner] = useState<LearnerAccessSummary | null>(null);
  const [items, setItems] = useState<TrackCatalogItem[]>(() => buildUnauthenticatedCatalog());
  const [roadmapPreviews, setRoadmapPreviews] = useState<CareerTrackRoadmapPreview[]>(CAREER_TRACK_ROADMAP_PREVIEWS);
  const [switchingTrackId, setSwitchingTrackId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await authenticatedFetch("/api/learning/tracks", {
        method: "GET",
      });
      if (response.status === 401) {
        setAuthenticated(false);
        setLearner(null);
        setItems(buildUnauthenticatedCatalog());
        setRoadmapPreviews(CAREER_TRACK_ROADMAP_PREVIEWS);
        return;
      }
      const data = (await response.json()) as TracksCatalogApiResponse;
      if (!response.ok || !Array.isArray(data.tracks)) {
        throw new Error(data.error || "Unable to load Career & Industry Tracks.");
      }
      setAuthenticated(true);
      setLearner(data.learner);
      setItems(data.tracks);
      setRoadmapPreviews(data.roadmapPreviews ?? CAREER_TRACK_ROADMAP_PREVIEWS);
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : "Unable to load your Career Tracks profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void authenticatedFetch("/api/learning/tracks", { method: "GET" })
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 401) {
          setAuthenticated(false);
          setLearner(null);
          setItems(buildUnauthenticatedCatalog());
          setRoadmapPreviews(CAREER_TRACK_ROADMAP_PREVIEWS);
          return;
        }
        const data = (await response.json()) as TracksCatalogApiResponse;
        if (cancelled) return;
        if (!response.ok || !Array.isArray(data.tracks)) {
          throw new Error(data.error || "Unable to load Career & Industry Tracks.");
        }
        setAuthenticated(true);
        setLearner(data.learner);
        setItems(data.tracks);
        setRoadmapPreviews(data.roadmapPreviews ?? CAREER_TRACK_ROADMAP_PREVIEWS);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setErrorMessage(caught instanceof Error ? caught.message : "Unable to load your Career Tracks profile.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const industries = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.track.targetIndustry)));
    return ["all", ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    if (selectedIndustry === "all") return items;
    return items.filter((item) => item.track.targetIndustry === selectedIndustry);
  }, [items, selectedIndustry]);

  async function handleSelectPlusTrack(trackId: string, trackTitle: string) {
    setSwitchingTrackId(trackId);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const response = await authenticatedFetch("/api/learning/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "selectPlusTrack",
          trackId,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        catalog?: TracksCatalogApiResponse;
      };
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Unable to switch your active Plus track.");
      }
      if (payload.catalog) {
        setLearner(payload.catalog.learner);
        setItems(payload.catalog.tracks);
        setRoadmapPreviews(payload.catalog.roadmapPreviews ?? CAREER_TRACK_ROADMAP_PREVIEWS);
      } else {
        await loadCatalog();
      }
      setStatusMessage(`Active Plus Career Track updated to ${trackTitle}.`);
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : "Unable to switch Plus track.");
    } finally {
      setSwitchingTrackId(null);
    }
  }

  const tierLabel = learner?.hasBusinessLearnAccess
    ? "Business Institutional"
    : learner?.effectiveTier?.toUpperCase() ?? "Sign in required";

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 sm:px-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header Banner */}
        <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[var(--color-brand-navy)] via-[var(--color-brand-navy)] to-[var(--lx-primary)] p-8 text-white shadow-xl sm:p-12">
          <div className="relative z-10 max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-black uppercase tracking-wider text-[var(--lx-accent)] backdrop-blur-md">
              ⚡ Career &amp; Industry Tracks · Rutas Profesionales
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              Workplace English built for Dominican &amp; LATAM careers.
            </h1>
            <p className="text-sm leading-relaxed text-indigo-100 sm:text-base">
              Playable workplace simulations across BPO &amp; Tech Support, Luxury Hospitality, Nearshore Software Engineering, Remote Operations &amp; B2B Sales, Bilingual Healthcare &amp; Medical Tourism, and Global Logistics &amp; Free-Zone Trade—with SpeechGateway audio, L1 intelligibility drills, written ticket replies, and Lurexa Coach voice role-plays.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-accent)] focus-visible:ring-offset-2"
              >
                ← Back to Dashboard
              </Link>
              <Link
                href="/billing"
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-accent)] focus-visible:ring-offset-2"
              >
                Manage Subscription &amp; Plans →
              </Link>
            </div>
          </div>
        </section>

        {/* Authoritative Access & Standing Bar */}
        <section
          aria-live="polite"
          className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm"
        >
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
              Verified Lurexa Core Access Profile
            </span>
            {loading ? (
              <p className="text-xs text-[var(--lx-muted)]">Loading your CEFR standing, plan entitlements, and module progress…</p>
            ) : authenticated && learner ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">Plan: {tierLabel}</Badge>
                <Badge variant="default">CEFR Standing: {learner.cefrLevel}</Badge>
                <Badge variant="default">L1 Profile: {learner.nativeDialect}</Badge>
                {learner.passedReadinessTrackIds.length > 0 ? (
                  <Badge variant="success">
                    Test-Out Passed: {learner.passedReadinessTrackIds.length}
                  </Badge>
                ) : null}
                <span className="text-xs text-[var(--lx-muted)] ml-1">
                  {learner.hasBusinessLearnAccess || learner.effectiveTier.toUpperCase() === "ULTRA"
                    ? `All ${items.length} live Career Tracks unlocked (subject to CEFR or Readiness Test-Out).`
                    : learner.effectiveTier.toUpperCase() === "PLUS"
                      ? `Plus includes 1 active Career Track at a time—switch anytime below or upgrade to Ultra for all ${items.length}.`
                      : `Upgrade to Plus (1 active track) or Ultra (all ${items.length} tracks) to unlock full interactive lessons.`}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs text-[var(--lx-muted)]">
                  Sign in to check your CEFR eligibility, Plus/Ultra entitlement, and saved module progress.
                </p>
                <Link
                  href="/login"
                  className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[var(--lx-primary)] px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                >
                  Sign In →
                </Link>
              </div>
            )}
          </div>
          <div className="text-xs text-[var(--lx-muted)] shrink-0">
            <strong className="text-[var(--lx-ink)]">{items.length} Live Tracks</strong> · {items.reduce((sum, item) => sum + item.track.modules.length, 0)} Playable Modules
          </div>
        </section>

        {statusMessage ? (
          <div role="status" className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            {statusMessage}
          </div>
        ) : null}

        {errorMessage ? (
          <div role="alert" className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-900 dark:text-rose-200">
            {errorMessage}
          </div>
        ) : null}

        {/* Dynamic Industry Filter Pills */}
        <section className="flex flex-wrap items-center gap-2" aria-label="Filter career tracks by industry">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mr-2">
            Industry:
          </span>
          {industries.map((ind) => (
            <Button
              key={ind}
              type="button"
              variant={selectedIndustry === ind ? "primary" : "secondary"}
              size="sm"
              onClick={() => setSelectedIndustry(ind)}
              aria-pressed={selectedIndustry === ind}
            >
              {ind === "all" ? `All Live Tracks (${items.length})` : ind}
            </Button>
          ))}
        </section>

        {/* Live Career & Industry Tracks Grid */}
        <section className="grid gap-6 md:grid-cols-2">
          {filteredItems.map(({ track, access, progress }) => (
            <Card
              key={track.id}
              interactive={access.isUnlocked}
              className={`flex flex-col justify-between transition-all duration-200 ${
                !access.isUnlocked ? "border-[var(--lx-border)]" : ""
              }`}
              title={track.title}
              subtitle={track.titleEs}
              action={<Badge variant={access.badgeVariant}>{access.badgeLabel}</Badge>}
            >
              <div className="space-y-4 pt-2">
                <p className="text-xs leading-5 text-[var(--lx-muted)]">
                  {track.description}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{track.targetIndustry}</Badge>
                  <Badge variant="default">CEFR {track.minimumCefrLevel} → {track.targetCefrLevel}</Badge>
                  <Badge variant="default">{track.estimatedHours} Hours</Badge>
                  <Badge variant="success">{track.modules.length} Playable Modules</Badge>
                </div>

                {/* Progress Bar (authenticated) */}
                {authenticated ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[var(--lx-muted)]">Track Progress</span>
                      <span className="text-[var(--lx-ink)]">
                        {progress.completedModules}/{progress.totalModules} modules ({progress.percent}%)
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)]"
                      role="progressbar"
                      aria-valuenow={progress.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${track.title} completion`}
                    >
                      <div
                        className="h-full rounded-full bg-[var(--lx-primary)] transition-all duration-300"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {/* Access Status Explainer Box */}
                <div
                  className={`rounded-2xl border p-3.5 space-y-1.5 text-xs ${
                    access.isUnlocked
                      ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-200 font-medium"
                      : access.status === "locked_level"
                        ? "bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-200 font-medium"
                        : "bg-[var(--lx-canvas)] border-[var(--lx-border)] text-[var(--lx-ink)] font-medium"
                  }`}
                >
                  <p className="font-bold text-[11px] uppercase tracking-wider">
                    {access.isUnlocked
                      ? access.unlockedViaReadinessTest
                        ? "Unlocked via Career Readiness Test-Out"
                        : "Access Status: Unlocked"
                      : access.status === "locked_level"
                        ? "CEFR Prerequisite (Test-Out Available)"
                        : "Plan Entitlement"}
                  </p>
                  <p className="leading-relaxed">{access.reason}</p>
                </div>

                {/* Curriculum Highlights */}
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-3.5 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                    Playable Workplace Modules
                  </p>
                  <ul className="space-y-1 text-xs text-[var(--lx-ink)]">
                    {track.modules.slice(0, 3).map((mod) => {
                      const done = progress.completedLessonIds.includes(`${mod.id}-lesson`);
                      return (
                        <li key={mod.id} className="flex items-center gap-2">
                          <span className={done ? "text-emerald-600 font-bold" : "text-[var(--lx-primary)] font-bold"}>
                            {done ? "✓" : "•"}
                          </span>
                          <span className="truncate">{mod.title}</span>
                        </li>
                      );
                    })}
                    {track.modules.length > 3 ? (
                      <li className="text-[11px] font-medium text-[var(--lx-muted)]">
                        + {track.modules.length - 3} more modules · 6 Coach voice simulations included
                      </li>
                    ) : null}
                  </ul>
                </div>

                {/* Action CTAs */}
                <div className="flex flex-col gap-2 pt-1">
                  {access.canSelectAsPlusTrack ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      disabled={switchingTrackId !== null}
                      onClick={() => void handleSelectPlusTrack(track.id, track.title)}
                      className="w-full"
                    >
                      {switchingTrackId === track.id
                        ? "Switching Active Plus Track…"
                        : "Select as My Active Plus Track"}
                    </Button>
                  ) : null}

                  <Link
                    href={access.actionHref}
                    className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 ${
                      access.canSelectAsPlusTrack
                        ? "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:bg-[var(--lx-canvas)]"
                        : access.status === "locked_level"
                          ? "border border-amber-500/40 bg-amber-500/10 text-[var(--lx-ink)] hover:bg-amber-500/20"
                          : "bg-[var(--lx-primary)] text-white shadow-sm hover:opacity-95"
                    }`}
                  >
                    {access.actionText}
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </section>

        {/* Transparent Roadmap Previews (shown only when upcoming waves exist) */}
        {roadmapPreviews.length > 0 ? (
          <section className="space-y-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[var(--lx-ink)]">
                  Upcoming Roadmap — Coming Soon
                </h2>
                <p className="text-xs text-[var(--lx-muted)]">
                  Upcoming high-demand regional industry tracks currently in curriculum authoring. Previewed transparently—never billed or marked playable until all 6 modules and Coach voice packs pass QA.
                </p>
              </div>
              <Badge variant="default">In Authoring</Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {roadmapPreviews.map((preview) => (
                <Card
                  key={preview.id}
                  className="border-dashed border-[var(--lx-border)] bg-[var(--lx-surface)]/70"
                  title={preview.title}
                  subtitle={preview.titleEs}
                  action={<Badge variant="default">Coming Soon · {preview.wave}</Badge>}
                >
                  <div className="space-y-3 pt-1">
                    <p className="text-xs leading-5 text-[var(--lx-muted)]">
                      {preview.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="default">{preview.targetIndustry}</Badge>
                      <Badge variant="default">Planned CEFR {preview.minimumCefrLevel}–{preview.targetCefrLevel}</Badge>
                      <Badge variant="default">{preview.plannedModulesCount} Planned Modules</Badge>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
