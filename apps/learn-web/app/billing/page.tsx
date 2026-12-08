"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@lurexa/ui/button";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Modal } from "@lurexa/ui/Modal";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { AuthService } from "@lurexa/backend";
import {
  DR_BANK_TRANSFER_PLANS,
  FX_DOP_PER_USD,
  buildDrBankReferenceCode,
  buildWhatsAppReceiptUrl,
  getDrBankTransferConfig,
  type DrBankTransferPlan,
  type DrBankTransferPlanId,
} from "@lurexa/backend/billing/dr-bank-transfer";
import { resolveLurexaPublicUrls } from "@lurexa/config";
import {
  EDUCATOR_COACH_FULL_BENEFIT,
  EDUCATOR_TEACH_GRANT_BENEFIT,
  PLUS_PRODUCT_OFFERS,
  SCHOOL_STUDENT_UPGRADE_OFFER,
  TEACH_PRO_OFFER,
  ULTRA_PLAN_OFFER,
  V2_PPP_PRICING_CATALOG,
  type CommercialPlanKey,
} from "@lurexa/types";

type MarketMode = "dr" | "us";
type BillingCycle = "monthly" | "annual";

interface SignedInSummary {
  uid: string;
  email: string | null;
}

interface UsRolloutSelection {
  planKey: CommercialPlanKey;
  name: string;
  monthlyUsd: number;
  annualMonthlyUsd: number;
}

const DR_USD_DISPLAY_ANCHORS: Partial<Record<CommercialPlanKey, { monthly: string; annual: string }>> = {
  learn_plus: { monthly: "$6.99/mo", annual: "$5.83/mo" },
  coach_plus: { monthly: "$7.99/mo", annual: "$6.64/mo" },
  ultra: { monthly: "$12.99/mo", annual: "$10.86/mo" },
  school_student_upgrade: { monthly: "$4.88/mo", annual: "$4.07/mo" },
  teach_pro: { monthly: "$8.95/mo", annual: "$7.46/mo" },
};

function formatDop(amount: number): string {
  return `RD$${Math.round(amount).toLocaleString("en-US")}`;
}

function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function BillingContent() {
  const searchParams = useSearchParams();
  const recommendedParam = (searchParams.get("recommendedTier") ?? "").trim().toLowerCase();

  const [market, setMarket] = useState<MarketMode>("dr");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [user, setUser] = useState<SignedInSummary | null>(null);
  const [selectedDrPlanId, setSelectedDrPlanId] = useState<DrBankTransferPlanId | null>(null);
  const [selectedBankName, setSelectedBankName] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [usRolloutSelection, setUsRolloutSelection] = useState<UsRolloutSelection | null>(null);

  const bankConfig = useMemo(() => getDrBankTransferConfig(), []);
  const productUrls = useMemo(() => resolveLurexaPublicUrls(), []);

  useEffect(() => {
    return AuthService.onUserChanged((nextUser) => {
      if (nextUser) {
        setUser({ uid: nextUser.uid, email: nextUser.email });
      } else {
        setUser(null);
      }
    });
  }, []);

  const learnPlusOffer = PLUS_PRODUCT_OFFERS.find((offer) => offer.planKey === "learn_plus")!;
  const coachPlusOffer = PLUS_PRODUCT_OFFERS.find((offer) => offer.planKey === "coach_plus")!;

  const selectedDrPlan: DrBankTransferPlan | null = selectedDrPlanId
    ? DR_BANK_TRANSFER_PLANS[selectedDrPlanId]
    : null;

  const activeReferenceCode = useMemo(() => {
    if (!selectedDrPlan) return "";
    return buildDrBankReferenceCode(user?.uid || "guest", selectedDrPlan.code);
  }, [selectedDrPlan, user?.uid]);

  const activeBankName = selectedBankName || bankConfig.accounts[0]?.bankName || "Banreservas";

  const whatsappReceiptUrl = useMemo(() => {
    if (!selectedDrPlan) return "";
    return buildWhatsAppReceiptUrl({
      referenceCode: activeReferenceCode,
      planName: selectedDrPlan.name,
      amountDop: selectedDrPlan.amountDop,
      bankName: activeBankName,
      userEmail: user?.email ?? undefined,
    });
  }, [activeBankName, activeReferenceCode, selectedDrPlan, user?.email]);

  const openDrCheckout = (planId: DrBankTransferPlanId) => {
    setCopiedCode(false);
    setSelectedBankName(bankConfig.accounts[0]?.bankName ?? "Banreservas");
    setSelectedDrPlanId(planId);
  };

  const openUsRollout = (planKey: CommercialPlanKey) => {
    const entry = V2_PPP_PRICING_CATALOG[planKey];
    if (!entry || entry.usMonthlyUsd === null) return;
    setUsRolloutSelection({
      planKey,
      name: entry.name,
      monthlyUsd: entry.usMonthlyUsd,
      annualMonthlyUsd: entry.usAnnualMonthlyUsd ?? entry.usMonthlyUsd,
    });
  };

  const handleCopyReferenceCode = async () => {
    if (!activeReferenceCode || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(activeReferenceCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setCopiedCode(false);
    }
  };

  const buildUsOnboardingWhatsAppUrl = (selection: UsRolloutSelection) => {
    const amount = billingCycle === "monthly" ? selection.monthlyUsd : selection.annualMonthlyUsd;
    const lines = [
      "Hello Lurexa team, I would like USD onboarding for my plan:",
      `• Plan: ${selection.name} (${billingCycle})`,
      `• Listed US/Global Rate: ${formatUsd(amount)}/mo`,
      user?.email ? `• Account Email: ${user.email}` : "• Account Email: (please ask)",
      user?.uid ? `• User UID: ${user.uid}` : "",
    ].filter(Boolean);
    return `https://wa.me/${bankConfig.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const buildBusinessQuoteWhatsAppUrl = () => {
    const lines = [
      "Hello Lurexa team, I would like a Lurexa Business / School institutional quote.",
      user?.email ? `• Contact Email: ${user.email}` : "",
    ].filter(Boolean);
    return `https://wa.me/${bankConfig.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const basicPricing = V2_PPP_PRICING_CATALOG.basic;
  const learnPlusPricing = V2_PPP_PRICING_CATALOG.learn_plus;
  const coachPlusPricing = V2_PPP_PRICING_CATALOG.coach_plus;
  const ultraPricing = V2_PPP_PRICING_CATALOG.ultra;
  const schoolPricing = V2_PPP_PRICING_CATALOG.school_student_upgrade;
  const teachProPricing = V2_PPP_PRICING_CATALOG.teach_pro;

  const isUltraRecommended = recommendedParam === "ultra";
  const isPlusRecommended = recommendedParam === "plus" || recommendedParam === "learn_plus";

  const renderPlanPrice = (planKey: CommercialPlanKey) => {
    const entry = V2_PPP_PRICING_CATALOG[planKey];
    if (entry.pricingModel === "free") {
      return (
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
              {market === "dr" ? "RD$0" : "$0"}
            </span>
            <span className="text-xs font-bold text-[var(--lx-muted)]">/ month</span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-[var(--lx-muted)]">
            Free forever · No card required
          </p>
        </div>
      );
    }

    if (market === "dr" && entry.drMonthlyDop !== null) {
      const dop =
        billingCycle === "monthly"
          ? entry.drMonthlyDop
          : (entry.drAnnualMonthlyDop ?? entry.drMonthlyDop);
      const usdAnchor = DR_USD_DISPLAY_ANCHORS[planKey];
      const approxUsd =
        billingCycle === "monthly"
          ? (usdAnchor?.monthly ?? `${formatUsd(dop / FX_DOP_PER_USD)}/mo`)
          : (usdAnchor?.annual ?? `${formatUsd(dop / FX_DOP_PER_USD)}/mo`);

      return (
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
              {formatDop(dop)}
            </span>
            <span className="text-xs font-bold text-[var(--lx-muted)]">/ mo</span>
          </div>
          <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            ~{approxUsd} · 0% DR bank fee
            {billingCycle === "annual" ? ` (${formatDop(dop * 12)}/yr)` : ""}
          </p>
        </div>
      );
    }

    const usd =
      billingCycle === "monthly"
        ? (entry.usMonthlyUsd ?? 0)
        : (entry.usAnnualMonthlyUsd ?? entry.usMonthlyUsd ?? 0);

    return (
      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
            {formatUsd(usd)}
          </span>
          <span className="text-xs font-bold text-[var(--lx-muted)]">/ mo</span>
        </div>
        <p className="mt-1 text-[11px] font-semibold text-[var(--lx-muted)]">
          {billingCycle === "annual"
            ? `Billed annually (${formatUsd(usd * 12)}/yr)`
            : "US Diaspora / Global USD rate"}
        </p>
      </div>
    );
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 text-[var(--lx-ink)] sm:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-[var(--lx-border)] pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard">
              <ProductMark product="learn" size="sm" />
            </Link>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)] sm:text-3xl">
                Plans &amp; Pricing
              </h1>
              <p className="text-xs text-[var(--lx-muted)]">
                Asymmetric dual-door plans powered by Google Cloud TTS Chirp 3: HD + Neural2 and Gemini Live.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2 text-sm font-bold text-[var(--lx-ink)] shadow-sm transition hover:border-[var(--lx-secondary)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
          >
            ← Back to Dashboard
          </Link>
        </header>

        {/* Market / Currency & Billing Cycle Switchers */}
        <section
          aria-label="Market and billing cycle selection"
          className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div
              role="group"
              aria-label="Market currency selector"
              className="inline-flex flex-wrap items-center rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1"
            >
              <button
                type="button"
                aria-pressed={market === "dr"}
                onClick={() => setMarket("dr")}
                className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                  market === "dr"
                    ? "bg-[var(--lx-primary)] text-white shadow-sm"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                Dominican Republic / LATAM (RD$ DOP — 0% Bank Fee)
              </button>
              <button
                type="button"
                aria-pressed={market === "us"}
                onClick={() => setMarket("us")}
                className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                  market === "us"
                    ? "bg-[var(--lx-primary)] text-white shadow-sm"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                US Diaspora / Global (USD)
              </button>
            </div>

            <div
              role="group"
              aria-label="Billing interval selector"
              className="inline-flex items-center rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1"
            >
              <button
                type="button"
                aria-pressed={billingCycle === "monthly"}
                onClick={() => setBillingCycle("monthly")}
                className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                  billingCycle === "monthly"
                    ? "bg-[var(--color-brand-navy)] text-white shadow-sm"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={billingCycle === "annual"}
                onClick={() => setBillingCycle("annual")}
                className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                  billingCycle === "annual"
                    ? "bg-[var(--color-brand-navy)] text-white shadow-sm"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                Annual (Save ~17%)
              </button>
            </div>
          </div>

          <p className="text-center text-[11px] font-medium text-[var(--lx-muted)]">
            {market === "dr"
              ? `Instant local transfer activation via Banreservas, Banco Popular, or Banco BHD + WhatsApp verification (1 USD = RD$${FX_DOP_PER_USD.toFixed(2)}).`
              : "US & Global USD card checkout via Paddle is rolling out in Sprint 2; request immediate USD onboarding below."}
          </p>
        </section>

        {/* Asymmetric Dual-Door Individual Plans Grid */}
        <section aria-label="Individual plans" className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {/* Lurexa Basic */}
          <Card
            title={basicPricing.name}
            subtitle="Oral placement diagnostic & foundational A1 trial."
            action={<Badge variant="default">Free</Badge>}
            className="flex flex-col justify-between border border-[var(--lx-border)]"
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-4">
              <div className="border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("basic")}
              </div>

              <ul className="flex-1 space-y-2.5 text-xs text-[var(--lx-ink)]">
                {[
                  "Adaptive oral CEFR diagnostic placement",
                  "3 foundational A1 trial modules",
                  "40 AI tutor turns/month",
                  "15 voice minutes/month (Google Cloud TTS Neural2)",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="shrink-0 font-bold text-emerald-600">✓</span>
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[var(--lx-border)] pt-4">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40"
                >
                  Continue on Basic →
                </Link>
              </div>
            </div>
          </Card>

          {/* Lurexa Learn Plus */}
          <Card
            title={learnPlusPricing.name}
            subtitle="Structured A1–C2 curriculum mastery inside Lurexa Learn."
            action={
              isPlusRecommended ? (
                <Badge variant="info">Recommended</Badge>
              ) : (
                <Badge variant="default">Learn Only</Badge>
              )
            }
            className={`flex flex-col justify-between ${
              isPlusRecommended
                ? "border-2 border-[var(--lx-primary)] shadow-lg"
                : "border border-[var(--lx-border)]"
            }`}
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-4">
              <div className="border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("learn_plus")}
              </div>

              <div className="flex-1 space-y-4">
                <ul className="space-y-2.5 text-xs text-[var(--lx-ink)]">
                  {[
                    "Full A1–C2 Lurexa Learn curriculum",
                    "1,000 AI tutor turns/month",
                    "60 voice minutes/month (Google Cloud TTS Neural2)",
                    "1 full offline module download",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="shrink-0 font-bold text-emerald-600">✓</span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)]">
                  <p className="font-bold text-[var(--lx-ink)]">Not included in Learn Plus:</p>
                  <ul className="mt-1 space-y-1">
                    {learnPlusOffer.notIncluded.map((exclusion) => (
                      <li key={exclusion} className="flex items-start gap-1.5">
                        <span aria-hidden="true">✕</span>
                        <span>{exclusion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-[var(--lx-border)] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() =>
                    market === "dr"
                      ? openDrCheckout("learn_plus_monthly")
                      : openUsRollout("learn_plus")
                  }
                >
                  {market === "dr"
                    ? `Pay via DR Bank (${formatDop(DR_BANK_TRANSFER_PLANS.learn_plus_monthly.amountDop)})`
                    : "Request USD Onboarding →"}
                </Button>
              </div>
            </div>
          </Card>

          {/* Lurexa Coach Plus */}
          <Card
            title={coachPlusPricing.name}
            subtitle="Dedicated spoken-English & Dominican-transfer pronunciation studio."
            action={<Badge variant="info">Speaking Studio</Badge>}
            className="flex flex-col justify-between border border-[var(--lx-border)]"
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-4">
              <div className="border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("coach_plus")}
              </div>

              <div className="flex-1 space-y-4">
                <ul className="space-y-2.5 text-xs text-[var(--lx-ink)]">
                  {[
                    "300 AI diagnostic speaking turns/month",
                    "180 voice minutes/month (Google Cloud TTS Chirp 3: HD + Neural2)",
                    "48 A1–C2 speaking packs + BPO & Hospitality roleplays",
                    "Dominican-Spanish-to-English phonological remediation",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="shrink-0 font-bold text-emerald-600">✓</span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)]">
                  <p className="font-bold text-[var(--lx-ink)]">Not included in Coach Plus:</p>
                  <ul className="mt-1 space-y-1">
                    {coachPlusOffer.notIncluded.map((exclusion) => (
                      <li key={exclusion} className="flex items-start gap-1.5">
                        <span aria-hidden="true">✕</span>
                        <span>{exclusion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-[var(--lx-border)] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() =>
                    market === "dr"
                      ? openDrCheckout("coach_plus_monthly")
                      : openUsRollout("coach_plus")
                  }
                >
                  {market === "dr"
                    ? `Pay via DR Bank (${formatDop(DR_BANK_TRANSFER_PLANS.coach_plus_monthly.amountDop)})`
                    : "Request USD Onboarding →"}
                </Button>
              </div>
            </div>
          </Card>

          {/* Lurexa Ultra */}
          <Card
            title={ultraPricing.name}
            subtitle={ULTRA_PLAN_OFFER.purpose}
            action={
              isUltraRecommended ? (
                <Badge variant="success">Recommended · All Access</Badge>
              ) : (
                <Badge variant="success">Best Value</Badge>
              )
            }
            className="relative flex flex-col justify-between border-2 border-[var(--lx-primary)] shadow-xl"
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-4">
              <div className="border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("ultra")}
              </div>

              <ul className="flex-1 space-y-2.5 text-xs text-[var(--lx-ink)]">
                {[
                  "Full Lurexa Learn + Lurexa Coach + All 6 Career Tracks",
                  "Cross-Product Universal Learner Model (Mind) Sync",
                  "2,500 AI turns/month",
                  "360 voice mins/mo (180m Chirp 3: HD + 180m Neural2) incl. up to 60 mins PCM16 Gemini Live",
                  "Unlimited offline modules & B1/B2 Capstone evaluation",
                  "25% Lurexa Teach Pro bridge discount",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="shrink-0 font-bold text-emerald-600">✓</span>
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[var(--lx-border)] pt-4">
                <Button
                  type="button"
                  variant="primary"
                  className="w-full"
                  onClick={() =>
                    market === "dr"
                      ? openDrCheckout("ultra_monthly")
                      : openUsRollout("ultra")
                  }
                >
                  {market === "dr"
                    ? `Activate Ultra (${formatDop(DR_BANK_TRANSFER_PLANS.ultra_monthly.amountDop)}/mo)`
                    : "Request Ultra USD Onboarding →"}
                </Button>
              </div>
            </div>
          </Card>
        </section>

        {/* School Student Upgrade RD$300/mo Callout */}
        <section
          aria-label="School Student Upgrade offer"
          className="rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-50/80 via-[var(--lx-surface)] to-[var(--lx-surface)] p-6 shadow-md dark:from-emerald-950/30 sm:p-8"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Enrolled Dominican School Students</Badge>
                <Badge variant="info">{formatDop(schoolPricing.drMonthlyDop ?? 300)}/mo (~$4.88/mo)</Badge>
              </div>
              <h2 className="text-xl font-black tracking-tight text-[var(--lx-ink)] sm:text-2xl">
                {SCHOOL_STUDENT_UPGRADE_OFFER.name} — {formatDop(300)}/month
              </h2>
              <p className="text-xs leading-5 text-[var(--lx-muted)] sm:text-sm">
                Built for students enrolled in partner Dominican schools: unlocks Full Learn + Coach, all 6 Career &amp; Industry Tracks, Cross-Product Mind Sync, 1,000 AI turns/mo, 150 Cascaded Neural2 voice mins/mo, and unlimited offline caching (excludes Gemini Live).
              </p>
            </div>
            <div className="shrink-0">
              <Button
                type="button"
                variant="primary"
                onClick={() => openDrCheckout("school_student_upgrade")}
              >
                Activate Student Upgrade ({formatDop(300)}/mo) →
              </Button>
            </div>
          </div>
        </section>

        {/* Lurexa Teach Pro & Lurexa Business / Schools */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card
            title={TEACH_PRO_OFFER.name}
            subtitle="Standalone educator professional development, CEFR growth, and verified credentials."
            action={<Badge variant="info">teach.lurexa.org</Badge>}
            className="flex flex-col justify-between border border-[var(--lx-border)]"
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-3">
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl font-black text-[var(--lx-ink)]">
                    {market === "dr"
                      ? `${formatDop(teachProPricing.drMonthlyDop ?? 550)}/mo`
                      : `${formatUsd(teachProPricing.usMonthlyUsd ?? 14.99)}/mo`}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    25% off for Lurexa Ultra members
                  </span>
                </div>
                <p className="text-xs leading-5 text-[var(--lx-muted)]">
                  {TEACH_PRO_OFFER.purpose}
                </p>
                <ul className="space-y-2 text-xs text-[var(--lx-ink)]">
                  {TEACH_PRO_OFFER.benefits.map((benefit) => (
                    <li key={benefit.id} className="flex items-start gap-2">
                      <span className="shrink-0 font-bold text-emerald-600">✓</span>
                      <span>
                        <strong>{benefit.label}:</strong> {benefit.description}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[var(--lx-border)] pt-4">
                <a
                  href={productUrls.teach}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
                >
                  Open Lurexa Teach (teach.lurexa.org) →
                </a>
                {market === "dr" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => openDrCheckout("teach_pro_monthly")}
                  >
                    DR Bank Transfer ({formatDop(550)}/mo)
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>

          <Card
            title="Lurexa Business & Schools"
            subtitle="Institutional & workforce contracts with pooled usage, cohorts, and custom curricula."
            action={<Badge variant="default">Contract Quote</Badge>}
            className="flex flex-col justify-between border border-[var(--lx-border)]"
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-3">
              <div className="space-y-3 text-xs text-[var(--lx-ink)]">
                <p className="leading-5 text-[var(--lx-muted)]">
                  Lurexa Business is an organization contract tailored for schools, universities, BPO centers, and hospitality teams—configured with pooled usage allowances and institutional governance.
                </p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {[
                    "All 6 Career Tracks & Learn + Coach seats",
                    "Groups, cohorts & teacher dashboards",
                    "Analytics, CEFR reporting & audit logs",
                    "SSO, role management & data export",
                    "Custom curricula & Studio authoring",
                    "Verified educator Teach & Coach grants",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="shrink-0 font-bold text-emerald-600">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[var(--lx-border)] pt-4">
                <a
                  href={buildBusinessQuoteWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
                >
                  Request Institutional Quote via WhatsApp →
                </a>
                <a
                  href="mailto:billing@lurexa.org?subject=Lurexa%20Business%20%2F%20School%20Quote%20Request"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40"
                >
                  Email billing@lurexa.org
                </a>
              </div>
            </div>
          </Card>
        </section>

        {/* Educator Governance & Commercial Boundaries */}
        <section className="space-y-3 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-extrabold text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
            Commercial Boundaries &amp; Verified Educator Benefits
          </h2>
          <p className="text-xs leading-5 text-[var(--lx-muted)]">
            <strong className="text-[var(--lx-ink)]">
              {EDUCATOR_COACH_FULL_BENEFIT.name} ({EDUCATOR_COACH_FULL_BENEFIT.capabilityId}):
            </strong>{" "}
            {EDUCATOR_COACH_FULL_BENEFIT.summary}
          </p>
          <p className="text-xs leading-5 text-[var(--lx-muted)]">
            <strong className="text-[var(--lx-ink)]">
              {EDUCATOR_TEACH_GRANT_BENEFIT.name} ({EDUCATOR_TEACH_GRANT_BENEFIT.capabilityId}):
            </strong>{" "}
            {EDUCATOR_TEACH_GRANT_BENEFIT.summary}
          </p>
        </section>
      </div>

      {/* DR Local Bank Transfer + WhatsApp Checkout Modal */}
      {selectedDrPlan ? (
        <Modal
          isOpen={true}
          onClose={() => setSelectedDrPlanId(null)}
          title={`DR Bank Transfer — ${selectedDrPlan.name}`}
        >
          <div className="space-y-5 pt-1 text-xs">
            {/* Exact Amount & FX Anchor */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Exact Transfer Amount ({selectedDrPlan.durationDays} days)
                </p>
                <p className="mt-1 text-2xl font-black text-[var(--lx-ink)]">
                  {formatDop(selectedDrPlan.amountDop)}
                </p>
              </div>
              <div className="text-right">
                <Badge variant="success">0% Bank Fee</Badge>
                <p className="mt-1 text-[11px] font-semibold text-[var(--lx-muted)]">
                  ~{formatUsd(selectedDrPlan.equivalentUsd)} USD (1 USD = RD${FX_DOP_PER_USD.toFixed(2)})
                </p>
              </div>
            </div>

            {/* Deterministic Reference Code */}
            <div className="space-y-2 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                  1. Include this Reference Code in Transfer Memo
                </span>
                {copiedCode ? <Badge variant="success">Copied</Badge> : null}
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2.5">
                <code className="font-mono text-sm font-black tracking-wide text-[var(--lx-primary)]">
                  {activeReferenceCode}
                </code>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopyReferenceCode()}
                >
                  {copiedCode ? "Copied ✓" : "Copy"}
                </Button>
              </div>
              <p className="text-[11px] text-[var(--lx-muted)]">
                {user
                  ? `Linked to your Lurexa account (${user.email ?? user.uid}).`
                  : "Tip: Sign in first so your reference code links directly to your Lurexa UID."}
              </p>
            </div>

            {/* Bank Accounts (Env-Driven) */}
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                2. Select a Dominican Bank Account
              </p>
              <div className="space-y-2">
                {bankConfig.accounts.map((account) => {
                  const isChosen = activeBankName === account.bankName;
                  return (
                    <button
                      key={`${account.bankName}-${account.accountNumber}`}
                      type="button"
                      onClick={() => setSelectedBankName(account.bankName)}
                      className={`w-full rounded-2xl border p-3 text-left transition ${
                        isChosen
                          ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/5"
                          : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[var(--lx-ink)]">
                          {account.bankName}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-[var(--lx-muted)]">
                          {account.currency}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--lx-muted)]">
                        {account.accountType} · {account.accountHolder}
                      </p>
                      <p className="mt-1 font-mono text-xs font-bold text-[var(--lx-ink)]">
                        {account.accountNumber}
                      </p>
                      {account.rncOrId ? (
                        <p className="mt-0.5 text-[10px] text-[var(--lx-muted)]">
                          RNC / ID: {account.rncOrId}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {!bankConfig.accountsConfigured ? (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Live bank account numbers are confirmed via WhatsApp until production env values are provisioned.
                </p>
              ) : null}
            </div>

            {/* 1-Tap WhatsApp Receipt CTA */}
            <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
              <p className="text-[11px] text-[var(--lx-muted)]">
                3. Send a screenshot of your transfer receipt via WhatsApp. Our admin team activates your canonical Lurexa entitlement immediately after verification.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setSelectedDrPlanId(null)}
                >
                  Close
                </Button>
                <a
                  href={whatsappReceiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Send Receipt via WhatsApp →
                </a>
              </div>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* Honest US/Global USD Paddle Rollout Modal */}
      {usRolloutSelection ? (
        <Modal
          isOpen={true}
          onClose={() => setUsRolloutSelection(null)}
          title={`USD Onboarding — ${usRolloutSelection.name}`}
        >
          <div className="space-y-4 pt-1 text-xs">
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                Commercial v2.0 US Diaspora / Global Rate
              </p>
              <p className="mt-1 text-2xl font-black text-[var(--lx-ink)]">
                {formatUsd(
                  billingCycle === "monthly"
                    ? usRolloutSelection.monthlyUsd
                    : usRolloutSelection.annualMonthlyUsd,
                )}
                <span className="ml-1 text-xs font-bold text-[var(--lx-muted)]">/ month</span>
              </p>
              <p className="mt-2 leading-5 text-[var(--lx-muted)]">
                Self-serve USD card checkout via Paddle is launching in Sprint 2. To activate your account today with zero wait, message our onboarding team on WhatsApp or email us and we will issue a verified Core entitlement.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setUsRolloutSelection(null)}
              >
                Close
              </Button>
              <a
                href={`mailto:billing@lurexa.org?subject=${encodeURIComponent(`USD Onboarding: ${usRolloutSelection.name}`)}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-xs font-extrabold text-[var(--lx-ink)]"
              >
                Email billing@lurexa.org
              </a>
              <a
                href={buildUsOnboardingWhatsAppUrl(usRolloutSelection)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm"
              >
                Message Onboarding via WhatsApp →
              </a>
            </div>
          </div>
        </Modal>
      ) : null}
    </main>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--lx-canvas)] p-8 text-xs text-[var(--lx-muted)]">
          Loading plans…
        </div>
      }
    >
      <BillingContent />
    </Suspense>
  );
}
