"use client";

import { ProductMark } from "@lurexa/ui/ProductMark";
import { TeachShell } from "./components/TeachShell";
import { useLocale, useTranslation } from "@lurexa/i18n";

export default function TeachHome() {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const pillars = [
    [t("teach.pillar1Title"), t("teach.pillar1Desc"), "A2 → C2"],
    [t("teach.pillar2Title"), t("teach.pillar2Desc"), isEs ? "Práctica" : isFr ? "Pratique" : "Practice"],
    [t("teach.pillar3Title"), t("teach.pillar3Desc"), isEs ? "Credenciales" : isFr ? "Certificats" : "Credentials"],
    [t("teach.pillar4Title"), t("teach.pillar4Desc"), isEs ? "Comunidad" : isFr ? "Communauté" : "Community"],
  ];

  return (
    <TeachShell active="Home">
      <main id="main-content" tabIndex={-1} className="space-y-12 pb-16">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--lx-border)] bg-gradient-to-br from-[var(--lx-surface-tint)] via-[var(--lx-canvas)] to-[var(--lx-canvas)] text-[var(--lx-ink)]">
          <div className="pointer-events-none absolute -right-28 -top-28 h-[420px] w-[420px] rounded-full bg-[var(--lx-primary)]/10 blur-3xl" aria-hidden="true" />
          <div className="mx-auto grid max-w-[1440px] gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
            <div className="relative">
              <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[var(--lx-primary-text)]">
                {t("teach.eyebrow")}
              </p>
              <h1 className="mt-5 max-w-3xl text-5xl font-extrabold leading-[1.02] tracking-[-0.035em] text-[var(--lx-ink)] sm:text-6xl lg:text-7xl">
                {t("teach.title")}
              </h1>
              <p className="mt-7 max-w-2xl text-lg leading-8 text-[var(--lx-muted)]">
                {t("teach.subtitle")}
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a
                  href="/dashboard"
                  className="inline-flex min-h-12 items-center rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-extrabold text-white shadow-md transition hover:opacity-95"
                >
                  {t("teach.startPath")}
                </a>
                <a
                  href="/courses"
                  className="inline-flex min-h-12 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-6 text-sm font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]"
                >
                  {t("teach.exploreLearning")}
                </a>
              </div>
              <p className="mt-5 text-xs font-bold text-[var(--lx-muted)]">
                {t("teach.microcopy")}
              </p>
            </div>
            <div className="relative grid place-items-center">
              <div className="w-full max-w-[520px] rounded-[34px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-elevated)]/80 p-5 shadow-[var(--lx-card-shadow)] backdrop-blur">
                <div className="rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-[var(--lx-ink)]">
                  <ProductMark product="teach" />
                  <div className="mt-7 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] p-5">
                      <p className="text-[10px] font-black tracking-[.15em] text-[var(--lx-primary-text)]">
                        {isEs ? "INGLÉS" : isFr ? "ANGLAIS" : "ENGLISH"}
                      </p>
                      <b className="mt-2 block text-3xl font-black text-[var(--lx-ink)]">B2</b>
                      <p className="mt-1 text-xs text-[var(--lx-muted)]">
                        {isEs ? "Hacia C1" : isFr ? "En route vers C1" : "Working toward C1"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] p-5">
                      <p className="text-[10px] font-black tracking-[.15em] text-[var(--lx-secondary)]">
                        {isEs ? "PRÁCTICA" : isFr ? "PRATIQUE" : "PRACTICE"}
                      </p>
                      <b className="mt-2 block text-3xl font-black text-[var(--lx-ink)]">74%</b>
                      <p className="mt-1 text-xs text-[var(--lx-muted)]">
                        {isEs ? "Portafolio de evidencia" : isFr ? "Portfolio de preuves" : "Evidence portfolio"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface-tint)]/60 p-5">
                    <p className="text-xs font-extrabold text-[var(--lx-primary-text)]">
                      {isEs ? "PRÓXIMO MEJOR PASO" : isFr ? "PROCHAINE ÉTAPE CLÉ" : "NEXT BEST STEP"}
                    </p>
                    <b className="mt-2 block text-lg font-bold text-[var(--lx-ink)]">
                      {isEs
                        ? "Dar retroalimentación que mejore la expresión oral"
                        : isFr
                          ? "Donner un retour qui renforce l’expression orale"
                          : "Giving feedback that improves speaking"}
                    </b>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--lx-border)]">
                      <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-secondary)]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Community Banner */}
        <section className="mx-auto max-w-[1380px] px-5 sm:px-8">
          <div className="rounded-[36px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 shadow-[var(--lx-card-shadow)] sm:p-12 lg:p-14">
            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="text-[11px] font-black tracking-[.18em] text-[var(--lx-secondary)]">
                  {isEs
                    ? "LA COMUNIDAD ES PARTE DEL APRENDIZAJE"
                    : isFr
                      ? "LA COMMUNAUTÉ FAIT PARTIE DE L'APPRENTISSAGE"
                      : "COMMUNITY IS PART OF THE LEARNING"}
                </p>
                <h2 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
                  {isEs
                    ? "Los docentes avanzan más rápido cuando su crecimiento deja de ser solitario."
                    : isFr
                      ? "Les enseignants progressent plus vite lorsque leur évolution cesse d'être solitaire."
                      : "Teachers improve faster when professional growth stops being solitary."}
                </h2>
                <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--lx-muted)]">
                  {isEs
                    ? "Únete a círculos temáticos, solicita retroalimentación, comparte recursos de aula, encuentra compañeros de estudio y participa en retos docentes."
                    : isFr
                      ? "Rejoignez des cercles thématiques, demandez des retours, partagez des ressources de classe, trouvez des partenaires et relevez des défis enseignants."
                      : "Join topic circles, ask for feedback, share classroom resources, find study partners, and participate in educator challenges."}
                </p>
              </div>
              <a
                href="/community"
                className="inline-flex min-h-12 items-center rounded-xl bg-[var(--lx-primary)] px-7 text-sm font-extrabold text-white shadow-md transition hover:opacity-90"
              >
                {isEs ? "Entrar a la comunidad →" : isFr ? "Rejoindre la communauté →" : "Enter the community →"}
              </a>
            </div>
          </div>
        </section>

        {/* 4 Pillars Section - Moved to bottom before Final CTA */}
        <section className="mx-auto max-w-[1440px] px-5 sm:px-8">
          <div className="mb-8">
            <p className="text-[11px] font-black tracking-[.18em] text-[var(--lx-primary-text)]">
              {isEs ? "UNA SOLA TRAYECTORIA PROFESIONAL" : isFr ? "UN SEUL PARCOURS PROFESSIONNEL" : "ONE PROFESSIONAL JOURNEY"}
            </p>
            <div className="mt-4 grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
              <h2 className="text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
                {isEs
                  ? "Desarrolla lo que sabes, lo que haces y con quién aprendes."
                  : isFr
                    ? "Développez ce que vous savez, ce que vous faites et avec qui vous apprenez."
                    : "Grow what you know, what you can do, and who you can learn with."}
              </h2>
              <p className="max-w-xl text-base leading-7 text-[var(--lx-muted)]">
                {isEs
                  ? "Teach está diseñado para generar capacidad profesional duradera, no consumo pasivo. Cada curso se conecta con práctica, evidencia, reflexión y tu perfil docente."
                  : isFr
                    ? "Teach vise une compétence professionnelle durable plutôt que la consommation passive. Chaque cours relie pratique, preuves, réflexion et profil enseignant."
                    : "Teach is designed around durable professional capability—not content consumption. Every course connects to practice, evidence, reflection, and the educator profile."}
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {pillars.map(([title, copy, tag], i) => (
              <article
                key={title}
                className="rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] transition hover:translate-y-[-2px]"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface-elevated)] text-sm font-black text-[var(--lx-primary-text)] shadow-xs">
                  0{i + 1}
                </span>
                <p className="mt-6 text-[10px] font-extrabold tracking-[.15em] text-[var(--lx-muted)]">
                  {tag}
                </p>
                <h3 className="mt-2 text-xl font-extrabold tracking-[-0.025em] text-[var(--lx-ink)]">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
                  {copy}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Final Chapter CTA */}
        <section className="mx-auto max-w-[1440px] px-5 sm:px-8">
          <div className="rounded-[34px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-12">
            <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--lx-primary-text)]">
              {isEs ? "TU PRÓXIMO CAPÍTULO PROFESIONAL" : isFr ? "VOTRE PROCHAIN CHAPITRE PROFESSIONNEL" : "YOUR NEXT PROFESSIONAL CHAPTER"}
            </p>
            <h2 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
              {isEs
                ? "Construye un historial profesional que crezca contigo."
                : isFr
                  ? "Construisez un dossier professionnel qui évolue avec vous."
                  : "Build a professional record that grows with you."}
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--lx-muted)]">
              {isEs
                ? "Tu perfil de Lurexa Teach se convierte en la capa de evidencia de aprendizaje, credenciales, fortalezas, metas y aportes a lo largo de tu carrera docente."
                : isFr
                  ? "Votre profil Lurexa Teach devient la couche de preuves pour vos apprentissages, certificats, points forts, objectifs et contributions."
                  : "Your Lurexa Teach profile becomes the evidence layer for learning, credentials, strengths, goals, and contributions across your teaching career."}
            </p>
            <a
              href="/growth"
              className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-extrabold text-white shadow-md transition hover:opacity-95"
            >
              {isEs ? "Ver el modelo de crecimiento →" : isFr ? "Voir le modèle de progression →" : "View the growth model →"}
            </a>
          </div>
        </section>
      </main>
    </TeachShell>
  );
}
