"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getTrackBySlug,
  L1_CONTRASTIVE_PROFILES,
  type SpecializedModule,
} from "@lurexa/backend";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { authenticatedFetch } from "../../../../lib/authenticated-fetch";

export default function TrackDetailPage() {
  const params = useParams();
  const trackSlug = typeof params?.trackSlug === "string" ? params.trackSlug : "";
  const track = getTrackBySlug(trackSlug);

  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [selectedL1Code, setSelectedL1Code] = useState<string>("es-DO");
  const [playingScenarioId, setPlayingScenarioId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (audioElRef.current) audioElRef.current.pause();
  }, []);

  if (!track) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] px-4 py-16 text-center text-[var(--lx-ink)]">
        <div className="mx-auto max-w-md space-y-4">
          <h1 className="text-2xl font-bold">Track not found</h1>
          <p className="text-sm text-[var(--lx-muted)]">
            The requested specialized industry track does not exist or has been relocated.
          </p>
          <Link
            href="/learn/tracks"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
          >
            ← Back to Specialized Tracks
          </Link>
        </div>
      </main>
    );
  }

  const activeModule: SpecializedModule | undefined = track.modules[activeModuleIndex];
  const activeL1Profile =
    L1_CONTRASTIVE_PROFILES.find((p) => p.l1Code === selectedL1Code) ?? L1_CONTRASTIVE_PROFILES[0];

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

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 sm:px-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="space-y-4">
          <nav className="flex items-center gap-2 text-xs font-bold text-[var(--lx-muted)]">
            <Link href="/dashboard" className="hover:text-[var(--lx-ink)]">Dashboard</Link>
            <span>/</span>
            <Link href="/learn/tracks" className="hover:text-[var(--lx-ink)]">Specialized Tracks</Link>
            <span>/</span>
            <span className="text-[var(--lx-primary)]">{track.title}</span>
          </nav>

          <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[var(--color-brand-navy)] via-[var(--color-brand-navy)] to-[var(--lx-primary)] p-8 text-white shadow-xl sm:p-10">
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{track.targetIndustry}</Badge>
                <Badge variant="success">Min Level: {track.minimumCefrLevel}</Badge>
                <Badge variant="default">{track.estimatedHours} Hours</Badge>
                <Badge variant="info">Playable LessonRuntime + SpeechGateway</Badge>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {track.title}
              </h1>
              <p className="text-xs font-semibold text-[var(--lx-accent)]">
                {track.titleEs}
              </p>
              <p className="text-sm leading-relaxed text-indigo-100">
                {track.description}
              </p>

              {/* Regional Spanish L1 Profile Switcher */}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                  Regional L1 Phonetics Profile:
                </span>
                {L1_CONTRASTIVE_PROFILES.map((profile) => (
                  <button
                    key={profile.l1Code}
                    type="button"
                    onClick={() => setSelectedL1Code(profile.l1Code)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      selectedL1Code === profile.l1Code
                        ? "bg-white text-[var(--color-brand-navy)] shadow-sm"
                        : "bg-white/10 text-indigo-100 hover:bg-white/20"
                    }`}
                  >
                    {profile.l1Name} ({profile.l1Code})
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_1.8fr]">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--lx-muted)]">
                Playable Modules ({track.modules.length})
              </h2>
            </div>

            <div className="space-y-2.5">
              {track.modules.map((mod, idx) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModuleIndex(idx)}
                  aria-current={activeModuleIndex === idx ? "step" : undefined}
                  aria-label={`Module ${mod.order}: ${mod.title}`}
                  className={`group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] ${
                    activeModuleIndex === idx
                      ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-md ring-2 ring-[var(--lx-primary)]/20"
                      : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/40 hover:bg-[var(--lx-canvas)]"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${
                      activeModuleIndex === idx
                        ? "bg-[var(--lx-primary)] text-white"
                        : "bg-[var(--lx-canvas)] text-[var(--lx-muted)]"
                    }`}
                  >
                    {mod.order}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--lx-ink)]">
                      {mod.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--lx-muted)]">
                      {mod.vocabulary.length} vocab · {mod.rolePlayScenarios.length} voice roleplay
                    </p>
                  </div>
                  <span aria-hidden="true" className="text-xs text-[var(--lx-muted)] group-hover:translate-x-0.5 transition-transform">
                    →
                  </span>
                </button>
              ))}
            </div>
          </section>

          {activeModule && (
            <section className="space-y-6">
              <Card
                title={`Module ${activeModule.order}: ${activeModule.title}`}
                subtitle={activeModule.mission}
              >
                <div className="space-y-6 pt-2">
                  <div className="rounded-2xl border border-[var(--lx-primary)]/30 bg-[var(--lx-primary)]/5 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                        Ready to Practice &amp; Log Verified Evidence
                      </p>
                      <p className="text-xs text-[var(--lx-muted)]">
                        Includes SpeechGateway multi-speaker audio, {activeL1Profile?.l1Name} minimal pairs, online ticket reply, and voice AI roleplay.
                      </p>
                    </div>
                    <Link
                      href={`/learn/${encodeURIComponent(track.id)}/${encodeURIComponent(`${activeModule.id}-lesson`)}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                    >
                      ▶ Launch Interactive Lesson
                    </Link>
                  </div>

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

                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      🎯 Targeted Domain Vocabulary
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeModule.vocabulary.map((word) => (
                        <span
                          key={word}
                          className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1 text-xs font-semibold text-[var(--lx-ink)] shadow-2xs"
                        >
                          {word}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      💬 Key Discourse &amp; Grammar Structures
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

                  <div className="rounded-2xl border border-amber-200/60 bg-amber-50/40 dark:bg-amber-950/20 dark:border-amber-800/40 p-4 space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      🎙️ {activeL1Profile?.l1Name ?? "Spanish"} Phonetic Intelligibility Focus ({selectedL1Code})
                    </p>
                    <ul className="space-y-1.5 text-xs text-[var(--lx-ink)]">
                      {activeModule.phoneticTargets.map((target, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-amber-600 font-bold">•</span>
                          <span>{target}</span>
                        </li>
                      ))}
                    </ul>
                    {activeL1Profile?.phonologicalTransfers[0] ? (
                      <p className="text-[11px] font-medium text-[var(--lx-muted)] pt-1 border-t border-amber-200/50">
                        Active {activeL1Profile.l1Code} spotlight: {activeL1Profile.phonologicalTransfers[0].englishImpact}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                        🎭 Authentic Spoken Role-Play Scenarios
                      </p>
                      <span className="rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 text-[10px] font-bold">
                        Live AI Roleplay Inside Lesson
                      </span>
                    </div>

                    {audioError ? (
                      <p className="text-xs font-semibold text-[var(--lx-destructive)]">{audioError}</p>
                    ) : null}

                    <div className="space-y-4">
                      {activeModule.rolePlayScenarios.map((rp) => {
                        const sampleText = activeModule.grammarStructures[0] || activeModule.spokenPrompts[0] || rp.setting;
                        return (
                          <div
                            key={rp.id}
                            className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-3 shadow-2xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <b className="text-sm font-bold text-[var(--lx-primary)]">{rp.title}</b>
                              <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                                Roles: {rp.roles.join(" ↔ ")}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--lx-muted)] leading-relaxed">{rp.setting}</p>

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
                                {playingScenarioId === rp.id ? "🔊 Playing SpeechGateway Audio…" : "🔊 Preview Model Audio"}
                              </Button>
                              <Link
                                href={`/learn/${encodeURIComponent(track.id)}/${encodeURIComponent(`${activeModule.id}-lesson`)}`}
                                className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                              >
                                🎙️ Start Full Voice Roleplay
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                      ✍️ Create &amp; Apply Deliverable: {activeModule.createApplyTask.title}
                    </p>
                    <p className="text-xs text-[var(--lx-muted)] leading-relaxed">
                      {activeModule.createApplyTask.prompt}
                    </p>
                  </div>

                  {/* Action CTAs */}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      href="/dashboard"
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                    >
                      Return to Dashboard
                    </Link>
                    <a
                      href={getEcosystemUrl("coach", "/studio")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-2.5 text-sm font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                    >
                      Practice Voice in Coach Studio ↗
                    </a>
                  </div>
                </div>
              </Card>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
