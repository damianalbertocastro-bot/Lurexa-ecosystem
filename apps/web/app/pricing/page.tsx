import type { Metadata } from "next";
import Link from "next/link";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { PricingCards } from "../components/PricingCards";
import styles from "../page.module.css";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Plans & Pricing — Lurexa English Learning Ecosystem",
  description:
    "Transparent plans for Lurexa Learn (144 authored CEFR A1–C2 lessons), Lurexa Coach (48 speaking packs), Lurexa Teach (6 educator PD courses), and institutional deployments combining Learn, Coach, Teach, Studio, Insight, and Admin.",
  alternates: {
    canonical: `${WEB_ORIGIN}/pricing`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: "Lurexa Learning Technologies",
    title: "Plans & Pricing | Lurexa Learning Technologies",
    description:
      "Compare learner, educator, and institutional plans across the Lurexa English learning ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin.",
    url: `${WEB_ORIGIN}/pricing`,
  },
};

export default function PublicPricingPage() {
  const learnUrl = getEcosystemUrl("learn");
  const coachUrl = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? getEcosystemUrl("coach");
  const teachUrl = getEcosystemUrl("teach");

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className={styles.navWrapper}>
        <nav className={styles.nav} aria-label="Lurexa pricing navigation">
          <Link href="/" className={styles.brand}>
            <MasterMark compact size="sm" />
            <span>Lurexa</span>
          </Link>
          <div className={styles.navLinks}>
            <Link href="/#why-lurexa">Why Lurexa</Link>
            <Link href="/#products">Products</Link>
            <Link href="/#faq">FAQ</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/refund-policy">Refund Policy</Link>
          </div>
          <a className={styles.navCta} href={learnUrl}>
            Start learning
          </a>
        </nav>
      </header>

      <section className={styles.pricingSection} style={{ paddingTop: "56px" }} aria-labelledby="public-pricing-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>LUREXA LEARNING TECHNOLOGIES · PLANS &amp; PRICING</p>
          <h1 id="public-pricing-heading" style={{ fontSize: "clamp(32px, 4.5vw, 54px)", fontWeight: 900, letterSpacing: "-0.04em", margin: "14px 0 0", color: "var(--color-brand-navy)", lineHeight: 1.08 }}>
            Transparent plans for learners, educators &amp; institutions.
          </h1>
          <p style={{ maxWidth: "680px", margin: "16px auto 0", color: "var(--color-text-secondary)", fontSize: "1.02rem", lineHeight: 1.6 }}>
            Access 144 authored CEFR lessons (A1–C2), 6 workplace Career Tracks, 48 speaking &amp; pronunciation packs, and 6 proprietary educator PD courses (T1–T5 + Contrastive Phonology) across one evolving Learner Model.
          </p>
        </div>

        <PricingCards learnUrl={learnUrl} coachUrl={coachUrl} teachUrl={teachUrl} />

        {/* Educator & Institutional Summary Strip */}
        <div className="mx-auto mt-10 grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-2">
          <article className={styles.pricingCard}>
            <div>
              <span className={styles.planBadgeHighlight}>For Educators · Lurexa Teach</span>
              <h3>Lurexa Teach Pro — $8.99/mo DR · $16.99/mo US</h3>
              <p className={styles.planDescription}>
                All 6 proprietary educator courses (T1–T5 + Contrastive Phonology), classroom practice simulation, reflection, and portfolios awarding private Lurexa PD certificates (not government or third-party accreditation).
              </p>
            </div>
            <a className={styles.planButtonSecondary} href={`${teachUrl}/billing`}>
              View Educator Plans →
            </a>
          </article>

          <article className={styles.pricingCard}>
            <div>
              <span className={styles.planBadge}>For Schools &amp; BPOs · Institutional</span>
              <h3>Classroom Cohort, Institutional Pilot &amp; Lurexa Business</h3>
              <p className={styles.planDescription}>
                Institutional contracts combining Learn, Coach, Teach, Studio, Insight, and Admin—with organization governance, cohort phonemic heatmaps, custom curricula, and pooled quotas starting from $8/seat.
              </p>
            </div>
            <a className={styles.planButtonSecondary} href="mailto:support@lurexa.org?subject=Institutional%20Pricing%20Inquiry">
              Contact Institutional Sales →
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
          <p>© {new Date().getFullYear()} Lurexa Learning Technologies. All rights reserved.</p>
          <LegalFooter variant="inline" isRootDomain />
        </div>
        <div>
          <Link href="/">Home</Link> · <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/refund-policy">Refund Policy</Link>
        </div>
      </footer>
    </main>
  );
}
