"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  getTrackBySlug,
  getTrackReadinessQuizForClient,
  L1_CONTRASTIVE_PROFILES,
  type SanitizedTrackReadinessQuestion,
  type SpecializedModule,
} from "@lurexa/backend";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { authenticatedFetch } from "../../../../lib/authenticated-fetch";

interface TrackAccessState {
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

interface TrackProgressState {
  completedModules: number;
  totalModules: number;
  progressPercent?: number;
  percent?: number;
  completedLessonIds: string[];
  nextLessonId: string | null;
}

interface ReadinessFeedbackItem {
  id: string;
  correct: boolean;
  explanation: string;
}

interface ReadinessResult {
  passed: boolean;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  passingPercent: number;
  feedback: ReadinessFeedbackItem[];
}

export default function TrackDetailPage() {
  const params = useParams();
  const router = useRouter();
  const trackSlug = typeof params?.trackSlug === "string" ? params.trackSlug : "";
  const track = getTrackBySlug(trackSlug);

  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [selectedL1Code, setSelectedL1Code] = useState<string>("es-DO");
  const [dialectSavedNote, setDialectSavedNote] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [access, setAccess] = useState<TrackAccessState | null>(null);
  const [progress, setProgress] = useState<TrackProgressState | null>(null);
  const [coachPackIds, setCoachPackIds] = useState<Record<string, string>>({});
  const [readinessQuiz, setReadinessQuiz] = useState<SanitizedTrackReadinessQuestion[]>(() =>
    track ? getTrackReadinessQuizForClient(track) : [],
  );
  const [readinessAnswers, setReadinessAnswers] = useState<Record<string, string>>({});
  const [readinessSubmitting, setReadinessSubmitting] = useState(false);
  const [readinessResult, setReadinessResult] = useState<ReadinessResult | null>(null);
  const [readinessError, setReadinessError] = useState<string | null>(null);
  const [switchingPlus, setSwitchingPlus] = useState(false);
  const [bridgingCoach, setBridgingCoach] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [playingScenarioId, setPlayingScenarioId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (audioElRef.current) audioElRef.current.pause();
  }, []);

  const loadTrackState = useCallback(async () => {
    if (!track) return;
    try {
      const response = await authenticatedFetch(
        `/api/learning/tracks?slug=${encodeURIComponent(track.slug)}`,
        { method: "GET" },
      );
      if (response.status === 401) {
        setAuthenticated(false);
        setAccess(null);
        setProgress(null);
        setReadinessQuiz(getTrackReadinessQuizForClient(track));
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as {
        learner?: { nativeDialect?: string };
        tracks?: Array<{
          access: TrackAccessState;
          progress: TrackProgressState;
          readinessQuiz: SanitizedTrackReadinessQuestion[];
          coachPackIds: Record<string, string>;
        }>;
      };
      const entry = data.tracks?.[0];
      if (!entry) return;
      setAuthenticated(true);
      setAccess(entry.access);
      setProgress(entry.progress);
      setCoachPackIds(entry.coachPackIds ?? {});
      setReadinessQuiz(entry.readinessQuiz ?? getTrackReadinessQuizForClient(track));
      if (data.learner?.nativeDialect) {
        setSelectedL1Code(data.learner.nativeDialect);
      }
    } catch {
      // Non-blocking fallback to public syllabus preview
    }
  }, [track]);

  useEffect(() => {
    if (!track) return;
    let cancelled = false;
    void authenticatedFetch(
      `/api/learning/tracks?slug=${encodeURIComponent(track.slug)}`,
      { method: "GET" },
    )
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 401) {
          setAuthenticated(false);
          setAccess(null);
          setProgress(null);
          setReadinessQuiz(getTrackReadinessQuizForClient(track));
          return;
        }
        if (!response.ok) return;
        const data = (await response.json()) as {
          learner?: { nativeDialect?: string };
          tracks?: Array<{
            access: TrackAccessState;
            progress: TrackProgressState;
            readinessQuiz: SanitizedTrackReadinessQuestion[];
            coachPackIds: Record<string, string>;
          }>;
        };
        if (cancelled) return;
        const entry = data.tracks?.[0];
        if (!entry) return;
        setAuthenticated(true);
        setAccess(entry.access);
        setProgress(entry.progress);
        setCoachPackIds(entry.coachPackIds ?? {});
        setReadinessQuiz(entry.readinessQuiz ?? getTrackReadinessQuizForClient(track));
        if (data.learner?.nativeDialect) {
          setSelectedL1Code(data.learner.nativeDialect);
        }
      })
      .catch(() => {
        // Non-blocking fallback to public syllabus preview
      });
    return () => {
      cancelled = true;
    };
  }, [track]);

  if (!track) {
    return (
      <div className="min-h-screen bg-[var(--lx-canvas)] px-4 py-16 text-center text-[var(--lx-ink)]">
        <div className="mx-auto max-w-md space-y-4">
          <h1 className="text-2xl font-bold">Career Track not found</h1>
          <p className="text-sm text-[var(--lx-muted)]">
            The requested Career &amp; Industry Track does not exist or has been relocated.
          </p>
          <Link
            href="/learn/tracks"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
          >
            ← Back to Career &amp; Industry Tracks
          </Link>
        </div>
      </div>
    );
  }

  const activeModule: SpecializedModule | undefined = track.modules[activeModuleIndex];
  const activeL1Profile =
    L1_CONTRASTIVE_PROFILES.find((p) => p.l1Code === selectedL1Code) ?? L1_CONTRASTIVE_PROFILES[0];
  const canLaunchLesson = !authenticated || !access || access.isUnlocked;
  const activeCoachPackId = activeModule
    ? coachPackIds[activeModule.id] ?? `coach-track-${activeModule.id}`
    : undefined;

  async function handleDialectChange(l1Code: string) {
    setSelectedL1Code(l1Code);
    setDialectSavedNote(null);
    if (!authenticated) return;
    try {
      const response = await authenticatedFetch("/api/learning/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setDialect", l1Code }),
      });
      if (response.ok) {
        setDialectSavedNote(`Saved ${l1Code} to your Learner Profile.`);
      }
    } catch {
      // Keep client selection even if persistence fails transiently
    }
  }

  async function handleSelectPlusTrack() {
    if (!track) return;
    setSwitchingPlus(true);
    setStatusMessage(null);
    try {
      const response = await authenticatedFetch("/api/learning/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "selectPlusTrack", trackId: track.id }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Unable to activate this track on your Plus plan.");
      }
      setStatusMessage(`${track.title} is now your active Plus Career Track.`);
      await loadTrackState();
    } catch (caught) {
      setStatusMessage(caught instanceof Error ? caught.message : "Unable to update active Plus track.");
    } finally {
      setSwitchingPlus(false);
    }
  }

  async function handleSubmitReadinessCheck(event: React.FormEvent) {
    event.preventDefault();
    if (!track || readinessSubmitting) return;
    setReadinessSubmitting(true);
    setReadinessError(null);
    try {
      const response = await authenticatedFetch("/api/learning/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submitReadinessCheck",
          trackId: track.id,
          answers: readinessAnswers,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        result?: ReadinessResult;
      };
      if (!response.ok || !payload.ok || !payload.result) {
        throw new Error(payload.error || "Unable to grade Career Readiness Test-Out.");
      }
      setReadinessResult(payload.result);
      if (payload.result.passed) {
        setStatusMessage("Career Readiness Test-Out passed! Your CEFR prerequisite for this track is now unlocked.");
        await loadTrackState();
      }
    } catch (caught) {
      setReadinessError(caught instanceof Error ? caught.message : "Unable to submit readiness check.");
    } finally {
      setReadinessSubmitting(false);
    }
  }

  async function handleLaunchCoachBridge() {
    if (!activeCoachPackId || bridgingCoach) return;
    setBridgingCoach(true);
    const destinationRef = `/practice?packId=${encodeURIComponent(activeCoachPackId)}&l1=${encodeURIComponent(selectedL1Code)}`;
    try {
      if (authenticated) {
        const response = await authenticatedFetch("/api/product-bridge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            destination: "coach",
            purpose: "curriculum_reinforcement",
            destinationRef,
            contextRef: track ? `${track.id}:${activeModule?.id ?? ""}` : undefined,
          }),
        });
        if (response.ok) {
          const bridge = (await response.json()) as { bridgeId?: string };
          if (bridge.bridgeId) {
            router.push(
              `/coach?bridge=${encodeURIComponent(bridge.bridgeId)}&packId=${encodeURIComponent(activeCoachPackId)}&l1=${encodeURIComponent(selectedL1Code)}`,
            );
            return;
          }
        }
      }
      router.push(
        `/coach?packId=${encodeURIComponent(activeCoachPackId)}&l1=${encodeURIComponent(selectedL1Code)}`,
      );
    } finally {
      setBridgingCoach(false);
    }
  }

  async function playModelSample(scenarioId: string, text: string) {
    if (!track || playingScenarioId) return;
    setPlayingScenarioId(scenarioId);
    setAudioError(null);
    try {
      const response = await authenticatedFetch("/api/learning/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, 480),
          locale: "en-US",
          cefrLevel: track.minimumCefrLevel,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Sign in to play authenticated SpeechGateway model audio.");
      }
      const blob = await response.blob();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      if (audioElRef.current) audioElRef.current.pause();
      const audio = new Audio(url);
      audioElRef.current = audio;
      audio.onended = () => setPlayingScenarioId(null);
      audio.onerror = () => setPlayingScenarioId(null);
      await audio.play();
    } catch (caught) {
      setAudioError(caught instanceof Error ? caught.message : "Unable to play model audio.");
      setPlayingScenarioId(null);
    }
  }

  const allReadinessAnswered =
    readinessQuiz.length > 0 && readinessQuiz.every((q) => Boolean(readinessAnswers[q.id]));

  return (
    <div className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 sm:px-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="space-y-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold text-[var(--lx-muted)]">
            <Link href="/dashboard" className="hover:text-[var(--lx-ink)]">Dashboard</Link>
            <span aria-hidden="true">/</span>
            <Link href="/learn/tracks" className="hover:text-[var(--lx-ink)]">Career &amp; Industry Tracks</Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--lx-primary)]">{track.title}</span>
          </nav>

          <section className="relative overflow-hidden rounded-[32px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10">
            <div className="relative z-10 max-w-4xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{track.targetIndustry}</Badge>
                <Badge variant="success">CEFR {track.minimumCefrLevel} → {track.targetCefrLevel}</Badge>
                <Badge variant="default">{track.estimatedHours} Hours · {track.modules.length} Modules</Badge>
                {access ? <Badge variant={access.badgeVariant}>{access.badgeLabel}</Badge> : null}
                {progress ? (
                  <Badge variant="info">
                    Progress: {progress.completedModules}/{progress.totalModules} ({Math.min(100, Math.max(0, Math.round(progress.progressPercent ?? progress.percent ?? 0)))}%)
                  </Badge>
                ) : null}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--lx-ink)] sm:text-4xl">
                {track.title}
              </h1>
              <p className="text-xs font-semibold text-[var(--lx-primary-text)]">
                {track.titleEs}
              </p>
              <p className="text-sm leading-relaxed text-[var(--lx-muted)]">
                {track.description}
              </p>
              <p className="text-xs text-[var(--lx-muted)]">
                <strong className="text-[var(--lx-ink)]">Career outcome:</strong> {track.careerOutcome}
              </p>

              {/* Regional Spanish L1 Profile Switcher (Persisted to Core) */}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                  L1 Phonetics Profile:
                </span>
                {L1_CONTRASTIVE_PROFILES.map((profile) => (
                  <button
                    key={profile.l1Code}
                    type="button"
                    onClick={() => void handleDialectChange(profile.l1Code)}
                    aria-pressed={selectedL1Code === profile.l1Code}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                      selectedL1Code === profile.l1Code
                        ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white shadow-sm"
                        : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)]"
                    }`}
                  >
                    {profile.l1Name} ({profile.l1Code})
                  </button>
                ))}
                {dialectSavedNote ? (
                  <span className="text-[11px] font-semibold text-[var(--lx-success-text)]">{dialectSavedNote}</span>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        {statusMessage ? (
          <div role="status" className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            {statusMessage}
          </div>
        ) : null}

        {/* Access Gate Banners: Career Readiness Test-Out OR Plus/Ultra Upgrade */}
        {authenticated && access && access.status === "locked_level" ? (
          <Card
            title={`Career Readiness Test-Out (${track.minimumCefrLevel} Prerequisite Bypass)`}
            subtitle="Already working in this field? Score at least 75% (3 of 4) on this server-graded workplace diagnostic to unlock the track immediately and log verified Core evidence."
            action={<Badge variant="warning">4 Questions · Instant Unlock</Badge>}
          >
            <form onSubmit={(e) => void handleSubmitReadinessCheck(e)} className="space-y-5 pt-2">
              {readinessQuiz.map((question, qIndex) => {
                const feedback = readinessResult?.feedback.find((f) => f.id === question.id);
                return (
                  <fieldset
                    key={question.id}
                    className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-2.5"
                  >
                    <legend className="text-xs font-bold text-[var(--lx-ink)]">
                      {qIndex + 1}. {question.prompt}
                    </legend>
                    <div className="space-y-2 pt-1">
                      {question.options.map((option) => {
                        const checked = readinessAnswers[question.id] === option;
                        return (
                          <label
                            key={option}
                            className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
                              checked
                                ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 text-[var(--lx-ink)] font-semibold"
                                : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40"
                            }`}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              value={option}
                              checked={checked}
                              onChange={() =>
                                setReadinessAnswers((prev) => ({ ...prev, [question.id]: option }))
                              }
                              className="mt-0.5 accent-[var(--lx-primary)]"
                            />
                            <span>{option}</span>
                          </label>
                        );
                      })}
                    </div>
                    {feedback ? (
                      <p
                        className={`text-xs font-semibold ${
                          feedback.correct
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {feedback.correct ? "✓ Correct — " : "✕ Review — "}
                        {feedback.explanation}
                      </p>
                    ) : null}
                  </fieldset>
                );
              })}

              {readinessError ? (
                <p role="alert" className="text-xs font-semibold text-[var(--lx-destructive)]">
                  {readinessError}
                </p>
              ) : null}

              {readinessResult && !readinessResult.passed ? (
                <div className="rounded-xl border border-amber-300/60 bg-amber-50/60 dark:bg-amber-950/30 p-3 text-xs text-amber-950 dark:text-amber-200">
                  Score: <strong>{readinessResult.scorePercent}%</strong> ({readinessResult.correctCount}/{readinessResult.totalCount}). Need {readinessResult.passingPercent}% to bypass CEFR {track.minimumCefrLevel}. Review the explanations above or build foundations on your Dashboard before retrying.
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!allReadinessAnswered || readinessSubmitting}
                >
                  {readinessSubmitting ? "Grading via Lurexa Core…" : "Submit Career Readiness Check"}
                </Button>
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-xs font-bold text-[var(--lx-ink)] hover:bg-[var(--lx-canvas)]"
                >
                  Practice Core CEFR Lessons First
                </Link>
              </div>
            </form>
          </Card>
        ) : null}

        {authenticated && access && access.status === "locked_tier" ? (
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                {access.badgeLabel}
              </p>
              <p className="text-xs text-[var(--lx-muted)] leading-relaxed">{access.reason}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {access.canSelectAsPlusTrack ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={switchingPlus}
                  onClick={() => void handleSelectPlusTrack()}
                >
                  {switchingPlus ? "Switching…" : "Make This My Active Plus Track"}
                </Button>
              ) : null}
              <Link
                href={access.actionHref}
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
              >
                {access.actionText}
              </Link>
            </div>
          </div>
        ) : null}

        <div className="grid gap-8 lg:grid-cols-[1fr_1.85fr]">
          {/* Module Selector Rail */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--lx-muted)]">
                Playable Modules ({track.modules.length})
              </h2>
            </div>

            <div className="space-y-2.5">
              {track.modules.map((mod, idx) => {
                const isCompleted = progress?.completedLessonIds.includes(`${mod.id}-lesson`) ?? false;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setActiveModuleIndex(idx)}
                    aria-current={activeModuleIndex === idx ? "step" : undefined}
                    aria-label={`Module ${mod.order}: ${mod.title}${isCompleted ? " (Completed)" : ""}`}
                    className={`group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] ${
                      activeModuleIndex === idx
                        ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-md ring-2 ring-[var(--lx-primary)]/20"
                        : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/40 hover:bg-[var(--lx-canvas)]"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${
                        isCompleted
                          ? "bg-emerald-600 text-white"
                          : activeModuleIndex === idx
                            ? "bg-[var(--lx-primary)] text-white"
                            : "bg-[var(--lx-canvas)] text-[var(--lx-muted)]"
                      }`}
                    >
                      {isCompleted ? "✓" : mod.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[var(--lx-ink)]">
                        {mod.title}
                      </p>
                      <p className="truncate text-[11px] text-[var(--lx-muted)]">
                        {mod.vocabularyItems.length} terms · 7 interactive blocks · Coach pack
                      </p>
                    </div>
                    <span aria-hidden="true" className="text-xs text-[var(--lx-muted)] group-hover:translate-x-0.5 transition-transform">
                      →
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Module Detail */}
          {activeModule ? (
            <section className="space-y-6">
              <Card
                title={`Module ${activeModule.order}: ${activeModule.title}`}
                subtitle={activeModule.mission}
              >
                <div className="space-y-6 pt-2">
                  {/* Launch Bar */}
                  <div className="rounded-2xl border border-[var(--lx-primary)]/30 bg-[var(--lx-primary)]/5 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-0.5 max-w-md">
                      <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                        7-Stage Playable Lesson + Verified Core Evidence
                      </p>
                      <p className="text-xs text-[var(--lx-muted)]">
                        SpeechGateway multi-speaker workplace dialogue, {activeL1Profile?.l1Name} minimal pairs, authentic {activeModule.workplaceReading.channel} comprehension, async {activeModule.asyncTask.channel} reply, AI role-play, and recorded speaking.
                      </p>
                    </div>
                    {canLaunchLesson ? (
                      <Link
                        href={`/learn/${encodeURIComponent(track.id)}/${encodeURIComponent(`${activeModule.id}-lesson`)}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                      >
                        ▶ Launch Interactive Lesson
                      </Link>
                    ) : (
                      <Badge variant="warning">Unlock track above to launch lesson</Badge>
                    )}
                  </div>

                  {/* Competency IDs */}
                  <div className="flex flex-wrap gap-1.5">
                    {activeModule.competencyIds.map((cid) => (
                      <span
                        key={cid}
                        className="rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-2.5 py-0.5 text-[10px] font-mono font-bold text-[var(--lx-primary)]"
                      >
                        {cid}
                      </span>
                    ))}
                  </div>

                  {/* Authored Domain Vocabulary with Meanings & False-Friend Notes */}
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-3">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      🎯 Targeted Workplace Vocabulary ({activeModule.vocabularyItems.length})
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {activeModule.vocabularyItems.map((item) => (
                        <div
                          key={item.term}
                          className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 space-y-1"
                        >
                          <p className="text-xs font-extrabold text-[var(--lx-ink)]">{item.term}</p>
                          <p className="text-[11px] text-[var(--lx-muted)]">{item.meaning}</p>
                          <p className="text-[11px] italic text-[var(--lx-ink)]/90">&ldquo;{item.example}&rdquo;</p>
                          {item.falseFriendNote ? (
                            <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              L1 Watch-out: {item.falseFriendNote}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Key Discourse & Grammar */}
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      💬 High-Frequency Workplace Frames
                    </p>
                    <ul className="space-y-1.5 text-xs text-[var(--lx-ink)]">
                      {activeModule.grammarStructures.map((struct, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-[var(--lx-secondary)] font-bold">›</span>
                          <span className="font-medium italic">&ldquo;{struct}&rdquo;</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Minimal Pair & L1 Intelligibility Focus */}
                  <div className="rounded-2xl border border-amber-200/60 bg-amber-50/40 dark:bg-amber-950/20 dark:border-amber-800/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                        🎙️ {activeL1Profile?.l1Name ?? "Spanish"} Intelligibility Focus ({selectedL1Code})
                      </p>
                      <Badge variant="warning">
                        {activeModule.minimalPair.wordA} {activeModule.minimalPair.ipaA} vs. {activeModule.minimalPair.wordB} {activeModule.minimalPair.ipaB}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--lx-ink)]">
                      <strong>Contrast:</strong> {activeModule.minimalPair.contrastFeature} — {activeModule.minimalPair.tip}
                    </p>
                    <ul className="space-y-1 text-xs text-[var(--lx-ink)]">
                      {activeModule.phoneticTargets.map((target, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-amber-600 font-bold">•</span>
                          <span>{target}</span>
                        </li>
                      ))}
                    </ul>
                    {activeL1Profile?.phonologicalTransfers[0] ? (
                      <p className="text-[11px] font-medium text-[var(--lx-muted)] pt-1 border-t border-amber-200/50">
                        {activeL1Profile.l1Code} transfer note: {activeL1Profile.phonologicalTransfers[0].englishImpact}
                      </p>
                    ) : null}
                  </div>

                  {/* Authentic Workplace Reading & Async Task Preview */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                        📄 Workplace Reading ({activeModule.workplaceReading.channel})
                      </p>
                      <p className="text-xs font-bold text-[var(--lx-ink)]">
                        {activeModule.workplaceReading.subject}
                      </p>
                      <p className="text-[11px] text-[var(--lx-muted)] line-clamp-3">
                        From {activeModule.workplaceReading.sender}: {activeModule.workplaceReading.body}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                        ✉️ Async Writing Task ({activeModule.asyncTask.channel})
                      </p>
                      <p className="text-xs font-bold text-[var(--lx-ink)]">
                        Reply to {activeModule.asyncTask.incomingSender}
                      </p>
                      <p className="text-[11px] text-[var(--lx-muted)] line-clamp-3">
                        {activeModule.asyncTask.instructions}
                      </p>
                    </div>
                  </div>

                  {/* Role-Play Scenarios */}
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                        🎭 Authentic Spoken Role-Play Scenarios
                      </p>
                      <span className="rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 text-[10px] font-bold">
                        Live AI Roleplay + Lurexa Coach Pack
                      </span>
                    </div>

                    {audioError ? (
                      <p className="text-xs font-semibold text-[var(--lx-destructive)]">{audioError}</p>
                    ) : null}

                    <div className="space-y-4">
                      {activeModule.rolePlayScenarios.map((rp) => {
                        const sampleText = rp.openingLine || activeModule.dialogueTurns[0]?.text || rp.setting;
                        return (
                          <div
                            key={rp.id}
                            className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-3 shadow-2xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <b className="text-sm font-bold text-[var(--lx-primary)]">{rp.title}</b>
                              <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                                Roles: {rp.roles.join(" ↔ ")}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--lx-muted)] leading-relaxed">{rp.setting}</p>
                            <p className="rounded-lg bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-3 py-2 text-xs italic text-[var(--lx-ink)]">
                              Opening cue: &ldquo;{rp.openingLine}&rdquo;
                            </p>

                            <div className="space-y-1.5 pt-1">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">Key Objectives:</p>
                              <div className="flex flex-wrap gap-1.5">
                                {rp.objectives.map((obj, idx) => (
                                  <span key={idx} className="rounded-lg bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-2 py-0.5 text-[11px] text-[var(--lx-ink)]">
                                    ✓ {obj}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={playingScenarioId !== null}
                                onClick={() => void playModelSample(rp.id, sampleText)}
                              >
                                {playingScenarioId === rp.id ? "🔊 Playing SpeechGateway Audio…" : "🔊 Preview Opening Audio"}
                              </Button>
                              {canLaunchLesson ? (
                                <Link
                                  href={`/learn/${encodeURIComponent(track.id)}/${encodeURIComponent(`${activeModule.id}-lesson`)}`}
                                  className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                                >
                                  🎙️ Start Full Lesson &amp; Roleplay
                                </Link>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Create & Apply Deliverable */}
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                      ✍️ Recorded Create &amp; Apply Deliverable: {activeModule.createApplyTask.title}
                    </p>
                    <p className="text-xs text-[var(--lx-muted)] leading-relaxed">
                      {activeModule.createApplyTask.prompt}
                    </p>
                  </div>

                  {/* Action CTAs: Dashboard + Core Product Bridge to Lurexa Coach */}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      href="/learn/tracks"
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-2.5 text-sm font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                    >
                      ← All Career Tracks
                    </Link>
                    <Button
                      type="button"
                      variant="primary"
                      disabled={bridgingCoach || !activeCoachPackId}
                      onClick={() => void handleLaunchCoachBridge()}
                    >
                      {bridgingCoach
                        ? "Opening Lurexa Coach…"
                        : "🎙️ Practice This Module in Lurexa Coach →"}
                    </Button>
                  </div>
                </div>
              </Card>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
