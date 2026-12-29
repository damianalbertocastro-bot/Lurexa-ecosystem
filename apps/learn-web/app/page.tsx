"use client";

import { useState } from "react";
import Link from "next/link";
import { LurexaLearnLogo } from "./components/LurexaLearnLogo";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { GlobeIcon, HandshakeIcon, TargetIcon } from "@lurexa/ui/LurexaIcons";
import { LearnRelatedExperiences } from "./components/LearnRelatedExperiences";
import { useLocale, useTranslation } from "@lurexa/i18n";

export default function HomePage() {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const proof = [
    {
      tag: t("learn.proof1Tag"),
      title: t("learn.proof1Title"),
      description: t("learn.proof1Desc"),
      Icon: TargetIcon,
    },
    {
      tag: t("learn.proof2Tag"),
      title: t("learn.proof2Title"),
      description: t("learn.proof2Desc"),
      Icon: GlobeIcon,
    },
    {
      tag: t("learn.proof3Tag"),
      title: t("learn.proof3Title"),
      description: t("learn.proof3Desc"),
      Icon: HandshakeIcon,
    },
  ];
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--lx-canvas)] text-[var(--lx-ink)] flex flex-col justify-between">
      {/* Sticky Global Navigation */}
      <header className="sticky top-0 z-50 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/95 backdrop-blur-xl">
          <nav aria-label="Primary" className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <LurexaLearnLogo />
            </div>

            {/* Desktop Navigation (> md) */}
            <div className="hidden md:flex items-center gap-2 sm:gap-3">
              {/* Unified Utility Capsule (Language + Theme + Ecosystem) */}
              <div className="flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/80 p-1 shadow-2xs">
                <LanguageSelector variant="segmented" compact />
                <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
                <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
                <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
                <EcosystemDropdown currentApp="learn" compact className="border-0 bg-transparent shadow-none" />
              </div>

              <Link
                href="/login"
                className="inline-flex rounded-xl px-3 py-2 text-xs font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)] sm:text-sm"
              >
                {t("nav.signIn")}
              </Link>
              <Link
                href="/onboarding"
                className="rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 sm:px-5 sm:text-sm whitespace-nowrap"
              >
                {t("learn.startFree")}
              </Link>
            </div>

            {/* Mobile Navigation Controls (< md) */}
            <div className="flex md:hidden items-center gap-2">
              <Link
                href="/onboarding"
                className="rounded-lg bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 whitespace-nowrap"
              >
                {t("learn.startFree")}
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
              >
                {mobileMenuOpen ? (
                  <span className="text-base font-bold" aria-hidden="true">✕</span>
                ) : (
                  <span className="text-base font-bold" aria-hidden="true">☰</span>
                )}
              </button>
            </div>
          </nav>

          {/* Mobile Navigation Drawer / Overlay */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-5 shadow-xl animate-fade-slide-up">
              <div className="flex flex-col gap-4">
                {/* Language and Theme */}
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3">
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {isEs ? "Preferencias" : isFr ? "Préférences" : "Preferences"}
                  </span>
                  <div className="flex items-center gap-2">
                    <LanguageSelector variant="segmented" compact />
                    <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
                    <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
                  </div>
                </div>

                {/* Ecosystem Switcher */}
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3">
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {isEs ? "Ecosistema" : isFr ? "Écosystème" : "Ecosystem"}
                  </span>
                  <EcosystemDropdown currentApp="learn" compact className="border-0 bg-transparent shadow-none" />
                </div>

                {/* Sign In & Secondary Action */}
                <div className="flex flex-col gap-2 pt-1">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] py-2.5 text-sm font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)]"
                  >
                    {t("nav.signIn")}
                  </Link>
                  <Link
                    href="/onboarding"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center justify-center rounded-xl bg-[var(--lx-primary)] py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
                  >
                    {t("learn.startLearningFree")}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-full overflow-x-clip">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--lx-border)] bg-gradient-to-b from-[var(--lx-surface-tint)] via-[var(--lx-canvas)] to-[var(--lx-canvas)] text-[var(--lx-ink)]">
          {/* Hero Grid */}
          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.15fr_.85fr] lg:pb-24 lg:pt-16">
            <div className="animate-fade-slide-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3.5 py-1 text-xs font-bold tracking-wide text-[var(--lx-primary-text)] shadow-2xs">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--lx-accent)]" />
                {t("learn.eyebrow")}
              </div>

              <h1 className="mt-6 text-4xl font-extrabold leading-[1.06] tracking-[-0.04em] text-[var(--lx-ink)] sm:text-6xl lg:text-[4.25rem]">
                {t("learn.titleBefore")}
                <br />
                <span className="text-[var(--lx-primary-text)]">
                  {t("learn.titleHighlight")}
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--lx-muted)] sm:text-lg">
                {t("learn.subtitle")}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/onboarding"
                  className="rounded-xl bg-[var(--lx-primary)] px-7 py-3.5 text-center text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:brightness-110"
                >
                  {t("learn.startLearningFree")}
                </Link>
                <Link
                  href="/signup?role=educator"
                  className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-6 py-3.5 text-center text-sm font-bold text-[var(--lx-ink)] transition hover:-translate-y-0.5 hover:bg-[var(--lx-surface-elevated)]"
                >
                  {t("learn.educatorCta")}
                </Link>
              </div>

              <p className="mt-4 text-xs font-medium text-[var(--lx-muted)]">
                {t("learn.microcopy")}
              </p>
            </div>

            {/* Theme-Aware Learning Path Preview Card */}
            <div className="animate-scale-in rounded-[2rem] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[.16em] text-[var(--lx-primary-text)]">
                  {isEs ? "TU RUTA DE HOY" : isFr ? "VOTRE PARCOURS DU JOUR" : "TODAY'S PATH"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-success-text)]/25 bg-[var(--lx-success-surface)] px-3 py-1 text-xs font-bold text-[var(--lx-success-text)]">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--lx-success-text)]" />
                  {isEs ? "Al día" : isFr ? "En bonne voie" : "On track"}
                </span>
              </div>

              <h2 className="mt-5 text-2xl font-bold tracking-tight text-[var(--lx-ink)]">
                {isEs
                  ? "Habla natural: hacer planes"
                  : isFr
                    ? "Parlez naturellement : organiser des sorties"
                    : "Speak naturally: making plans"}
              </h2>
              <p className="mt-1.5 text-sm text-[var(--lx-muted)]">
                {isEs
                  ? "Bases conversacionales · MCER A2"
                  : isFr
                    ? "Bases conversationnelles · CECRL A2"
                    : "Conversational foundations · CEFR A2"}
              </p>

              <div className="mt-7 space-y-2">
                <div className="flex justify-between text-xs font-semibold text-[var(--lx-muted)]">
                  <span>
                    {isEs ? "Meta semanal de dominio" : isFr ? "Objectif hebdomadaire de maîtrise" : "Weekly mastery milestone"}
                  </span>
                  <span className="font-bold text-[var(--lx-primary-text)]">68%</span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--lx-surface-elevated)]"
                  role="progressbar"
                  aria-label={isEs ? "Meta semanal de dominio" : isFr ? "Objectif hebdomadaire de maîtrise" : "Weekly mastery milestone"}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={68}
                >
                  <div className="h-full rounded-full bg-gradient-to-r from-[var(--lx-primary)] via-[var(--lx-secondary)] to-[var(--lx-accent)] transition-all duration-500" style={{ width: "68%" }} />
                </div>
              </div>

              <div className="mt-7 rounded-2xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[var(--lx-primary-text)]">
                    {isEs ? "SIGUIENTE · 12 MIN" : isFr ? "À SUIVRE · 12 MIN" : "UP NEXT · 12 MIN"}
                  </p>
                  <span className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--lx-secondary)]">
                    {isEs ? "A2 · Oral y escucha" : isFr ? "A2 · Oral et écoute" : "A2 · Speaking & Listening"}
                  </span>
                </div>
                <p className="mt-2.5 text-lg font-bold text-[var(--lx-ink)]">
                  {isEs
                    ? "Haz un plan con un amigo"
                    : isFr
                      ? "Organisez un rendez-vous avec un ami"
                      : "Make a plan with a friend"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--lx-muted)]">
                  {isEs
                    ? "Practica turnos reales de audio y recibe retroalimentación clara sobre pronunciación y naturalidad."
                    : isFr
                      ? "Pratiquez de vrais tours audio avec un retour clair sur la prononciation et le naturel."
                      : "Practice real audio turns and get clear, supportive feedback on pronunciation and naturalness."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Proof Section */}
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[.85fr_1.75fr] lg:items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
                {isEs ? "UNA FORMA MÁS SERENA DE AVANZAR" : isFr ? "UNE PROGRESSION PLUS SEREINE" : "A CALMER WAY TO PROGRESS"}
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--lx-ink)] sm:text-4xl">
                {isEs
                  ? "Un ecosistema de aprendizaje creado alrededor de cómo realmente hablas."
                  : isFr
                    ? "Un écosystème d'apprentissage conçu autour de votre façon réelle de parler."
                    : "A learning ecosystem built around how you actually speak."}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[var(--lx-muted)]">
                {isEs
                  ? "Construido sobre 144 lecciones MCER (A1–C2) de autoría humana y 6 Rutas de Carrera laborales, Lurexa integra escucha, gramática, pronunciación y simulaciones orales guiadas en un solo Modelo del Aprendiz continuo."
                  : isFr
                    ? "Construit autour de 144 leçons CECRL (A1–C2) conçues par des pédagogues et de 6 parcours métiers, Lurexa réunit écoute, grammaire, prononciation et simulations orales dans un modèle d'apprenant unique."
                    : "Built around 144 human-authored CEFR lessons (A1–C2) and 6 workplace Career Tracks, Lurexa integrates listening, grammar, pronunciation, and guided speaking simulations into one continuous Learner Model."}
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              {proof.map((item, index) => {
                const Icon = item.Icon;
                return (
                  <article
                    key={item.title}
                    className="animate-fade-slide-up rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] transition duration-200 hover:-translate-y-1 hover:shadow-[var(--lx-card-hover-shadow)]"
                    style={{ animationDelay: `${index * 80}ms` }}
                  >
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-primary-text)]">
                      <Icon size={20} />
                    </span>
                    <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">
                      {item.tag}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[var(--lx-ink)]">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Related Ecosystem Experiences */}
        <div className="mb-8">
          <LearnRelatedExperiences />
        </div>
        </main>

      {/* Footer */}
      <footer className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)] py-12 text-[var(--lx-muted)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 sm:px-8">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-3">
              <LurexaLearnLogo />
              <span className="text-xs font-bold text-[var(--lx-muted)]">
                © {new Date().getFullYear()} Lurexa Learning Technologies. {t("common.allRightsReserved")}
              </span>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-xs font-bold text-[var(--lx-muted)]">
              <Link href="/onboarding" className="transition hover:text-[var(--lx-primary)]">
                {isEs ? "Diagnóstico" : isFr ? "Test de niveau" : "Placement"}
              </Link>
              <Link href="/billing" className="transition hover:text-[var(--lx-primary)]">
                {isEs ? "Planes y facturación" : isFr ? "Offres et facturation" : "Plans & Billing"}
              </Link>
              <Link href="/login" className="transition hover:text-[var(--lx-primary)]">
                {isEs ? "Acceso estudiantil" : isFr ? "Connexion apprenant" : "Student Sign In"}
              </Link>
              <Link href="/signup?role=educator" className="transition hover:text-[var(--lx-primary)]">
                {isEs ? "Portal docente" : isFr ? "Portail éducateur" : "Educator Portal"}
              </Link>
            </nav>
          </div>
          <div className="flex justify-center border-t border-[var(--lx-border)]/70 pt-4 sm:justify-end sm:pr-16">
            <LegalFooter variant="inline" />
          </div>
        </div>
      </footer>
    </div>
  );
}
