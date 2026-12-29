"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { useI18n, useTranslation } from "@lurexa/i18n";
import { V2_PPP_PRICING_CATALOG } from "@lurexa/types";
import styles from "../page.module.css";

interface PricingPageClientProps {
  learnUrl: string;
  teachUrl: string;
  pricingCards: React.ReactNode;
  legalFooter: React.ReactNode;
}

export function PricingPageClient({ learnUrl, teachUrl, pricingCards, legalFooter }: PricingPageClientProps) {
  const { locale } = useI18n();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className={styles.navWrapper}>
        <nav className={styles.nav} aria-label="Lurexa pricing navigation">
          <Link href="/" className={styles.brand} aria-label="Lurexa home">
            <MasterMark compact size="sm" />
            <span className="flex flex-col leading-none">
              <span>LUREXA</span>
              <span className="hidden xl:block text-[10px] font-semibold tracking-normal text-[var(--lx-muted)] mt-0.5">
                Learning Technologies
              </span>
            </span>
          </Link>

          <div className={styles.navLinks}>
            <Link href="/#products">{t("landing.nav.ecosystem", "Ecosystem")}</Link>
            <Link href="/#why-lurexa">{isEs ? "Ciencia del Aprendizaje" : isFr ? "Science d'apprentissage" : "Learning Science"}</Link>
            <Link href="/#faq">FAQ</Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:inline-flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="root" compact className="border-0 bg-transparent shadow-none" />
            </div>
            <a className={`${styles.navCta} whitespace-nowrap`} href={learnUrl}>
              {t("landing.nav.startLearning", "Start learning")}
            </a>
            <button
              type="button"
              className={styles.menuToggle}
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
            >
              ☰
            </button>
          </div>
        </nav>
      </header>

      {drawerOpen && (
        <div className={styles.sidebarBackdrop} onClick={() => setDrawerOpen(false)}>
          <aside
            className={styles.sidebarDrawer}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Pricing navigation menu"
          >
            <div className={styles.sidebarHeader}>
              <Link href="/" className={styles.brand} onClick={() => setDrawerOpen(false)}>
                <MasterMark compact size="sm" />
                <span>Lurexa</span>
              </Link>
              <button
                type="button"
                className={styles.sidebarClose}
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                ✕
              </button>
            </div>
            <div className="flex flex-col gap-3 border-b border-[var(--lx-border)] px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--lx-muted)]">
                  {isEs ? "Idioma" : isFr ? "Langue" : "Language"}
                </span>
                <LanguageSelector variant="segmented" compact />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--lx-muted)]">
                  {isEs ? "Tema" : isFr ? "Thème" : "Theme"}
                </span>
                <ThemeToggle className="h-9 w-9 rounded-xl" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--lx-muted)]">
                  {isEs ? "Ecosistema" : isFr ? "Écosystème" : "Ecosystem"}
                </span>
                <EcosystemDropdown currentApp="root" compact className="border border-[var(--lx-border)]" />
              </div>
            </div>
            <div className={styles.accordionContainer}>
              <Link href="/#products" className={styles.accordionLink} onClick={() => setDrawerOpen(false)}>
                {t("landing.nav.ecosystem", "Ecosystem")}
              </Link>
              <Link href="/#why-lurexa" className={styles.accordionLink} onClick={() => setDrawerOpen(false)}>
                {t("landing.nav.whyLurexa", "Why Lurexa")}
              </Link>
              <Link href="/#faq" className={styles.accordionLink} onClick={() => setDrawerOpen(false)}>
                FAQ
              </Link>
              <Link href="/terms" className={styles.accordionLink} onClick={() => setDrawerOpen(false)}>
                {isEs ? "Términos" : isFr ? "Conditions" : "Terms"}
              </Link>
              <Link href="/refund-policy" className={styles.accordionLink} onClick={() => setDrawerOpen(false)}>
                {isEs ? "Política de Reembolsos" : isFr ? "Remboursements" : "Refund Policy"}
              </Link>
            </div>
            <div className={styles.sidebarFooter}>
              <a className={styles.primaryCta} href={learnUrl} style={{ width: "100%", justifyContent: "center" }}>
                {t("landing.nav.startLearning", "Start learning")} →
              </a>
            </div>
          </aside>
        </div>
      )}

      <section className={`${styles.pricingSection} px-5 pt-14 pb-20 sm:px-10`} aria-labelledby="public-pricing-heading">
        <div className={styles.sectionHeading} style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 0 }}>
          <p className={styles.kicker}>
            {isEs
              ? "LUREXA LEARNING TECHNOLOGIES · PLANES Y PRECIOS"
              : isFr
                ? "LUREXA LEARNING TECHNOLOGIES · FORMULES ET TARIFS"
                : "LUREXA LEARNING TECHNOLOGIES · PLANS & PRICING"}
          </p>
          <h1
            id="public-pricing-heading"
            className="mt-3.5 text-[clamp(32px,4.5vw,54px)] font-black leading-[1.08] tracking-[-0.04em] text-[var(--lx-ink)]"
          >
            {isEs
              ? "Planes transparentes para estudiantes, docentes e instituciones."
              : isFr
                ? "Des tarifs transparents pour apprenants, enseignants et institutions."
                : "Transparent plans for learners, educators & institutions."}
          </h1>
          <p className="mx-auto mt-4 max-w-[680px] text-[1.02rem] leading-relaxed text-[var(--lx-muted)]">
            {isEs
              ? "Accede a 144 lecciones estructuradas de inglés MCER (A1–C2), 6 Rutas de Carrera laborales, 48 paquetes de práctica oral y 6 cursos propietarios para docentes (T1–T5 + Fonología Contrastiva) sobre un único Modelo del Aprendiz."
              : isFr
                ? "Accédez à 144 leçons CECRL rédigées par nos pédagogues (A1–C2), 6 parcours professionnels, 48 packs d'expression orale et 6 formations exclusives pour enseignants (T1–T5 + Phonologie Contrastive)."
                : "Access 144 authored CEFR lessons (A1–C2), 6 workplace Career Tracks, 48 speaking & pronunciation packs, and 6 proprietary educator PD courses (T1–T5 + Contrastive Phonology) across one evolving Learner Model."}
          </p>
        </div>

        {pricingCards}

        {/* Educator & Institutional Summary Strip */}
        <div className="mx-auto mt-10 grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-2">
          <article className={styles.pricingCard}>
            <div>
              <span className={styles.planBadgeHighlight}>
                {isEs ? "Para Docentes · Lurexa Teach" : isFr ? "Pour Éducateurs · Lurexa Teach" : "For Educators · Lurexa Teach"}
              </span>
              <h3>
                {isEs
                  ? `Lurexa Teach Pro — RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}/mes RD · $${(V2_PPP_PRICING_CATALOG.teach_pro.usMonthlyUsd ?? 14.99).toFixed(2)}/mes EE. UU.`
                  : isFr
                    ? `Lurexa Teach Pro — RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}/mois RD · $${(V2_PPP_PRICING_CATALOG.teach_pro.usMonthlyUsd ?? 14.99).toFixed(2)}/mois US`
                    : `Lurexa Teach Pro — RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}/mo DR · $${(V2_PPP_PRICING_CATALOG.teach_pro.usMonthlyUsd ?? 14.99).toFixed(2)}/mo US`}
              </h3>
              <p className={styles.planDescription}>
                {isEs
                  ? "Los 6 cursos propietarios (T1–T5 + Fonología Contrastiva), simulación de aula, reflexión y portafolios con certificados privados de PD de Lurexa (sin acreditación gubernamental o de terceros)."
                  : isFr
                    ? "Les 6 formations exclusives (T1–T5 + Phonologie Contrastive), simulations de classe, réflexion et portfolios délivrant des certificats privés Lurexa (sans accréditation gouvernementale)."
                    : "All 6 proprietary educator courses (T1–T5 + Contrastive Phonology), classroom practice simulation, reflection, and portfolios awarding private Lurexa PD certificates (not government or third-party accreditation)."}
              </p>
            </div>
            <a className={styles.planButtonSecondary} href={`${teachUrl}/billing`}>
              {isEs ? "Ver Planes Docentes →" : isFr ? "Voir les Formules Enseignants →" : "View Educator Plans →"}
            </a>
          </article>

          <article className={styles.pricingCard}>
            <div>
              <span className={styles.planBadge}>
                {isEs ? "Para Colegios y BPOs · Institucional" : isFr ? "Pour Écoles & BPOs · Institutionnel" : "For Schools & BPOs · Institutional"}
              </span>
              <h3>
                {isEs
                  ? "Cohorte de Aula, Piloto Institucional y Lurexa Business"
                  : isFr
                    ? "Cohorte de Classe, Pilote Institutionnel & Lurexa Business"
                    : "Classroom Cohort, Institutional Pilot & Lurexa Business"}
              </h3>
              <p className={styles.planDescription}>
                {isEs
                  ? "Contratos institucionales que integran Learn, Coach, Teach, Studio, Insight y Admin con gobernanza organizacional, mapas de calor fonémicos por cohorte, currículos a medida y cupos compartidos desde $8/usuario."
                  : isFr
                    ? "Contrats institutionnels réunissant Learn, Coach, Teach, Studio, Insight et Admin avec gouvernance organisationnelle, cartes thermiques phonémiques et quotas mutualisés dès $8/siège."
                    : "Institutional contracts combining Learn, Coach, Teach, Studio, Insight, and Admin—with organization governance, cohort phonemic heatmaps, custom curricula, and pooled quotas starting from $8/seat."}
              </p>
            </div>
            <a className={styles.planButtonSecondary} href="mailto:support@lurexa.org?subject=Institutional%20Pricing%20Inquiry">
              {isEs ? "Contactar Ventas Institucionales →" : isFr ? "Contacter les Ventes Institutionnelles →" : "Contact Institutional Sales →"}
            </a>
          </article>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerBrand}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: "8px", textDecoration: "none" }}>
            <MasterMark compact size="sm" />
            <span>Lurexa</span>
          </Link>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
          <p>© {new Date().getFullYear()} Lurexa Learning Technologies. {t("common.allRightsReserved", "All rights reserved")}.</p>
          {legalFooter}
        </div>
        <div>
          <Link href="/">{t("nav.home", "Home")}</Link> · <Link href="/terms">{isEs ? "Términos" : isFr ? "Conditions" : "Terms"}</Link> · <Link href="/privacy">{isEs ? "Privacidad" : isFr ? "Confidentialité" : "Privacy"}</Link> · <Link href="/refund-policy">{isEs ? "Reembolsos" : isFr ? "Remboursements" : "Refund Policy"}</Link>
        </div>
      </footer>
    </main>
  );
}
