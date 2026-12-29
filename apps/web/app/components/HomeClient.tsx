"use client";

import React, { useEffect, useState } from "react";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useI18n, useTranslation } from "@lurexa/i18n";
import Link from "next/link";
import {
  lurexaProducts,
  type LurexaProductId,
} from "@lurexa/config/product-registry";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { V2_PPP_PRICING_CATALOG } from "@lurexa/types";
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

type LiveEcosystemProductId = Exclude<LurexaProductId, "campus">;

const learnUrl = getEcosystemUrl("learn");
const teachUrl = getEcosystemUrl("teach");
const adminUrl = getEcosystemUrl("admin");
const coachUrl = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? getEcosystemUrl("coach");
const productOrder: readonly LiveEcosystemProductId[] = [
  "learn",
  "coach",
  "teach",
  "admin",
  "insight",
  "studio",
];

const productPresentation: Record<LiveEcosystemProductId, ProductPresentation> = {
  learn: { eyebrow: "Adaptive English learning", href: learnUrl, status: "Live • 144 CEFR Lessons (A1–C2)" },
  coach: { eyebrow: "Speaking & pronunciation", href: coachUrl, status: "Live • 48 Speaking Packs" },
  teach: { eyebrow: "Educator development", href: teachUrl, status: "Live • 6 Educator PD Courses" },
  admin: { eyebrow: "Institutional governance", href: adminUrl, status: "Live • Governance & Licensing" },
  insight: { eyebrow: "Learning analytics", href: process.env.NEXT_PUBLIC_LUREXA_INSIGHT_URL ?? getEcosystemUrl("insight"), status: "Live • Cohort Heatmaps" },
  studio: { eyebrow: "Curriculum authoring", href: process.env.NEXT_PUBLIC_LUREXA_STUDIO_URL ?? getEcosystemUrl("studio"), status: "Live • Authoring Workspace" },
};

const products = productOrder.map((id) => ({
  ...lurexaProducts[id],
  id,
  shortName: lurexaProducts[id].name.replace(/^Lurexa /, ""),
  ...productPresentation[id],
}));

function ProductLogo({ product }: { product: LiveEcosystemProductId }) {
  return (
    <div className="inline-flex h-12 w-12 items-center justify-center" aria-hidden="true">
      <ProductMark product={product} compact size="lg" />
    </div>
  );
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
  const isFr = locale === "fr";
  const [pricingTab, setPricingTab] = useState<"learners" | "educators" | "institutional">("learners");
  const [pricingMarket, setPricingMarket] = useState<PricingMarket>("dr");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>("products");
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const scrollToTop = (e: React.MouseEvent) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleAccordion = (key: string) => {
    setOpenAccordion((curr) => (curr === key ? null : key));
  };

  const tabEducatorsLabel = isEs
    ? "👩‍🏫 Para Docentes"
    : isFr
      ? "👩‍🏫 Pour Éducateurs"
      : "👩‍🏫 For Educators";

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      {/* Sticky Top Ecosystem Navbar */}
      <header className={styles.navWrapper}>
        <nav className={styles.nav} aria-label="Lurexa ecosystem navigation">
          <div className={styles.brandWrapper}>
            <a className={styles.brand} href="#top" onClick={scrollToTop} aria-label="Lurexa home - Scroll to top">
              <MasterMark compact size="sm" />
              <span className="flex flex-col leading-none">
                <span>LUREXA</span>
                <span className="hidden xl:block text-[10px] font-semibold tracking-normal text-[var(--lx-muted)] mt-0.5">
                  Learning Technologies
                </span>
              </span>
            </a>
          </div>

          <div className={styles.navLinks}>
            <a href="#products">{t("landing.nav.ecosystem", "Ecosystem")}</a>
            <a href="#why-lurexa">
              {isEs ? "Ciencia del Aprendizaje" : isFr ? "Science d'apprentissage" : "Learning Science"}
            </a>
            <a href="#pricing">{t("landing.nav.pricing", "Pricing")}</a>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Unified Utility Capsule (Language + Theme + Ecosystem) */}
            <div className="hidden md:inline-flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="root" compact className="border-0 bg-transparent shadow-none" />
            </div>

            <a
              className={`${styles.navCta} hidden sm:inline-flex`}
              href={learnUrl}
            >
              {t("landing.nav.startLearning", "Start learning")}
            </a>
            <button
              type="button"
              className={styles.menuToggle}
              onClick={() => setSidebarOpen(true)}
              aria-label="Open Navigation Sidebar"
              aria-expanded={sidebarOpen}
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
            aria-modal="true"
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

            <div className="flex flex-col gap-2.5 border-b border-[var(--lx-border)] px-5 py-3.5">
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
                      👤 {t("landing.nav.learners", "For Learners")}
                    </a>
                    <a href="#pricing" className={styles.accordionLink} onClick={() => { setPricingTab("educators"); setSidebarOpen(false); }}>
                      {tabEducatorsLabel}
                    </a>
                    <a href="#pricing" className={styles.accordionLink} onClick={() => { setPricingTab("institutional"); setSidebarOpen(false); }}>
                      {t("landing.pricing.tabInstitutional", "🏢 For Schools & BPOs")}
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className={`${styles.sidebarFooter} flex flex-col gap-2.5`}>
              <a className={styles.primaryCta} href={learnUrl} style={{ width: "100%", justifyContent: "center" }}>
                {t("landing.sidebar.launchWorkspace", "Launch Learning Workspace ↗")}
              </a>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setDemoModalOpen(true);
                }}
                className={`${styles.ecosystemPillButton} w-full justify-center`}
              >
                {t("landing.nav.bookDemo", "Book a demo")}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Hero Section */}
      <section id="top" className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{t("landing.hero.kicker", "LUREXA LEARNING TECHNOLOGIES")}</p>
          <h1
            aria-label={
              locale === "en"
                ? "Learning grows when everything connects."
                : `${t("landing.hero.titleBefore", "Learning grows when ")}${t("landing.hero.titleHighlight", "everything connects.")}`
            }
          >
            {t("landing.hero.titleBefore", "Learning grows when ")}
            <em>{t("landing.hero.titleHighlight", "everything connects.")}</em>
          </h1>
          <p className={styles.intro}>
            {t("landing.hero.subtitle", "Lurexa is an intelligent English learning ecosystem where each product understands the learner, preserves persistent pedagogical evidence, and accelerates conversational fluency.")}
          </p>
          <div className={styles.heroActions}>
            <a className={styles.primaryCta} href={learnUrl}>
              {isEs ? "Comenzar a aprender" : isFr ? "Commencer à apprendre" : "Start learning"} <span>→</span>
            </a>
            <a className={styles.textCta} href="#pricing">
              {isEs ? "Ver planes y precios" : isFr ? "Voir les formules et tarifs" : "View Plans & Pricing"}
            </a>
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className={styles.textCta}
            >
              {isEs ? "Solicitar demo" : isFr ? "Réserver une démo" : "Book a demo"}
            </button>
          </div>
          <p className={styles.microcopy}>{t("landing.hero.microcopy", "One learner. One evolving model. Every experience adapts around it.")}</p>
        </div>
        <div className={styles.orbitCard}>
          <div className={styles.orbit} aria-label={isEs ? "Mapa interactivo del ecosistema de 6 productos Lurexa" : isFr ? "Carte interactive de l'écosystème Lurexa à 6 produits" : "Interactive Lurexa 6-product ecosystem map"}>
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
        </div>
      </section>

      {/* Ecosystem Proof & Grounding Strip */}
      <section
        aria-label={
          isEs
            ? "Resumen del ecosistema educativo de Lurexa"
            : isFr
              ? "Aperçu de l'écosystème éducatif Lurexa"
              : "Lurexa educational ecosystem overview"
        }
        className="mx-auto max-w-6xl px-6 pb-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              stat: "144",
              title: isEs
                ? "Lecciones CEFR en Learn (A1–C2)"
                : isFr
                  ? "Leçons CECR dans Learn (A1–C2)"
                  : "Authored CEFR Lessons in Learn",
              detail: isEs
                ? "Cursos, clases, tareas, evaluaciones y 6 Rutas de Carrera con guía de estudio IA sujeta al currículo."
                : isFr
                  ? "Cours, classes, devoirs, évaluations et 6 parcours carrière avec un accompagnement IA lié au programme."
                  : "Courses, classes, enrollments, assignments, assessments, and 6 Career Tracks with curriculum-bound AI study guidance.",
            },
            {
              stat: "48",
              title: isEs
                ? "Paquetes de Habla en Coach"
                : isFr
                  ? "Packs d'oral dans Coach"
                  : "Workplace & CEFR Packs in Coach",
              detail: isEs
                ? "Sesiones de pronunciación y transferencia fonológica español-inglés con Google Cloud TTS comercial."
                : isFr
                  ? "Sessions de prononciation et d'intelligibilité avec synthèse vocale commerciale Google Cloud TTS."
                  : "Speaking sessions, pronunciation practice, and Spanish-to-English intelligibility feedback via commercial Google Cloud speech synthesis.",
            },
            {
              stat: "6",
              title: isEs
                ? "Cursos Docentes en Teach"
                : isFr
                  ? "Cours enseignants dans Teach"
                  : "Proprietary PD Courses in Teach",
              detail: isEs
                ? "Rutas T1–T5 + Fonología Contrastiva, simulación de aula, reflexión y portafolios con certificados privados de Lurexa."
                : isFr
                  ? "Parcours T1–T5 + phonologie contrastive, simulation de classe et portfolios avec certificats privés Lurexa."
                  : "T1–T5 + Contrastive Phonology pathways, classroom simulation, reflection, and portfolios awarding private Lurexa PD certificates.",
            },
            {
              stat: "6",
              title: isEs
                ? "Productos Conectados en Vivo"
                : isFr
                  ? "Produits connectés en direct"
                  : "Connected Live Ecosystem Apps",
              detail: isEs
                ? "Learn, Coach, Teach, Studio, Insight y Admin gobernados por Lurexa Core y Lurexa Mind con autoridad docente humana."
                : isFr
                  ? "Learn, Coach, Teach, Studio, Insight et Admin gouvernés par Lurexa Core et Lurexa Mind avec autorité pédagogique humaine."
                  : "Learn, Coach, Teach, Studio, Insight, and Admin governed by Lurexa Core and Lurexa Mind with human instructional authority.",
            },
          ].map((item) => (
            <article
              key={item.title}
              className="rounded-[20px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-sm"
            >
              <p className="m-0 text-[1.75rem] font-black tracking-tight text-[var(--lx-primary)]">
                {item.stat}
              </p>
              <h2 className="mt-1 mb-1.5 text-[0.9375rem] font-extrabold text-[var(--lx-ink)]">
                {item.title}
              </h2>
              <p className="m-0 text-[0.78rem] leading-relaxed text-[var(--lx-muted)]">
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
          <p>{t("landing.trustBar.step1Desc", "Protects identity, authorization, governance, and trusted persistent learner records.")}</p>
        </div>
        <span className={styles.flow}>→</span>
        <div>
          <span className={styles.stepNumber}>{t("landing.trustBar.step2Num", "02")}</span>
          <b>{t("landing.trustBar.step2Title", "Lurexa Mind")}</b>
          <p>{t("landing.trustBar.step2Desc", "Interprets authorized evidence for speech feedback, rubric scoring, and CEFR progression under human educator oversight.")}</p>
        </div>
        <span className={styles.flow}>→</span>
        <div>
          <span className={styles.stepNumber}>{t("landing.trustBar.step3Num", "03")}</span>
          <b>{t("landing.trustBar.step3Title", "6 Live Products")}</b>
          <p>{t("landing.trustBar.step3Desc", "Learn, Coach, Teach, Studio, Insight, and Admin operate with human instructional authority.")}</p>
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
            {tabEducatorsLabel}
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
          <div className="flex flex-col gap-6">
            {/* Regional PPP Switcher for Educators */}
            <div className="flex flex-col items-center gap-2">
              <div
                role="group"
                aria-label={isEs ? "Seleccionar mercado regional docente" : isFr ? "Sélectionner le marché régional enseignant" : "Select regional educator pricing market"}
                className="inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1.5 shadow-sm"
              >
                <button
                  type="button"
                  aria-pressed={pricingMarket === "dr"}
                  onClick={() => setPricingMarket("dr")}
                  className={`rounded-full px-4 py-2 text-[0.8125rem] font-extrabold transition ${
                    pricingMarket === "dr"
                      ? "bg-[var(--lx-primary)] text-white"
                      : "bg-transparent text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  🇩🇴 DR / LATAM (RD$ DOP)
                </button>
                <button
                  type="button"
                  aria-pressed={pricingMarket === "us"}
                  onClick={() => setPricingMarket("us")}
                  className={`rounded-full px-4 py-2 text-[0.8125rem] font-extrabold transition ${
                    pricingMarket === "us"
                      ? "bg-[var(--lx-primary)] text-white"
                      : "bg-transparent text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  🌎 US Diaspora / Global (USD)
                </button>
              </div>
              <p className="m-0 text-center text-xs font-semibold text-[var(--lx-muted)]">
                {isEs
                  ? "Diseñado para docentes de inglés que avanzan su dominio MCER, pedagogía de aula y certificados verificables."
                  : isFr
                    ? "Conçu pour les enseignants d'anglais développant leur niveau CECR, leur pédagogie de classe et leurs certificats vérifiables."
                    : "Built for English teachers advancing CEFR proficiency, classroom pedagogy, and verified credentials."}
              </p>
            </div>

            <div className={styles.pricingGrid}>
              {/* Teach Starter */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{isEs ? "Inicio Gratis" : isFr ? "Entrée gratuite" : "Free Entry"}</span>
                  <h3>Teach Starter</h3>
                  <p className={styles.planPrice}>
                    $0<span>{isEs ? "/mes" : isFr ? "/mois" : "/mo"}</span>
                  </p>
                  <p className={styles.planDescription}>
                    {isEs
                      ? "Diagnóstico docente, vista previa de T1 Módulo 1 y escenarios introductorios del Simulador de Aula."
                      : isFr
                        ? "Diagnostic enseignant, aperçu du module 1 de T1 et scénarios d'introduction du simulateur de classe."
                        : "Diagnostic placement, T1 Module 1 preview, and introductory Classroom Simulation scenarios."}
                  </p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {isEs ? "Diagnóstico docente de MCER y pedagogía" : isFr ? "Diagnostic enseignant CECR et pédagogie" : "Educator CEFR & pedagogy diagnostic"}</li>
                    <li>✓ {isEs ? "Vista previa interactiva de T1 Módulo 1" : isFr ? "Aperçu interactif complet du module 1 de T1" : "T1 Module 1 full interactive preview"}</li>
                    <li>✓ {isEs ? "25 turnos de Simulación de Aula guiada/mes" : isFr ? "25 tours de simulation de classe guidée/mois" : "25 structured Classroom Simulation turns/mo"}</li>
                    <li>✓ {isEs ? "Comunidad y plan de crecimiento en Lurexa Teach" : isFr ? "Communauté et plan de progression Lurexa Teach" : "Lurexa Teach community & growth plan"}</li>
                  </ul>
                </div>
                <a className={styles.planButtonSecondary} href={teachUrl}>
                  {isEs ? "Comenzar Teach Gratis →" : isFr ? "Commencer Teach gratuitement →" : "Start Teach Free →"}
                </a>
              </article>

              {/* Lurexa Teach Pro */}
              <article className={`${styles.pricingCard} ${styles.pricingCardFeatured}`}>
                <div>
                  <span className={styles.planBadgeHighlight}>{isEs ? "Formación Docente Completa" : isFr ? "Formation continue complète" : "Full Educator PD"}</span>
                  <h3>Lurexa Teach Pro</h3>
                  <p className={styles.planPrice}>
                    {pricingMarket === "dr"
                      ? `RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}`
                      : `$${(V2_PPP_PRICING_CATALOG.teach_pro.usMonthlyUsd ?? 14.99).toFixed(2)}`}
                    <span>{isEs ? "/mes" : isFr ? "/mois" : "/mo"}</span>
                  </p>
                  <p className="-mt-1 mb-3.5 text-xs font-bold text-[var(--lx-primary)]">
                    {pricingMarket === "dr"
                      ? isEs
                        ? `~RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}/mes · PPP RD / LATAM`
                        : isFr
                          ? `~RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}/mois · PPP RD / LATAM`
                          : `~RD$${V2_PPP_PRICING_CATALOG.teach_pro.drMonthlyDop ?? 550}/mo · DR / LATAM PPP`
                      : isEs
                        ? "Facturación mensual en USD"
                        : isFr
                          ? "Facturation mensuelle en USD"
                          : "Billed monthly in USD"}
                  </p>
                  <p className={styles.planDescription}>
                    {isEs
                      ? "Los 6 cursos propietarios (T1–T5 + Fonología Contrastiva), simulación de práctica en aula con voz guiada de alta claridad, reflexión y portafolios que otorgan certificados privados de PD de Lurexa (sin acreditación gubernamental o de terceros)."
                      : isFr
                        ? "Les 6 cours propriétaires (T1–T5 + phonologie contrastive), simulations de classe avec voix guidée haute clarté, réflexion et portfolios délivrant des certificats privés Lurexa (sans accréditation gouvernementale ni tierce)."
                        : "All 6 proprietary PD courses (T1–T5 + Contrastive Phonology), classroom practice simulations with natural guided voice playback, reflection, and portfolios awarding private Lurexa PD certificates (not government or third-party accreditation)."}
                  </p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {isEs ? "Los 6 cursos propietarios (T1–T5 + Fonología Contrastiva)" : isFr ? "Les 6 cours propriétaires (T1–T5 + phonologie contrastive)" : "All 6 proprietary courses (T1–T5 + Contrastive Phonology)"}</li>
                    <li>✓ {isEs ? "1,000 turnos de Simulación de Aula guiada/mes" : isFr ? "1 000 tours de simulation de classe guidée/mois" : "1,000 structured Classroom Simulation turns/mo"}</li>
                    <li>✓ {isEs ? "60 min de voz guiada/mes para prácticas de aula" : isFr ? "60 min de voix guidée/mois pour les pratiques de classe" : "60 guided voice mins/mo for classroom simulations"}</li>
                    <li>✓ {isEs ? "Certificados privados de desarrollo profesional de Lurexa y portafolio de evidencias" : isFr ? "Certificats privés de formation Lurexa et portfolio de preuves" : "Verifiable private Lurexa PD certificates & evidence portfolio"}</li>
                    <li>✓ {isEs ? "25% de descuento adicional para usuarios Ultra B1+/B2+" : isFr ? "25 % de réduction supplémentaire pour les membres Ultra B1+/B2+" : "25% add-on discount for B1+/B2+ Ultra learners"}</li>
                  </ul>
                </div>
                <a className={styles.planButtonPrimary} href={`${teachUrl}/billing?plan=teach_pro`}>
                  {isEs ? "Mejorar a Teach Pro →" : isFr ? "Passer à Teach Pro →" : "Upgrade to Teach Pro →"}
                </a>
              </article>

              {/* Teach for Schools */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{isEs ? "Formación Institucional" : isFr ? "Formation institutionnelle" : "Institutional PD"}</span>
                  <h3>Teach for Schools</h3>
                  <p className={styles.planPrice}>{isEs ? "Cotización" : isFr ? "Sur devis" : "Quote based"}</p>
                  <p className={styles.planDescription}>
                    {isEs
                      ? "Licencias institucionales de desarrollo docente integradas con gobernanza en Admin y analítica de cohortes en Insight."
                      : isFr
                        ? "Licences institutionnelles de formation enseignante intégrées à la gouvernance Admin et aux analyses Insight."
                        : "Institutional educator development seats integrated with Admin governance and Insight cohort analytics."}
                  </p>
                  <ul className={styles.planFeatures}>
                    <li>✓ {isEs ? "Licencias institucionales de PD por departamento" : isFr ? "Licences institutionnelles de formation par département" : "Institutional PD seats across departments"}</li>
                    <li>✓ {isEs ? "Gobernanza de roles y licencias en admin.lurexa.org" : isFr ? "Gouvernance des rôles et licences sur admin.lurexa.org" : "admin.lurexa.org role & license governance"}</li>
                    <li>✓ {isEs ? "Mapas de Calor Fonémicos en insight.lurexa.org" : isFr ? "Cartes de chaleur phonémiques sur insight.lurexa.org" : "insight.lurexa.org Cohort Phonemic Heatmaps"}</li>
                    <li>✓ {isEs ? "Reportes de certificados privados de PD verificados" : isFr ? "Rapports de certificats privés vérifiés" : "Verified faculty private PD certificate reporting"}</li>
                    <li>✓ {isEs ? "Onboarding pedagógico dedicado y SLA" : isFr ? "Accompagnement pédagogique dédié et SLA" : "Dedicated pedagogical onboarding & SLA"}</li>
                  </ul>
                </div>
                <a className={styles.planButtonSecondary} href="mailto:support@lurexa.org?subject=Teach%20for%20Schools">
                  {isEs ? "Solicitar Cotización Escolar →" : isFr ? "Demander un devis école →" : "Request School PD Quote →"}
                </a>
              </article>
            </div>

            <p className="mx-auto mt-1 max-w-[780px] text-center text-xs leading-relaxed text-[var(--lx-muted)]">
              {isEs ? (
                <>
                  Los pedidos internacionales son procesados por <strong>Paddle.com</strong> como Merchant of Record. Los titulares de cuentas pagas independientes deben tener <strong>18+</strong> (padres o instituciones administran licencias para edades 13–17). Los certificados de Lurexa Teach son certificados privados de desarrollo profesional de Lurexa y no constituyen licencias docentes estatales ni acreditación gubernamental o de terceros. Consulta{" "}
                  <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">Términos</Link>,{" "}
                  <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">Privacidad</Link> y{" "}
                  <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">Reembolsos</Link>.
                </>
              ) : isFr ? (
                <>
                  Les commandes internationales sont traitées par <strong>Paddle.com</strong> en tant que Merchant of Record. Les titulaires de comptes payants indépendants doivent avoir <strong>18 ans ou plus</strong> (les parents ou établissements gèrent les accès 13–17 ans). Les certificats Lurexa Teach sont des certificats privés de développement professionnel — et non des licences d&apos;État ni une accréditation gouvernementale ou tierce. Voir{" "}
                  <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">Conditions</Link>,{" "}
                  <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">Confidentialité</Link> et{" "}
                  <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">Remboursements</Link>.
                </>
              ) : (
                <>
                  International orders are processed by <strong>Paddle.com</strong> as Merchant of Record. Independent paid account holders must be <strong>18+</strong> (parents or partner institutions manage seats for ages 13–17). Lurexa Teach awards private Lurexa PD certificates only—not government teaching licenses or third-party accreditation. View{" "}
                  <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">Terms</Link>,{" "}
                  <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">Privacy</Link>, and{" "}
                  <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">Refund Policy</Link>.
                </>
              )}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className={styles.pricingGrid}>
              {/* Classroom Cohort */}
              <article className={styles.pricingCard}>
                <div>
                  <span className={styles.planBadge}>{t("landing.pricing.instBadge")}</span>
                  <h3>{t("landing.pricing.instTitle")}</h3>
                  <p className={styles.planPrice}>{t("landing.pricing.instPrice")}<span>{isEs ? "/mes" : isFr ? "/mois" : "/mo"}</span></p>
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

              {/* University & District Institutional Deployment */}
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
                <a className={styles.planButtonPrimary} href="mailto:support@lurexa.org?subject=Institutional%20Ecosystem%20Inquiry">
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

            <p className="mx-auto mt-1 max-w-[780px] text-center text-xs leading-relaxed text-[var(--lx-muted)]">
              {isEs ? (
                <>
                  Los contratos institucionales combinan <strong>Learn, Coach, Teach, Studio, Insight y Admin</strong>. Las instituciones administran cuentas estudiantiles (incluidas edades 13–17) bajo contrato institucional firmado. Los titulares de cuentas pagas independientes deben tener <strong>18+</strong>; los pedidos internacionales son procesados por <strong>Paddle.com</strong>. Consulta{" "}
                  <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">Términos</Link>,{" "}
                  <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">Privacidad</Link> y{" "}
                  <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">Reembolsos</Link>.
                </>
              ) : isFr ? (
                <>
                  Les contrats institutionnels réunissent <strong>Learn, Coach, Teach, Studio, Insight et Admin</strong>. Les établissements gèrent les comptes élèves (y compris 13–17 ans) dans le cadre d&apos;un accord signé. Les titulaires de comptes payants indépendants doivent avoir <strong>18 ans ou plus</strong> ; les commandes internationales sont traitées par <strong>Paddle.com</strong>. Voir{" "}
                  <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">Conditions</Link>,{" "}
                  <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">Confidentialité</Link> et{" "}
                  <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">Remboursements</Link>.
                </>
              ) : (
                <>
                  Institutional agreements combine <strong>Learn, Coach, Teach, Studio, Insight, and Admin</strong>. Schools and institutional administrators manage enrolled student seats (including ages 13–17) under a signed institutional agreement. Independent paid account holders must be <strong>18+</strong>; international card orders are processed by <strong>Paddle.com</strong>. View{" "}
                  <Link href="/terms" className="font-bold text-[var(--lx-primary)] underline">Terms</Link>,{" "}
                  <Link href="/privacy" className="font-bold text-[var(--lx-primary)] underline">Privacy</Link>, and{" "}
                  <Link href="/refund-policy" className="font-bold text-[var(--lx-primary)] underline">Refund Policy</Link>.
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
          <p className={styles.kicker}>{isEs ? "PREGUNTAS FRECUENTES" : isFr ? "QUESTIONS FRÉQUENTES" : "FREQUENTLY ASKED QUESTIONS"}</p>
          <h2 id="faq-heading">
            {isEs ? "Cómo funciona el " : isFr ? "Comment fonctionne " : "How the Lurexa "}
            <em>{isEs ? "ecosistema Lurexa." : isFr ? "l'écosystème Lurexa." : "learning ecosystem works."}</em>
          </h2>
          <p>
            {isEs
              ? "Respuestas claras sobre nuestros seis productos conectados, supervisión docente humana, voz comercial, facturación y políticas."
              : isFr
                ? "Des réponses claires sur nos six produits connectés, la supervision pédagogique humaine, la synthèse vocale commerciale, la facturation et nos politiques."
                : "Clear answers about our six connected products, human educator oversight, commercial speech synthesis, billing, and refund policies."}
          </p>
        </div>
        <div className="mx-auto mt-8 max-w-4xl space-y-3">
          {(isEs
            ? [
                {
                  q: "¿Qué incluye exactamente el ecosistema educativo de Lurexa?",
                  a: "Lurexa es un ecosistema inteligente de aprendizaje y educación de inglés asistido por IA que conecta seis productos en producción: Learn (144 lecciones CEFR A1–C2 de autoría propia y 6 Rutas de Carrera laborales), Coach (48 paquetes de simulaciones de habla y pronunciación), Teach (6 cursos propietarios T1–T5 + Fonología Contrastiva), Studio, Insight y Admin—operados sobre Lurexa Core y Lurexa Mind con autoridad docente humana.",
                },
                {
                  q: "¿Cómo funcionan las simulaciones de pronunciación y voz en Lurexa Coach?",
                  a: "Cada actividad en Coach sigue un paquete pedagógico alineado al MCER y a fonología contrastiva español-inglés (como aspiración de /s/ y grupos consonánticos iniciales). La síntesis de voz utiliza Google Cloud TTS comercial (Neural2 / Chirp 3: HD) para ofrecer modelos claros de pronunciación y retroalimentación automatizada de inteligibilidad sujeta a rúbricas curriculares.",
                },
                {
                  q: "¿Qué incluye Lurexa Guided y los paquetes prepagados con docentes?",
                  a: "Lurexa Guided combina acceso completo al ecosistema de software Lurexa Ultra con talleres programados dirigidos por instructores y revisiones por rúbrica. También ofrecemos Paquete de Coaching en Vivo y Paquete de Revisión Docente con cantidad fija y vigencia de 60 días.",
                },
                {
                  q: "¿Quién puede suscribirse y cómo funcionan los pagos y reembolsos?",
                  a: "Los titulares de cuentas pagas independientes deben tener 18 años o más (los padres/tutores o colegios administran las cuentas de estudiantes de 13 a 17 años; menores de 13 años no pueden autorregistrarse). Los pagos internacionales con tarjeta, Apple Pay, Google Pay y PayPal son procesados por Paddle.com como Merchant of Record con política de reembolso de 14 días y derechos legales aplicables.",
                },
                {
                  q: "¿Las credenciales de Lurexa Teach son licencias docentes gubernamentales?",
                  a: "No. Los 6 cursos de Lurexa Teach (T1–T5 + Fonología Contrastiva) y los certificados verificables LTX-... son 100% propiedad de Lurexa Learning Technologies y otorgan certificados privados de desarrollo profesional (PD) de Lurexa—no licencias docentes estatales ni acreditación gubernamental o de terceros.",
                },
              ]
            : isFr
              ? [
                  {
                    q: "Que comprend exactement l'écosystème éducatif Lurexa ?",
                    a: "Lurexa est un écosystème d'apprentissage de l'anglais assisté par IA reliant six produits en production : Learn (144 leçons CECR A1–C2 et 6 parcours carrière), Coach (48 packs de pratique orale et de prononciation), Teach (6 cours propriétaires T1–T5 + phonologie contrastive), Studio, Insight et Admin — unifiés par Lurexa Core et Lurexa Mind sous supervision humaine.",
                  },
                  {
                    q: "Comment fonctionnent les simulations vocales et de prononciation dans Lurexa Coach ?",
                    a: "Chaque session suit un pack structuré aligné sur le CECR et la phonologie contrastive pour renforcer l'intelligibilité (sans effacer l'accent). La synthèse vocale s'appuie sur Google Cloud TTS commercial (Neural2 / Chirp 3: HD) avec un retour guidé par rubriques pédagogiques.",
                  },
                  {
                    q: "Que comprennent Lurexa Guided et les packs de coaching prépayés ?",
                    a: "Lurexa Guided associe l'accès complet à Lurexa Ultra avec des ateliers programmés animés par des enseignants et des retours sur rubrique. Les packs de coaching en direct et de révision asynchrone sont valables 60 jours à compter de l'achat.",
                  },
                  {
                    q: "Qui peut s'abonner et comment fonctionnent la facturation et les remboursements ?",
                    a: "Les titulaires de comptes payants indépendants doivent avoir 18 ans ou plus (les parents ou établissements gèrent les comptes 13–17 ans ; l'auto-inscription des moins de 13 ans est interdite). Les paiements internationaux sont traités par Paddle.com avec un droit de remboursement de 14 jours et les garanties légales applicables.",
                  },
                  {
                    q: "Les certificats Lurexa Teach sont-ils des licences d'enseignement officielles ?",
                    a: "Non. Les 6 cours Lurexa Teach et les certificats vérifiables LTX-... sont la propriété exclusive de Lurexa Learning Technologies et délivrent uniquement des certificats privés de développement professionnel — ni licences d'État ni accréditations gouvernementales ou tierces.",
                  },
                ]
              : [
                  {
                    q: "What is included in the Lurexa English learning ecosystem?",
                    a: "Lurexa is an intelligent, AI-assisted English learning and education ecosystem connecting six live products: Learn (144 authored CEFR A1–C2 lessons and 6 workplace Career Tracks), Coach (48 structured speaking and pronunciation packs), Teach (6 proprietary educator courses T1–T5 + Contrastive Phonology), Studio, Insight, and Admin—unified by Lurexa Core and Lurexa Mind with human educator oversight.",
                  },
                  {
                    q: "How do Lurexa Coach speaking & pronunciation simulations work?",
                    a: "Every Coach session follows a structured CEFR or workplace simulation pack targeting Spanish-to-English phonological intelligibility (such as Dominican Spanish /s/ aspiration and initial consonant clusters). Audio prompts use standard commercial Google Cloud speech synthesis (Neural2 / Chirp 3: HD) alongside curriculum-bound intelligibility feedback.",
                  },
                  {
                    q: "What is included in Lurexa Guided and Prepaid Live Coaching Packs?",
                    a: "Lurexa Guided pairs full Lurexa Ultra software ecosystem access with scheduled instructor-led workshops and rubric reviews. Standalone Prepaid Live Coaching Pack and Async Teacher Review Pack options are fixed-quantity educational service packs valid for 60 days from purchase.",
                  },
                  {
                    q: "Who can purchase a paid plan, and how do billing and refunds work?",
                    a: "Independent paid account holders must be 18+ (parents, legal guardians, or partner schools manage seats for learners aged 13–17; under 13 self-registration is strictly prohibited). International card, Apple Pay, Google Pay, and PayPal orders are processed by Paddle.com as Merchant of Record with 14-day refund requests and statutory withdrawal rights.",
                  },
                  {
                    q: "Are Lurexa Teach credentials government-issued teaching licenses?",
                    a: "No. All 6 Lurexa Teach courses (T1–T5 + Contrastive Phonology) and verifiable LTX-... portfolios are 100% authored and owned by Lurexa Learning Technologies and award private Lurexa PD certificates only—they are not government teaching licenses or third-party accreditation.",
                  },
                ]
          ).map((item) => (
            <details
              key={item.q}
              className="rounded-[20px] border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-4 shadow-sm"
            >
              <summary className="cursor-pointer list-none text-[0.95rem] font-extrabold text-[var(--lx-ink)]">
                {item.q}
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--lx-muted)]">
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
