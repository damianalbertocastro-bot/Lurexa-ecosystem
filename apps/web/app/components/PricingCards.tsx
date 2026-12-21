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
  const schoolUpgradeCatalog = V2_PPP_PRICING_CATALOG.school_student_upgrade;

  const learnerPlans: LearnerPlanCard[] = [
    {
      id: "basic",
      badge: isEs ? "Inicial" : "Starter",
      name: "Basic",
      drPriceUsd: "$0",
      drDopNote: isEs ? "RD$0 · Gratis siempre" : "RD$0 · Free forever",
      usPriceUsd: "$0",
      description: isEs
        ? "Módulos de prueba A1, diagnóstico adaptativo MCER y práctica guiada inicial de pronunciación."
        : "Core A1 foundation preview modules, adaptive CEFR placement diagnostic, and intro pronunciation drills.",
      features: isEs
        ? [
            "40 turnos de retroalimentación curricular guiada/mes",
            "15 min de voz/mes (Google Cloud TTS Neural2 comercial)",
            "Módulos introductorios de Inglés A1",
            "Diagnóstico adaptativo de nivel MCER",
          ]
        : [
            "40 guided curriculum feedback turns/mo",
            "15 voice mins/mo (commercial Google Cloud TTS Neural2)",
            "English A1 Foundation preview modules",
            "Adaptive CEFR placement diagnostic",
          ],
      highlighted: false,
      ctaText: isEs ? "Comenzar Gratis" : "Get Started Free",
    },
    {
      id: "learn_plus",
      badge: isEs ? "Currículo Learn" : "Learn Door",
      name: "Learn Plus",
      drPriceUsd: "$6.99",
      drDopNote: `~RD$${learnPlusCatalog.drMonthlyDop ?? 430}/${isEs ? "mes" : "mo"}`,
      usPriceUsd: `$${(learnPlusCatalog.usMonthlyUsd ?? 12.99).toFixed(2)}`,
      description: isEs
        ? "144 lecciones estructuradas de inglés MCER (A1–C2) con telemetría adaptativa de dominio."
        : "144 human-authored CEFR English lessons (A1–C2) with adaptive mastery tracking.",
      features: isEs
        ? [
            "144 lecciones estructuradas MCER A1–C2",
            "1,000 turnos de retroalimentación curricular guiada/mes",
            "60 min de voz Google Cloud TTS Neural2/mes",
            "1 descarga de módulo sin conexión",
          ]
        : [
            "144 human-authored CEFR A1–C2 lessons",
            "1,000 guided curriculum feedback turns/mo",
            "60 commercial Google Neural2 voice mins/mo",
            "1 offline module download",
          ],
      highlighted: false,
      ctaText: isEs ? "Elegir Learn Plus" : "Choose Learn Plus",
    },
    {
      id: "coach_plus",
      badge: isEs ? "Simulaciones Coach" : "Coach Door",
      name: "Coach Plus",
      drPriceUsd: "$7.99",
      drDopNote: `~RD$${coachPlusCatalog.drMonthlyDop ?? 490}/${isEs ? "mes" : "mo"}`,
      usPriceUsd: `$${(coachPlusCatalog.usMonthlyUsd ?? 14.99).toFixed(2)}`,
      description: isEs
        ? "Simulaciones guiadas de pronunciación y habla laboral con retroalimentación automatizada de inteligibilidad."
        : "Guided pronunciation & workplace speaking simulations with automated speech & intelligibility feedback.",
      features: isEs
        ? [
            "180 min de voz/mes (Google Cloud TTS Chirp 3: HD + Neural2)",
            "48 escenarios preestructurados MCER A1–C2",
            "Simulaciones laborales de BPO y Hospitalidad",
            "Fonología contrastiva dominicana y multi-L1",
          ]
        : [
            "180 voice mins/mo (commercial Google Cloud TTS Chirp 3: HD + Neural2)",
            "48 pre-scripted CEFR A1–C2 speaking scenarios",
            "BPO & Hospitality workplace speaking simulations",
            "Dominican & multi-L1 contrastive phonology",
          ],
      highlighted: false,
      ctaText: isEs ? "Elegir Coach Plus" : "Choose Coach Plus",
    },
    {
      id: "ultra",
      badge: isEs ? "Mejor Valor · Acceso Total" : "Best Value · All Access",
      name: "Lurexa Ultra",
      drPriceUsd: "$12.99",
      drDopNote: `~RD$${ultraCatalog.drMonthlyDop ?? 800}/${isEs ? "mes" : "mo"}`,
      usPriceUsd: `$${(ultraCatalog.usMonthlyUsd ?? 24.99).toFixed(2)}`,
      description: isEs
        ? "Acceso completo a Learn (144 lecciones) + Coach (48 escenarios), las 6 Rutas de Carrera y sincronización Mind."
        : "Full Learn (144 lessons) + Coach (48 scenarios), all 6 workplace Career Tracks, and real-time Mind sync.",
      features: isEs
        ? [
            "Learn (144 lecciones) + Coach (48 escenarios) + 6 Rutas de Carrera",
            "Sincronización Mind entre productos (Coach ↔ Learn)",
            "360 min de voz/mes (Google Cloud TTS + 60 min audio en vivo)",
            "2,500 turnos de retroalimentación guiada/mes y modo sin conexión",
            "Evaluación Capstone B1/B2",
          ]
        : [
            "Full Learn (144 lessons) + Coach (48 scenarios) + All 6 Career Tracks",
            "Cross-Product Mind Sync (Coach ↔ Learn)",
            "360 voice mins/mo (Google Cloud TTS + 60 mins live speaking audio)",
            "2,500 guided feedback turns/mo & unlimited offline modules",
            "B1/B2 Capstone evaluation",
          ],
      highlighted: true,
      ctaText: isEs ? "Mejorar a Ultra" : "Upgrade to Ultra",
    },
  ];

  const includedLabel = t("landing.pricing.includedFeatures", "Included Features");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Regional PPP Switcher */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
        <div
          role="group"
          aria-label="Select regional pricing market"
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "6px",
            padding: "6px",
            borderRadius: "999px",
            border: "1px solid rgba(71, 87, 188, 0.18)",
            background: "#ffffff",
            boxShadow: "0 4px 16px rgba(31, 50, 120, 0.06)",
          }}
        >
          <button
            type="button"
            aria-pressed={market === "dr"}
            onClick={() => handleMarketSelect("dr")}
            style={{
              border: "none",
              borderRadius: "999px",
              padding: "8px 18px",
              fontSize: "0.8125rem",
              fontWeight: 800,
              cursor: "pointer",
              transition: "all 0.2s ease",
              background: market === "dr" ? "var(--color-brand-primary)" : "transparent",
              color: market === "dr" ? "#ffffff" : "#475569",
            }}
          >
            🇩🇴 DR / LATAM (RD$ DOP)
          </button>
          <button
            type="button"
            aria-pressed={market === "us"}
            onClick={() => handleMarketSelect("us")}
            style={{
              border: "none",
              borderRadius: "999px",
              padding: "8px 18px",
              fontSize: "0.8125rem",
              fontWeight: 800,
              cursor: "pointer",
              transition: "all 0.2s ease",
              background: market === "us" ? "var(--color-brand-primary)" : "transparent",
              color: market === "us" ? "#ffffff" : "#475569",
            }}
          >
            🌎 US Diaspora / Global (USD)
          </button>
        </div>
        <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 600, color: "#64748b", textAlign: "center" }}>
          {market === "dr"
            ? isEs
              ? "Precios de Paridad de Poder Adquisitivo para estudiantes en República Dominicana y LATAM (facturados en DOP o equivalente USD)."
              : "Purchasing-Power Parity pricing for Dominican Republic & LATAM learners (billed in DOP or USD equivalent)."
            : isEs
              ? "Precios estándar en USD para la diáspora en EE. UU. y estudiantes internacionales."
              : "Standard USD pricing for US Diaspora & international learners."}
        </p>
      </div>

      {/* 4-Card Asymmetric Dual-Door Learner Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {learnerPlans.map((plan) => {
          const isHighlighted = plan.highlighted;
          const displayPrice = market === "dr" ? plan.drPriceUsd : plan.usPriceUsd;
          const isFree = plan.id === "basic";

          return (
            <article
              key={plan.id}
              className={`${styles.pricingCard} ${isHighlighted ? styles.pricingCardFeatured : ""}`}
              style={{ padding: "32px 24px" }}
            >
              <div>
                <span className={isHighlighted ? styles.planBadgeHighlight : styles.planBadge}>
                  {plan.badge}
                </span>

                <h3 style={{ fontSize: "1.4rem" }}>{plan.name}</h3>

                <p className={styles.planPrice} style={{ fontSize: "2.35rem", marginBottom: "6px" }}>
                  {displayPrice}
                  <span>{isFree ? "" : isEs ? "/mes" : "/mo"}</span>
                </p>

                <p
                  style={{
                    margin: "0 0 14px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: isHighlighted ? "var(--color-brand-primary)" : "#64748b",
                    minHeight: "18px",
                  }}
                >
                  {market === "dr"
                    ? plan.drDopNote
                    : isFree
                      ? isEs
                        ? "Gratis siempre"
                        : "Free forever"
                      : isEs
                        ? "Facturación mensual en USD"
                        : "Billed monthly in USD"}
                </p>

                <p className={styles.planDescription} style={{ marginBottom: "18px" }}>
                  {plan.description}
                </p>

                <ul className={styles.planFeatures} style={{ paddingTop: "18px", marginBottom: "24px", gap: "10px" }}>
                  <li style={{ listStyle: "none", padding: 0 }}>
                    <span
                      style={{
                        display: "block",
                        fontSize: "0.6875rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        color: isHighlighted ? "var(--color-brand-primary)" : "#94a3b8",
                        marginBottom: "4px",
                      }}
                    >
                      {includedLabel}
                    </span>
                  </li>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <span style={{ color: "var(--color-brand-primary)", fontWeight: 700 }}>✓</span> {feature}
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
      <div
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
        style={{
          marginTop: "4px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            borderRadius: "20px",
            border: "1px solid rgba(74, 76, 173, 0.16)",
            background: "linear-gradient(135deg, #ffffff 0%, #f5f8ff 100%)",
            padding: "18px 22px",
          }}
        >
          <div style={{ flex: "1 1 220px" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.6875rem",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "var(--color-brand-primary)",
                marginBottom: "4px",
              }}
            >
              {isEs ? "Ecosistema de Software + Talleres con Instructores" : "Software Ecosystem + Instructor Workshops"}
            </span>
            <p style={{ margin: 0, fontSize: "0.9375rem", fontWeight: 800, color: "var(--color-brand-navy)" }}>
              Lurexa Guided — {isEs ? "desde" : "from"} {market === "dr" ? "$34.99/mo DR" : "$69/mo US"}
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "#64748b", lineHeight: 1.45 }}>
              {isEs
                ? `Acceso completo al ecosistema de software Lurexa Ultra + talleres programados con instructores y revisiones por rúbrica (también disponibles como Paquete de Coaching en Vivo y Paquete de Revisión Docente; ${market === "dr" ? "$69/mes EE. UU." : "desde $34.99/mes RD"}).`
                : `Full Lurexa Ultra software ecosystem access + scheduled instructor workshops & rubric reviews (standalone Prepaid Live Coaching Pack and Async Teacher Review Pack options also available; ${market === "dr" ? "also $69/mo US" : "from $34.99/mo DR"}).`}
            </p>
          </div>
          <a
            href={resolveCtaHref("guided_pod")}
            className={styles.planButtonSecondary}
            style={{ padding: "10px 16px", fontSize: "0.8125rem", whiteSpace: "nowrap" }}
          >
            {isEs ? "Ver Lurexa Guided →" : "Explore Guided →"}
          </a>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            borderRadius: "20px",
            border: "1px solid rgba(23, 207, 211, 0.3)",
            background: "linear-gradient(135deg, #ffffff 0%, #f0fdfc 100%)",
            padding: "18px 22px",
          }}
        >
          <div style={{ flex: "1 1 220px" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.6875rem",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#0f766e",
                marginBottom: "4px",
              }}
            >
              {isEs ? "Complemento para Colegios Aliados" : "Partner School Add-On"}
            </span>
            <p style={{ margin: 0, fontSize: "0.9375rem", fontWeight: 800, color: "var(--color-brand-navy)" }}>
              School Student Upgrade (RD${schoolUpgradeCatalog.drMonthlyDop ?? 300}/{isEs ? "mes" : "mo"})
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "#64748b", lineHeight: 1.45 }}>
              {isEs
                ? "Learn (144 lecciones) + Coach (48 escenarios) + 6 Rutas de Carrera + 150 min de voz Google Cloud TTS Neural2/mes para estudiantes con matrícula activa en colegios aliados de RD."
                : "Learn (144 lessons) + Coach (48 scenarios) + all 6 Career Tracks + 150 commercial Google Cloud TTS Neural2 mins/mo & unlimited offline access for enrolled DR school students."}
            </p>
          </div>
          <a
            href={resolveCtaHref("school_student_upgrade")}
            className={styles.planButtonSecondary}
            style={{ padding: "10px 16px", fontSize: "0.8125rem", whiteSpace: "nowrap" }}
          >
            {isEs ? "Mejora Escolar →" : "Student Upgrade →"}
          </a>
        </div>
      </div>

      {/* Merchant of Record & Legal Policy Disclosure */}
      <p
        style={{
          margin: "4px auto 0",
          maxWidth: "780px",
          textAlign: "center",
          fontSize: "0.75rem",
          lineHeight: 1.6,
          color: "#64748b",
        }}
      >
        {isEs ? (
          <>
            Los pedidos con tarjeta internacional, Apple Pay, Google Pay y PayPal son procesados por{" "}
            <strong>Paddle.com</strong> como Merchant of Record. Las transferencias bancarias locales en República Dominicana son procesadas directamente por Lurexa Learning Technologies. Las cuentas pagas independientes requieren ser mayor de <strong>18+</strong> (edades 13–17 únicamente bajo gestión de padre/tutor o matrícula escolar; menores de 13 años prohibidos). Consulta nuestros{" "}
            <Link href="/terms" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>
              Términos de Servicio
            </Link>
            ,{" "}
            <Link href="/privacy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>
              Política de Privacidad
            </Link>
            {" y "}
            <Link href="/refund-policy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>
              Política de Reembolsos
            </Link>
            .
          </>
        ) : (
          <>
            International card, Apple Pay, Google Pay, and PayPal orders are processed by{" "}
            <strong>Paddle.com</strong> as Merchant of Record. Local Dominican Republic bank transfers are
            fulfilled directly by Lurexa Learning Technologies. Independent paid account holders must be{" "}
            <strong>18+</strong> (parents/guardians or schools manage seats for ages 13–17; under 13 prohibited). View our{" "}
            <Link href="/terms" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>
              Terms of Service
            </Link>
            ,{" "}
            <Link href="/privacy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>
              Privacy Policy
            </Link>
            , and{" "}
            <Link href="/refund-policy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>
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

