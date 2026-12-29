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
import { GlobeIcon, SparklesIcon, TargetIcon } from "@lurexa/ui/LurexaIcons";
import { useLocale, useTranslation } from "@lurexa/i18n";

/** Career Tracks whose Coach speaking packs are included in Coach Plus (Owner Decision A1). */
const COACH_PLUS_CAREER_TRACK_IDS = new Set<string>([
  "track-bpo-call-center",
  "track-tourism-hospitality",
]);

export default function CoachHomePage() {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [activeTab, setActiveTab] = useState<string>("A1");
  const [selectedCareerTrack, setSelectedCareerTrack] = useState<string>("ALL");
  const urls = resolveLurexaPublicUrls();

  const careerTrackFilters = [
    { id: "ALL", label: isEs ? "Todas las rutas" : isFr ? "Tous les parcours" : "All Career Tracks" },
    { id: "track-bpo-call-center", label: isEs ? "BPO y CX" : isFr ? "BPO et CX" : "BPO & CX" },
    { id: "track-tourism-hospitality", label: isEs ? "Hospitalidad y Turismo" : isFr ? "Hôtellerie et Tourisme" : "Hospitality & Tourism" },
    { id: "track-software-engineering", label: isEs ? "Software y Tecnología" : isFr ? "Logiciel et Tech" : "Software & Tech" },
    { id: "track-remote-ops-b2b-sales", label: isEs ? "Operaciones Remotas" : isFr ? "Opérations à distance" : "Remote Ops" },
    { id: "track-healthcare-medical-tourism", label: isEs ? "Salud" : isFr ? "Santé" : "Healthcare" },
    { id: "track-logistics-supply-chain", label: isEs ? "Logística" : isFr ? "Logistique" : "Logistics" },
  ] as const;

  const corePillars = [
    {
      Icon: TargetIcon,
      tag: isEs ? "Inteligibilidad primero" : isFr ? "Intelligibilité d'abord" : "Intelligibility First",
      title: t("coach.pillar1Title"),
      description: t("coach.pillar1Desc"),
    },
    {
      Icon: SparklesIcon,
      tag: isEs ? "Memoria adaptativa" : isFr ? "Mémoire adaptative" : "Adaptive Memory",
      title: t("coach.pillar2Title"),
      description: t("coach.pillar2Desc"),
    },
    {
      Icon: GlobeIcon,
      tag: isEs ? "Inteligencia de transferencia L1" : isFr ? "Intelligence de transfert L1" : "L1 Transfer Intelligence",
      title: t("coach.pillar3Title"),
      description: t("coach.pillar3Desc"),
    },
  ];

  const previewPacks = COACH_PRACTICE_PACKS.filter((p: CoachPracticePack) => p.cefrLevel === activeTab);

  const careerPreviewPacks: CoachPracticePack[] =
    selectedCareerTrack === "ALL"
      ? careerTrackFilters.filter((f) => f.id !== "ALL")
          .map((f) => CAREER_TRACK_COACH_PACKS.find((p: CoachPracticePack) => p.trackId === f.id))
          .filter((p): p is CoachPracticePack => Boolean(p))
      : CAREER_TRACK_COACH_PACKS.filter((p: CoachPracticePack) => p.trackId === selectedCareerTrack);

  return (
    <CoachShell active="Home">
      <main id="main-content" tabIndex={-1} className="text-[var(--lx-ink)]">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--lx-border)] bg-gradient-to-b from-[var(--lx-surface-tint)] via-[var(--lx-canvas)] to-[var(--lx-canvas)] text-[var(--lx-ink)]">
          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.15fr_.85fr] lg:pb-24 lg:pt-18">
            {/* Left Column: Heading & Value Prop */}
            <div className="animate-fade-slide-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3.5 py-1 text-xs font-bold tracking-wide text-[var(--lx-primary-text)] shadow-2xs">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--lx-accent)]" />
                {t("coach.eyebrow")}
              </div>

              <h1 className="mt-6 text-4xl font-extrabold leading-[1.06] tracking-[-0.04em] text-[var(--lx-ink)] sm:text-6xl lg:text-[4.25rem]">
                {t("coach.titleBefore")}
                <br />
                <span className="text-[var(--lx-primary-text)]">
                  {t("coach.titleHighlight")}
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--lx-muted)] sm:text-lg">
                {t("coach.subtitle")}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/placement"
                  className="rounded-xl bg-[var(--lx-primary)] px-7 py-3.5 text-center text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
                >
                  {t("coach.startFree")}
                </Link>
                <Link
                  href="/dashboard"
                  className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-6 py-3.5 text-center text-sm font-bold text-[var(--lx-ink)] transition hover:-translate-y-0.5 hover:bg-[var(--lx-surface-elevated)]"
                >
                  {t("coach.explorePacks")}
                </Link>
              </div>

              <p className="mt-4 text-xs font-medium text-[var(--lx-muted)]">
                {isEs
                  ? "✓ Diagnóstico oral gratuito · ✓ Niveles MCER A1 a C2 · ✓ 6 Rutas de Carrera · ✓ Una Identidad Lurexa"
                  : isFr
                    ? "✓ Diagnostic oral gratuit · ✓ Niveaux CECRL A1 à C2 · ✓ 6 Parcours métiers · ✓ Une identité Lurexa"
                    : "✓ Free oral check-in · ✓ CEFR Levels A1 to C2 · ✓ 6 Career Tracks · ✓ One Lurexa Identity"}
              </p>
            </div>

            {/* Right Column: Theme-Aware Live Coaching Studio Preview Card */}
            <div className="animate-scale-in rounded-[2rem] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[.16em] text-[var(--lx-primary-text)]">
                  {isEs ? "TURNO DE PRÁCTICA EN VIVO" : isFr ? "TOUR DE COACHING EN DIRECT" : "LIVE COACHING TURN"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-success-text)]/25 bg-[var(--lx-success-surface)] px-3 py-1 text-xs font-bold text-[var(--lx-success-text)]">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--lx-success-text)]" />
                  {isEs ? "Claro y natural" : isFr ? "Clair et naturel" : "Clear & natural"}
                </span>
              </div>

              {/* Simulated Audio Waveform */}
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lx-muted)] mb-2">
                  {isEs ? "Tu turno oral:" : isFr ? "Votre tour oral :" : "Your Spoken Turn:"}
                </p>
                <p className="text-sm font-semibold text-[var(--lx-ink)] leading-snug">
                  “I am going to the <span className="text-[var(--lx-primary-text)] font-bold underline decoration-[var(--lx-accent)]">student</span> center to study for the test.”
                </p>

                <div className="mt-4 flex items-center justify-center gap-1 h-8" aria-hidden="true">
                  {[40, 65, 30, 85, 95, 70, 45, 80, 60, 90, 50, 35, 75, 90, 65, 40].map((h, i) => (
                    <span
                      key={i}
                      className="w-1 rounded-full bg-gradient-to-t from-[var(--lx-primary)] to-[var(--lx-accent)] transition-all duration-300"
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>

              {/* Phoneme Clarity & Transfer Feedback */}
              <div className="rounded-2xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[var(--lx-primary-text)]">
                    {isEs
                      ? "CONSEJO DE CLARIDAD · Español → Inglés"
                      : isFr
                        ? "CONSEIL DE CLARTÉ · Espagnol → Anglais"
                        : "SPEAKING CLARITY TIP · Dominican Spanish → English"}
                  </p>
                  <span className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--lx-success-text)]">
                    {isEs ? "Excelente /st-/" : isFr ? "Très clair /st-/" : "Clear /st-/"}
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-[var(--lx-ink)]">
                  {isEs
                    ? "Inicio continuo limpio en [s] sin añadir vocal inicial [e]."
                    : isFr
                      ? "Attaque continue nette en [s] sans voyelle épenthétique [e]."
                      : "Clean continuous [s] onset without adding an extra [e] sound."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <PhoneticChip ipa="/st-/" example="student" category="cluster" />
                  <PhoneticChip ipa="/-t/" example="test" category="consonant" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pillars Section */}
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
              {isEs ? "EXCELENCIA PEDAGÓGICA" : isFr ? "EXCELLENCE PÉDAGOGIQUE" : "PEDAGOGICAL EXCELLENCE"}
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--lx-ink)] sm:text-4xl">
              {isEs
                ? "Simulaciones Guiadas de Pronunciación y Habla con Base Pedagógica Real"
                : isFr
                  ? "Simulations guidées de prononciation et d'expression fondées sur la pédagogie"
                  : "Guided Pronunciation & Speaking Simulations Grounded in Real Pedagogy"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--lx-muted)]">
              {isEs
                ? "Cada turno preestructurado se diseña sobre competencias MCER comprobadas, fonética contrastiva, audio de voz de estudio de alta claridad e inteligibilidad comunicativa."
                : isFr
                  ? "Chaque tour est structuré autour des compétences CECRL, de la phonétique contrastive, de l'audio vocal haute clarté et de l'intelligibilité communicative."
                  : "Every pre-scripted speaking turn is structured around proven CEFR competencies, contrastive phonetics, high-clarity studio voice audio, and communicative intelligibility."}
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {corePillars.map((pillar, idx) => {
              const Icon = pillar.Icon;
              return (
                <article
                  key={pillar.title}
                  className="animate-fade-slide-up rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-[var(--lx-card-shadow)] transition duration-200 hover:-translate-y-1 hover:shadow-[var(--lx-card-hover-shadow)]"
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-primary-text)]">
                    <Icon size={20} />
                  </span>
                  <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">
                    {pillar.tag}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-[var(--lx-ink)]">{pillar.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">{pillar.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Practice Pack Explorer Section */}
        <section className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)] py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
                  {isEs ? "CATÁLOGO DE ESCENARIOS" : isFr ? "CATALOGUE DE SCÉNARIOS" : "SCENARIO CATALOG"}
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--lx-ink)]">
                  {isEs
                    ? "Explora 48 Escenarios de Práctica Oral"
                    : isFr
                      ? "Explorez 48 scénarios de pratique orale"
                      : "Explore 48 Speaking Practice Scenarios"}
                </h2>
              </div>

              {/* Level Filter Tabs — only active level is solid filled */}
              <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--lx-canvas)] p-1.5 border border-[var(--lx-border)]" role="tablist" aria-label="CEFR level filter">
                {(["A1", "A2", "B1", "B2", "C1", "C2"] as const).map((lvl) => (
                  <Button
                    key={lvl}
                    type="button"
                    variant="unstyled"
                    role="tab"
                    aria-selected={activeTab === lvl}
                    onClick={() => setActiveTab(lvl)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                      activeTab === lvl
                        ? "bg-[var(--lx-primary)] text-white shadow-sm"
                        : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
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
                      <span className="rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--lx-primary-text)] uppercase">
                        {pack.cefrLevel} •{" "}
                        {pack.mode === "guided_conversation"
                          ? isEs ? "conversación guiada" : isFr ? "conversation guidée" : "guided conversation"
                          : pack.mode === "guided_practice"
                          ? isEs ? "práctica guiada" : isFr ? "pratique guidée" : "guided practice"
                          : pack.mode === "fluency_conversation"
                          ? isEs ? "conversación de fluidez" : isFr ? "conversation de fluidité" : "fluency conversation"
                          : pack.mode.replace("_", " ")}
                      </span>
                      <span className="text-[10px] font-bold text-[var(--lx-muted)]">
                        {pack.suggestedTurns} {isEs ? "turnos" : isFr ? "tours" : "Turns"}
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-bold text-[var(--lx-ink)]">{pack.title}</h3>
                    <p className="text-xs font-semibold text-[var(--lx-primary-text)] mt-0.5">{pack.subtitle}</p>
                    <p className="mt-2 text-xs leading-5 text-[var(--lx-muted)] line-clamp-3 font-medium">
                      {pack.description}
                    </p>

                    <div className="mt-4 pt-3 border-t border-[var(--lx-border)] text-[11px] text-[var(--lx-muted)] flex items-center justify-between">
                      <span>
                        {isEs ? "Escenario: " : isFr ? "Scénario : " : "Scenario: "}
                        <strong className="text-[var(--lx-ink)]">{pack.scenarioRole}</strong>
                      </span>
                      <span className="font-semibold text-[var(--lx-success-text)]">
                        {isEs ? "Feedback guiado" : isFr ? "Retour guidé" : "Guided Feedback"}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/packs/${pack.id}`}
                    className="mt-6 block text-center rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] py-2.5 text-xs font-bold text-[var(--lx-ink)] hover:bg-[var(--lx-primary)] hover:border-[var(--lx-primary)] hover:text-white transition active:scale-95 shadow-sm"
                  >
                    {isEs
                      ? "Abrir escenario oral →"
                      : isFr
                        ? "Lancer le scénario oral →"
                        : "Launch Speaking Scenario →"}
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
                <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
                  {isEs
                    ? "SIMULACIONES ORALES LABORALES Y DE CARRERA"
                    : isFr
                      ? "SIMULATIONS ORALES MÉTIERS ET CARRIÈRE"
                      : "CAREER & WORKPLACE SPEAKING SIMULATIONS"}
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--lx-ink)]">
                  {isEs
                    ? "Entrena para comunicación laboral de alto impacto"
                    : isFr
                      ? "Entraînez-vous aux échanges professionnels exigeants"
                      : "Train for High-Stakes Workplace Communication"}
                </h2>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--lx-muted)]">
                  {isEs ? (
                    <>
                      {CAREER_TRACK_COACH_PACKS.length} simulaciones preestructuradas en 6 Rutas de Carrera. BPO y Hospitalidad están incluidos en{" "}
                      <strong className="text-[var(--lx-ink)]">Coach Plus y Ultra</strong>; Software y Tech, Operaciones Remotas, Salud y Logística se activan con{" "}
                      <strong className="text-[var(--lx-ink)]">Lurexa Ultra</strong>.
                    </>
                  ) : isFr ? (
                    <>
                      {CAREER_TRACK_COACH_PACKS.length} simulations préstructurées sur 6 parcours métiers. BPO et Hôtellerie sont inclus dans{" "}
                      <strong className="text-[var(--lx-ink)]">Coach Plus et Ultra</strong> ; Tech, Opérations à distance, Santé et Logistique s&apos;ouvrent avec{" "}
                      <strong className="text-[var(--lx-ink)]">Lurexa Ultra</strong>.
                    </>
                  ) : (
                    <>
                      {CAREER_TRACK_COACH_PACKS.length} pre-scripted speaking simulations across 6 live Career Tracks. BPO &amp; Hospitality packs are included in{" "}
                      <strong className="text-[var(--lx-ink)]">Coach Plus &amp; Ultra</strong>; Software &amp; Tech, Remote Ops, Healthcare, and Logistics unlock with{" "}
                      <strong className="text-[var(--lx-ink)]">Lurexa Ultra</strong>.
                    </>
                  )}
                </p>
              </div>
              <Link
                href="/dashboard#career-packs"
                className="inline-flex items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2.5 text-xs font-bold text-[var(--lx-primary-text)] hover:border-[var(--lx-primary)] transition shrink-0"
              >
                {isEs
                  ? `Ver los ${CAREER_TRACK_COACH_PACKS.length} packs laborales →`
                  : isFr
                    ? `Voir les ${CAREER_TRACK_COACH_PACKS.length} packs métiers →`
                    : `Explore All ${CAREER_TRACK_COACH_PACKS.length} Career Packs →`}
              </Link>
            </div>

            {/* Track Filter Pill Bar */}
            <div className="mt-6 flex flex-wrap gap-2">
              {careerTrackFilters.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setSelectedCareerTrack(filter.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    selectedCareerTrack === filter.id
                      ? "bg-[var(--lx-primary)] text-white shadow-sm"
                      : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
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
                        <span className="rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--lx-primary-text)] uppercase">
                          {pack.cefrLevel} · {pack.industry ?? "Career"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            isCoachPlusIncluded
                              ? "bg-[var(--lx-success-surface)] text-[var(--lx-success-text)] border border-[var(--lx-success-text)]/25"
                              : "bg-[var(--lx-info-surface)] text-[var(--lx-info-text)] border border-[var(--lx-info-text)]/25"
                          }`}
                        >
                          {isCoachPlusIncluded ? "Coach Plus & Ultra" : "Lurexa Ultra"}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-bold text-[var(--lx-ink)]">{pack.title}</h3>
                      <p className="text-xs font-semibold text-[var(--lx-primary-text)] mt-0.5">{pack.subtitle}</p>
                      <p className="mt-2 text-xs leading-5 text-[var(--lx-muted)] line-clamp-3">
                        {pack.description}
                      </p>

                      <div className="mt-4 pt-3 border-t border-[var(--lx-border)] text-[11px] text-[var(--lx-muted)] flex items-center justify-between">
                        <span>
                          {isEs ? "Escenario: " : isFr ? "Scénario : " : "Scenario: "}
                          <strong className="text-[var(--lx-ink)]">{pack.scenarioRole}</strong>
                        </span>
                        <span className="font-bold">
                          {pack.suggestedTurns} {isEs ? "turnos" : isFr ? "tours" : "Turns"}
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/packs/${pack.id}`}
                      className="mt-6 block text-center rounded-xl bg-[var(--lx-primary)] py-2.5 text-xs font-bold text-white hover:brightness-110 transition active:scale-95 shadow-sm"
                    >
                      {isEs
                        ? "Abrir simulación laboral →"
                        : isFr
                          ? "Lancer la simulation métier →"
                          : "Launch Career Simulation →"}
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Connected Ecosystem Banner */}
        <section className="mx-auto my-16 max-w-7xl px-5 sm:px-8">
          <div className="rounded-[32px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] sm:p-12 shadow-[var(--lx-card-shadow)]">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_auto] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">
                  {isEs ? "Plataforma Lurexa Unificada" : isFr ? "Plateforme Lurexa unifiée" : "Unified Lurexa Platform"}
                </span>
                <h3 className="mt-4 text-2xl font-extrabold sm:text-4xl tracking-tight text-[var(--lx-ink)]">
                  {isEs
                    ? "Conectado sin fricción con Learn y Teach."
                    : isFr
                      ? "Connecté en toute fluidité à Learn et Teach."
                      : "Seamlessly connected with Learn & Teach."}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--lx-muted)] max-w-2xl">
                  {isEs
                    ? "Inicia sesión con tu cuenta Lurexa existente. Practica expresión oral en Coach y regresa a tus lecciones en Learn o formación en Teach con evidencia persistente."
                    : isFr
                      ? "Connectez-vous avec votre compte Lurexa existant. Pratiquez à l'oral dans Coach et reprenez vos cours Learn ou Teach avec un suivi persistant."
                      : "Log in with your existing Lurexa account. Practice speaking turns in Coach and return to your lessons in Learn or educator training in Teach with persistent evidence and recognized progress."}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/placement"
                  className="inline-flex items-center justify-center rounded-2xl bg-[var(--lx-primary)] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-md transition hover:brightness-110 active:scale-95"
                >
                  {isEs ? "Empezar a hablar →" : isFr ? "Commencer à parler →" : "Start Speaking Now →"}
                </Link>
                <a
                  href={urls.learn}
                  className="inline-flex items-center justify-center rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)]"
                >
                  {isEs ? "Visitar Learn" : isFr ? "Visiter Learn" : "Visit Learn"}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </CoachShell>
  );
}
