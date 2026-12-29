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
  DR_BANK_ACTIVATION_SLA,
  DR_BANK_TRANSFER_PLANS,
  FX_DOP_PER_USD,
  buildDrBankReferenceCode,
  type DrBankAccountInfo,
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
const CARD_CHECKOUT_ENABLED =
  process.env.NEXT_PUBLIC_CARD_CHECKOUT_ENABLED?.trim().toLowerCase() === "true";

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

function scrollToElementRespectingMotion(element: HTMLElement | null, block: ScrollLogicalPosition = "center"): void {
  if (!element || typeof window === "undefined") return;
  const prefersReduced =
    typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block });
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

interface ServerBankInstructionsView {
  whatsappNumber: string;
  whatsappConfigured: boolean;
  accounts: DrBankAccountInfo[];
  accountsConfigured: boolean;
  supportEmail: string;
}

interface DrBankInvoiceResponse {
  invoice: {
    id: string;
    status: string;
    amountDop: number;
    referenceCode: string;
  };
  referenceCode: string;
  bankConfig: ServerBankInstructionsView;
  whatsappReceiptUrl: string;
  mailtoFallbackUrl: string;
}

interface CardWaitlistSelection {
  planKey: string;
  label: string;
  market: MarketMode;
  billingCycle: "monthly" | "annual" | "one_time";
  product: "LEARN" | "COACH" | "TEACH";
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
    validityNote: "Expires 90 days from purchase · Works on any tier",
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
    validityNote: "Expires 90 days from purchase · Book in /coaching",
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
    validityNote: "Expires 90 days from purchase · Book in /coaching",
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
  const selectedPlanParam = (
    searchParams.get("plan")
    ?? searchParams.get("recommendedTier")
    ?? ""
  ).trim().toLowerCase();
  const marketParam = (searchParams.get("market") ?? "").trim().toLowerCase();
  const cycleParam = (searchParams.get("cycle") ?? "").trim().toLowerCase();
  const checkoutParam = (searchParams.get("checkout") ?? "").trim().toLowerCase();

  const [market, setMarket] = useState<MarketMode>(() => (marketParam === "us" ? "us" : "dr"));
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(() =>
    cycleParam === "annual" ? "annual" : "monthly",
  );
  const [user, setUser] = useState<SignedInSummary | null>(null);
  const [selectedDrPlanId, setSelectedDrPlanId] = useState<DrBankTransferPlanId | null>(null);
  const [selectedBankName, setSelectedBankName] = useState<string>("");
  const [drInvoiceState, setDrInvoiceState] = useState<DrBankInvoiceResponse | null>(null);
  const [drLoading, setDrLoading] = useState(false);
  const [drError, setDrError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedAccountKey, setCopiedAccountKey] = useState<string | null>(null);
  const [checkoutPolicyAccepted, setCheckoutPolicyAccepted] = useState(false);
  const [waitlistSelection, setWaitlistSelection] = useState<CardWaitlistSelection | null>(null);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistNotice, setWaitlistNotice] = useState<InlineNotice | null>(null);

  const [trialStatus, setTrialStatus] = useState<TrialStatusResponse | null>(null);
  const [activeCheckoutKey, setActiveCheckoutKey] = useState<string | null>(null);
  const [activeTrialPlan, setActiveTrialPlan] = useState<PlusTrialPlanKey | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [notice, setNotice] = useState<InlineNotice | null>(() =>
    checkoutParam === "success"
      ? {
          tone: "success",
          title: "Checkout completed",
          body: "Your card payment was submitted. Canonical Lurexa entitlements and prepaid coaching packs synchronize automatically via verified webhooks.",
        }
      : null,
  );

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
        setWaitlistEmail((prev) => prev || nextUser.email || "");
        void loadTrialStatus();
      } else {
        setUser(null);
        setTrialStatus(null);
      }
    });
  }, [loadTrialStatus]);

  useEffect(() => {
    if (!selectedPlanParam || typeof document === "undefined") return;
    const planAnchorId = `plan-card-${selectedPlanParam === "plus" ? "learn_plus" : selectedPlanParam}`;
    const timer = window.setTimeout(() => {
      scrollToElementRespectingMotion(document.getElementById(planAnchorId), "center");
    }, 120);
    return () => window.clearTimeout(timer);
  }, [selectedPlanParam]);

  const learnPlusOffer = PLUS_PRODUCT_OFFERS.find((offer) => offer.planKey === "learn_plus")!;
  const coachPlusOffer = PLUS_PRODUCT_OFFERS.find((offer) => offer.planKey === "coach_plus")!;

  const selectedDrPlan: DrBankTransferPlan | null = selectedDrPlanId
    ? DR_BANK_TRANSFER_PLANS[selectedDrPlanId]
    : null;

  const activeReferenceCode = useMemo(() => {
    if (drInvoiceState?.referenceCode) return drInvoiceState.referenceCode;
    if (!selectedDrPlan) return "";
    return buildDrBankReferenceCode(user?.uid || "guest", selectedDrPlan.code);
  }, [drInvoiceState?.referenceCode, selectedDrPlan, user?.uid]);

  const serverAccounts = drInvoiceState?.bankConfig.accounts ?? [];
  const activeBankName = selectedBankName || serverAccounts[0]?.bankName || "";
  const whatsappReceiptUrl = drInvoiceState?.whatsappReceiptUrl || "";
  const mailtoFallbackUrl =
    drInvoiceState?.mailtoFallbackUrl
    || `mailto:billing@lurexa.org?subject=${encodeURIComponent(`DR Bank Transfer Receipt — ${activeReferenceCode}`)}`;

  const requireCheckoutConsent = (): boolean => {
    if (checkoutPolicyAccepted) return true;
    setNotice({
      tone: "info",
      title: "Policy & age-eligibility confirmation required",
      body: "Please check the confirmation box above to confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms of Service, Privacy Policy, and Refund Policy before checking out.",
    });
    if (typeof document !== "undefined") {
      scrollToElementRespectingMotion(document.getElementById("billing-policy-consent"), "center");
    }
    return false;
  };

  const openDrCheckout = async (planId: DrBankTransferPlanId) => {
    if (!requireCheckoutConsent()) return;
    if (!user) {
      setNotice({
        tone: "info",
        title: "Sign in required for DR bank transfer",
        body: "Please sign in to your Lurexa account first so we can link your transfer reference code and pending verification invoice directly to your account.",
      });
      return;
    }

    setCopiedCode(false);
    setCopiedAccountKey(null);
    setDrError(null);
    setDrInvoiceState(null);
    setSelectedBankName("");
    setSelectedDrPlanId(planId);
    setDrLoading(true);
    try {
      const response = await authenticatedFetch("/api/billing/dr-bank-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const payload = (await response.json().catch(() => ({}))) as DrBankInvoiceResponse & { error?: string };
      if (!response.ok || !payload.referenceCode) {
        throw new Error(payload.error ?? "Unable to create pending bank transfer invoice.");
      }
      setDrInvoiceState(payload);
      if (payload.bankConfig.accounts[0]?.bankName) {
        setSelectedBankName(payload.bankConfig.accounts[0].bankName);
      }
    } catch (caught) {
      setDrError(caught instanceof Error ? caught.message : "Unable to load transfer instructions.");
    } finally {
      setDrLoading(false);
    }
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

  const handleCopyAccountNumber = async (accountNumber: string, key: string) => {
    if (!accountNumber || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedAccountKey(key);
      window.setTimeout(() => setCopiedAccountKey(null), 2500);
    } catch {
      setCopiedAccountKey(null);
    }
  };

  const openCardWaitlist = (selection: CardWaitlistSelection) => {
    setWaitlistNotice(null);
    setWaitlistEmail((prev) => prev || user?.email || "");
    setWaitlistSelection(selection);
  };

  const handleSubmitCardWaitlist = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!waitlistSelection) return;
    const trimmedEmail = waitlistEmail.trim();
    if (!trimmedEmail) {
      setWaitlistNotice({
        tone: "error",
        title: "Email required",
        body: "Enter the email address where we should notify you when card checkout opens.",
      });
      return;
    }

    setWaitlistSubmitting(true);
    setWaitlistNotice(null);
    try {
      const response = await authenticatedFetch("/api/billing/card-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          planKey: waitlistSelection.planKey,
          market: waitlistSelection.market,
          billingCycle: waitlistSelection.billingCycle,
          product: waitlistSelection.product,
          sourceSurface: "learn-billing",
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        alreadyRegistered?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to save your waitlist request.");
      }
      setWaitlistNotice({
        tone: "success",
        title: payload.alreadyRegistered ? "You are already on the waitlist" : "Added to the card checkout waitlist",
        body: `We will notify ${trimmedEmail} as soon as international card checkout opens for ${waitlistSelection.label}. Need access now in the DR? Use 0%-fee DR Bank Transfer.`,
      });
    } catch (caught) {
      setWaitlistNotice({
        tone: "error",
        title: "Unable to join waitlist",
        body: caught instanceof Error ? caught.message : "Please try again in a moment.",
      });
    } finally {
      setWaitlistSubmitting(false);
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
        body: "Please sign in to your Lurexa account first so we can attach your subscription or Prepaid Live Coaching Pack directly to your Learner Model.",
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
          title: "International card checkout is opening soon",
          body: "Card checkout is not yet active in this environment. In the Dominican Republic, you can activate immediately via 0%-fee DR Bank Transfer or start a 7-day no-card Plus trial.",
        });
        return;
      }

      if (!response.ok || (!body.checkoutUrl && !body.transactionId)) {
        throw new Error(body.error ?? "Unable to initialize card checkout.");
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
        title: "Unable to start card checkout",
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
          ? `Your no-card trial is active until ${formatShortDate(body.trial.expiresAt)} (${body.trial.aiTurnsCap} guided turns & ${body.trial.voiceMinutesCap} voice mins included).`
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
        body: "Sign in to your Lurexa account to open your card billing and invoice portal.",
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
          title: "No card billing profile yet",
          body: body.error ?? "Your account does not have an active international card subscription yet. Invoices appear here once card billing opens and you subscribe.",
        });
        return;
      }

      if (response.status === 503 && body.code === "paddle_not_configured") {
        setNotice({
          tone: "info",
          title: "Card portal not yet provisioned",
          body: "International card billing credentials are not configured in this environment yet.",
        });
        return;
      }

      if (!response.ok || !body.portalUrl) {
        throw new Error(body.error ?? "Unable to open billing portal.");
      }

      window.location.assign(body.portalUrl);
    } catch (caught) {
      setNotice({
        tone: "error",
        title: "Unable to open billing portal",
        body: caught instanceof Error ? caught.message : "An unexpected error occurred.",
      });
    } finally {
      setOpeningPortal(false);
    }
  };

  const buildBusinessQuoteMailtoUrl = () => {
    const lines = [
      "Hello Lurexa team, I would like a Lurexa Business / School institutional quote.",
      user?.email ? `Contact Email: ${user.email}` : "",
    ].filter(Boolean);
    return `mailto:billing@lurexa.org?subject=${encodeURIComponent("Lurexa Business / School Quote Request")}&body=${encodeURIComponent(lines.join("\n"))}`;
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

  const isBasicSelected = selectedPlanParam === "basic";
  const isPlusRecommended = selectedPlanParam === "plus" || selectedPlanParam === "learn_plus";
  const isCoachPlusSelected = selectedPlanParam === "coach_plus";
  const isUltraRecommended = selectedPlanParam === "ultra";
  const isSchoolSelected = selectedPlanParam === "school_student_upgrade";
  const isTeachProSelected = selectedPlanParam === "teach_pro";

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
          {!CARD_CHECKOUT_ENABLED
            ? billingCycle === "annual"
              ? `Annual equivalent (${formatUsd(usd * 12)}/yr) · Card waitlist open`
              : "US Diaspora / Global USD · Card waitlist open"
            : billingCycle === "annual"
              ? `Billed annually (${formatUsd(usd * 12)}/yr)`
              : "US Diaspora / Global USD"}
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
      {PADDLE_CLIENT_TOKEN && CARD_CHECKOUT_ENABLED ? (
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
                  ? "Precios duales para RD y el extranjero: transferencias locales RD$ sin comisión activas ahora y práctica de voz guiada de alta claridad."
                  : isFr
                    ? "Tarification double marché : virements locaux RD$ sans frais disponibles dès maintenant et pratique vocale guidée haute clarté."
                    : "Dual-market pricing with 0%-fee DR Bank Transfers active now, natural guided spoken playback, and structured live coaching packs."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1 shadow-xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
            </div>
            {user && CARD_CHECKOUT_ENABLED ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={openingPortal}
                onClick={() => void handleOpenPaddlePortal()}
              >
                {isEs ? "Gestionar facturación" : isFr ? "Gérer la facturation" : "Manage Billing & Invoices"}
              </Button>
            ) : !user ? (
              <Link
                href="/login?next=/billing"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-primary)]/40 bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-extrabold text-[var(--lx-primary)] shadow-sm transition hover:border-[var(--lx-primary)]"
              >
                {isEs ? "Iniciar sesión →" : isFr ? "Se connecter →" : "Sign In to Checkout →"}
              </Link>
            ) : null}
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
                Includes {trialStatus.trial.aiTurnsCap} guided turns and {trialStatus.trial.voiceMinutesCap} voice minutes. Upgrade anytime below to keep uninterrupted progress.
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
                  ? CARD_CHECKOUT_ENABLED ? "Diáspora US / Global (USD · Tarjeta)" : "Diáspora US / Global (USD · Lista de espera)"
                  : isFr
                    ? CARD_CHECKOUT_ENABLED ? "Diaspora US / Global (USD · Carte)" : "Diaspora US / Global (USD · Liste d'attente)"
                    : CARD_CHECKOUT_ENABLED ? "US Diaspora / Global (USD · Card)" : "US Diaspora / Global (USD · Waitlist)"}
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
              ? `Instant 0%-fee DR Bank Transfer via local Dominican banks (1 USD = RD$${FX_DOP_PER_USD.toFixed(2)}). ${DR_BANK_ACTIVATION_SLA.en}`
              : CARD_CHECKOUT_ENABLED
                ? "Instant USD card, Apple Pay, and PayPal checkout."
                : "International USD card checkout is opening soon. Join the waitlist on any plan below, or switch to DR Bank Transfer (RD$) for immediate activation."}
          </p>
        </section>

        {/* Pre-MoR US Market Notice */}
        {!CARD_CHECKOUT_ENABLED && market === "us" ? (
          <section
            role="status"
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100"
          >
            <div className="space-y-0.5">
              <p className="font-black">International card checkout is completing onboarding</p>
              <p className="opacity-90">
                Leave your email on any plan below to get priority notice the moment USD card checkout opens. In the Dominican Republic, 0%-fee DR Bank Transfer is live immediately.
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setMarket("dr")}>
              Switch to DR Bank Transfer (RD$) →
            </Button>
          </section>
        ) : null}

        {/* Asymmetric Dual-Door Individual Plans Grid */}
        <section aria-label="Individual plans" className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {/* Lurexa Basic */}
          <div id="plan-card-basic" className="flex">
            <Card
              title={basicPricing.name}
              subtitle="Oral placement diagnostic & foundational A1 trial."
              action={<Badge variant={isBasicSelected ? "info" : "default"}>{isBasicSelected ? "Selected" : "Free"}</Badge>}
              className={`flex w-full flex-col justify-between ${
                isBasicSelected ? "border-2 border-[var(--lx-primary)] shadow-lg" : "border border-[var(--lx-border)]"
              }`}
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
                    "25 voice minutes/month (natural guided spoken playback)",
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
          </div>

          {/* Lurexa Learn Plus */}
          <div id="plan-card-learn_plus" className="flex">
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
              className={`flex w-full flex-col justify-between ${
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
                      "60 voice minutes/month (natural guided spoken playback)",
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
                        variant="primary"
                        className="w-full"
                        onClick={() => void openDrCheckout("learn_plus_monthly")}
                      >
                        Pay via DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS.learn_plus_monthly.amountDop)}/mo · 0% Fee) →
                      </Button>
                      {CARD_CHECKOUT_ENABLED ? (
                        <Button
                          type="button"
                          variant="secondary"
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
                            ? "Pay Annual by Card →"
                            : "Pay Quarterly ($19.99/qtr · Card) →"}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          onClick={() =>
                            openCardWaitlist({
                              planKey: "learn_plus",
                              label: "Lurexa Learn Plus",
                              market: "dr",
                              billingCycle,
                              product: "LEARN",
                            })
                          }
                        >
                          Join International Card Waitlist →
                        </Button>
                      )}
                    </>
                  ) : CARD_CHECKOUT_ENABLED ? (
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
                        ? `Subscribe Annual (${formatUsd(learnPlusPricing.usAnnualMonthlyUsd ?? 10.83)}/mo) →`
                        : `Subscribe Monthly (${formatUsd(learnPlusPricing.usMonthlyUsd ?? 12.99)}/mo) →`}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      onClick={() =>
                        openCardWaitlist({
                          planKey: "learn_plus",
                          label: "Lurexa Learn Plus (USD)",
                          market: "us",
                          billingCycle,
                          product: "LEARN",
                        })
                      }
                    >
                      Join International Card Waitlist →
                    </Button>
                  )}
                  {renderTrialButton("learn_plus")}
                </div>
              </div>
            </Card>
          </div>

          {/* Lurexa Coach Plus */}
          <div id="plan-card-coach_plus" className="flex">
            <Card
              title={coachPlusPricing.name}
              subtitle="Guided pronunciation & workplace speaking simulations."
              action={<Badge variant={isCoachPlusSelected ? "info" : "info"}>{isCoachPlusSelected ? "Selected Plan" : "Speaking Simulations"}</Badge>}
              className={`flex w-full flex-col justify-between ${
                isCoachPlusSelected
                  ? "border-2 border-[var(--lx-primary)] shadow-lg"
                  : "border border-[var(--lx-border)]"
              }`}
            >
              <div className="flex flex-1 flex-col justify-between space-y-5 pt-4">
                <div className="flex min-h-[88px] flex-col justify-end border-b border-[var(--lx-border)] pb-4">
                  {renderPlanPrice("coach_plus")}
                </div>

                <div className="flex-1 space-y-4">
                  <ul className="space-y-2.5 text-xs text-[var(--lx-ink)]">
                    {[
                      "300 automated speech & intelligibility feedback turns/month",
                      "180 voice minutes/month (studio-quality guided spoken playback)",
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
                        variant="primary"
                        className="w-full"
                        onClick={() => void openDrCheckout("coach_plus_monthly")}
                      >
                        Pay via DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS.coach_plus_monthly.amountDop)}/mo · 0% Fee) →
                      </Button>
                      {CARD_CHECKOUT_ENABLED ? (
                        <Button
                          type="button"
                          variant="secondary"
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
                            ? "Pay Annual by Card →"
                            : "Pay Quarterly ($21.99/qtr · Card) →"}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          onClick={() =>
                            openCardWaitlist({
                              planKey: "coach_plus",
                              label: "Lurexa Coach Plus",
                              market: "dr",
                              billingCycle,
                              product: "COACH",
                            })
                          }
                        >
                          Join International Card Waitlist →
                        </Button>
                      )}
                    </>
                  ) : CARD_CHECKOUT_ENABLED ? (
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
                        ? `Subscribe Annual (${formatUsd(coachPlusPricing.usAnnualMonthlyUsd ?? 12.49)}/mo) →`
                        : `Subscribe Monthly (${formatUsd(coachPlusPricing.usMonthlyUsd ?? 14.99)}/mo) →`}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      onClick={() =>
                        openCardWaitlist({
                          planKey: "coach_plus",
                          label: "Lurexa Coach Plus (USD)",
                          market: "us",
                          billingCycle,
                          product: "COACH",
                        })
                      }
                    >
                      Join International Card Waitlist →
                    </Button>
                  )}
                  {renderTrialButton("coach_plus")}
                </div>
              </div>
            </Card>
          </div>

          {/* Lurexa Ultra */}
          <div id="plan-card-ultra" className="flex">
            <Card
              title={ultraPricing.name}
              subtitle="Full cross-product Learn + Coach access with all 6 Career Tracks and deeper Learner Model adaptation."
              action={
                isUltraRecommended ? (
                  <Badge variant="success">Recommended · All Access</Badge>
                ) : (
                  <Badge variant="success">Best Value</Badge>
                )
              }
              className="relative flex w-full flex-col justify-between border-2 border-[var(--lx-primary)] shadow-xl"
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
                    "360 voice mins/mo (studio-quality playback + up to 60 mins live speaking audio)",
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
                        onClick={() => void openDrCheckout("ultra_monthly")}
                      >
                        Pay via DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS.ultra_monthly.amountDop)}/mo · 0% Fee) →
                      </Button>
                      {CARD_CHECKOUT_ENABLED ? (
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
                            ? "Pay Annual by Card →"
                            : "Pay Monthly by Card →"}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          onClick={() =>
                            openCardWaitlist({
                              planKey: "ultra",
                              label: "Lurexa Ultra",
                              market: "dr",
                              billingCycle,
                              product: "LEARN",
                            })
                          }
                        >
                          Join International Card Waitlist →
                        </Button>
                      )}
                    </>
                  ) : CARD_CHECKOUT_ENABLED ? (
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
                        ? `Subscribe Ultra Annual (${formatUsd(ultraPricing.usAnnualMonthlyUsd ?? 20.83)}/mo) →`
                        : `Subscribe Ultra Monthly (${formatUsd(ultraPricing.usMonthlyUsd ?? 24.99)}/mo) →`}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      onClick={() =>
                        openCardWaitlist({
                          planKey: "ultra",
                          label: "Lurexa Ultra (USD)",
                          market: "us",
                          billingCycle,
                          product: "LEARN",
                        })
                      }
                    >
                      Join International Card Waitlist →
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          </div>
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
                  drBankPlanId: "guided_pod_monthly" as const,
                  entry: guidedPodPricing,
                  badge: "4× 50m Live Pods / mo",
                  bullets: [
                    "Full Lurexa Ultra (Learn + Coach + Guided HD Voice + all 6 Career Tracks)",
                    "4 monthly Guided Pod live sessions (small-group 50-min speaking pods, max 6 seats)",
                    "Automatic monthly session allowance renewal each billing cycle",
                  ],
                },
                {
                  planKey: "guided_1on1_tactical" as const,
                  priceKey: "guided_1on1_tactical_us_monthly" as const,
                  drBankPlanId: "guided_1on1_tactical_monthly" as const,
                  entry: guidedTacticalPricing,
                  badge: "4× 25m 1:1 / mo",
                  bullets: [
                    "Full Lurexa Ultra (Learn + Coach + Guided HD Voice + all 6 Career Tracks)",
                    "4 monthly 25-minute 1:1 tactical live coaching sessions",
                    "Focused pronunciation, BPO/interview drills & Mind pre-class brief",
                  ],
                },
                {
                  planKey: "guided_1on1_intensive" as const,
                  priceKey: "guided_1on1_intensive_us_monthly" as const,
                  drBankPlanId: "guided_1on1_intensive_monthly" as const,
                  entry: guidedIntensivePricing,
                  badge: "4× 50m 1:1 / mo",
                  bullets: [
                    "Full Lurexa Ultra (Learn + Coach + Guided HD Voice + all 6 Career Tracks)",
                    "4 monthly 50-minute 1:1 intensive live coaching sessions",
                    "Deep CEFR progression, capstone prep & dedicated Mind brief tracking",
                  ],
                },
              ] as const
            ).map((guided) => {
              const isSelected = selectedPlanParam === guided.planKey;
              const usDisplay = formatUsd(guided.entry.usMonthlyUsd ?? 0);
              const drDop = guided.entry.drMonthlyDop ?? DR_BANK_TRANSFER_PLANS[guided.drBankPlanId].amountDop;
              return (
                <div
                  key={guided.planKey}
                  id={`plan-card-${guided.planKey}`}
                  className={isSelected ? "rounded-3xl ring-2 ring-[var(--lx-primary)] ring-offset-2 ring-offset-[var(--lx-canvas)]" : ""}
                >
                  <Card
                    title={guided.entry.name}
                    subtitle={guided.entry.summary}
                    action={<Badge variant="info">{guided.badge}</Badge>}
                    className="flex h-full flex-col justify-between border border-[var(--lx-border)] bg-[var(--lx-canvas)]/60"
                  >
                    <div className="flex flex-1 flex-col justify-between space-y-4 pt-3">
                      <div className="border-b border-[var(--lx-border)] pb-3">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
                            {market === "dr" ? formatDop(drDop) : usDisplay}
                          </span>
                          <span className="text-xs font-bold text-[var(--lx-muted)]">
                            {market === "dr" ? "/ mo" : "/ mo USD"}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-[var(--lx-muted)]">
                          {market === "dr"
                            ? `~${formatUsd(drDop / FX_DOP_PER_USD)}/mo · 0% DR bank fee`
                            : `Local DR equivalent: ${formatDop(drDop)}/mo`}
                        </p>
                      </div>

                      <ul className="flex-1 space-y-2 text-xs text-[var(--lx-ink)]">
                        {guided.bullets.map((bullet) => (
                          <li key={bullet} className="flex items-start gap-2">
                            <span className="shrink-0 font-bold text-emerald-600">✓</span>
                            <span className="leading-snug">{bullet}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="space-y-2 border-t border-[var(--lx-border)] pt-3">
                        {market === "dr" ? (
                          <>
                            <Button
                              type="button"
                              variant="primary"
                              className="w-full"
                              onClick={() => void openDrCheckout(guided.drBankPlanId)}
                            >
                              DR Bank Transfer ({formatDop(drDop)}/mo) →
                            </Button>
                            {CARD_CHECKOUT_ENABLED ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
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
                                Pay by Card ({usDisplay}/mo USD) →
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="w-full"
                                onClick={() =>
                                  openCardWaitlist({
                                    planKey: guided.planKey,
                                    label: guided.entry.name,
                                    market: "dr",
                                    billingCycle: "monthly",
                                    product: "LEARN",
                                  })
                                }
                              >
                                Join International Card Waitlist →
                              </Button>
                            )}
                          </>
                        ) : CARD_CHECKOUT_ENABLED ? (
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
                            Start {guided.entry.name.replace("Lurexa ", "")} ({usDisplay}/mo) →
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="primary"
                            className="w-full"
                            onClick={() =>
                              openCardWaitlist({
                                planKey: guided.planKey,
                                label: `${guided.entry.name} (USD)`,
                                market: "us",
                                billingCycle: "monthly",
                                product: "LEARN",
                              })
                            }
                          >
                            Join International Card Waitlist →
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                </div>
              );
            })}
          </div>

          {/* 5 Prepaid Live Coaching Packs & Async Teacher Review Pack */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-black text-[var(--lx-ink)]">
                Prepaid Live Coaching Packs &amp; Async Teacher Review Pack (No Subscription Required)
              </h3>
              <span className="text-xs text-[var(--lx-muted)]">
                Single packs expire in 60 days · 4-packs expire in 90 days · Bookable in{" "}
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
                    {market === "dr" && pack.drBankPlanId ? (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          className="w-full"
                          onClick={() => void openDrCheckout(pack.drBankPlanId!)}
                        >
                          DR Bank ({formatDop(DR_BANK_TRANSFER_PLANS[pack.drBankPlanId].amountDop)})
                        </Button>
                        {CARD_CHECKOUT_ENABLED ? (
                          <Button
                            type="button"
                            variant="secondary"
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
                            Buy Pack ({formatUsd(pack.usdPrice)} · Card)
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="w-full"
                            onClick={() =>
                              openCardWaitlist({
                                planKey: pack.id,
                                label: pack.title,
                                market: "dr",
                                billingCycle: "one_time",
                                product: "LEARN",
                              })
                            }
                          >
                            Card Waitlist
                          </Button>
                        )}
                      </>
                    ) : CARD_CHECKOUT_ENABLED ? (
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
                        Buy Pack ({formatUsd(pack.usdPrice)})
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        className="w-full"
                        onClick={() =>
                          openCardWaitlist({
                            planKey: pack.id,
                            label: `${pack.title} (USD)`,
                            market,
                            billingCycle: "one_time",
                            product: "LEARN",
                          })
                        }
                      >
                        Join Card Waitlist ({formatUsd(pack.usdPrice)})
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* School Student Upgrade RD$300/mo Callout */}
        <section
          id="plan-card-school_student_upgrade"
          aria-label="School Student Upgrade offer"
          className={`rounded-3xl border-2 bg-gradient-to-br from-emerald-50/80 via-[var(--lx-surface)] to-[var(--lx-surface)] p-6 shadow-md dark:from-emerald-950/30 sm:p-8 ${
            isSchoolSelected ? "border-[var(--lx-primary)] ring-2 ring-[var(--lx-primary)]/40" : "border-emerald-500/40"
          }`}
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Enrolled Dominican School Students</Badge>
                <Badge variant="info">{formatDop(schoolPricing.drMonthlyDop ?? 300)}/mo (~$4.88/mo)</Badge>
              </div>
              <h2 className="text-xl font-black tracking-tight text-[var(--lx-ink)] sm:text-2xl">
                {SCHOOL_STUDENT_UPGRADE_OFFER.name} — {formatDop(schoolPricing.drMonthlyDop ?? 300)}/month
              </h2>
              <p className="text-xs leading-5 text-[var(--lx-muted)] sm:text-sm">
                Built for students enrolled in partner Dominican schools: unlocks Full Learn + Coach, all 6 Career &amp; Industry Tracks, Cross-Product Mind Sync, 1,000 AI turns/mo, 150 Standard HD voice mins/mo, and unlimited offline caching (excludes real-time streaming audio).
              </p>
            </div>
            <div className="shrink-0">
              <Button
                type="button"
                variant="primary"
                onClick={() => void openDrCheckout("school_student_upgrade")}
              >
                Activate Student Upgrade ({formatDop(schoolPricing.drMonthlyDop ?? 300)}/mo) →
              </Button>
            </div>
          </div>
        </section>

        {/* Lurexa Teach Pro & Lurexa Business / Schools */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div
            id="plan-card-teach_pro"
            className={isTeachProSelected ? "rounded-3xl ring-2 ring-[var(--lx-primary)] ring-offset-2 ring-offset-[var(--lx-canvas)]" : ""}
          >
            <Card
              title={TEACH_PRO_OFFER.name}
              subtitle="Standalone educator professional development, CEFR growth, and verified credentials."
              action={<Badge variant="info">teach.lurexa.org</Badge>}
              className="flex h-full flex-col justify-between border border-[var(--lx-border)]"
            >
              <div className="flex flex-1 flex-col justify-between space-y-5 pt-3">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl font-black text-[var(--lx-ink)]">
                      {market === "dr"
                        ? `${formatDop(teachProPricing.drMonthlyDop ?? 550)}/mo`
                        : `${formatUsd(
                            billingCycle === "annual"
                              ? (teachProPricing.usAnnualMonthlyUsd ?? 12.49)
                              : (teachProPricing.usMonthlyUsd ?? 14.99),
                          )}/mo`}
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
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => void openDrCheckout("teach_pro_monthly")}
                      >
                        DR Bank Transfer ({formatDop(teachProPricing.drMonthlyDop ?? 550)}/mo)
                      </Button>
                      {!CARD_CHECKOUT_ENABLED ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() =>
                            openCardWaitlist({
                              planKey: "teach_pro",
                              label: "Lurexa Teach Pro",
                              market: "dr",
                              billingCycle,
                              product: "TEACH",
                            })
                          }
                        >
                          Card Waitlist
                        </Button>
                      ) : null}
                    </>
                  ) : CARD_CHECKOUT_ENABLED ? (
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
                        ? `Subscribe Teach Pro Annual (${formatUsd(teachProPricing.usAnnualMonthlyUsd ?? 12.49)}/mo) →`
                        : `Subscribe Teach Pro (${formatUsd(teachProPricing.usMonthlyUsd ?? 14.99)}/mo) →`}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() =>
                        openCardWaitlist({
                          planKey: "teach_pro",
                          label: "Lurexa Teach Pro (USD)",
                          market: "us",
                          billingCycle,
                          product: "TEACH",
                        })
                      }
                    >
                      Join International Card Waitlist →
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
          </div>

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
                  href={buildBusinessQuoteMailtoUrl()}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
                >
                  Request Institutional Quote →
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
                  {formatDop(drInvoiceState?.invoice.amountDop ?? selectedDrPlan.amountDop)}
                </p>
              </div>
              <div className="text-right">
                <Badge variant="success">0% Bank Fee</Badge>
                <p className="mt-1 text-[11px] font-semibold text-[var(--lx-muted)]">
                  ~{formatUsd((drInvoiceState?.invoice.amountDop ?? selectedDrPlan.amountDop) / FX_DOP_PER_USD)} USD (1 USD = RD${FX_DOP_PER_USD.toFixed(2)})
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--lx-info)]/30 bg-[var(--lx-info-surface)]/70 p-3 text-[11px] font-medium text-[var(--lx-ink)]">
              <strong className="font-black">Activation SLA:</strong> {DR_BANK_ACTIVATION_SLA.en}
            </div>

            {drLoading ? (
              <p className="text-xs font-semibold text-[var(--lx-muted)]">
                Creating your pending verification invoice and loading bank transfer instructions…
              </p>
            ) : drError ? (
              <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
                <p className="font-black">Unable to load transfer instructions</p>
                <p className="mt-1">{drError}</p>
              </div>
            ) : (
              <>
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
                    {drInvoiceState?.invoice.id
                      ? `Pending verification invoice logged (${drInvoiceState.invoice.id}) for ${user?.email ?? user?.uid}.`
                      : user
                        ? `Linked to your Lurexa account (${user.email ?? user.uid}).`
                        : "Sign in first so your reference code links directly to your Lurexa account."}
                  </p>
                </div>

                {/* Bank Accounts (Server-Driven, zero placeholders) */}
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                    2. Select a Dominican Bank Account
                  </p>
                  {serverAccounts.length > 0 ? (
                    <div className="space-y-2">
                      {serverAccounts.map((account) => {
                        const acctKey = `${account.bankName}-${account.accountNumber}`;
                        const isChosen = activeBankName === account.bankName;
                        return (
                          <div
                            key={acctKey}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedBankName(account.bankName)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedBankName(account.bankName);
                              }
                            }}
                            className={`w-full cursor-pointer rounded-2xl border p-3 text-left transition ${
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
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <p className="font-mono text-xs font-bold text-[var(--lx-ink)]">
                                {account.accountNumber}
                              </p>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void handleCopyAccountNumber(account.accountNumber, acctKey);
                                }}
                              >
                                {copiedAccountKey === acctKey ? "Copied ✓" : "Copy account"}
                              </Button>
                            </div>
                            {account.rncOrId ? (
                              <p className="mt-0.5 text-[10px] text-[var(--lx-muted)]">
                                RNC / ID: {account.rncOrId}
                              </p>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100">
                      Your reference code is ready. Confirm live Dominican bank account details with our billing desk via{" "}
                      <a href={whatsappReceiptUrl || mailtoFallbackUrl} className="font-black underline">
                        {whatsappReceiptUrl ? "official WhatsApp" : "billing@lurexa.org"}
                      </a>{" "}
                      before sending your transfer.
                    </div>
                  )}
                </div>

                {/* 1-Tap Receipt CTA */}
                <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
                  <p className="text-[11px] text-[var(--lx-muted)]">
                    3. Send a screenshot of your transfer receipt. Our admin team activates your canonical Lurexa entitlement immediately after verification.
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setSelectedDrPlanId(null)}
                    >
                      Close
                    </Button>
                    {whatsappReceiptUrl ? (
                      <a
                        href={whatsappReceiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                      >
                        Send Receipt via WhatsApp →
                      </a>
                    ) : (
                      <a
                        href={mailtoFallbackUrl}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                      >
                        Email Receipt to billing@lurexa.org →
                      </a>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </Modal>
      ) : null}

      {/* International Card Checkout Waitlist Modal */}
      <Modal
        isOpen={waitlistSelection !== null}
        onClose={() => setWaitlistSelection(null)}
        title={`Card Checkout Waitlist — ${waitlistSelection?.label ?? ""}`}
      >
        <form onSubmit={(event) => void handleSubmitCardWaitlist(event)} className="space-y-4 pt-1 text-xs">
          <p className="leading-5 text-[var(--lx-muted)]">
            International USD card checkout is currently completing payment-processor onboarding. Enter your email and we will notify you first as soon as card checkout opens for <strong>{waitlistSelection?.label}</strong>.
          </p>
          <div className="space-y-1.5">
            <label htmlFor="learn-card-waitlist-email" className="block font-bold text-[var(--lx-ink)]">
              Email address
            </label>
            <input
              id="learn-card-waitlist-email"
              type="email"
              required
              autoComplete="email"
              value={waitlistEmail}
              onChange={(event) => setWaitlistEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2.5 text-xs text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-primary)]"
            />
          </div>
          {waitlistNotice ? (
            <div
              role={waitlistNotice.tone === "error" ? "alert" : "status"}
              className={`rounded-xl border p-3 text-xs ${
                waitlistNotice.tone === "success"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100"
              }`}
            >
              <p className="font-black">{waitlistNotice.title}</p>
              <p className="mt-1 opacity-90">{waitlistNotice.body}</p>
            </div>
          ) : null}
          <div className="flex flex-col gap-2 border-t border-[var(--lx-border)] pt-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setWaitlistSelection(null)}>
              Close
            </Button>
            <Button type="submit" variant="primary" isLoading={waitlistSubmitting}>
              Notify Me When Card Opens →
            </Button>
          </div>
        </form>
      </Modal>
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
