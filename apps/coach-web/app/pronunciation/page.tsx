"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CoachShell } from "../components/CoachShell";
import { VoiceRecorder } from "@lurexa/ui/VoiceRecorder";
import {
  L1_CONTRASTIVE_PROFILES,
  getProfileByL1Code,
} from "@lurexa/backend";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

type AccentLocale = "en-US" | "en-GB" | "en-AU" | "en-IN";

const ACCENT_OPTIONS: Array<{ locale: AccentLocale; label: string }> = [
  { locale: "en-US", label: "US English" },
  { locale: "en-GB", label: "UK English" },
  { locale: "en-AU", label: "Australian" },
  { locale: "en-IN", label: "Indian" },
];

interface MasteryBadge {
  phoneme: string;
  masteryStatus: "struggling" | "practicing" | "mastered";
  averageAccuracy: number;
}

const principles = [
  ["Intelligibility", "Prioritize being understood reliably before chasing accent similarity."],
  ["Transfer awareness", "Use governed multi-L1 Spanish transfer patterns as hypotheses, never stereotypes or automatic diagnoses."],
  ["Contextual practice", "Train sounds inside meaningful words, minimal pairs, rhythm, and real conversation."],
  ["Level-sensitive feedback", "Keep beginner correction confidence-safe while increasing precision at B2–C2."],
];

function shortL1Label(l1Name: string): string {
  if (l1Name.toLowerCase().startsWith("puerto rican")) return "Puerto Rican";
  return l1Name.split(" ")[0] ?? l1Name;
}

export default function PronunciationPage() {
  const [selectedL1, setSelectedL1] = useState<string>("es-DO");
  const [selectedAccent, setSelectedAccent] = useState<AccentLocale>("en-US");
  const [slowMode, setSlowMode] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [masteryList, setMasteryList] = useState<MasteryBadge[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const profile = getProfileByL1Code(selectedL1) ?? L1_CONTRASTIVE_PROFILES[0]!;

  useEffect(() => {
    void authenticatedFetch("/api/coach/overview", { method: "GET" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { phonemeMastery?: MasteryBadge[] };
        if (Array.isArray(data.phonemeMastery)) {
          setMasteryList(data.phonemeMastery);
        }
      })
      .catch(() => {
        // Optional mastery hydration
      });
  }, []);

  async function playNeuralSample(text: string, key: string) {
    setPlayingKey(key);
    setAudioError(null);
    try {
      const response = await authenticatedFetch("/api/coach/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          cefrLevel: "A2",
          accentLocale: selectedAccent,
          slow: slowMode,
        }),
      });
      const payload = (await response.json()) as {
        audioBase64?: string;
        contentType?: string;
        error?: string;
      };
      if (!response.ok || !payload.audioBase64) {
        throw new Error(payload.error ?? "Unable to synthesize neural pronunciation audio.");
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(`data:${payload.contentType ?? "audio/mpeg"};base64,${payload.audioBase64}`);
      audioRef.current = audio;
      await audio.play();
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Audio playback failed.");
    } finally {
      setPlayingKey(null);
    }
  }

  return (
    <CoachShell active="Pronunciation">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1260px] px-5 py-12 sm:px-8 space-y-10">
        <header className="space-y-4">
          <p className="text-[11px] font-black tracking-[.18em] text-[var(--lx-primary)]">
            INTERACTIVE MULTI-L1 PHONETICS LAB
          </p>
          <h1 className="max-w-4xl text-4xl font-black tracking-[-.05em] sm:text-5xl text-[var(--lx-ink)]">
            Train the sounds that unlock intelligibility, rhythm, and confidence.
          </h1>
          <p className="max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
            Select your Spanish regional L1 profile and listen to calibrated neural audio models across global English accents. Intelligibility first — never accent erasure.
          </p>
        </header>

        {/* Controls Bar */}
        <section className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm space-y-5">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                1. Spanish L1 Profile
              </p>
              <div className="flex flex-wrap gap-2">
                {L1_CONTRASTIVE_PROFILES.map((item) => (
                  <button
                    key={item.l1Code}
                    type="button"
                    onClick={() => setSelectedL1(item.l1Code)}
                    className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                      selectedL1 === item.l1Code
                        ? "bg-[var(--lx-primary)] text-white"
                        : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                    }`}
                  >
                    {item.l1Code} · {shortL1Label(item.l1Name)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                2. Partner Listening Accent
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ACCENT_OPTIONS.map((acc) => (
                  <button
                    key={acc.locale}
                    type="button"
                    onClick={() => setSelectedAccent(acc.locale)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                      selectedAccent === acc.locale
                        ? "bg-[var(--lx-primary)] text-white"
                        : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                    }`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                3. Speech Clarity Pace
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSlowMode(false)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    !slowMode
                      ? "bg-[var(--lx-primary)] text-white"
                      : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                  }`}
                >
                  Natural (1.0×)
                </button>
                <button
                  type="button"
                  onClick={() => setSlowMode(true)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    slowMode
                      ? "bg-[var(--lx-primary)] text-white"
                      : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                  }`}
                >
                  Slow Clarity (0.78×)
                </button>
              </div>
              <p className="text-[11px] text-[var(--lx-muted)]">
                Region: <strong>{profile.region}</strong> · {profile.prosodyProfile.rhythmType} rhythm
              </p>
            </div>
          </div>

          {audioError ? (
            <p role="alert" className="rounded-xl bg-[var(--lx-destructive-surface)] px-4 py-2 text-xs font-bold text-[var(--lx-destructive)]">
              {audioError}
            </p>
          ) : null}
        </section>

        {/* Minimal-Pair Ear Training & A/B Shadowing */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-[var(--lx-ink)]">
                Minimal-Pair Ear Training &amp; Shadowing ({profile.l1Name})
              </h2>
              <p className="text-xs text-[var(--lx-muted)]">
                Listen to each contrast, then record your own voice right below to compare clarity.
              </p>
            </div>
            <Link
              href={`/practice?l1=${encodeURIComponent(profile.l1Code)}&accent=${encodeURIComponent(selectedAccent)}`}
              className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white"
            >
              Practice {profile.l1Code} in Studio →
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {profile.remediationStrategies.map((strategy) => (
              <article
                key={strategy.id}
                className="rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm space-y-4"
              >
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                    {strategy.technique}
                  </span>
                  <h3 className="mt-1 text-base font-black text-[var(--lx-ink)]">
                    {strategy.description}
                  </h3>
                  <p className="mt-1 text-xs leading-6 text-[var(--lx-muted)]">
                    {strategy.articulatoryInstructions}
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {strategy.minimalPairDrills.map((pair, idx) => {
                    const keyA = `${strategy.id}-${idx}-a`;
                    const keyB = `${strategy.id}-${idx}-b`;
                    const keyBoth = `${strategy.id}-${idx}-both`;
                    return (
                      <div
                        key={keyBoth}
                        className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void playNeuralSample(pair.wordA, keyA)}
                            disabled={playingKey !== null}
                            className="min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-1.5 text-xs font-black text-[var(--lx-primary)] hover:opacity-80 disabled:opacity-50"
                          >
                            {playingKey === keyA ? "…" : `🔊 ${pair.wordA}`}
                          </button>
                          <span className="text-[10px] font-bold text-[var(--lx-muted)]">vs</span>
                          <button
                            type="button"
                            onClick={() => void playNeuralSample(pair.wordB, keyB)}
                            disabled={playingKey !== null}
                            className="min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-1.5 text-xs font-black text-[var(--lx-primary)] hover:opacity-80 disabled:opacity-50"
                          >
                            {playingKey === keyB ? "…" : `🔊 ${pair.wordB}`}
                          </button>
                        </div>
                        <p className="text-center font-mono text-[11px] text-[var(--lx-muted)]">
                          {pair.ipaA} · {pair.ipaB}
                        </p>
                        <button
                          type="button"
                          onClick={() => void playNeuralSample(`${pair.wordA}. ${pair.wordB}.`, keyBoth)}
                          disabled={playingKey !== null}
                          className="min-h-9 w-full rounded-lg bg-[var(--lx-primary)]/10 py-1 text-[10px] font-black text-[var(--lx-primary)] hover:bg-[var(--lx-primary)]/20"
                        >
                          {playingKey === keyBoth ? "Playing A/B Contrast…" : "Play A/B Contrast"}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {strategy.minimalPairDrills[0] ? (
                  <div className="pt-1">
                    <VoiceRecorder
                      promptText={`Record & compare: "${strategy.minimalPairDrills[0].wordA}" vs "${strategy.minimalPairDrills[0].wordB}"`}
                      targetPhoneme={strategy.technique}
                    />
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        {/* Phonological Transfer Map & Live Core Mastery */}
        <section className="space-y-4">
          <h2 className="text-2xl font-black tracking-tight text-[var(--lx-ink)]">
            {profile.l1Name} Contrastive Transfer Map
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {profile.phonologicalTransfers.map((transfer) => {
              const matchedMastery = masteryList.find(
                (m) =>
                  m.phoneme.toLowerCase().includes(transfer.targetPhoneme.toLowerCase()) ||
                  transfer.targetPhoneme.toLowerCase().includes(m.phoneme.toLowerCase())
              );
              const masteryLabel =
                matchedMastery?.masteryStatus === "struggling"
                  ? "Active focus"
                  : matchedMastery?.masteryStatus;
              return (
                <article
                  key={transfer.id}
                  className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-[var(--lx-primary)]">
                      /{transfer.sourcePhoneme}/ → /{transfer.targetPhoneme}/
                    </span>
                    <div className="flex items-center gap-2">
                      {matchedMastery ? (
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                          matchedMastery.masteryStatus === "struggling"
                            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        }`}>
                          {masteryLabel} · {matchedMastery.averageAccuracy}%
                        </span>
                      ) : null}
                      <span className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2.5 py-0.5 text-[10px] font-black uppercase text-[var(--lx-muted)]">
                        {transfer.priority}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-[var(--lx-ink)]">{transfer.l1Rule}</p>
                  <p className="text-xs text-[var(--lx-muted)]">{transfer.englishImpact}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Core Intelligibility Principles */}
        <section className="grid gap-4 md:grid-cols-2">
          {principles.map(([title, copy]) => (
            <article key={title} className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-xs">
              <h3 className="text-lg font-black text-[var(--lx-ink)]">{title}</h3>
              <p className="mt-2 text-xs leading-6 text-[var(--lx-muted)]">{copy}</p>
            </article>
          ))}
        </section>
      </main>
    </CoachShell>
  );
}
