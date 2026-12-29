"use client";

import React, { useState } from "react";
import Link from "next/link";
import { LUREXA_PRICING_PLANS, V2_PPP_PRICING_CATALOG } from "@lurexa/types";
import { useI18n, useTranslation } from "@lurexa/i18n";
import styles from "../page.module.css";

export type PricingMarket = "dr" | "us";

interface PricingCardsProps {
  learnUrl?: string;
  coachUrl?: string;
  teachUrl?: string;
  market?: PricingMarket;
  onMarketChange?: (market: PricingMarket) => void;
}

interface LearnerPlanCard {
  id: "basic" | "learn_plus" | "coach_plus" | "ultra";
  badge: string;
  name: string;
  drPriceUsd: string;
  drDopNote?: string;
  usPriceUsd: string;
  description: string;
  features: string[];
  highlighted: boolean;
  ctaText: string;
}

export function PricingCards({
  learnUrl,
  market: controlledMarket,
  onMarketChange,
}: PricingCardsProps) {
  const { t } = useTranslation();
  const { locale } = useI18n();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [internalMarket, setInternalMarket] = useState<PricingMarket>("dr");
  const market = controlledMarket ?? internalMarket;

  const handleMarketSelect = (next: PricingMarket) => {
    if (onMarketChange) {
      onMarketChange(next);
    } else {
      setInternalMarket(next);
    }
  };

  const resolveCtaHref = (planId: LearnerPlanCard["id"] | "guided_pod" | "school_student_upgrade") => {
    if (planId === "basic") {
      return learnUrl ? `${learnUrl}/signup?plan=basic` : LUREXA_PRICING_PLANS.basic.ctaHref;
    }
    if (planId === "ultra") {
      return learnUrl ? `${learnUrl}/billing?plan=ultra` : LUREXA_PRICING_PLANS.ultra.ctaHref;
    }
    return learnUrl ? `${learnUrl}/billing?plan=${planId}` : `/register?plan=${planId}`;
  };

  const learnPlusCatalog = V2_PPP_PRICING_CATALOG.learn_plus;
  const coachPlusCatalog = V2_PPP_PRICING_CATALOG.coach_plus;
  const ultraCatalog = V2_PPP_PRICING_CATALOG.ultra;
  const guidedPodCatalog = V2_PPP_PRICING_CATALOG.guided_pod;
  const schoolUpgradeCatalog = V2_PPP_PRICING_CATALOG.school_student_upgrade;

  const perMonth = isEs ? "/mes" : isFr ? "/mois" : "/mo";
  const guidedDrDopLabel = `RD$${(guidedPodCatalog.drMonthlyDop ?? 2400).toLocaleString("en-US")}${perMonth}`;
  const guidedUsUsdLabel = `$${guidedPodCatalog.usMonthlyUsd ?? 59}${perMonth}`;

  const learnerPlans: LearnerPlanCard[] = [
    {
      id: "basic",
      badge: isEs ? "Inicial" : isFr ? "Débutant" : "Starter",
      name: "Basic",
      drPriceUsd: "$0",
      drDopNote: isEs ? "RD$0 · Gratis siempre" : isFr ? "RD$0 · Gratuit pour toujours" : "RD$0 · Free forever",
      usPriceUsd: "$0",
      description: isEs
        ? "Módulos de prueba A1, diagnóstico adaptativo MCER y práctica guiada inicial de pronunciación."
        : isFr
          ? "Modules d'aperçu A1, diagnostic adaptatif CECRL et pratique guidée initiale de prononciation."
          : "Core A1 foundation preview modules, adaptive CEFR placement diagnostic, and intro pronunciation drills.",
      features: isEs
        ? [
            "40 turnos de retroalimentación curricular guiada/mes",
            "25 min de voz/mes (audio guiado de alta claridad)",
            "Módulos introductorios de Inglés A1",
            "Diagnóstico adaptativo de nivel MCER",
          ]
        : isFr
          ? [
              "40 tours de rétroaction pédagogique guidée/mois",
              "25 min de voix/mois (audio guidé haute clarté)",
              "Modules d'introduction Anglais A1",
              "Diagnostic adaptatif de niveau CECRL",
            ]
          : [
              "40 guided curriculum feedback turns/mo",
              "25 voice mins/mo (natural guided voice playback)",
              "English A1 Foundation preview modules",
              "Adaptive CEFR placement diagnostic",
            ],
      highlighted: false,
      ctaText: isEs ? "Comenzar Gratis" : isFr ? "Commencer Gratuitement" : "Get Started Free",
    },
    {
      id: "learn_plus",
      badge: isEs ? "Currículo Learn" : isFr ? "Parcours Learn" : "Learn Door",
      name: "Learn Plus",
      drPriceUsd: "$6.99",
      drDopNote: `~RD$${learnPlusCatalog.drMonthlyDop ?? 430}${perMonth}`,
      usPriceUsd: `$${(learnPlusCatalog.usMonthlyUsd ?? 12.99).toFixed(2)}`,
      description: isEs
        ? "144 lecciones estructuradas de inglés MCER (A1–C2) con telemetría adaptativa de dominio."
        : isFr
          ? "144 leçons d'anglais CECRL rédigées par nos pédagogues (A1–C2) avec suivi adaptatif."
          : "144 human-authored CEFR English lessons (A1–C2) with adaptive mastery tracking.",
      features: isEs
        ? [
            "144 lecciones estructuradas MCER A1–C2",
            "1,000 turnos de retroalimentación curricular guiada/mes",
            "60 min de voz guiada/mes",
            "1 descarga de módulo sin conexión",
          ]
        : isFr
          ? [
              "144 leçons structurées CECRL A1–C2",
              "1 000 tours de rétroaction pédagogique guidée/mois",
              "60 min de voix guidée/mois",
              "1 téléchargement de module hors ligne",
            ]
          : [
              "144 human-authored CEFR A1–C2 lessons",
              "1,000 guided curriculum feedback turns/mo",
              "60 guided voice mins/mo",
              "1 offline module download",
            ],
      highlighted: false,
      ctaText: isEs ? "Elegir Learn Plus" : isFr ? "Choisir Learn Plus" : "Choose Learn Plus",
    },
    {
      id: "coach_plus",
      badge: isEs ? "Simulaciones Coach" : isFr ? "Simulations Coach" : "Coach Door",
      name: "Coach Plus",
      drPriceUsd: "$7.99",
      drDopNote: `~RD$${coachPlusCatalog.drMonthlyDop ?? 490}${perMonth}`,
      usPriceUsd: `$${(coachPlusCatalog.usMonthlyUsd ?? 14.99).toFixed(2)}`,
      description: isEs
        ? "Simulaciones guiadas de pronunciación y habla laboral con retroalimentación automatizada de inteligibilidad."
        : isFr
          ? "Simulations guidées de prononciation et d'expression professionnelle avec retour d'intelligibilité."
          : "Guided pronunciation & workplace speaking simulations with automated speech & intelligibility feedback.",
      features: isEs
        ? [
            "180 min de voz/mes (reproducción guiada de calidad estudio)",
            "48 escenarios preestructurados MCER A1–C2",
            "Simulaciones laborales de BPO y Hospitalidad",
            "Fonología contrastiva dominicana y multi-L1",
          ]
        : isFr
          ? [
              "180 min de voix/mois (audio guidé qualité studio)",
              "48 scénarios structurés CECRL A1–C2",
              "Simulations orales BPO & Hôtellerie",
              "Phonologie contrastive dominicaine et multi-L1",
            ]
          : [
              "180 voice mins/mo (studio-quality guided spoken playback)",
              "48 pre-scripted CEFR A1–C2 speaking scenarios",
              "BPO & Hospitality workplace speaking simulations",
              "Dominican & multi-L1 contrastive phonology",
            ],
      highlighted: false,
      ctaText: isEs ? "Elegir Coach Plus" : isFr ? "Choisir Coach Plus" : "Choose Coach Plus",
    },
    {
      id: "ultra",
      badge: isEs ? "Mejor Valor · Acceso Total" : isFr ? "Meilleur Choix · Accès Total" : "Best Value · All Access",
      name: "Lurexa Ultra",
      drPriceUsd: "$12.99",
      drDopNote: `~RD$${ultraCatalog.drMonthlyDop ?? 800}${perMonth}`,
      usPriceUsd: `$${(ultraCatalog.usMonthlyUsd ?? 24.99).toFixed(2)}`,
      description: isEs
        ? "Acceso completo a Learn (144 lecciones) + Coach (48 escenarios), las 6 Rutas de Carrera y sincronización Mind."
        : isFr
          ? "Accès complet Learn (144 leçons) + Coach (48 scénarios), les 6 parcours métiers et synchronisation Mind."
          : "Full Learn (144 lessons) + Coach (48 scenarios), all 6 workplace Career Tracks, and real-time Mind sync.",
      features: isEs
        ? [
            "Learn (144 lecciones) + Coach (48 escenarios) + 6 Rutas de Carrera",
            "Sincronización Mind entre productos (Coach ↔ Learn)",
            "360 min de voz/mes (reproducción de alta claridad + hasta 60 min audio en vivo)",
            "2,500 turnos de retroalimentación guiada/mes y modo sin conexión",
            "Evaluación Capstone B1/B2",
          ]
        : isFr
          ? [
              "Learn (144 leçons) + Coach (48 scénarios) + 6 parcours métiers",
              "Synchronisation Mind entre produits (Coach ↔ Learn)",
              "360 min de voix/mois (audio haute clarté + jusqu'à 60 min audio en direct)",
              "2 500 tours de rétroaction guidée/mois & mode hors ligne illimité",
              "Évaluation Capstone B1/B2",
            ]
          : [
              "Full Learn (144 lessons) + Coach (48 scenarios) + All 6 Career Tracks",
              "Cross-Product Mind Sync (Coach ↔ Learn)",
              "360 voice mins/mo (studio-quality playback + up to 60 mins live speaking audio)",
              "2,500 guided feedback turns/mo & unlimited offline modules",
              "B1/B2 Capstone evaluation",
            ],
      highlighted: true,
      ctaText: isEs ? "Mejorar a Ultra" : isFr ? "Passer à Ultra" : "Upgrade to Ultra",
    },
  ];

  const includedLabel = t("landing.pricing.includedFeatures", "Included Features");

  return (
    <div className="flex flex-col gap-6">
      {/* Regional PPP Switcher */}
      <div className="flex flex-col items-center gap-2">
        <div
          role="group"
          aria-label={isEs ? "Seleccionar mercado regional de precios" : isFr ? "Choisir le marché tarifaire régional" : "Select regional pricing market"}
          className="inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1.5 shadow-sm"
        >
          <button
            type="button"
            aria-pressed={market === "dr"}
            onClick={() => handleMarketSelect("dr")}
            className={`min-h-10 cursor-pointer rounded-full px-4 py-2 text-xs font-extrabold transition ${
              market === "dr"
                ? "bg-[var(--lx-primary)] text-white shadow-xs"
                : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
          >
            {isEs ? "🇩🇴 RD / LATAM (RD$ DOP)" : isFr ? "🇩🇴 RD / LATAM (RD$ DOP)" : "🇩🇴 DR / LATAM (RD$ DOP)"}
          </button>
          <button
            type="button"
            aria-pressed={market === "us"}
            onClick={() => handleMarketSelect("us")}
            className={`min-h-10 cursor-pointer rounded-full px-4 py-2 text-xs font-extrabold transition ${
              market === "us"
                ? "bg-[var(--lx-primary)] text-white shadow-xs"
                : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
          >
            {isEs ? "🌎 Diáspora EE. UU. / Global (USD)" : isFr ? "🌎 Diaspora US / Global (USD)" : "🌎 US Diaspora / Global (USD)"}
          </button>
        </div>
        <p className="m-0 text-center text-xs font-semibold text-[var(--lx-muted)]">
          {market === "dr"
            ? isEs
              ? "Precios de Paridad de Poder Adquisitivo para estudiantes en República Dominicana y LATAM (facturados en DOP o equivalente USD)."
              : isFr
                ? "Tarifs en parité de pouvoir d'achat pour la République dominicaine et l'Amérique latine (facturés en DOP ou équivalent USD)."
                : "Purchasing-Power Parity pricing for Dominican Republic & LATAM learners (billed in DOP or USD equivalent)."
            : isEs
              ? "Precios estándar en USD para la diáspora en EE. UU. y estudiantes internacionales."
              : isFr
                ? "Tarifs standard en USD pour la diaspora aux États-Unis et les apprenants internationaux."
                : "Standard USD pricing for US Diaspora & international learners."}
        </p>
      </div>

      {/* 4-Card Asymmetric Dual-Door Learner Grid with Aligned Baselines */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {learnerPlans.map((plan) => {
          const isHighlighted = plan.highlighted;
          const displayPrice = market === "dr" ? plan.drPriceUsd : plan.usPriceUsd;
          const isFree = plan.id === "basic";

          return (
            <article
              key={plan.id}
              className={`${styles.pricingCard} ${isHighlighted ? styles.pricingCardFeatured : ""} flex flex-col justify-between p-7 sm:p-6`}
            >
              <div className="flex flex-1 flex-col">
                <div className="min-h-8">
                  <span className={isHighlighted ? styles.planBadgeHighlight : styles.planBadge}>
                    {plan.badge}
                  </span>
                </div>

                <h3 className="min-h-10 text-[1.35rem] leading-tight">{plan.name}</h3>

                <p className={`${styles.planPrice} text-[2.3rem] mb-1.5`}>
                  {displayPrice}
                  <span>{isFree ? "" : perMonth}</span>
                </p>

                <p
                  className={`m-0 mb-3.5 min-h-[18px] text-xs font-bold ${
                    isHighlighted ? "text-[var(--lx-primary)]" : "text-[var(--lx-muted)]"
                  }`}
                >
                  {market === "dr"
                    ? plan.drDopNote
                    : isFree
                      ? isEs
                        ? "Gratis siempre"
                        : isFr
                          ? "Gratuit pour toujours"
                          : "Free forever"
                      : isEs
                        ? "Facturación mensual en USD"
                        : isFr
                          ? "Facturation mensuelle en USD"
                          : "Billed monthly in USD"}
                </p>

                <p className={`${styles.planDescription} min-h-[60px] mb-4`}>
                  {plan.description}
                </p>

                <ul className={`${styles.planFeatures} flex-1 pt-4 mb-6 gap-2.5`}>
                  <li style={{ listStyle: "none", padding: 0 }}>
                    <span
                      className={`block text-[11px] font-extrabold uppercase tracking-[0.1em] mb-1 ${
                        isHighlighted ? "text-[var(--lx-primary)]" : "text-[var(--lx-muted)]"
                      }`}
                    >
                      {includedLabel}
                    </span>
                  </li>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <span className="font-bold text-[var(--lx-primary)]">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={resolveCtaHref(plan.id)}
                className={isHighlighted ? styles.planButtonPrimary : styles.planButtonSecondary}
              >
                {plan.ctaText} →
              </a>
            </article>
          );
        })}
      </div>

      {/* Compact Strip: Lurexa Guided + School Student Upgrade */}
      <div className="mt-1 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-xs">
          <div className="min-w-[220px] flex-1">
            <span className="mb-1 inline-block text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--lx-primary)]">
              {isEs
                ? "Ecosistema de Software + Talleres con Instructores"
                : isFr
                  ? "Écosystème Logiciel + Ateliers avec Instructeurs"
                  : "Software Ecosystem + Instructor Workshops"}
            </span>
            <p className="m-0 text-[15px] font-extrabold text-[var(--lx-ink)]">
              Lurexa Guided —{" "}
              {isEs
                ? market === "dr"
                  ? `desde ${guidedDrDopLabel} RD`
                  : `desde ${guidedUsUsdLabel} EE. UU.`
                : isFr
                  ? market === "dr"
                    ? `dès ${guidedDrDopLabel} RD`
                    : `dès ${guidedUsUsdLabel} US`
                  : market === "dr"
                    ? `from ${guidedDrDopLabel} DR`
                    : `from ${guidedUsUsdLabel} US`}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--lx-muted)]">
              {isEs
                ? `Acceso completo al ecosistema de software Lurexa Ultra + talleres programados con instructores y revisiones por rúbrica (también disponibles como Paquete de Coaching en Vivo y Paquete de Revisión Docente; ${market === "dr" ? `${guidedUsUsdLabel} EE. UU.` : `desde ${guidedDrDopLabel} RD`}).`
                : isFr
                  ? `Accès complet à Lurexa Ultra + ateliers planifiés avec des instructeurs et révisions sur grille (également disponibles en forfait Coaching en direct et Révision enseignante ; ${market === "dr" ? `${guidedUsUsdLabel} US` : `dès ${guidedDrDopLabel} RD`}).`
                  : `Full Lurexa Ultra software ecosystem access + scheduled instructor workshops & rubric reviews (standalone Prepaid Live Coaching Pack and Async Teacher Review Pack options also available; ${market === "dr" ? `also ${guidedUsUsdLabel} US` : `from ${guidedDrDopLabel} DR`}).`}
            </p>
          </div>
          <a
            href={resolveCtaHref("guided_pod")}
            className={`${styles.planButtonSecondary} whitespace-nowrap px-4 py-2.5 text-xs`}
          >
            {isEs ? "Ver Lurexa Guided →" : isFr ? "Découvrir Guided →" : "Explore Guided →"}
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--lx-accent)]/35 bg-[var(--lx-surface)] p-5 shadow-xs">
          <div className="min-w-[220px] flex-1">
            <span className="mb-1 inline-block text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--lx-success-text,#047857)]">
              {isEs
                ? "Complemento para Colegios Aliados"
                : isFr
                  ? "Option pour Écoles Partenaires"
                  : "Partner School Add-On"}
            </span>
            <p className="m-0 text-[15px] font-extrabold text-[var(--lx-ink)]">
              {isEs
                ? `Mejora Estudiantil Escolar (RD$${schoolUpgradeCatalog.drMonthlyDop ?? 300}${perMonth})`
                : isFr
                  ? `Option Élève Partenaire (RD$${schoolUpgradeCatalog.drMonthlyDop ?? 300}${perMonth})`
                  : `School Student Upgrade (RD$${schoolUpgradeCatalog.drMonthlyDop ?? 300}${perMonth})`}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--lx-muted)]">
              {isEs
                ? "Learn (144 lecciones) + Coach (48 escenarios) + 6 Rutas de Carrera + 150 min de voz guiada/mes para estudiantes con matrícula activa en colegios aliados de RD."
                : isFr
                  ? "Learn (144 leçons) + Coach (48 scénarios) + 6 parcours métiers + 150 min de voix guidée/mois et accès hors ligne pour les élèves inscrits en écoles partenaires."
                  : "Learn (144 lessons) + Coach (48 scenarios) + all 6 Career Tracks + 150 guided voice mins/mo & unlimited offline access for enrolled DR school students."}
            </p>
          </div>
          <a
            href={resolveCtaHref("school_student_upgrade")}
            className={`${styles.planButtonSecondary} whitespace-nowrap px-4 py-2.5 text-xs`}
          >
            {isEs ? "Mejora Escolar →" : isFr ? "Option Élève →" : "Student Upgrade →"}
          </a>
        </div>
      </div>

      {/* Merchant of Record & Legal Policy Disclosure */}
      <p className="mx-auto mt-1 max-w-[780px] text-center text-xs leading-relaxed text-[var(--lx-muted)]">
        {isEs ? (
          <>
            Los pedidos con tarjeta internacional, Apple Pay, Google Pay y PayPal son procesados por{" "}
            <strong>Paddle.com</strong> como Merchant of Record. Las transferencias bancarias locales en República Dominicana son procesadas directamente por Lurexa Learning Technologies. Las cuentas pagas independientes requieren ser mayor de <strong>18+</strong> (edades 13–17 únicamente bajo gestión de padre/tutor o matrícula escolar; menores de 13 años prohibidos). Consulta nuestros{" "}
            <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">
              Términos de Servicio
            </Link>
            ,{" "}
            <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">
              Política de Privacidad
            </Link>
            {" y "}
            <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">
              Política de Reembolsos
            </Link>
            .
          </>
        ) : isFr ? (
          <>
            Les paiements par carte internationale, Apple Pay, Google Pay et PayPal sont traités par{" "}
            <strong>Paddle.com</strong> en tant que Merchant of Record. Les virements bancaires locaux en République dominicaine sont gérés directement par Lurexa Learning Technologies. Les comptes payants autonomes requièrent <strong>18 ans et plus</strong> (les parents ou établissements gèrent l&rsquo;accès pour les 13–17 ans ; interdit aux moins de 13 ans). Consultez nos{" "}
            <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">
              Conditions d&rsquo;utilisation
            </Link>
            , notre{" "}
            <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">
              Politique de confidentialité
            </Link>{" "}
            et notre{" "}
            <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">
              Politique de remboursement
            </Link>
            .
          </>
        ) : (
          <>
            International card, Apple Pay, Google Pay, and PayPal orders are processed by{" "}
            <strong>Paddle.com</strong> as Merchant of Record. Local Dominican Republic bank transfers are
            fulfilled directly by Lurexa Learning Technologies. Independent paid account holders must be{" "}
            <strong>18+</strong> (parents/guardians or schools manage seats for ages 13–17; under 13 prohibited). View our{" "}
            <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">
              Terms of Service
            </Link>
            ,{" "}
            <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">
              Privacy Policy
            </Link>
            , and{" "}
            <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">
              Refund Policy
            </Link>
            .
          </>
        )}
      </p>
    </div>
  );
}

export default PricingCards;

