"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CoachShell } from "./components/CoachShell";
import { PhoneticChip } from "@lurexa/ui/PhoneticChip";
import {
  CAREER_TRACK_COACH_PACKS,
  COACH_PRACTICE_PACKS,
  type CoachPracticePack,
} from "@lurexa/backend";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";
import { Button } from "@lurexa/ui/button";
import { useTranslation } from "@lurexa/i18n";

/** Career Tracks whose Coach speaking packs are included in Coach Plus (Owner Decision A1). */
const COACH_PLUS_CAREER_TRACK_IDS = new Set<string>([
  "track-bpo-call-center",
  "track-tourism-hospitality",
]);

const CAREER_TRACK_FILTERS = [
  { id: "ALL", label: "All Career Tracks" },
  { id: "track-bpo-call-center", label: "BPO & CX" },
  { id: "track-tourism-hospitality", label: "Hospitality & Tourism" },
  { id: "track-software-engineering", label: "Software & Tech" },
  { id: "track-remote-ops-b2b-sales", label: "Remote Ops" },
  { id: "track-healthcare-medical-tourism", label: "Healthcare" },
  { id: "track-logistics-supply-chain", label: "Logistics" },
] as const;

export default function CoachHomePage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<string>("A1");
  const [selectedCareerTrack, setSelectedCareerTrack] = useState<string>("ALL");
  const urls = resolveLurexaPublicUrls();

  const corePillars = [
    {
      icon: "🎯",
      tag: "Intelligibility First",
      title: t("coach.pillar1Title"),
      description: t("coach.pillar1Desc"),
    },
    {
      icon: "⚡",
      tag: "Adaptive Memory",
      title: t("coach.pillar2Title"),
      description: t("coach.pillar2Desc"),
    },
    {
      icon: "🇩🇴",
      tag: "L1 Transfer Intelligence",
      title: t("coach.pillar3Title"),
      description: t("coach.pillar3Desc"),
    },
  ];

  const previewPacks = COACH_PRACTICE_PACKS.filter((p: CoachPracticePack) => p.cefrLevel === activeTab);

  const careerPreviewPacks: CoachPracticePack[] =
    selectedCareerTrack === "ALL"
      ? CAREER_TRACK_FILTERS.filter((f) => f.id !== "ALL")
          .map((f) => CAREER_TRACK_COACH_PACKS.find((p: CoachPracticePack) => p.trackId === f.id))
          .filter((p): p is CoachPracticePack => Boolean(p))
      : CAREER_TRACK_COACH_PACKS.filter((p: CoachPracticePack) => p.trackId === selectedCareerTrack);

  return (
    <CoachShell active="Home" inverse>
      <main id="main-content" tabIndex={-1} className="text-[var(--lx-ink)]">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-slate-950 text-white">
          {/* Ambient Lighting Spheres */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-32 top-0 h-[500px] w-[500px] rounded-full bg-violet-600/20 blur-[130px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 top-10 h-[500px] w-[500px] rounded-full bg-cyan-500/20 blur-[140px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-indigo-500/15 blur-[100px]"
          />

          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-5 pb-24 pt-16 sm:px-8 lg:grid-cols-[1.15fr_.85fr] lg:pb-32 lg:pt-20">
            {/* Left Column: Heading & Value Prop */}
            <div className="animate-fade-slide-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-xs font-extrabold tracking-wide text-cyan-300 backdrop-blur-md">
                <span className="h-2 w-2 animate-ping rounded-full bg-cyan-400" />
                {t("coach.eyebrow")}
              </div>

              <h1 className="mt-6 text-4xl font-black leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
                {t("coach.titleBefore")}
                <br />
                <span className="bg-gradient-to-r from-cyan-300 via-sky-200 to-indigo-300 bg-clip-text text-transparent">
                  {t("coach.titleHighlight")}
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                {t("coach.subtitle")}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/placement"
                  className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-7 py-3.5 text-center font-black text-slate-950 shadow-xl shadow-cyan-500/25 transition hover:-translate-y-0.5 hover:shadow-cyan-400/35 active:scale-95"
                >
                  {t("coach.startFree")}
                </Link>
                <Link
                  href="/dashboard"
                  className="rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-center font-bold text-slate-100 backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white/10"
                >
                  {t("coach.explorePacks")}
                </Link>
              </div>

              <p className="mt-4 text-xs font-medium text-slate-400">
                ✓ Free oral diagnostic &nbsp;·&nbsp; ✓ CEFR Levels A1 to C2 &nbsp;·&nbsp; ✓ 6 Career Tracks &nbsp;·&nbsp; ✓ One Lurexa Identity
              </p>
            </div>

            {/* Right Column: Live Interactive Coach Studio Simulation Card */}
            <div className="animate-scale-in relative rounded-[2.2rem] border border-white/10 bg-gradient-to-br from-white/15 to-white/5 p-3 shadow-[0_24px_60px_rgba(0,0,0,.45)] backdrop-blur-2xl">
              <div className="rounded-[1.6rem] bg-slate-900/90 p-6 text-white sm:p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-[.18em] text-cyan-300">
                      LIVE COACHING TURN
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-bold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Intelligibility 94%
                  </span>
                </div>

                {/* Simulated Audio Waveform */}
                <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                  <p className="text-[11px] font-mono text-slate-400 mb-2">Learner Spoken Input:</p>
                  <p className="text-sm font-semibold text-slate-100 leading-snug">
                    “I am going to the <span className="text-cyan-300 font-bold underline decoration-cyan-400">student</span> center to study for the test.”
                  </p>

                  <div className="mt-4 flex items-center justify-center gap-1 h-8">
                    {[40, 65, 30, 85, 95, 70, 45, 80, 60, 90, 50, 35, 75, 90, 65, 40].map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-gradient-to-t from-cyan-500 to-indigo-400 transition-all duration-300"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>

                {/* Phoneme Clarity & Transfer Feedback */}
                <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/80 to-violet-950/70 p-5 text-white">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black uppercase tracking-[.18em] text-cyan-200">
                      PHONETIC OBSERVATION · es-DO
                    </p>
                    <span className="rounded-full bg-cyan-400/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                      Mastered /st-/
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-white">
                    Clean continuous [s] onset without vowel prefix [e]!
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <PhoneticChip ipa="/st-/" example="student" category="cluster" />
                    <PhoneticChip ipa="/-t/" example="test" category="consonant" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pillars Section */}
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <p className="text-xs font-black uppercase tracking-[.18em] text-[var(--lx-primary)]">
              PEDAGOGICAL EXCELLENCE
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
              Guided Pronunciation &amp; Speaking Simulations Grounded in Real Pedagogy
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--lx-muted)]">
              Every pre-scripted speaking turn is structured around proven CEFR competencies,
              contrastive phonetics, commercial Google Cloud TTS audio models, and communicative intelligibility.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {corePillars.map((pillar, idx) => (
              <article
                key={pillar.title}
                className="animate-fade-slide-up rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-[var(--lx-card-shadow)] transition duration-200 hover:-translate-y-1 hover:shadow-[var(--lx-card-hover-shadow)]"
                style={{ animationDelay: `${idx * 100}ms` }}
              >
                <span className="text-3xl">{pillar.icon}</span>
                <p className="mt-4 text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                  {pillar.tag}
                </p>
                <h3 className="mt-1 text-lg font-bold text-[var(--lx-ink)]">{pillar.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">{pillar.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Practice Pack Explorer Section */}
        <section className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)] py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.18em] text-[var(--lx-primary)]">
                  SCENARIO CATALOG
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--lx-ink)]">
                  Explore 48 Speaking Practice Scenarios
                </h2>
              </div>

              {/* Level Filter Tabs */}
              <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--lx-canvas)] p-1.5 border border-[var(--lx-border)]">
                {(["A1", "A2", "B1", "B2", "C1", "C2"] as const).map((lvl) => (
                  <Button
                    key={lvl}
                    type="button"
                    onClick={() => setActiveTab(lvl)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-black transition ${
                      activeTab === lvl
                        ? "bg-[var(--lx-primary)] text-white shadow-sm"
                        : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                    }`}
                  >
                    {lvl}
                  </Button>
                ))}
              </div>
            </div>

            {/* Packs Grid */}
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {previewPacks.slice(0, 3).map((pack: CoachPracticePack) => (
                <article
                  key={pack.id}
                  className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 shadow-sm flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[var(--lx-primary)]/10 px-2.5 py-0.5 text-[10px] font-black text-[var(--lx-primary)] uppercase">
                        {pack.cefrLevel} • {pack.mode.replace("_", " ")}
                      </span>
                      <span className="text-[10px] font-bold text-[var(--lx-muted)]">
                        {pack.suggestedTurns} Turns
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-bold text-[var(--lx-ink)]">{pack.title}</h3>
                    <p className="text-xs font-semibold text-[var(--lx-primary)] mt-0.5">{pack.subtitle}</p>
                    <p className="mt-2 text-xs leading-5 text-black dark:text-white line-clamp-3 font-medium">
                      {pack.description}
                    </p>

                    <div className="mt-4 pt-3 border-t border-[var(--lx-border)] text-[11px] text-black dark:text-white flex items-center justify-between">
                      <span>Scenario: <strong className="text-black dark:text-white">{pack.scenarioRole}</strong></span>
                      <span className="font-semibold text-emerald-600">Guided Feedback</span>
                    </div>
                  </div>

                  <Link
                    href={`/packs/${pack.id}`}
                    className="mt-6 block text-center rounded-xl bg-white border border-[var(--lx-border)] py-2.5 text-xs font-extrabold text-[var(--lx-ink)] hover:bg-[var(--lx-primary)] hover:text-white transition active:scale-95 shadow-sm"
                  >
                    Launch Speaking Scenario 🎙️
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Career & Workplace Speaking Simulations Highlight Section */}
        <section className="border-t border-[var(--lx-border)] bg-[var(--lx-canvas)] py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-black uppercase tracking-[.18em] text-[var(--lx-primary)]">
                  CAREER &amp; WORKPLACE SPEAKING SIMULATIONS
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--lx-ink)]">
                  Train for High-Stakes Workplace Communication
                </h2>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--lx-muted)]">
                  {CAREER_TRACK_COACH_PACKS.length} pre-scripted speaking simulations across 6 live Career Tracks. BPO &amp; Hospitality packs are included in{" "}
                  <strong className="text-[var(--lx-ink)]">Coach Plus &amp; Ultra</strong>; Software &amp; Tech, Remote Ops, Healthcare, and Logistics unlock with{" "}
                  <strong className="text-[var(--lx-ink)]">Lurexa Ultra</strong>.
                </p>
              </div>
              <Link
                href="/dashboard#career-packs"
                className="inline-flex items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2.5 text-xs font-extrabold text-[var(--lx-primary)] hover:border-[var(--lx-primary)] transition shrink-0"
              >
                Explore All {CAREER_TRACK_COACH_PACKS.length} Career Packs →
              </Link>
            </div>

            {/* Track Filter Pill Bar */}
            <div className="mt-6 flex flex-wrap gap-2">
              {CAREER_TRACK_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setSelectedCareerTrack(filter.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-black transition ${
                    selectedCareerTrack === filter.id
                      ? "bg-[var(--lx-primary)] text-white shadow-sm"
                      : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {/* Career Packs Grid */}
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {careerPreviewPacks.map((pack: CoachPracticePack) => {
                const isCoachPlusIncluded = Boolean(
                  pack.trackId && COACH_PLUS_CAREER_TRACK_IDS.has(pack.trackId),
                );
                return (
                  <article
                    key={pack.id}
                    className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-[var(--lx-primary)]/10 px-2.5 py-0.5 text-[10px] font-black text-[var(--lx-primary)] uppercase">
                          {pack.cefrLevel} · {pack.industry ?? "Career"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                            isCoachPlusIncluded
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                              : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25"
                          }`}
                        >
                          {isCoachPlusIncluded ? "Coach Plus & Ultra" : "Lurexa Ultra"}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-bold text-[var(--lx-ink)]">{pack.title}</h3>
                      <p className="text-xs font-semibold text-[var(--lx-primary)] mt-0.5">{pack.subtitle}</p>
                      <p className="mt-2 text-xs leading-5 text-[var(--lx-muted)] line-clamp-3">
                        {pack.description}
                      </p>

                      <div className="mt-4 pt-3 border-t border-[var(--lx-border)] text-[11px] text-[var(--lx-muted)] flex items-center justify-between">
                        <span>
                          Scenario: <strong className="text-[var(--lx-ink)]">{pack.scenarioRole}</strong>
                        </span>
                        <span className="font-bold">{pack.suggestedTurns} Turns</span>
                      </div>
                    </div>

                    <Link
                      href={`/packs/${pack.id}`}
                      className="mt-6 block text-center rounded-xl bg-[var(--lx-primary)] py-2.5 text-xs font-extrabold text-white hover:opacity-95 transition active:scale-95 shadow-sm"
                    >
                      Launch Career Simulation 🎙️
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Connected Ecosystem Banner */}
        <section className="mx-auto my-16 max-w-7xl px-5 sm:px-8">
          <div className="rounded-[32px] bg-gradient-to-br from-[var(--color-brand-navy)] via-[var(--color-brand-navy)] to-[var(--lx-primary)] p-8 text-white sm:p-12 shadow-2xl">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_auto] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-cyan-400/20 border border-cyan-400/30 px-3 py-1 text-xs font-black uppercase tracking-wider text-cyan-300">
                  <span>✨</span> Unified Lurexa Platform
                </span>
                <h3 className="mt-4 text-2xl font-black sm:text-4xl tracking-tight dark:text-black">
                  Seamlessly connected with Learn &amp; Teach.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-indigo-100 max-w-2xl">
                  Log in with your existing Lurexa account. Practice speaking turns in Coach and return to
                  your lessons in Learn or educator training in Teach with persistent evidence and recognized progress.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/placement"
                  className="inline-flex items-center justify-center rounded-2xl bg-cyan-400 px-6 py-3.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:bg-cyan-300 active:scale-95"
                >
                  Start Speaking Now →
                </Link>
                <a
                  href={urls.learn}
                  className="inline-flex items-center justify-center rounded-2xl border border-white/20 bg-white/10 px-6 py-3.5 text-xs font-black uppercase tracking-wider text-white transition hover:bg-white/20"
                >
                  Visit Learn
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </CoachShell>
  );
}
