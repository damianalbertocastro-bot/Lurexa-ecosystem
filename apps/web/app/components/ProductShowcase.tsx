"use client";

import React, { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { getEcosystemUrl } from "@lurexa/config/domains";
import type { LurexaProductId } from "@lurexa/config/product-registry";
import { useTranslation } from "@lurexa/i18n";
import styles from "../page.module.css";

type LiveProductId = Exclude<LurexaProductId, "campus">;

interface AudienceSection {
  id: "learners" | "educators" | "institutions";
  tabLabel: string;
  eyebrow: string;
  heading: string;
  flagship: {
    productId: LiveProductId;
    name: string;
    description: string;
    cta: string;
    href: string;
    badge?: string;
  };
  secondary: {
    productId: LiveProductId;
    name: string;
    description: string;
    cta: string;
    href: string;
    badge?: string;
  };
}

const productMarkSrc: Record<LiveProductId, string> = {
  learn: "/brand/lurexa-learn.svg",
  coach: "/brand/lurexa-coach.svg",
  teach: "/brand/lurexa-teach.svg",
  admin: "/brand/lurexa-admin.svg",
  insight: "/brand/lurexa-insight.svg",
  studio: "/brand/lurexa-studio.svg",
};

interface ProductShowcaseProps {
  onOpenDemoModal?: () => void;
}

export function ProductShowcase({ onOpenDemoModal }: ProductShowcaseProps) {
  const [activeTab, setActiveTab] = useState<"learners" | "educators" | "institutions">("learners");
  const navRef = useRef<HTMLElement>(null);
  const { t } = useTranslation();

  const learnUrl = getEcosystemUrl("learn");
  const teachUrl = getEcosystemUrl("teach");
  const coachUrl = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? getEcosystemUrl("coach");
  const insightUrl = process.env.NEXT_PUBLIC_LUREXA_INSIGHT_URL ?? getEcosystemUrl("insight");
  const studioUrl = process.env.NEXT_PUBLIC_LUREXA_STUDIO_URL ?? getEcosystemUrl("studio");
  const docsUrl = getEcosystemUrl("docs");

  const audienceSections: AudienceSection[] = [
    {
      id: "learners",
      tabLabel: t("landing.products.tabLearners"),
      eyebrow: t("landing.products.learnersEyebrow"),
      heading: t("landing.products.learnersHeading"),
      flagship: {
        productId: "learn",
        name: t("landing.products.learnName"),
        description: t("landing.products.learnDesc"),
        cta: `${t("landing.products.learnCta")} →`,
        href: learnUrl,
      },
      secondary: {
        productId: "coach",
        name: t("landing.products.coachName"),
        description: t("landing.products.coachDesc"),
        cta: `${t("landing.products.coachCta")} →`,
        href: coachUrl,
      },
    },
    {
      id: "educators",
      tabLabel: t("landing.products.tabEducators"),
      eyebrow: t("landing.products.educatorsEyebrow"),
      heading: t("landing.products.educatorsHeading"),
      flagship: {
        productId: "teach",
        name: t("landing.products.teachName"),
        description: t("landing.products.teachDesc"),
        cta: `${t("landing.products.teachCta")} →`,
        href: teachUrl,
      },
      secondary: {
        productId: "studio",
        name: t("landing.products.studioName"),
        description: t("landing.products.studioDesc"),
        cta: `${t("landing.products.studioCta")} →`,
        href: studioUrl,
      },
    },
    {
      id: "institutions",
      tabLabel: t("landing.products.tabInstitutions"),
      eyebrow: t("landing.products.institutionsEyebrow"),
      heading: t("landing.products.institutionsHeading"),
      flagship: {
        productId: "admin",
        name: t("landing.products.adminName"),
        description: t("landing.products.adminDesc"),
        cta: `${t("landing.products.adminCta")} →`,
        href: "#institutional-cta",
      },
      secondary: {
        productId: "insight",
        name: t("landing.products.insightName"),
        description: t("landing.products.insightDesc"),
        cta: `${t("landing.products.insightCta")} →`,
        href: insightUrl,
      },
    },
  ];

  // Scroll-spy via IntersectionObserver to dynamically update active tab state
  useEffect(() => {
    const sectionIds: Array<"learners" | "educators" | "institutions"> = ["learners", "educators", "institutions"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Find visible intersecting entries
        const visibleEntries = entries.filter((e) => e.isIntersecting);
        if (visibleEntries.length > 0) {
          // Sort by top offset to select the topmost active section
          visibleEntries.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          const topVisible = visibleEntries[0];
          const targetId = topVisible?.target.id;
          if (targetId === "learners" || targetId === "educators" || targetId === "institutions") {
            setActiveTab(targetId);
          }
        }
      },
      {
        root: null,
        rootMargin: "-20% 0px -60% 0px",
        threshold: [0, 0.2, 0.5, 0.8],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleTabClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
      setActiveTab(id as "learners" | "educators" | "institutions");
    }
  };

  return (
    <section id="products" className={`${styles.pricingSection} px-5 py-16 sm:px-10 sm:py-24`} aria-labelledby="products-heading">
      {/* Section Heading matching .sectionHeading */}
      <div className={styles.sectionHeading} style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginBottom: "48px" }}>
        <p className={styles.kicker}>{t("landing.products.kicker")}</p>
        <h2 id="products-heading" className="mt-4 text-[clamp(34px,4.8vw,60px)] font-black tracking-[-0.05em] text-[var(--lx-ink)] leading-[1.08]">
          {t("landing.products.heading")} <br className="hidden sm:inline" />
          <em style={{ fontStyle: "normal" }}>{t("landing.products.headingEm")}</em>
        </h2>
        <p className="mx-auto mt-4 max-w-[620px] text-[1.0625rem] leading-relaxed text-[var(--lx-muted)]">
          {t("landing.products.lead")}
        </p>
      </div>

      {/* 1. Sticky Audience Tabs (matching .pricingTabs and .pricingTab / .pricingTabActive) */}
      <nav
        ref={navRef}
        role="tablist"
        aria-label="Product audiences"
        className="sticky top-[70px] z-30 mb-12 flex justify-center bg-[var(--lx-canvas)]/85 py-3 backdrop-blur-md"
      >
        <div className={`${styles.pricingTabs} flex-wrap`} style={{ margin: 0 }}>
          {audienceSections.map((section) => {
            const isActive = activeTab === section.id;
            return (
              <a
                key={section.id}
                href={`#${section.id}`}
                role="tab"
                aria-selected={isActive}
                aria-controls={section.id}
                aria-current={isActive ? "location" : undefined}
                onClick={(e) => handleTabClick(e, section.id)}
                className={`${styles.pricingTab} ${isActive ? styles.pricingTabActive : ""} inline-flex items-center justify-center no-underline`}
              >
                {section.tabLabel}
              </a>
            );
          })}
        </div>
      </nav>

      {/* Audience Sections */}
      <div className="flex flex-col gap-20 sm:gap-24">
        {audienceSections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            role="region"
            aria-labelledby={`${section.id}-heading`}
            className="scroll-mt-28 lg:scroll-mt-32"
          >
            {/* Audience Section Header (Centered with .planBadge) */}
            <div className="mx-auto mb-9 max-w-[680px] text-center">
              <span className={`${styles.planBadge} mx-auto mb-3 inline-block`}>
                {section.eyebrow}
              </span>
              <h3
                id={`${section.id}-heading`}
                className="m-0 text-[clamp(24px,3.2vw,36px)] font-black leading-[1.15] tracking-[-0.04em] text-[var(--lx-ink)]"
              >
                {section.heading}
              </h3>
            </div>

            {/* Flagship (60%) vs. Companion (40%) Cards matching .pricingCard / .pricingCardFeatured */}
            <div className="flex flex-col lg:flex-row gap-6 items-stretch justify-center max-w-5xl mx-auto">
              {/* Flagship Card (Primary): 60% Width, .pricingCard + .pricingCardFeatured */}
              <article
                className={`${styles.pricingCard} ${styles.pricingCardFeatured} group relative flex flex-col justify-between rounded-[32px] p-8 sm:p-10 lg:w-[60%]`}
              >
                {/* Full-card link layer */}
                <a
                  href={section.flagship.href}
                  className="absolute inset-0 z-10 rounded-[32px] focus:outline-none"
                  aria-label={`${section.flagship.name}: ${section.flagship.description}`}
                  onClick={(e) => {
                    if (section.flagship.href === "#institutional-cta") {
                      e.preventDefault();
                      if (onOpenDemoModal) onOpenDemoModal();
                      else {
                        const target = document.getElementById("institutional-cta");
                        target?.scrollIntoView({ behavior: "smooth" });
                      }
                    }
                  }}
                />

                {/* Top Content */}
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-3.5">
                      <div className="relative size-14 shrink-0 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 shadow-xs">
                        <Image
                          src={productMarkSrc[section.flagship.productId]}
                          alt={`${section.flagship.name} logo`}
                          width={48}
                          height={48}
                          className="size-full object-contain"
                        />
                      </div>
                      <div>
                        <span className={styles.planBadgeHighlight} style={{ marginBottom: "4px", fontSize: "0.625rem", padding: "3px 10px" }}>
                          {t("landing.products.primaryPlatform")}
                        </span>
                        <h4 className="m-0 text-[1.625rem] font-extrabold tracking-[-0.03em] text-[var(--lx-ink)]">
                          {section.flagship.name}
                        </h4>
                      </div>
                    </div>

                    {section.flagship.badge && (
                      <span className={`${styles.planBadge} m-0`}>
                        {section.flagship.badge}
                      </span>
                    )}
                  </div>

                  <p className={`${styles.planDescription} m-0 mb-6 text-[0.9375rem] leading-[1.65]`}>
                    {section.flagship.description}
                  </p>
                </div>

                {/* Flagship CTA Button matching .planButtonPrimary */}
                <div className="mt-6 border-t border-[var(--lx-border)] pt-5">
                  <span className={`${styles.planButtonPrimary} inline-flex w-full cursor-pointer items-center justify-center gap-2 no-underline`}>
                    {section.flagship.cta}
                  </span>
                </div>
              </article>

              {/* Secondary Card: 40% Width, .pricingCard */}
              <article
                className={`${styles.pricingCard} group relative flex flex-col justify-between rounded-[32px] p-8 lg:w-[40%]`}
              >
                {/* Full-card link layer */}
                <a
                  href={section.secondary.href}
                  className="absolute inset-0 z-10 rounded-[32px] focus:outline-none"
                  aria-label={`${section.secondary.name}: ${section.secondary.description}`}
                />

                {/* Top Content */}
                <div>
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-3.5">
                      <div className="relative size-14 shrink-0 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 shadow-xs">
                        <Image
                          src={productMarkSrc[section.secondary.productId]}
                          alt={`${section.secondary.name} logo`}
                          width={48}
                          height={48}
                          className="size-full object-contain"
                        />
                      </div>
                      <div>
                        <span className={styles.planBadge} style={{ marginBottom: "4px", fontSize: "0.625rem", padding: "3px 10px" }}>
                          {t("landing.products.specializedEngine")}
                        </span>
                        <h4 className="m-0 text-[1.625rem] font-extrabold tracking-[-0.03em] text-[var(--lx-ink)]">
                          {section.secondary.name}
                        </h4>
                      </div>
                    </div>

                    {section.secondary.badge && (
                      <span className={`${styles.planBadge} m-0`}>
                        {section.secondary.badge}
                      </span>
                    )}
                  </div>

                  <p className={`${styles.planDescription} m-0 mb-6 text-[0.9375rem] leading-[1.65]`}>
                    {section.secondary.description}
                  </p>
                </div>

                {/* Secondary CTA Button matching .planButtonSecondary */}
                <div className="mt-6 border-t border-[var(--lx-border)] pt-5">
                  <span className={`${styles.planButtonSecondary} inline-flex w-full cursor-pointer items-center justify-center gap-2 no-underline`}>
                    <span>{section.secondary.cta.replace(" →", "")}</span>
                    <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">
                      →
                    </span>
                  </span>
                </div>
              </article>
            </div>
          </section>
        ))}
      </div>

      {/* 5. Institutional Closing CTA Banner matching .whyCtaBanner */}
      <section
        id="institutional-cta"
        className={styles.whyCtaBanner}
        style={{
          marginTop: "96px",
          borderRadius: "32px",
          padding: "48px 40px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          justifyContent: "center",
        }}
        aria-labelledby="institutional-closing-heading"
      >
        <div style={{ maxWidth: "700px", margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <p className={styles.kicker} style={{ color: "var(--lx-primary-text)", marginBottom: "8px" }}>
            {t("landing.products.instCtaKicker")}
          </p>
          <h3
            id="institutional-closing-heading"
            style={{ fontSize: "clamp(26px, 3.5vw, 44px)", fontWeight: 900, letterSpacing: "-0.04em", margin: "0 0 14px", color: "var(--lx-ink)", lineHeight: 1.12 }}
          >
            {t("landing.products.instCtaHeading")}
          </h3>
          <p style={{ margin: "0 auto 32px", color: "var(--lx-muted)", fontSize: "1.0625rem", lineHeight: 1.65, maxWidth: "600px" }}>
            {t("landing.products.instCtaDesc")}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: "16px" }}>
            <a
              href="mailto:contact@lurexa.org?subject=Institutional%20School%20Demo%20Request"
              onClick={(e) => {
                if (onOpenDemoModal) {
                  e.preventDefault();
                  onOpenDemoModal();
                }
              }}
              className={styles.primaryCta}
              style={{
                background: "var(--lx-primary)",
                color: "#ffffff",
                padding: "14px 28px",
                fontSize: "0.875rem",
                boxShadow: "0 10px 24px rgba(71, 65, 190, 0.22)",
                cursor: "pointer",
              }}
            >
              {t("landing.products.instCtaBook")}
            </a>
            <a
              href={docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.ecosystemPillButton}
              style={{
                background: "var(--lx-surface)",
                color: "var(--lx-ink)",
                borderColor: "var(--lx-border)",
                padding: "14px 28px",
                fontSize: "0.875rem",
                backdropFilter: "blur(10px)",
                cursor: "pointer",
              }}
            >
              {t("landing.products.instCtaSpecs")} ↗
            </a>
          </div>
        </div>
      </section>
    </section>
  );
}
