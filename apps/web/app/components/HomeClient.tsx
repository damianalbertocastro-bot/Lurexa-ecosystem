"use client";

import React, { useState } from "react";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useI18n, useTranslation } from "@lurexa/i18n";
import Image from "next/image";
import Link from "next/link";
import {
  lurexaProducts,
  type LurexaProductId,
} from "@lurexa/config/product-registry";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { ProductShowcase } from "./ProductShowcase";
import { DemoModal } from "./DemoModal";
import { PricingCards, type PricingMarket } from "./PricingCards";
import styles from "../page.module.css";

type CapabilityName = "connect" | "cloud" | "secure" | "assess" | "schedule" | "pay" | "mobile" | "pwa" | "offline" | "speech" | "api" | "design" | "content" | "marketing" | "developer";

type ProductPresentation = {
  eyebrow: string;
  href: string;
  status: string;
};

const learnUrl = getEcosystemUrl("learn");
const teachUrl = getEcosystemUrl("teach");
const adminUrl = getEcosystemUrl("admin");
const coachUrl = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? getEcosystemUrl("coach");
const productOrder = ["learn", "coach", "teach", "admin", "insight", "studio", "campus"] satisfies LurexaProductId[];

const productPresentation: Record<LurexaProductId, ProductPresentation> = {
  learn: { eyebrow: "Structured CEFR LMS", href: learnUrl, status: "Live • 144 CEFR Lessons (A1–C2)" },
  coach: { eyebrow: "Guided speaking", href: coachUrl, status: "Live • 48 Speaking Scenarios" },
  teach: { eyebrow: "Educator PD", href: teachUrl, status: "Live • 6 Educator Courses" },
  admin: { eyebrow: "Institutional trust", href: adminUrl, status: "Live • Trust & Gov" },
  insight: { eyebrow: "Learning evidence", href: process.env.NEXT_PUBLIC_LUREXA_INSIGHT_URL ?? getEcosystemUrl("insight"), status: "Public Preview" },
  studio: { eyebrow: "Curriculum authoring", href: process.env.NEXT_PUBLIC_LUREXA_STUDIO_URL ?? getEcosystemUrl("studio"), status: "Public Preview" },
  campus: { eyebrow: "Institutional deployment", href: process.env.NEXT_PUBLIC_LUREXA_CAMPUS_URL ?? "#pricing", status: "Institutional Pilot" },
};

const products = productOrder.map((id) => ({
  ...lurexaProducts[id],
  id,
  shortName: lurexaProducts[id].name.replace(/^Lurexa /, ""),
  ...productPresentation[id],
}));

const productMarkSrc: Record<LurexaProductId, string> = {
  learn: "/brand/lurexa-learn.svg",
  coach: "/brand/lurexa-coach.svg",
  teach: "/brand/lurexa-teach.svg",
  admin: "/brand/lurexa-admin.svg",
  insight: "/brand/lurexa-insight.svg",
  studio: "/brand/lurexa-studio.svg",
  campus: "/brand/lurexa-campus.svg",
};

function ProductLogo({ product }: { product: LurexaProductId }) {
  return <Image src={productMarkSrc[product]} width={80} height={80} style={{ display: "block", width: "48px", height: "48px", maxWidth: "100%", objectFit: "contain" }} alt={`Lurexa ${products.find((item) => item.id === product)?.shortName ?? product} logo`} />;
}

const capabilities: Array<{ name: string; icon: CapabilityName }> = [
  { name: "Connect", icon: "connect" }, { name: "Cloud", icon: "cloud" }, { name: "Secure", icon: "secure" },
  { name: "Assess", icon: "assess" }, { name: "Schedule", icon: "schedule" }, { name: "Pay", icon: "pay" },
  { name: "Mobile", icon: "mobile" }, { name: "PWA", icon: "pwa" }, { name: "Offline", icon: "offline" },
  { name: "Speech Feedback", icon: "speech" }, { name: "API", icon: "api" }, { name: "Design System", icon: "design" },
  { name: "Content", icon: "content" }, { name: "Marketing", icon: "marketing" }, { name: "Developer", icon: "developer" },
];

function CapabilityIcon({ name }: { name: CapabilityName }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "connect") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><circle cx="18" cy="17" r="8" fill="currentColor"/><circle cx="31" cy="16" r="9" fill="currentColor" opacity=".78"/><path d="M6 39c1-10 22-12 25-2M21 39c2-9 18-11 23 0" fill="currentColor"/></svg>;
  if (name === "cloud") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="M10 37h28a9 9 0 0 0 0-18 13 13 0 0 0-25 3A8 8 0 0 0 10 37Z" fill="currentColor"/></svg>;
  if (name === "secure") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="M24 5 40 11v11c0 10-7 17-16 21-9-4-16-11-16-21V11l16-6Z" fill="currentColor"/><path d="m16 24 5 5 11-12" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (name === "assess") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><rect x="10" y="9" width="28" height="34" rx="5" fill="currentColor"/><path d="M17 19h4m4 0h7M17 28h4m4 0h7M17 36h4m4 0h7" stroke="white" strokeWidth="3" strokeLinecap="round"/></svg>;
  if (name === "schedule") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><rect x="7" y="10" width="34" height="33" rx="5" fill="currentColor"/><path d="M7 19h34M16 5v9m16-9v9" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/><circle cx="17" cy="28" r="3" fill="white"/><circle cx="31" cy="28" r="3" fill="white"/><circle cx="17" cy="36" r="3" fill="var(--lx-accent)"/><circle cx="31" cy="36" r="3" fill="white"/></svg>;
  if (name === "pay") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="M7 15h28a6 6 0 0 1 6 6v16H7V15Z" fill="currentColor"/><path d="M7 15 32 8v7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round"/><path d="M31 25h12v10H31a5 5 0 0 1 0-10Z" fill="var(--lx-accent)"/><circle cx="35" cy="30" r="2" fill="white"/></svg>;
  if (name === "mobile") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><rect x="13" y="5" width="22" height="38" rx="5" fill="none" stroke="currentColor" strokeWidth="5"/><circle cx="24" cy="36" r="2.5" fill="var(--lx-accent)"/></svg>;
  if (name === "pwa") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeWidth="4"/><path {...common} d="M6 24h36M24 6c-8 10-8 26 0 36M24 6c8 10 8 26 0 36"/></svg>;
  if (name === "offline") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path {...common} d="M8 19c9-9 23-9 32 0M14 26c6-6 14-6 20 0M20 33c2-2 6-2 8 0"/><path d="M6 41 42 5" stroke="var(--lx-accent)" strokeWidth="5"/></svg>;
  if (name === "speech") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path {...common} d="M10 28v-8m7 14V14m7 24V10m7 24V14m7 14v-8"/><circle cx="24" cy="10" r="3" fill="var(--lx-accent)"/></svg>;
  if (name === "api") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="M10 14h11v20H10zM27 14h11v20H27z" fill="currentColor"/><path d="M21 24h6" stroke="var(--lx-accent)" strokeWidth="5"/></svg>;
  if (name === "design") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="m8 15 16-8 16 8-16 8-16-8Zm0 10 16 8 16-8v8l-16 8-16-8v-8Z" fill="currentColor"/><path d="m8 33 16 8 16-8" fill="none" stroke="var(--lx-accent)" strokeWidth="4"/></svg>;
  if (name === "content") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><circle cx="10" cy="31" r="5" fill="currentColor"/><circle cx="25" cy="31" r="5" fill="currentColor"/><circle cx="39" cy="10" r="5" fill="currentColor"/><path d="m14 29 7-1m8-2 7-12" stroke="var(--lx-accent)" strokeWidth="4"/></svg>;
  if (name === "marketing") return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="m9 23 22-9v20L9 25v-2Z" fill="currentColor"/><path d="M14 27v12h6l2-10" fill="currentColor"/><path d="M35 19c4 3 4 8 0 11" fill="none" stroke="var(--lx-accent)" strokeWidth="4" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 48 48" className={styles.capabilityIcon} aria-hidden="true"><path d="m17 12-10 12 10 12M31 12l10 12-10 12M27 7l-6 34" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export function HomeClient() {
  const { t } = useTranslation();
  const { locale } = useI18n();
  const isEs = locale === "es";
  const [pricingTab, setPricingTab] = useState<"learners" | "educators" | "institutional">("learners");
  const [pricingMarket, setPricingMarket] = useState<PricingMarket>("dr");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>("products");
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  const scrollToTop = (e: React.MouseEvent) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleAccordion = (key: string) => {
    setOpenAccordion((curr) => (curr === key ? null : key));
  };

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      {/* Sticky Top Ecosystem Navbar */}
      <header className={styles.navWrapper}>
        <nav className={styles.nav} aria-label="Lurexa ecosystem navigation">
          <div className={styles.brandWrapper}>
            <a className={styles.brand} href="#top" onClick={scrollToTop} aria-label="Lurexa home - Scroll to top">
              <MasterMark compact size="sm" />
              <span>Lurexa</span>
            </a>
          </div>

          <div className={styles.navLinks}>
            <a href="#why-lurexa">{t("landing.nav.whyLurexa", "Why Lurexa")}</a>
            <a href="#learners">{t("landing.nav.learners", "Learners")}</a>
            <a href="#educators">{t("landing.nav.educators", "Educators")}</a>
            <a href="#institutions">{t("landing.nav.institutions", "Institutions")}</a>
            <a href="#pricing">{t("landing.nav.pricing", "Pricing")}</a>
            <a href="#shared-intelligence">{t("landing.nav.architecture", "Architecture")}</a>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            {/* Unified Utility Capsule (Language + Ecosystem) */}
            <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px", borderRadius: "14px", border: "1px solid rgba(71,87,188,0.18)", background: "rgba(255,255,255,0.95)", boxShadow: "0 2px 8px rgba(31,50,120,0.04)" }}>
              <LanguageSelector variant="segmented" compact />
              <div style={{ width: "1px", height: "18px", background: "rgba(71,87,188,0.18)" }} aria-hidden="true" />
              <EcosystemDropdown currentApp="root" compact className="border-0 bg-transparent shadow-none" />
            </div>

            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className={styles.ecosystemPillButton}
              style={{ display: undefined }}
            >
              {t("landing.nav.bookDemo", "Book a demo")}
            </button>
            <a
              className={styles.navCta}
              href={learnUrl}
            >
              {t("landing.nav.startLearning", "Start learning")}
            </a>
            <button
              type="button"
              className={styles.menuToggle}
              onClick={() => setSidebarOpen(true)}
              aria-label="Open Navigation Sidebar"
            >
              ☰
            </button>
          </div>
        </nav>
      </header>

      {/* Responsive Slide-out Sidebar Accordion */}
      {sidebarOpen && (
        <div className={styles.sidebarBackdrop} onClick={() => setSidebarOpen(false)}>
          <aside
            className={styles.sidebarDrawer}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Ecosystem Menu"
          >
            <div className={styles.sidebarHeader}>
              <a className={styles.brand} href="#top" onClick={(e) => { scrollToTop(e); setSidebarOpen(false); }}>
                <MasterMark compact size="sm" />
                <span>Lurexa</span>
              </a>
              <button
                type="button"
                className={styles.sidebarClose}
                onClick={() => setSidebarOpen(false)}
                aria-label="Close Sidebar"
              >
                ✕
              </button>
            </div>

            <div style={{ padding: "0.75rem 1.25rem", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 8px", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.08)" }}>
                <LanguageSelector variant="segmented" compact inverse />
              </div>
            </div>

            <div className={styles.accordionContainer}>
              {/* Accordion Item: Products */}
              <div className={styles.accordionItem}>
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  onClick={() => toggleAccordion("products")}
                >
                  <span>{t("landing.sidebar.productsTitle", "🚀 Products & Ecosystem")}</span>
                  <span>{openAccordion === "products" ? "−" : "+"}</span>
                </button>
                {openAccordion === "products" && (
                  <div className={styles.accordionContent}>
                    {products.map((p) => (
                      <a key={p.id} href={p.href} className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                        <span className={styles.linkTitle}>{p.name}</span>
                        <span className={styles.linkBadge}>{p.status}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
              {/* Accordion Item: Platform Sections */}
              <div className={styles.accordionItem}>
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  onClick={() => toggleAccordion("explore")}
                >
                  <span>{t("landing.sidebar.navTitle", "🧭 Navigation & Pillars")}</span>
                  <span>{openAccordion === "explore" ? "−" : "+"}</span>
                </button>
                {openAccordion === "explore" && (
                  <div className={styles.accordionContent}>
                    <a href="#learners" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      🎯 {t("landing.nav.learners", "Learners")}
                    </a>
                    <a href="#educators" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      👩‍🏫 {t("landing.nav.educators", "Educators")}
                    </a>
                    <a href="#institutions" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      🏛️ {t("landing.nav.institutions", "Institutions")}
                    </a>
                    <a href="#why-lurexa" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      {t("landing.nav.whyLurexa", "Why Lurexa")}
                    </a>
                    <a href="#pricing" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      {t("landing.nav.pricing", "Pricing")}
                    </a>
                    <a href="#shared-intelligence" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      {t("landing.nav.architecture", "Architecture")}
                    </a>
                    <a href="#about" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      {t("landing.footer.about")}
                    </a>
                    <a href="#contact" className={styles.accordionLink} onClick={() => setSidebarOpen(false)}>
                      {t("landing.footer.contact")}
                    </a>
                  </div>
                )}
              </div>

              {/* Accordion Item: Pricing Plans */}
              <div className={styles.accordionItem}>
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  onClick={() => toggleAccordion("pricing")}
                >
                  <span>{t("landing.sidebar.plansTitle", "💳 Plans & Memberships")}</span>
                  <span>{openAccordion === "pricing" ? "−" : "+"}</span>
                </button>
                {openAccordion === "pricing" && (
                  <div className={styles.accordionContent}>
                    <a href="#pricing" className={styles.accordionLink} onClick={() => { setPricingTab("learners"); setSidebarOpen(false); }}>
                      👤 For Learners
                    </a>
                    <a href="#pricing" className={styles.accordionLink} onClick={() => { setPricingTab("educators"); setSidebarOpen(false); }}>
                      👩‍🏫 For Educators
                    </a>
                    <a href="#pricing" className={styles.accordionLink} onClick={() => { setPricingTab("institutional"); setSidebarOpen(false); }}>
                      🏢 For Schools &amp; BPOs
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className={styles.sidebarFooter}>
              <a className={styles.primaryCta} href={learnUrl} style={{ width: "100%", justifyContent: "center" }}>
                {t("landing.sidebar.launchWorkspace", "Launch Learning Workspace ↗")}
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Hero Section */}
      <section id="top" className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{t("landing.hero.kicker", "STRUCTURED CEFR ENGLISH LMS & WORKPLACE CURRICULUM")}</p>
          <h1>
            {t("landing.hero.titleBefore", "Structured CEFR English LMS & ")}
            <em>{t("landing.hero.titleHighlight", "workplace curriculum.")}</em>
          </h1>
          <p className={styles.intro}>
            {t("landing.hero.subtitle", "Master English across 144 human-authored CEFR lessons (A1–C2), 6 workplace Career Tracks, 48 pre-scripted speaking & pronunciation scenarios, and 6 proprietary educator courses (T1–T5 + Contrastive Phonology) — united by one persistent Learner Model.")}
          </p>
          <div className={styles.heroActions}>
            <a className={styles.primaryCta} href="#why-lurexa" aria-label="Why Lurexa">
              {t("landing.hero.whyLurexaCta", "Why Lurexa")} <span>↓</span>
            </a>
            <a className={styles.textCta} href="#pricing">
              {t("landing.hero.pricingCta", "View Plans & Pricing")} <span>→</span>
            </a>
          </div>
          <p className={styles.microcopy}>{t("landing.hero.microcopy", "144 CEFR Lessons (A1–C2) · 6 Career Tracks · 48 Speaking Scenarios · 6 Educator Courses")}</p>
        </div>
        <div className={styles.orbit} aria-label="Interactive Lurexa product map">
          <div className={styles.orbitCore}>
            <MasterMark compact size="lg" />
            <span>
              {t("landing.hero.orbitLearn", "Learn.")}<br/>
              {t("landing.hero.orbitConnect", "Connect.")}<br/>
              <b>{t("landing.hero.orbitGrow", "Grow.")}</b>
            </span>
          </div>
          {products.map((product, index) => (
            <a
              key={product.id}
              href={product.href}
              className={`${styles.orbitNode} ${styles[`node${index}`]}`}
              aria-label={`${product.name}: ${product.status}`}
            >
              <ProductLogo product={product.id} />
              <span>{product.shortName}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Proprietary Curriculum & IP Proof Strip */}
      <section
        aria-label={isEs ? "Resumen del currículo propietario de Lurexa" : "Proprietary Lurexa curriculum overview"}
        className="mx-auto max-w-6xl px-6 pb-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              stat: "144",
              title: isEs ? "Lecciones CEFR (A1–C2)" : "Human-Authored CEFR Lessons",
              detail: isEs
                ? "Currículo estructurado A1–C2 con seguimiento de dominio en 7 habilidades."
                : "Structured A1–C2 progression with mastery tracking across 7 core English skills.",
            },
            {
              stat: "6",
              title: isEs ? "Rutas de Carrera Laborales" : "Workplace Career Tracks",
              detail: isEs
                ? "BPO, Hospitalidad, Ingeniería de Software, Ops Remotas y B2B, Salud y Logística."
                : "BPO, Hospitality, Software Engineering, Remote Ops & B2B Sales, Healthcare, and Logistics.",
            },
            {
              stat: "48",
              title: isEs ? "Escenarios Guiados de Habla" : "Pre-Scripted Speaking Scenarios",
              detail: isEs
                ? "Simulaciones de pronunciación con retroalimentación automatizada y Google Cloud TTS comercial."
                : "Guided pronunciation simulations with automated intelligibility feedback via commercial Google Cloud TTS.",
            },
            {
              stat: "6",
              title: isEs ? "Cursos Docentes Propietarios" : "Proprietary Educator Courses",
              detail: isEs
                ? "Formación T1–T5 + Fonología Contrastiva con microcredenciales privadas verificables."
                : "T1–T5 + Contrastive Phonology professional development with verifiable Lurexa micro-credentials.",
            },
          ].map((item) => (
            <article
              key={item.title}
              style={{
                borderRadius: "20px",
                border: "1px solid rgba(71, 87, 188, 0.14)",
                background: "rgba(255, 255, 255, 0.94)",
                padding: "18px 20px",
                boxShadow: "0 6px 20px rgba(31, 50, 120, 0.05)",
              }}
            >
              <p style={{ margin: 0, fontSize: "1.75rem", fontWeight: 900, letterSpacing: "-0.04em", color: "var(--color-brand-primary)" }}>
                {item.stat}
              </p>
              <h2 style={{ margin: "4px 0 6px", fontSize: "0.9375rem", fontWeight: 800, color: "var(--color-brand-navy)" }}>
                {item.title}
              </h2>
              <p style={{ margin: 0, fontSize: "0.78rem", lineHeight: 1.5, color: "#475569" }}>
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Trust & Architecture Bar */}
      <section id="shared-intelligence" className={styles.trustBar} aria-label="Lurexa shared architecture">
        <div>
          <span className={styles.stepNumber}>{t("landing.trustBar.step1Num", "01")}</span>
          <b>{t("landing.trustBar.step1Title", "Lurexa Core")}</b>
          <p>{t("landing.trustBar.step1Desc", "Protects identity, access, and trusted persistent learner records.")}</p>
        </div>
        <span className={styles.flow}>→</span>
        <div>
          <span className={styles.stepNumber}>{t("landing.trustBar.step2Num", "02")}</span>
          <b>{t("landing.trustBar.step2Title", "Lurexa Mind")}</b>
          <p>{t("landing.trustBar.step2Desc", "Delivers automated speech & intelligibility feedback, rubric scoring, and CEFR progression.")}</p>
        </div>
        <span className={styles.flow}>→</span>
        <div>
          <span className={styles.stepNumber}>{t("landing.trustBar.step3Num", "03")}</span>
          <b>{t("landing.trustBar.step3Title", "Focused Products")}</b>
          <p>{t("landing.trustBar.step3Desc", "Deliver structured curriculum, pronunciation simulations, and educator PD.")}</p>
        </div>
      </section>

      {/* Why Lurexa Section */}
      <section id="why-lurexa" className={styles.whySection} aria-labelledby="why-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>{t("landing.whyLurexa.kicker", "THE LUREXA ADVANTAGE")}</p>
          <h2 id="why-heading">
            {t("landing.whyLurexa.headingBefore", "Why Lurexa is ")}
            <em>{t("landing.whyLurexa.headingHighlight", "different from the rest.")}</em>
          </h2>
          <p>{t("landing.whyLurexa.lead", "Generic language apps rely on isolated flashcards and superficial gamification. Lurexa unites contrastive linguistics, authentic speech intelligence, and teacher synergy into one unified ecosystem.")}</p>
        </div>

        <div className={styles.whyGrid}>
          <article className={styles.whyCard}>
            <div className={styles.whyIcon}>🇩🇴 🎙️</div>
            <h3>{t("landing.whyLurexa.card1Title", "Dominican Spanish Linguistic Transfer")}</h3>
            <p>{t("landing.whyLurexa.card1Desc", "Unlike one-size-fits-all tools, Coach integrates deep contrastive phonology tailored for Dominican Spanish speakers—addressing /s/ aspiration, consonant codas, and vowel durations without accent erasure.")}</p>
          </article>

          <article className={styles.whyCard}>
            <div className={styles.whyIcon}>🧠 ⚡</div>
            <h3>{t("landing.whyLurexa.card2Title", "Continuous Single Learner Model")}</h3>
            <p>{t("landing.whyLurexa.card2Desc", "Your lessons in Learn, oral drills in Coach, and teacher evaluations in Teach feed into a single persistent learner model in Core. Learning never starts over.")}</p>
          </article>

          <article className={styles.whyCard}>
            <div className={styles.whyIcon}>👩‍🏫 📈</div>
            <h3>{t("landing.whyLurexa.card3Title", "Teacher-Empowering Synergy")}</h3>
            <p>{t("landing.whyLurexa.card3Desc", "Lurexa doesn't replace teachers—it amplifies them. Lurexa Teach equips educators with verifiable CEFR micro-credentials, classroom mastery diagnostics, and collaborative cohorts.")}</p>
          </article>

          <article className={styles.whyCard}>
            <div className={styles.whyIcon}>🛡️ 🏛️</div>
            <h3>{t("landing.whyLurexa.card4Title", "Institutional Trust & Governance")}</h3>
            <p>{t("landing.whyLurexa.card4Desc", "Lurexa Core enforces strict trust boundaries. Student evidence, AI interpretations, and institutional metrics are governed with verifiable audit trails and enterprise security.")}</p>
          </article>
        </div>

        <div className={styles.whyCtaBanner}>
          <div>
            <h3>{t("landing.whyLurexa.bannerHeading", "Ready to accelerate your fluency or transform your classroom?")}</h3>
            <p>{t("landing.whyLurexa.bannerDesc", "Explore our flexible plans designed for individual learners, educators, and enterprise institutions.")}</p>
          </div>
          <a className={styles.primaryCta} href="#pricing">
            {t("landing.whyLurexa.bannerCta", "Know More About Our Plans & Products")} <span>→</span>
          </a>
        </div>
      </section>

      {/* Products Showcase & Sticky Audience Anchor Navigation */}
      <ProductShowcase onOpenDemoModal={() => setDemoModalOpen(true)} />

      {/* Pricing Section (v2.0 3-Tab Audience Pricing: Learners, Educators, Schools & BPOs) */}
      <section id="pricing" className={styles.pricingSection} aria-labelledby="pricing-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>{t("landing.pricing.kicker", "TRANSPARENT & ACCESSIBLE")}</p>
          <h2 id="pricing-heading">
            {t("landing.pricing.headingBefore", "Choose the plan that ")}
            <em>{t("landing.pricing.headingHighlight", "fits your goals.")}</em>
          </h2>
          <p>{t("landing.pricing.lead", "Whether you are learning individually, growing as an educator, or deploying Lurexa across your school or BPO.")}</p>
        </div>

        {/* 3-Tab Audience Segment Selector */}
        <div className={styles.pricingTabs} style={{ flexWrap: "wrap" }} role="tablist" aria-label="Pricing audience">
          <button
            type="button"
            role="tab"
            aria-selected={pricingTab === "learners"}
            className={`${styles.pricingTab} ${pricingTab === "learners" ? styles.pricingTabActive : ""}`}
            onClick={() => setPricingTab("learners")}
          >
            {t("landing.pricing.tabIndividual", "👤 For Learners")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pricingTab === "educators"}
            className={`${styles.pricingTab} ${pricingTab === "educators" ? styles.pricingTabActive : ""}`}
            onClick={() => setPricingTab("educators")}
          >
            👩‍🏫 For Educators
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pricingTab === "institutional"}
            className={`${styles.pricingTab} ${pricingTab === "institutional" ? styles.pricingTabActive : ""}`}
            onClick={() => setPricingTab("institutional")}
          >
            {t("landing.pricing.tabInstitutional", "🏢 For Schools & BPOs")}
          </button>
        </div>

        {pricingTab === "learners" ? (
          <PricingCards
            learnUrl={learnUrl}
            coachUrl={coachUrl}
            teachUrl={teachUrl}
            market={pricingMarket}
            onMarketChange={setPricingMarket}
          />
        ) : pricingTab === "educators" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {/* Regional PPP Switcher for Educators */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
              <div
                role="group"
                aria-label="Select regional educator pricing market"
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
                  aria-pressed={pricingMarket === "dr"}
                  onClick={() => setPricingMarket("dr")}
                  style={{
                    border: "none",
                    borderRadius: "999px",
                    padding: "8px 18px",
                    fontSize: "0.8125rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    background: pricingMarket === "dr" ? "var(--color-brand-primary)" : "transparent",
                    color: pricingMarket === "dr" ? "#ffffff" : "#475569",
                  }}
                >
                  🇩🇴 DR / LATAM (RD$ DOP)
                </button>
                <button
                  type="button"
                  aria-pressed={pricingMarket === "us"}
                  onClick={() => setPricingMarket("us")}
                  style={{
                    border: "none",
                    borderRadius: "999px",
                    padding: "8px 18px",
                    fontSize: "0.8125rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    background: pricingMarket === "us" ? "var(--color-brand-primary)" : "transparent",
                    color: pricingMarket === "us" ? "#ffffff" : "#475569",
                  }}
                >
                  🌎 US Diaspora / Global (USD)
                </button>
              </div>
              <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 600, color: "#64748b", textAlign: "center" }}>
                Built for English teachers advancing CEFR proficiency, classroom pedagogy, and verified credentials.
              </p>
            </div>

            <div className={styles.pricingGrid}>
              {/* Teach Starter */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{isEs ? "Inicio Gratis" : "Free Entry"}</span>
                  <h3>Teach Starter</h3>
                  <p className={styles.planPrice}>
                    $0<span>{isEs ? "/mes" : "/mo"}</span>
                  </p>
                  <p className={styles.planDescription}>
                    {isEs
                      ? "Diagnóstico docente, vista previa de T1 Módulo 1 y escenarios introductorios del Simulador de Aula."
                      : "Diagnostic placement, T1 Module 1 preview, and introductory Classroom Simulation scenarios."}
                  </p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {isEs ? "Diagnóstico docente de MCER y pedagogía" : "Educator CEFR & pedagogy diagnostic"}</li>
                    <li>✓ {isEs ? "Vista previa interactiva de T1 Módulo 1" : "T1 Module 1 full interactive preview"}</li>
                    <li>✓ {isEs ? "25 turnos de Simulación de Aula guiada/mes" : "25 structured Classroom Simulation turns/mo"}</li>
                    <li>✓ {isEs ? "Comunidad y plan de crecimiento en Lurexa Teach" : "Lurexa Teach community & growth plan"}</li>
                  </ul>
                </div>
                <a className={styles.planButtonSecondary} href={teachUrl}>
                  {isEs ? "Comenzar Teach Gratis →" : "Start Teach Free →"}
                </a>
              </article>

              {/* Lurexa Teach Pro */}
              <article className={`${styles.pricingCard} ${styles.pricingCardFeatured}`}>
                <div>
                  <span className={styles.planBadgeHighlight}>{isEs ? "Formación Docente Completa" : "Full Educator PD"}</span>
                  <h3>Lurexa Teach Pro</h3>
                  <p className={styles.planPrice}>
                    {pricingMarket === "dr" ? "$8.99" : "$16.99"}
                    <span>{isEs ? "/mes" : "/mo"}</span>
                  </p>
                  <p
                    style={{
                      margin: "-4px 0 14px",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      color: "var(--color-brand-primary)",
                    }}
                  >
                    {pricingMarket === "dr"
                      ? isEs
                        ? "~RD$550/mes · PPP RD / LATAM"
                        : "~RD$550/mo · DR / LATAM PPP"
                      : isEs
                        ? "Facturación mensual en USD"
                        : "Billed monthly in USD"}
                  </p>
                  <p className={styles.planDescription}>
                    {isEs
                      ? "Los 6 cursos propietarios (T1–T5 + Fonología Contrastiva), simulaciones de aula con voz comercial Google Cloud TTS y credenciales verificables de Lurexa."
                      : "All 6 proprietary PD courses (T1–T5 + Contrastive Phonology), guided classroom simulations using commercial Google Cloud TTS, and verifiable Lurexa credentials."}
                  </p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {isEs ? "Los 6 cursos propietarios (T1–T5 + Fonología Contrastiva)" : "All 6 proprietary courses (T1–T5 + Contrastive Phonology)"}</li>
                    <li>✓ {isEs ? "1,000 turnos de Simulación de Aula guiada/mes" : "1,000 structured Classroom Simulation turns/mo"}</li>
                    <li>✓ {isEs ? "60 min de voz comercial Google Cloud TTS/mes (Neural2)" : "60 commercial Google Cloud TTS voice mins/mo (Neural2)"}</li>
                    <li>✓ {isEs ? "Microcredenciales privadas verificables y portafolio de evidencias" : "Verifiable private micro-credentials & evidence portfolio"}</li>
                    <li>✓ {isEs ? "25% de descuento adicional para usuarios Ultra B1+/B2+" : "25% add-on discount for B1+/B2+ Ultra learners"}</li>
                  </ul>
                </div>
                <a className={styles.planButtonPrimary} href={`${teachUrl}/billing?plan=teach_pro`}>
                  {isEs ? "Mejorar a Teach Pro →" : "Upgrade to Teach Pro →"}
                </a>
              </article>

              {/* Teach for Schools */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{isEs ? "Formación Institucional" : "Institutional PD"}</span>
                  <h3>Teach for Schools</h3>
                  <p className={styles.planPrice}>{isEs ? "Cotización" : "Quote based"}</p>
                  <p className={styles.planDescription}>
                    {isEs
                      ? "Licencias institucionales de desarrollo docente integradas con gobernanza de distrito y analítica de cohortes."
                      : "Institutional educator development seats integrated with district governance and cohort analytics."}
                  </p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {isEs ? "Licencias institucionales de PD por departamento" : "Institutional PD seats across departments"}</li>
                    <li>✓ {isEs ? "Gobernanza de roles y licencias en admin.lurexa.org" : "admin.lurexa.org role & license governance"}</li>
                    <li>✓ {isEs ? "Mapas de Calor Fonémicos en insight.lurexa.org" : "insight.lurexa.org Cohort Phonemic Heatmaps"}</li>
                    <li>✓ {isEs ? "Reportes de credenciales docentes verificadas" : "Verified faculty credential reporting"}</li>
                    <li>✓ {isEs ? "Onboarding pedagógico dedicado y SLA" : "Dedicated pedagogical onboarding & SLA"}</li>
                  </ul>
                </div>
                <a className={styles.planButtonSecondary} href="mailto:support@lurexa.org?subject=Teach%20for%20Schools">
                  {isEs ? "Solicitar Cotización Escolar →" : "Request School PD Quote →"}
                </a>
              </article>
            </div>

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
                  Los pedidos internacionales son procesados por <strong>Paddle.com</strong> como Merchant of Record. Los titulares de cuentas pagas independientes deben tener <strong>18+</strong>. Las credenciales de Lurexa Teach certifican competencias privadas de desarrollo profesional y no son licencias docentes estatales. Consulta{" "}
                  <Link href="/terms" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Términos</Link>,{" "}
                  <Link href="/privacy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Privacidad</Link> y{" "}
                  <Link href="/refund-policy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Reembolsos</Link>.
                </>
              ) : (
                <>
                  International orders are processed by <strong>Paddle.com</strong> as Merchant of Record. Independent paid account holders must be <strong>18+</strong>. Lurexa Teach credentials certify private PD competencies and are not government teaching licenses. View{" "}
                  <Link href="/terms" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Terms</Link>,{" "}
                  <Link href="/privacy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Privacy</Link>, and{" "}
                  <Link href="/refund-policy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Refund Policy</Link>.
                </>
              )}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <div className={styles.pricingGrid}>
              {/* Classroom Cohort */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{t("landing.pricing.instBadge")}</span>
                  <h3>{t("landing.pricing.instTitle")}</h3>
                  <p className={styles.planPrice}>{t("landing.pricing.instPrice")}<span>/mo</span></p>
                  <p className={styles.planDescription}>{t("landing.pricing.instDesc")}</p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {t("landing.pricing.instF1")}</li>
                    <li>✓ {t("landing.pricing.instF2")}</li>
                    <li>✓ {t("landing.pricing.instF3")}</li>
                    <li>✓ {t("landing.pricing.instF4")}</li>
                    <li>✓ {t("landing.pricing.instF5")}</li>
                  </ul>
                </div>
                <a className={styles.planButtonSecondary} href="mailto:support@lurexa.org?subject=Classroom%20Cohort%20Inquiry">
                  {t("landing.pricing.instCta")} →
                </a>
              </article>

              {/* Campus Pilot */}
              <article className={`${styles.pricingCard} ${styles.pricingCardFeatured}`}>
                <div>
                  <span className={styles.planBadgeHighlight}>{t("landing.pricing.campusBadge")}</span>
                  <h3>{t("landing.pricing.campusTitle")}</h3>
                  <p className={styles.planPrice}>{t("landing.pricing.campusPrice")}<span>{t("landing.pricing.campusPeriod")}</span></p>
                  <p className={styles.planDescription}>{t("landing.pricing.campusDesc")}</p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {t("landing.pricing.campusF1")}</li>
                    <li>✓ {t("landing.pricing.campusF2")}</li>
                    <li>✓ {t("landing.pricing.campusF3")}</li>
                    <li>✓ {t("landing.pricing.campusF4")}</li>
                    <li>✓ {t("landing.pricing.campusF5")}</li>
                  </ul>
                </div>
                <a className={styles.planButtonPrimary} href="mailto:support@lurexa.org?subject=Campus%20Pilot%20Inquiry">
                  {t("landing.pricing.campusCta")} →
                </a>
              </article>

              {/* Lurexa Business */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{t("landing.pricing.businessBadge")}</span>
                  <h3>{t("landing.pricing.businessTitle")}</h3>
                  <p className={styles.planPrice}>{t("landing.pricing.businessPrice")}</p>
                  <p className={styles.planDescription}>{t("landing.pricing.businessDesc")}</p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {t("landing.pricing.businessF1")}</li>
                    <li>✓ {t("landing.pricing.businessF2")}</li>
                    <li>✓ {t("landing.pricing.businessF3")}</li>
                    <li>✓ {t("landing.pricing.businessF4")}</li>
                    <li>✓ {t("landing.pricing.businessF5")}</li>
                  </ul>
                </div>
                <a className={styles.planButtonSecondary} href="mailto:support@lurexa.org?subject=Lurexa%20Business%20BPO%20Inquiry">
                  {t("landing.pricing.businessCta")} →
                </a>
              </article>
            </div>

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
                  Las instituciones administran cuentas estudiantiles (incluidas edades 13–17) bajo contrato institucional firmado. Los pedidos individuales con tarjeta internacional son procesados por <strong>Paddle.com</strong>. Consulta{" "}
                  <Link href="/terms" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Términos</Link>,{" "}
                  <Link href="/privacy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Privacidad</Link> y{" "}
                  <Link href="/refund-policy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Reembolsos</Link>.
                </>
              ) : (
                <>
                  Schools and institutional administrators manage enrolled student seats (including ages 13–17) under a signed institutional agreement. Independent paid account holders must be <strong>18+</strong>; international card orders are processed by <strong>Paddle.com</strong>. View{" "}
                  <Link href="/terms" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Terms</Link>,{" "}
                  <Link href="/privacy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Privacy</Link>, and{" "}
                  <Link href="/refund-policy" style={{ color: "var(--color-brand-primary)", fontWeight: 700, textDecoration: "underline" }}>Refund Policy</Link>.
                </>
              )}
            </p>
          </div>
        )}
      </section>

      {/* Capabilities */}
      <section className={styles.capabilities} aria-labelledby="capabilities-heading">
        <div className={styles.capabilitiesHeading}>
          <p className={styles.kicker}>{t("landing.capabilities.kicker")}</p>
          <h2 id="capabilities-heading">{t("landing.capabilities.heading")} <em>{t("landing.capabilities.headingEm")}</em></h2>
          <p>{t("landing.capabilities.lead")}</p>
        </div>
        <div className={styles.capabilityGrid}>
          {capabilities.map((capability) => (
            <div className={styles.capability} key={capability.name}>
              <CapabilityIcon name={capability.icon}/>
              <span>{capability.name}</span>
              <i>{t("landing.capabilities.active")}</i>
            </div>
          ))}
        </div>
      </section>

      {/* About Section */}
      <section id="about" className={styles.aboutSection} aria-labelledby="about-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>{t("landing.about.kicker")}</p>
          <h2 id="about-heading">{t("landing.about.heading")} <em>{t("landing.about.headingEm")}</em></h2>
          <p>{t("landing.about.lead")}</p>
        </div>
        <div className={styles.aboutGrid}>
          <article className={styles.aboutCard}>
            <span className={styles.aboutNumber}>{t("landing.about.card1Num")}</span>
            <h3>{t("landing.about.card1Title")}</h3>
            <p>{t("landing.about.card1Desc")}</p>
          </article>
          <article className={styles.aboutCard}>
            <span className={styles.aboutNumber}>{t("landing.about.card2Num")}</span>
            <h3>{t("landing.about.card2Title")}</h3>
            <p>{t("landing.about.card2Desc")}</p>
          </article>
          <article className={styles.aboutCard}>
            <span className={styles.aboutNumber}>{t("landing.about.card3Num")}</span>
            <h3>{t("landing.about.card3Title")}</h3>
            <p>{t("landing.about.card3Desc")}</p>
          </article>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section id="faq" className={styles.aboutSection} aria-labelledby="faq-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>{isEs ? "PREGUNTAS FRECUENTES" : "FREQUENTLY ASKED QUESTIONS"}</p>
          <h2 id="faq-heading">
            {isEs ? "Cómo funciona el " : "How the Lurexa "}
            <em>{isEs ? "LMS de Lurexa." : "CEFR LMS works."}</em>
          </h2>
          <p>
            {isEs
              ? "Respuestas claras sobre nuestro currículo propietario, tecnología de voz comercial, facturación y políticas."
              : "Clear answers about our proprietary CEFR curriculum, commercial speech technology, billing, and refund policies."}
          </p>
        </div>
        <div className="mx-auto mt-8 max-w-4xl space-y-3">
          {(isEs
            ? [
                {
                  q: "¿Qué incluye exactamente la plataforma Lurexa?",
                  a: "Lurexa es un sistema estructurado de gestión del aprendizaje (LMS) de inglés alineado al MCER (A1–C2). Incluye 144 lecciones de autoría propia, 6 Rutas de Carrera laborales (BPO, Hospitalidad, Ingeniería de Software, Operaciones Remotas y Ventas B2B, Salud y Logística), 48 escenarios preestructurados de habla y pronunciación, y 6 cursos propietarios para educadores (T1–T5 + Fonología Contrastiva).",
                },
                {
                  q: "¿Cómo funcionan las simulaciones de pronunciación y voz en Lurexa Coach?",
                  a: "Cada actividad en Coach sigue un guion pedagógico alineado al MCER y a fonología contrastiva (como aspiración de /s/ y grupos consonánticos iniciales). La síntesis de voz utiliza Google Cloud TTS comercial (Neural2 / Chirp 3: HD) para ofrecer modelos claros de pronunciación y retroalimentación automatizada de inteligibilidad sujeta a rúbricas curriculares estructuradas.",
                },
                {
                  q: "¿Qué incluye Lurexa Guided y los paquetes prepagados con docentes?",
                  a: "Lurexa Guided combina acceso completo al currículo de software Lurexa Ultra con talleres programados dirigidos por instructores y revisiones por rúbrica. También ofrecemos Paquetes de Coaching en Vivo y Paquetes de Revisión Docente con cantidad fija y vigencia de 60 días.",
                },
                {
                  q: "¿Quién puede suscribirse y cómo funcionan los pagos y reembolsos?",
                  a: "Los titulares de cuentas pagas independientes deben tener 18 años o más (los padres/tutores o colegios administran las cuentas de estudiantes de 13 a 17 años; menores de 13 años no pueden autorregistrarse). Los pagos internacionales con tarjeta, Apple Pay, Google Pay y PayPal son procesados por Paddle.com como Merchant of Record con política de reembolso de 14 días y derechos legales aplicables.",
                },
                {
                  q: "¿Las credenciales de Lurexa Teach son licencias docentes gubernamentales?",
                  a: "No. Los 6 cursos de Lurexa Teach (T1–T5 + Fonología Contrastiva) y las credenciales verificables LTX-... son 100% propiedad de Lurexa Learning Technologies y certifican exclusivamente el cumplimiento privado de competencias de desarrollo profesional, no títulos universitarios ni licencias estatales.",
                },
              ]
            : [
                {
                  q: "What is included in the Lurexa English LMS?",
                  a: "Lurexa is a proprietary, structured CEFR English LMS (A1–C2) featuring 144 human-authored lessons, 6 workplace Career Tracks (BPO, Hospitality, Software Engineering, Remote Ops & B2B Sales, Healthcare/Telehealth, and Supply Chain Logistics), 48 pre-scripted speaking & pronunciation scenarios, and 6 proprietary educator courses (T1–T5 + Contrastive Phonology).",
                },
                {
                  q: "How do Lurexa Coach speaking & pronunciation simulations work?",
                  a: "Every Coach activity follows a pre-scripted CEFR or workplace scenario targeting intelligibility and contrastive phonology (such as Dominican Spanish /s/ aspiration and initial consonant clusters). Voice prompts use standard commercial Google Cloud TTS (Neural2 / Chirp 3: HD) alongside automated speech & intelligibility feedback mapped strictly to structured curriculum rubrics.",
                },
                {
                  q: "What is included in Lurexa Guided and Prepaid Live Coaching Packs?",
                  a: "Lurexa Guided pairs full Lurexa Ultra software curriculum access with scheduled instructor-led workshops and rubric reviews. Standalone Prepaid Live Coaching Packs and Async Teacher Review Packs are fixed-quantity educational service packs valid for 60 days from purchase.",
                },
                {
                  q: "Who can purchase a paid plan, and how do billing and refunds work?",
                  a: "Independent paid account holders must be 18+ (parents, legal guardians, or partner schools manage seats for learners aged 13–17; under 13 self-registration is strictly prohibited). International card, Apple Pay, Google Pay, and PayPal orders are processed by Paddle.com as Merchant of Record with 14-day refund requests and statutory withdrawal rights.",
                },
                {
                  q: "Are Lurexa Teach credentials government-issued teaching licenses?",
                  a: "No. All 6 Lurexa Teach courses (T1–T5 + Contrastive Phonology) and verifiable LTX-... credentials are 100% authored and owned by Lurexa Learning Technologies and certify private professional development mastery only—they are not government teaching licenses or university degrees.",
                },
              ]
          ).map((item) => (
            <details
              key={item.q}
              style={{
                borderRadius: "20px",
                border: "1px solid rgba(71, 87, 188, 0.14)",
                background: "#ffffff",
                padding: "18px 22px",
                boxShadow: "0 4px 14px rgba(31, 50, 120, 0.04)",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontSize: "0.95rem",
                  fontWeight: 800,
                  color: "var(--color-brand-navy)",
                  listStyle: "none",
                }}
              >
                {item.q}
              </summary>
              <p style={{ margin: "10px 0 0", fontSize: "0.875rem", lineHeight: 1.65, color: "#475569" }}>
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className={styles.contactSection} aria-labelledby="contact-heading">
        <div className={styles.contactContainer}>
          <div>
            <p className={styles.kickerLight}>{t("landing.contact.kicker")}</p>
            <h2 id="contact-heading">{t("landing.contact.heading")} <em>{t("landing.contact.headingEm")}</em></h2>
            <p className={styles.contactIntro}>{t("landing.contact.lead")}</p>
          </div>
          <div className={styles.contactActions}>
            <a className={styles.contactPrimaryCta} href="mailto:support@lurexa.org">{t("landing.contact.emailCta")} <span>✉</span></a>
            <a className={styles.contactSecondaryCta} href={getEcosystemUrl("docs")}>{t("landing.contact.docsCta")} <span>↗</span></a>
          </div>
        </div>
      </section>

      {/* Footer with Back to Top */}
      <footer className={styles.footer}>
        <div className={styles.footerBrand}>
          <a href="#top" onClick={scrollToTop} style={{ display: "flex", alignItems: "center", gap: "8px", textDecoration: "none" }}>
            <MasterMark compact size="sm" />
            <span>Lurexa</span>
          </a>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
          <p>© {new Date().getFullYear()} Lurexa Learning Technologies. {t("common.allRightsReserved", "All rights reserved")}.</p>
          <LegalFooter variant="inline" isRootDomain />
        </div>
        <div>
          <a href="#why-lurexa">{t("landing.nav.whyLurexa")}</a> · <Link href="/pricing">{t("landing.nav.pricing")}</Link> · <a href="#faq">FAQ</a> · <a href="#about">{t("landing.footer.about")}</a> · <a href="#contact">{t("landing.footer.contact")}</a> · <a href={getEcosystemUrl("docs")}>{t("landing.footer.docs")}</a>
        </div>
      </footer>
      <DemoModal isOpen={demoModalOpen} onClose={() => setDemoModalOpen(false)} />
    </main>
  );
}
