"use client";

import React, { useState } from "react";
import Link from "next/link";
import { LUREXA_PRICING_PLANS, V2_PPP_PRICING_CATALOG } from "@lurexa/types";
import { useTranslation } from "@lurexa/i18n";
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
      badge: "Starter",
      name: "Basic",
      drPriceUsd: "$0",
      drDopNote: "RD$0 · Free forever",
      usPriceUsd: "$0",
      description: "Core A1 foundation trial, adaptive placement diagnostic, and intro speaking studio.",
      features: [
        "40 AI tutor turns/mo",
        "15 voice mins/mo (Google Cloud TTS Neural2)",
        "English A1 Foundation trial modules",
        "Adaptive CEFR placement diagnostic",
      ],
      highlighted: false,
      ctaText: "Get Started Free",
    },
    {
      id: "learn_plus",
      badge: "Learn Door",
      name: "Learn Plus",
      drPriceUsd: "$6.99",
      drDopNote: `~RD$${learnPlusCatalog.drMonthlyDop ?? 430}/mo`,
      usPriceUsd: `$${(learnPlusCatalog.usMonthlyUsd ?? 12.99).toFixed(2)}`,
      description: "Structured A1–C2 interactive English curriculum with adaptive mastery telemetry.",
      features: [
        "Complete A1–C2 interactive curriculum",
        "1,000 AI tutor turns/mo",
        "60 Google Neural2 voice mins/mo",
        "1 offline module download",
      ],
      highlighted: false,
      ctaText: "Choose Learn Plus",
    },
    {
      id: "coach_plus",
      badge: "Coach Door",
      name: "Coach Plus",
      drPriceUsd: "$7.99",
      drDopNote: `~RD$${coachPlusCatalog.drMonthlyDop ?? 490}/mo`,
      usPriceUsd: `$${(coachPlusCatalog.usMonthlyUsd ?? 14.99).toFixed(2)}`,
      description: "Dedicated AI speaking & pronunciation studio for intelligibility and career confidence.",
      features: [
        "180 voice mins/mo (Chirp 3: HD + Neural2)",
        "48 CEFR A1–C2 speaking packs",
        "BPO & Hospitality career roleplay packs",
        "Dominican & multi-L1 contrastive phonology",
      ],
      highlighted: false,
      ctaText: "Choose Coach Plus",
    },
    {
      id: "ultra",
      badge: "Best Value · All Access",
      name: "Lurexa Ultra",
      drPriceUsd: "$12.99",
      drDopNote: `~RD$${ultraCatalog.drMonthlyDop ?? 800}/mo`,
      usPriceUsd: `$${(ultraCatalog.usMonthlyUsd ?? 24.99).toFixed(2)}`,
      description: "Full Learn + Coach ecosystem, all 6 Career Tracks, real-time Mind sync, and live voice.",
      features: [
        "Full Learn + Coach + All 6 Career Tracks",
        "Cross-Product Mind Sync (Coach ↔ Learn)",
        "360 voice mins/mo (incl. 60 mins Gemini Live)",
        "2,500 AI turns/mo & unlimited offline modules",
        "B1/B2 Capstone evaluation",
      ],
      highlighted: true,
      ctaText: "Upgrade to Ultra",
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
            ? "Purchasing-Power Parity pricing for Dominican Republic & LATAM learners (billed in DOP or USD equivalent)."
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
                  <span>{isFree ? "" : "/mo"}</span>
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
                  {market === "dr" ? plan.drDopNote : isFree ? "Free forever" : "Billed monthly in USD"}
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
              Hybrid AI + Live Teachers
            </span>
            <p style={{ margin: 0, fontSize: "0.9375rem", fontWeight: 800, color: "var(--color-brand-navy)" }}>
              Lurexa Guided — from {market === "dr" ? "$34.99/mo DR" : "$69/mo US"}
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "#64748b", lineHeight: 1.45 }}>
              Includes full Lurexa Ultra + live small-group instructor pods or 1-on-1 human coaching ({market === "dr" ? "also $69/mo US" : "from $34.99/mo DR"}).
            </p>
          </div>
          <a
            href={resolveCtaHref("guided_pod")}
            className={styles.planButtonSecondary}
            style={{ padding: "10px 16px", fontSize: "0.8125rem", whiteSpace: "nowrap" }}
          >
            Explore Guided →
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
              Partner School Add-On
            </span>
            <p style={{ margin: 0, fontSize: "0.9375rem", fontWeight: 800, color: "var(--color-brand-navy)" }}>
              School Student Upgrade (RD${schoolUpgradeCatalog.drMonthlyDop ?? 300}/mo)
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "#64748b", lineHeight: 1.45 }}>
              Learn + Coach + all 6 Career Tracks + 150 Neural2 voice mins/mo &amp; unlimited offline access for enrolled DR school students.
            </p>
          </div>
          <a
            href={resolveCtaHref("school_student_upgrade")}
            className={styles.planButtonSecondary}
            style={{ padding: "10px 16px", fontSize: "0.8125rem", whiteSpace: "nowrap" }}
          >
            Student Upgrade →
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
        International card, Apple Pay, Google Pay, and PayPal orders are processed by{" "}
        <strong>Paddle.com</strong> as Merchant of Record. Local Dominican Republic bank transfers are
        fulfilled directly by Lurexa Learning Technologies. Paid independent accounts require age 18+
        (ages 13–17 with parent/guardian or school consent; under 13 prohibited). View our{" "}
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
      </p>
    </div>
  );
}

export default PricingCards;

