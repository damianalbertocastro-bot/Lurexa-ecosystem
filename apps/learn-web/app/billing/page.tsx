"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useSearchParams } from "next/navigation";
import { Button } from "@lurexa/ui/button";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Modal } from "@lurexa/ui/Modal";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { useLocale } from "@lurexa/i18n";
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
  type PaddleCreditGrantPayload,
  type PlusTrialPlanKey,
  type PlusTrialRecord,
  type ProductEntryPoint,
} from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

interface PaddleJsApi {
  Environment?: { set?: (env: "sandbox" | "production") => void };
  Initialize?: (options: { token: string }) => void;
  Checkout?: { open?: (options: { transactionId: string }) => void };
}

function getWindowPaddle(): PaddleJsApi | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Paddle?: PaddleJsApi }).Paddle;
}

const PADDLE_CLIENT_TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim() ?? "";
const PADDLE_CLIENT_ENV =
  process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT?.trim().toLowerCase() === "production"
    ? "production"
    : "sandbox";

let paddleInitialized = false;

function ensurePaddleInitialized(): boolean {
  if (!PADDLE_CLIENT_TOKEN) return false;
  const paddle = getWindowPaddle();
  if (!paddle?.Initialize) return false;
  if (!paddleInitialized) {
    if (PADDLE_CLIENT_ENV === "sandbox") {
      paddle.Environment?.set?.("sandbox");
    }
    paddle.Initialize({ token: PADDLE_CLIENT_TOKEN });
    paddleInitialized = true;
  }
  return true;
}

type MarketMode = "dr" | "us";
type BillingCycle = "monthly" | "annual";

type PaddlePriceKey =
  | "learn_plus_us_monthly"
  | "learn_plus_us_annual"
  | "coach_plus_us_monthly"
  | "coach_plus_us_annual"
  | "ultra_us_monthly"
  | "ultra_us_annual"
  | "ultra_dr_monthly"
  | "ultra_dr_annual"
  | "learn_plus_dr_quarterly"
  | "learn_plus_dr_annual"
  | "coach_plus_dr_quarterly"
  | "coach_plus_dr_annual"
  | "guided_pod_us_monthly"
  | "guided_1on1_tactical_us_monthly"
  | "guided_1on1_intensive_us_monthly"
  | "teach_pro_us_monthly"
  | "teach_pro_us_annual"
  | "async_review_pack_us"
  | "live_25m_single_us"
  | "live_25m_4pack_us"
  | "live_50m_single_us"
  | "live_50m_4pack_us";

interface SignedInSummary {
  uid: string;
  email: string | null;
}

interface TrialStatusResponse {
  eligible: boolean;
  hasUsedTrial: boolean;
  active: boolean;
  daysRemaining: number;
  trial: PlusTrialRecord | null;
}

interface InlineNotice {
  tone: "success" | "error" | "info";
  title: string;
  body: string;
}

interface ModularCreditPackOffer {
  id: string;
  priceKey: PaddlePriceKey;
  title: string;
  badge: string;
  usdPrice: number;
  drBankPlanId?: DrBankTransferPlanId;
  creditGrant: PaddleCreditGrantPayload;
  description: string;
  validityNote: string;
}

const DR_USD_DISPLAY_ANCHORS: Partial<Record<CommercialPlanKey, { monthly: string; annual: string }>> = {
  learn_plus: { monthly: "$6.99/mo", annual: "$5.83/mo" },
  coach_plus: { monthly: "$7.99/mo", annual: "$6.64/mo" },
  ultra: { monthly: "$12.99/mo", annual: "$10.86/mo" },
  school_student_upgrade: { monthly: "$4.88/mo", annual: "$4.07/mo" },
  teach_pro: { monthly: "$8.95/mo", annual: "$7.46/mo" },
};

const MODULAR_HUMAN_CREDIT_PACKS: readonly ModularCreditPackOffer[] = [
  {
    id: "async_review_4pack",
    priceKey: "async_review_pack_us",
    title: "Async Teacher Review Pack (4 Reviews)",
    badge: "4 Reviews",
    usdPrice: 12,
    drBankPlanId: "async_review_pack_4",
    creditGrant: { creditType: "async_review", quantity: 4, expiresInDays: 90 },
    description: "Four personalized audio or writing rubric reviews from a verified Lurexa educator.",
    validityNote: "Expires 60 days from purchase · Works on any tier",
  },
  {
    id: "live_25m_single",
    priceKey: "live_25m_single_us",
    title: "25-Min 1:1 Prepaid Live Coaching Pack (Single)",
    badge: "1 Session",
    usdPrice: 12,
    drBankPlanId: "live_1on1_25m_single",
    creditGrant: { creditType: "live_25m", quantity: 1, expiresInDays: 60 },
    description: "One focused 25-minute live 1:1 speaking & pronunciation sprint with a Lurexa coach.",
    validityNote: "Expires 60 days from purchase · Book in /coaching",
  },
  {
    id: "live_25m_4pack",
    priceKey: "live_25m_4pack_us",
    title: "25-Min 1:1 Prepaid Live Coaching Pack (4 Sessions)",
    badge: "4 Sessions · Save",
    usdPrice: 44,
    creditGrant: { creditType: "live_25m", quantity: 4, expiresInDays: 90 },
    description: "Four 25-minute 1:1 live coaching sessions for weekly spoken fluency and interview prep.",
    validityNote: "Expires 60 days from purchase · Book in /coaching",
  },
  {
    id: "live_50m_single",
    priceKey: "live_50m_single_us",
    title: "50-Min 1:1 Prepaid Live Coaching Pack (Single)",
    badge: "1 Session",
    usdPrice: 22,
    creditGrant: { creditType: "live_50m", quantity: 1, expiresInDays: 60 },
    description: "One full 50-minute deep-dive live 1:1 coaching session with Mind pre-class brief.",
    validityNote: "Expires 60 days from purchase · Book in /coaching",
  },
  {
    id: "live_50m_4pack",
    priceKey: "live_50m_4pack_us",
    title: "50-Min 1:1 Prepaid Live Coaching Pack (4 Sessions)",
    badge: "4 Sessions · Save",
    usdPrice: 79,
    creditGrant: { creditType: "live_50m", quantity: 4, expiresInDays: 90 },
    description: "Four 50-minute deep-dive 1:1 live coaching sessions for rapid CEFR advancement and capstone prep.",
    validityNote: "Expires 60 days from purchase · Book in /coaching",
  },
] as const;

function formatDop(amount: number): string {
  return `RD$${Math.round(amount).toLocaleString("en-US")}`;
}

function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function BillingContent() {
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const recommendedParam = (searchParams.get("recommendedTier") ?? "").trim().toLowerCase();
  const checkoutParam = (searchParams.get("checkout") ?? "").trim().toLowerCase();

  const [market, setMarket] = useState<MarketMode>("dr");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [user, setUser] = useState<SignedInSummary | null>(null);
  const [selectedDrPlanId, setSelectedDrPlanId] = useState<DrBankTransferPlanId | null>(null);
  const [selectedBankName, setSelectedBankName] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [checkoutPolicyAccepted, setCheckoutPolicyAccepted] = useState(false);

  const [trialStatus, setTrialStatus] = useState<TrialStatusResponse | null>(null);
  const [activeCheckoutKey, setActiveCheckoutKey] = useState<string | null>(null);
  const [activeTrialPlan, setActiveTrialPlan] = useState<PlusTrialPlanKey | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [notice, setNotice] = useState<InlineNotice | null>(() =>
    checkoutParam === "success"
      ? {
          tone: "success",
          title: "Checkout completed",
          body: "Your Paddle payment was submitted. Canonical Lurexa entitlements and prepaid coaching packs synchronize automatically via verified webhooks.",
        }
      : null,
  );

  const bankConfig = useMemo(() => getDrBankTransferConfig(), []);
  const productUrls = useMemo(() => resolveLurexaPublicUrls(), []);

  const loadTrialStatus = useCallback(async () => {
    try {
      const response = await authenticatedFetch("/api/billing/trial");
      if (!response.ok) return;
      const data = (await response.json()) as TrialStatusResponse;
      setTrialStatus(data);
    } catch {
      // Non-fatal: user may be signed out or network unavailable
    }
  }, []);

  useEffect(() => {
    return AuthService.onUserChanged((nextUser) => {
      if (nextUser) {
        setUser({ uid: nextUser.uid, email: nextUser.email });
        void loadTrialStatus();
      } else {
        setUser(null);
        setTrialStatus(null);
      }
    });
  }, [loadTrialStatus]);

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

  const requireCheckoutConsent = (): boolean => {
    if (checkoutPolicyAccepted) return true;
    setNotice({
      tone: "info",
      title: "Policy & age-eligibility confirmation required",
      body: "Please check the confirmation box above to confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms of Service, Privacy Policy, and Refund Policy before checking out.",
    });
    if (typeof document !== "undefined") {
      document.getElementById("billing-policy-consent")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return false;
  };

  const openDrCheckout = (planId: DrBankTransferPlanId) => {
    if (!requireCheckoutConsent()) return;
    setCopiedCode(false);
    setSelectedBankName(bankConfig.accounts[0]?.bankName ?? "Banreservas");
    setSelectedDrPlanId(planId);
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

  const handleStartPaddleCheckout = async (input: {
    priceKey: PaddlePriceKey;
    planKey?: CommercialPlanKey;
    product?: ProductEntryPoint;
    creditGrant?: PaddleCreditGrantPayload;
  }) => {
    if (!requireCheckoutConsent()) return;

    if (!user) {
      setNotice({
        tone: "info",
        title: "Sign in required for card checkout",
        body: "Please sign in to your Lurexa account first so Paddle can attach your subscription or Prepaid Live Coaching Pack directly to your Learner Model.",
      });
      return;
    }

    setActiveCheckoutKey(input.priceKey);
    setNotice(null);
    try {
      const returnUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/billing?checkout=success`
          : undefined;

      const response = await authenticatedFetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceKey: input.priceKey,
          ...(input.planKey ? { planKey: input.planKey } : {}),
          ...(input.product ? { product: input.product } : {}),
          ...(input.creditGrant ? { creditGrant: input.creditGrant } : {}),
          ...(returnUrl ? { returnUrl } : {}),
        }),
      });

      const body = (await response.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        transactionId?: string;
        error?: string;
        code?: string;
      };

      if (response.status === 503 && body.code === "paddle_not_configured") {
        setNotice({
          tone: "info",
          title: "Paddle checkout not yet provisioned in this environment",
          body: "Live Paddle Billing v2 credentials (PADDLE_API_KEY / PADDLE_PRICE_MAP_JSON) are not configured on this server yet. In the Dominican Republic, you can activate immediately via 0%-fee DR Bank Transfer or start a 7-day no-card Plus trial.",
        });
        return;
      }

      if (!response.ok || (!body.checkoutUrl && !body.transactionId)) {
        throw new Error(body.error ?? "Unable to initialize Paddle checkout.");
      }

      if (body.transactionId && ensurePaddleInitialized()) {
        const paddle = getWindowPaddle();
        if (paddle?.Checkout?.open) {
          paddle.Checkout.open({ transactionId: body.transactionId });
          return;
        }
      }

      if (body.checkoutUrl) {
        window.location.assign(body.checkoutUrl);
      }
    } catch (caught) {
      setNotice({
        tone: "error",
        title: "Unable to start Paddle checkout",
        body: caught instanceof Error ? caught.message : "An unexpected error occurred.",
      });
    } finally {
      setActiveCheckoutKey(null);
    }
  };

  const handleStartSevenDayTrial = async (planKey: PlusTrialPlanKey) => {
    if (!user) {
      setNotice({
        tone: "info",
        title: "Sign in to start your 7-day free trial",
        body: "Create or sign in to your Lurexa account to activate a 7-day no-card trial of Learn Plus or Coach Plus.",
      });
      return;
    }

    setActiveTrialPlan(planKey);
    setNotice(null);
    try {
      const response = await authenticatedFetch("/api/billing/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planKey }),
      });

      const body = (await response.json().catch(() => ({}))) as {
        trial?: PlusTrialRecord;
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        throw new Error(body.error ?? "Unable to activate 7-day trial.");
      }

      setNotice({
        tone: "success",
        title: `7-Day ${planKey === "learn_plus" ? "Learn Plus" : "Coach Plus"} Trial Activated`,
        body: body.trial
          ? `Your no-card trial is active until ${formatShortDate(body.trial.expiresAt)} (${body.trial.aiTurnsCap} AI turns & ${body.trial.voiceMinutesCap} voice mins included).`
          : "Your 7-day no-card Plus trial is now active.",
      });
      await loadTrialStatus();
    } catch (caught) {
      setNotice({
        tone: "error",
        title: "Trial unavailable",
        body: caught instanceof Error ? caught.message : "Unable to start 7-day free trial.",
      });
    } finally {
      setActiveTrialPlan(null);
    }
  };

  const handleOpenPaddlePortal = async () => {
    if (!user) {
      setNotice({
        tone: "info",
        title: "Sign in required",
        body: "Sign in to your Lurexa account to open your Paddle billing and invoice portal.",
      });
      return;
    }

    setOpeningPortal(true);
    setNotice(null);
    try {
      const response = await authenticatedFetch("/api/billing/portal", {
        method: "POST",
      });
      const body = (await response.json().catch(() => ({}))) as {
        portalUrl?: string;
        error?: string;
        code?: string;
      };

      if (response.status === 404) {
        setNotice({
          tone: "info",
          title: "No Paddle billing profile yet",
          body: body.error ?? "Your account does not have an active Paddle card subscription yet. Invoices appear here once you subscribe through Paddle.",
        });
        return;
      }

      if (response.status === 503 && body.code === "paddle_not_configured") {
        setNotice({
          tone: "info",
          title: "Paddle portal not yet provisioned",
          body: "Paddle Billing v2 API credentials are not configured in this environment yet.",
        });
        return;
      }

      if (!response.ok || !body.portalUrl) {
        throw new Error(body.error ?? "Unable to open Paddle billing portal.");
      }

      window.location.assign(body.portalUrl);
    } catch (caught) {
      setNotice({
        tone: "error",
        title: "Unable to open Paddle portal",
        body: caught instanceof Error ? caught.message : "An unexpected error occurred.",
      });
    } finally {
      setOpeningPortal(false);
    }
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
  const guidedPodPricing = V2_PPP_PRICING_CATALOG.guided_pod;
  const guidedTacticalPricing = V2_PPP_PRICING_CATALOG.guided_1on1_tactical;
  const guidedIntensivePricing = V2_PPP_PRICING_CATALOG.guided_1on1_intensive;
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
            ? `Billed annually (${formatUsd(usd * 12)}/yr) via Paddle`
            : "US Diaspora / Global USD · Paddle Billing v2"}
        </p>
      </div>
    );
  };

  const renderTrialButton = (planKey: PlusTrialPlanKey) => {
    const isThisActiveTrial = trialStatus?.active && trialStatus.trial?.planKey === planKey;
    const disabled =
      activeTrialPlan !== null || Boolean(trialStatus && !trialStatus.eligible);

    let label = "Start 7-Day Free Trial (No Card Required)";
    if (isThisActiveTrial) {
      label = `Active Trial (${trialStatus.daysRemaining}d left)`;
    } else if (trialStatus?.hasUsedTrial) {
      label = "7-Day Trial Already Used";
    } else if (trialStatus && !trialStatus.eligible) {
      label = "Active Paid Plan Detected";
    }

    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full border border-dashed border-[var(--lx-border)] text-xs font-bold"
        disabled={disabled}
        isLoading={activeTrialPlan === planKey}
        onClick={() => void handleStartSevenDayTrial(planKey)}
      >
        {label}
      </Button>
    );
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 text-[var(--lx-ink)] sm:px-8"
    >
      {PADDLE_CLIENT_TOKEN ? (
        <Script
          src="https://cdn.paddle.com/paddle/v2/paddle.js"
          strategy="afterInteractive"
          onLoad={() => {
            ensurePaddleInitialized();
          }}
        />
      ) : null}
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-[var(--lx-border)] pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard">
              <ProductMark product="learn" size="sm" />
            </Link>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[var(--lx-ink)] sm:text-3xl">
                {isEs
                  ? "Planes, Coaching en Vivo y Facturación"
                  : isFr
                    ? "Forfaits, coaching en direct et facturation"
                    : "Plans, Live Coaching & Billing"}
              </h1>
              <p className="text-xs text-[var(--lx-muted)]">
                {isEs
                  ? "Precios duales para RD y el extranjero con Paddle Billing v2, transferencias locales RD$ sin comisión y voz comercial Google Cloud TTS."
                  : isFr
                    ? "Tarification double marché via Paddle Billing v2, virements locaux RD$ sans frais et synthèse vocale commerciale Google Cloud TTS."
                    : "Commercial v2.0 dual-market pricing powered by Paddle Billing v2, 0%-fee DR Bank Transfers, Google Cloud TTS Chirp 3: HD + Neural2, and Gemini Live."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1 shadow-xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
            </div>
            {user ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={openingPortal}
                onClick={() => void handleOpenPaddlePortal()}
              >
                {isEs ? "Gestionar facturación" : isFr ? "Gérer la facturation" : "Manage Billing & Invoices (Paddle Portal)"}
              </Button>
            ) : (
              <Link
                href="/login?next=/billing"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-primary)]/40 bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-extrabold text-[var(--lx-primary)] shadow-sm transition hover:border-[var(--lx-primary)]"
              >
                {isEs ? "Iniciar sesión →" : isFr ? "Se connecter →" : "Sign In to Checkout →"}
              </Link>
            )}
            <Link
              href="/coaching"
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
            >
              {isEs ? "Reservar coaching →" : isFr ? "Réserver un coaching →" : "Book Live Coaching →"}
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-bold text-[var(--lx-ink)] shadow-sm transition hover:border-[var(--lx-secondary)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              ← {isEs ? "Panel" : isFr ? "Tableau de bord" : "Dashboard"}
            </Link>
          </div>
        </header>

        {/* Active 7-Day Trial Banner */}
        {trialStatus?.active && trialStatus.trial ? (
          <section
            aria-label={isEs ? "Estado de prueba de 7 días" : isFr ? "Statut de l'essai de 7 jours" : "Active 7-day trial status"}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--lx-primary)]/35 bg-[var(--lx-info-surface)]/70 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{isEs ? "Prueba gratis de 7 días activa" : isFr ? "Essai de 7 jours actif" : "7-Day No-Card Trial Active"}</Badge>
                <Badge variant="success">
                  {trialStatus.daysRemaining}{" "}
                  {isEs ? "días restantes" : isFr ? "jours restants" : "days remaining"}
                </Badge>
              </div>
              <p className="text-sm font-bold text-[var(--lx-ink)]">
                {trialStatus.trial.planKey === "learn_plus" ? "Lurexa Learn Plus" : "Lurexa Coach Plus"} trial expires on {formatShortDate(trialStatus.trial.expiresAt)}.
              </p>
              <p className="text-xs text-[var(--lx-muted)]">
                Includes {trialStatus.trial.aiTurnsCap} AI turns and {trialStatus.trial.voiceMinutesCap} voice minutes. Upgrade anytime below to keep uninterrupted progress.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm"
            >
              {isEs ? "Seguir aprendiendo →" : isFr ? "Continuer à apprendre →" : "Continue Learning →"}
            </Link>
          </section>
        ) : null}

        {/* Inline Status / Error Feedback */}
        {notice ? (
          <div
            role="alert"
            className={`flex items-start justify-between gap-4 rounded-2xl border p-4 text-xs ${
              notice.tone === "success"
                ? "border-[var(--lx-success)]/35 bg-[var(--lx-success-surface)] text-[var(--lx-success)]"
                : notice.tone === "error"
                  ? "border-[var(--lx-destructive)]/35 bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
                  : "border-[var(--lx-info)]/35 bg-[var(--lx-info-surface)] text-[var(--lx-ink)]"
            }`}
          >
            <div className="space-y-1">
              <p className="font-black">{notice.title}</p>
              <p className="leading-5 opacity-90">{notice.body}</p>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="shrink-0 text-[11px] font-bold uppercase tracking-wider opacity-75 hover:opacity-100"
            >
              {isEs ? "Cerrar" : isFr ? "Fermer" : "Dismiss"}
            </button>
          </div>
        ) : null}

        {/* Required Checkout Policy & Age-Eligibility Confirmation */}
        <section aria-label="Checkout policy and age eligibility confirmation">
          <PolicyConsentCheckbox
            id="billing-policy-consent"
            mode="checkout"
            checked={checkoutPolicyAccepted}
            onChange={setCheckoutPolicyAccepted}
            required
          />
        </section>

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
                {isEs
                  ? "Rep. Dominicana / LATAM (RD$ · 0% comisión)"
                  : isFr
                    ? "Rép. dom. / LATAM (RD$ · 0 % frais)"
                    : "Dominican Republic / LATAM (RD$ DOP — 0% Bank Fee)"}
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
                {isEs
                  ? "Diáspora US / Global (USD · Tarjeta)"
                  : isFr
                    ? "Diaspora US / Global (USD · Carte)"
                    : "US Diaspora / Global (USD · Paddle Card)"}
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
                    ? "bg-[var(--lx-ink)] text-[var(--lx-canvas)] shadow-sm"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {isEs ? "Mensual" : isFr ? "Mensuel" : "Monthly"}
              </button>
              <button
                type="button"
                aria-pressed={billingCycle === "annual"}
                onClick={() => setBillingCycle("annual")}
                className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                  billingCycle === "annual"
                    ? "bg-[var(--lx-ink)] text-[var(--lx-canvas)] shadow-sm"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {isEs ? "Anual (Ahorra ~17%)" : isFr ? "Annuel (-17 %)" : "Annual (Save ~17%)"}
              </button>
            </div>
          </div>

          <p className="text-center text-[11px] font-medium text-[var(--lx-muted)]">
            {market === "dr"
              ? `Instant 0%-fee DR bank transfer via Banreservas, Banco Popular, or Banco BHD (1 USD = RD$${FX_DOP_PER_USD.toFixed(2)}) — or pay by international card on quarterly/annual Paddle plans.`
              : "Instant USD card, Apple Pay, and PayPal checkout powered by Paddle Billing v2 (Merchant of Record)."}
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
              <div className="flex min-h-[88px] flex-col justify-end border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("basic")}
              </div>

              <ul className="flex-1 space-y-2.5 text-xs text-[var(--lx-ink)]">
                {[
                  "Adaptive oral CEFR diagnostic placement",
                  "3 foundational A1 preview modules",
                  "40 guided curriculum feedback turns/month",
                  "15 voice minutes/month (commercial Google Cloud TTS Neural2)",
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
            subtitle="144 human-authored CEFR A1–C2 lessons inside Lurexa Learn."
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
              <div className="flex min-h-[88px] flex-col justify-end border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("learn_plus")}
              </div>

              <div className="flex-1 space-y-4">
                <ul className="space-y-2.5 text-xs text-[var(--lx-ink)]">
                  {[
                    "144 human-authored A1–C2 Lurexa Learn lessons",
                    "1,000 guided curriculum feedback turns/month",
                    "60 voice minutes/month (commercial Google Cloud TTS Neural2)",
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

              <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
                {market === "dr" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full"
                      onClick={() => openDrCheckout("learn_plus_monthly")}
                    >
                      Pay via DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS.learn_plus_monthly.amountDop)}/mo)
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="w-full"
                      isLoading={
                        activeCheckoutKey ===
                        (billingCycle === "annual" ? "learn_plus_dr_annual" : "learn_plus_dr_quarterly")
                      }
                      onClick={() =>
                        void handleStartPaddleCheckout({
                          priceKey:
                            billingCycle === "annual"
                              ? "learn_plus_dr_annual"
                              : "learn_plus_dr_quarterly",
                          planKey: "learn_plus",
                          product: "LEARN",
                        })
                      }
                    >
                      {billingCycle === "annual"
                        ? "Pay Annual by Card (Paddle) →"
                        : "Pay Quarterly ($19.99/qtr · Paddle) →"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    isLoading={
                      activeCheckoutKey ===
                      (billingCycle === "annual" ? "learn_plus_us_annual" : "learn_plus_us_monthly")
                    }
                    onClick={() =>
                      void handleStartPaddleCheckout({
                        priceKey:
                          billingCycle === "annual"
                            ? "learn_plus_us_annual"
                            : "learn_plus_us_monthly",
                        planKey: "learn_plus",
                        product: "LEARN",
                      })
                    }
                  >
                    {billingCycle === "annual"
                      ? "Subscribe Annual ($10.83/mo · Paddle) →"
                      : "Subscribe via Paddle ($12.99/mo) →"}
                  </Button>
                )}
                {renderTrialButton("learn_plus")}
              </div>
            </div>
          </Card>

          {/* Lurexa Coach Plus */}
          <Card
            title={coachPlusPricing.name}
            subtitle="Guided pronunciation & workplace speaking simulations."
            action={<Badge variant="info">Speaking Simulations</Badge>}
            className="flex flex-col justify-between border border-[var(--lx-border)]"
          >
            <div className="flex flex-1 flex-col justify-between space-y-5 pt-4">
              <div className="flex min-h-[88px] flex-col justify-end border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("coach_plus")}
              </div>

              <div className="flex-1 space-y-4">
                <ul className="space-y-2.5 text-xs text-[var(--lx-ink)]">
                  {[
                    "300 automated speech & intelligibility feedback turns/month",
                    "180 voice minutes/month (commercial Google Cloud TTS Chirp 3: HD + Neural2)",
                    "48 pre-scripted A1–C2 scenarios + BPO & Hospitality speaking simulations",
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

              <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
                {market === "dr" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full"
                      onClick={() => openDrCheckout("coach_plus_monthly")}
                    >
                      Pay via DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS.coach_plus_monthly.amountDop)}/mo)
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="w-full"
                      isLoading={
                        activeCheckoutKey ===
                        (billingCycle === "annual" ? "coach_plus_dr_annual" : "coach_plus_dr_quarterly")
                      }
                      onClick={() =>
                        void handleStartPaddleCheckout({
                          priceKey:
                            billingCycle === "annual"
                              ? "coach_plus_dr_annual"
                              : "coach_plus_dr_quarterly",
                          planKey: "coach_plus",
                          product: "COACH",
                        })
                      }
                    >
                      {billingCycle === "annual"
                        ? "Pay Annual by Card (Paddle) →"
                        : "Pay Quarterly ($21.99/qtr · Paddle) →"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    isLoading={
                      activeCheckoutKey ===
                      (billingCycle === "annual" ? "coach_plus_us_annual" : "coach_plus_us_monthly")
                    }
                    onClick={() =>
                      void handleStartPaddleCheckout({
                        priceKey:
                          billingCycle === "annual"
                            ? "coach_plus_us_annual"
                            : "coach_plus_us_monthly",
                        planKey: "coach_plus",
                        product: "COACH",
                      })
                    }
                  >
                    {billingCycle === "annual"
                      ? "Subscribe Annual ($12.49/mo · Paddle) →"
                      : "Subscribe via Paddle ($14.99/mo) →"}
                  </Button>
                )}
                {renderTrialButton("coach_plus")}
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
              <div className="flex min-h-[88px] flex-col justify-end border-b border-[var(--lx-border)] pb-4">
                {renderPlanPrice("ultra")}
              </div>

              <ul className="flex-1 space-y-2.5 text-xs text-[var(--lx-ink)]">
                {[
                  "Full Lurexa Learn (144 lessons) + Coach (48 scenarios) + All 6 Career Tracks",
                  "Cross-Product Universal Learner Model (Mind) Sync",
                  "2,500 guided curriculum & speech feedback turns/month",
                  "360 voice mins/mo (commercial Google Cloud TTS Chirp 3: HD + Neural2) incl. up to 60 mins live speaking audio",
                  "Unlimited offline modules & B1/B2 Capstone evaluation",
                  "25% Lurexa Teach Pro bridge discount",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="shrink-0 font-bold text-emerald-600">✓</span>
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
                {market === "dr" ? (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      onClick={() => openDrCheckout("ultra_monthly")}
                    >
                      Pay via DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS.ultra_monthly.amountDop)}/mo)
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      isLoading={
                        activeCheckoutKey ===
                        (billingCycle === "annual" ? "ultra_dr_annual" : "ultra_dr_monthly")
                      }
                      onClick={() =>
                        void handleStartPaddleCheckout({
                          priceKey:
                            billingCycle === "annual" ? "ultra_dr_annual" : "ultra_dr_monthly",
                          planKey: "ultra",
                          product: "LEARN",
                        })
                      }
                    >
                      {billingCycle === "annual"
                        ? "Pay Annual ($109/yr · Paddle) →"
                        : "Pay Monthly by Card (Paddle) →"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    isLoading={
                      activeCheckoutKey ===
                      (billingCycle === "annual" ? "ultra_us_annual" : "ultra_us_monthly")
                    }
                    onClick={() =>
                      void handleStartPaddleCheckout({
                        priceKey:
                          billingCycle === "annual" ? "ultra_us_annual" : "ultra_us_monthly",
                        planKey: "ultra",
                        product: "LEARN",
                      })
                    }
                  >
                    {billingCycle === "annual"
                      ? "Subscribe Ultra Annual ($20.83/mo · Paddle) →"
                      : "Subscribe Ultra via Paddle ($24.99/mo) →"}
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </section>

        {/* Lurexa Guided & Prepaid Live Coaching Packs Section */}
        <section
          id="prepaid-coaching-packs"
          aria-labelledby="guided-prepaid-packs-heading"
          className="space-y-6 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-[var(--lx-border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">Lurexa Guided &amp; Prepaid Live Coaching Packs</Badge>
                <Badge variant="success">Software Curriculum + Instructor Workshops</Badge>
              </div>
              <h2
                id="guided-prepaid-packs-heading"
                className="text-xl font-black tracking-tight text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)] sm:text-2xl"
              >
                Software Curriculum + Scheduled Instructor Workshops &amp; Prepaid Packs
              </h2>
              <p className="max-w-3xl text-xs leading-5 text-[var(--lx-muted)]">
                Combine full Lurexa Ultra software curriculum access with scheduled instructor-led workshops and rubric reviews, or purchase standalone Prepaid Live Coaching Packs and Async Teacher Review Packs. Every instructor receives your pre-class Lurexa Mind progress brief automatically.
              </p>
            </div>
            <Link
              href="/coaching"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
            >
              Open Live Coaching Calendar (/coaching) →
            </Link>
          </div>

          {/* 3 Guided Subscriptions */}
          <div className="grid gap-5 lg:grid-cols-3">
            {(
              [
                {
                  planKey: "guided_pod" as const,
                  priceKey: "guided_pod_us_monthly" as const,
                  entry: guidedPodPricing,
                  usDisplay: "$69.00",
                  badge: "4× 50m Live Pods / mo",
                  bullets: [
                    "Full Lurexa Ultra (Learn + Coach + Gemini Live + all 6 Career Tracks)",
                    "4 monthly Guided Pod live sessions (small-group 50-min speaking pods, max 6 seats)",
                    "Automatic monthly session allowance renewal each Paddle billing cycle",
                  ],
                },
                {
                  planKey: "guided_1on1_tactical" as const,
                  priceKey: "guided_1on1_tactical_us_monthly" as const,
                  entry: guidedTacticalPricing,
                  usDisplay: "$99.00",
                  badge: "4× 25m 1:1 / mo",
                  bullets: [
                    "Full Lurexa Ultra (Learn + Coach + Gemini Live + all 6 Career Tracks)",
                    "4 monthly 25-minute 1:1 tactical live coaching sessions",
                    "Focused pronunciation, BPO/interview drills & Mind pre-class brief",
                  ],
                },
                {
                  planKey: "guided_1on1_intensive" as const,
                  priceKey: "guided_1on1_intensive_us_monthly" as const,
                  entry: guidedIntensivePricing,
                  usDisplay: "$159.00",
                  badge: "4× 50m 1:1 / mo",
                  bullets: [
                    "Full Lurexa Ultra (Learn + Coach + Gemini Live + all 6 Career Tracks)",
                    "4 monthly 50-minute 1:1 intensive live coaching sessions",
                    "Deep CEFR progression, capstone prep & dedicated Mind brief tracking",
                  ],
                },
              ] as const
            ).map((guided) => (
              <Card
                key={guided.planKey}
                title={guided.entry.name}
                subtitle={guided.entry.summary}
                action={<Badge variant="info">{guided.badge}</Badge>}
                className="flex flex-col justify-between border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60"
              >
                <div className="flex flex-1 flex-col justify-between space-y-4 pt-3">
                  <div className="border-b border-[var(--lx-border)] pb-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
                        {guided.usDisplay}
                      </span>
                      <span className="text-xs font-bold text-[var(--lx-muted)]">/ mo USD</span>
                    </div>
                    {guided.entry.drMonthlyDop ? (
                      <p className="mt-1 text-[11px] font-medium text-[var(--lx-muted)]">
                        Ref. local equivalent: ~{formatDop(guided.entry.drMonthlyDop)}/mo · Billed via Paddle
                      </p>
                    ) : null}
                  </div>

                  <ul className="flex-1 space-y-2 text-xs text-[var(--lx-ink)]">
                    {guided.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2">
                        <span className="shrink-0 font-bold text-emerald-600">✓</span>
                        <span className="leading-snug">{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="border-t border-[var(--lx-border)] pt-3">
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      isLoading={activeCheckoutKey === guided.priceKey}
                      onClick={() =>
                        void handleStartPaddleCheckout({
                          priceKey: guided.priceKey,
                          planKey: guided.planKey,
                          product: "LEARN",
                        })
                      }
                    >
                      Start {guided.entry.name.replace("Lurexa ", "")} ({guided.usDisplay}/mo) →
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* 5 Prepaid Live Coaching Packs & Async Teacher Review Pack */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-black text-[var(--lx-ink)]">
                Prepaid Live Coaching Packs &amp; Async Teacher Review Pack (No Subscription Required)
              </h3>
              <span className="text-xs text-[var(--lx-muted)]">
                Expires 60 days from purchase · Bookable in{" "}
                <Link href="/coaching" className="font-bold text-[var(--lx-primary)] underline">
                  /coaching
                </Link>
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {MODULAR_HUMAN_CREDIT_PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">{pack.badge}</Badge>
                      <span className="text-lg font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
                        {formatUsd(pack.usdPrice)}
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-[var(--lx-ink)]">{pack.title}</h4>
                    <p className="text-xs leading-5 text-[var(--lx-muted)]">{pack.description}</p>
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {pack.validityNote}
                    </p>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-[var(--lx-border)] pt-3">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="w-full"
                      isLoading={activeCheckoutKey === pack.priceKey}
                      onClick={() =>
                        void handleStartPaddleCheckout({
                          priceKey: pack.priceKey,
                          product: "LEARN",
                          creditGrant: pack.creditGrant,
                        })
                      }
                    >
                      Buy Pack ({formatUsd(pack.usdPrice)} · Paddle)
                    </Button>
                    {market === "dr" && pack.drBankPlanId ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => openDrCheckout(pack.drBankPlanId!)}
                      >
                        DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS[pack.drBankPlanId].amountDop)})
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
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
                      : "$16.99/mo"}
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
                {market === "dr" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => openDrCheckout("teach_pro_monthly")}
                  >
                    DR Bank Transfer ({formatDop(550)}/mo)
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={
                      activeCheckoutKey ===
                      (billingCycle === "annual" ? "teach_pro_us_annual" : "teach_pro_us_monthly")
                    }
                    onClick={() =>
                      void handleStartPaddleCheckout({
                        priceKey:
                          billingCycle === "annual" ? "teach_pro_us_annual" : "teach_pro_us_monthly",
                        planKey: "teach_pro",
                        product: "TEACH",
                      })
                    }
                  >
                    {billingCycle === "annual"
                      ? "Subscribe Teach Pro Annual (Paddle) →"
                      : "Subscribe Teach Pro ($16.99/mo · Paddle) →"}
                  </Button>
                )}
                <a
                  href={productUrls.teach}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40"
                >
                  Open Lurexa Teach (teach.lurexa.org) ↗
                </a>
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

        <LegalFooter variant="bar" className="rounded-3xl border" />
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
