"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useSearchParams } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { Card } from "@lurexa/ui/Card";
import { Modal } from "@lurexa/ui/Modal";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";
import {
  DR_BANK_ACTIVATION_SLA,
  FX_DOP_PER_USD,
  buildDrBankReferenceCode,
  type DrBankAccountInfo,
} from "@lurexa/backend/billing/dr-bank-transfer";
import { V2_PPP_PRICING_CATALOG } from "@lurexa/types";
import { TeachShell } from "../components/TeachShell";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { teachAuthenticatedFetch } from "../../lib/authenticated-fetch";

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

type TeachCommercialTier =
  | "teach_starter"
  | "teach_pro"
  | "teach_for_schools"
  | "educator_teach_grant";

interface TeachProPricingSnapshot {
  drMonthlyUsd: number;
  drMonthlyDop: number;
  drQuarterlyUsd: number;
  drAnnualUsd: number;
  usMonthlyUsd: number;
  usAnnualUsd: number;
  capstoneReviewUsdRange: string;
}

interface TeachCommercialAccessView {
  userId: string;
  tier: TeachCommercialTier;
  canAccessAllCourses: boolean;
  canIssueCredentials: boolean;
  monthlySimulatorTurns: number;
  monthlySimulatorVoiceMinutes: number;
  ultraBridgeDiscountEligible: boolean;
  ultraBridgeDiscountPercent: 0 | 25;
  pricing: TeachProPricingSnapshot;
  source: string;
  expiresAt?: string;
}

type TeachPaddlePriceKey =
  | "teach_pro_us_monthly"
  | "teach_pro_us_annual"
  | "teach_pro_us_monthly_ultra25"
  | "teach_pro_us_annual_ultra25"
  | "teach_pro_dr_quarterly"
  | "teach_pro_dr_annual"
  | "teach_capstone_review_us";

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

interface TeachDrBankResponse {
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

const TEACH_PRO_CATALOG = V2_PPP_PRICING_CATALOG.teach_pro;

const DEFAULT_PRICING: TeachProPricingSnapshot = {
  drMonthlyUsd: Number(((TEACH_PRO_CATALOG.drMonthlyDop ?? 550) / FX_DOP_PER_USD).toFixed(2)),
  drMonthlyDop: TEACH_PRO_CATALOG.drMonthlyDop ?? 550,
  drQuarterlyUsd: 24.99,
  drAnnualUsd: 79,
  usMonthlyUsd: TEACH_PRO_CATALOG.usMonthlyUsd ?? 14.99,
  usAnnualUsd: Number(((TEACH_PRO_CATALOG.usAnnualMonthlyUsd ?? 12.49) * 12).toFixed(2)),
  capstoneReviewUsdRange: "$19–$39",
};

function formatDop(amount: number): string {
  return `RD$${Math.round(amount).toLocaleString("en-US")}`;
}

function formatUsd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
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

function getTierDisplayMeta(tier: TeachCommercialTier): {
  label: string;
  badgeVariant: "default" | "success" | "warning" | "info";
  summary: string;
} {
  switch (tier) {
    case "teach_pro":
      return {
        label: "Lurexa Teach Pro",
        badgeVariant: "success",
        summary:
          "Full access to all 6 hydrated PD courses (T1–T5 + Contrastive Multi-L1 Phonology), 1,000 Classroom Simulator turns/mo, 60 simulator voice mins/mo, and verified LTX credential issuance.",
      };
    case "teach_for_schools":
      return {
        label: "Teach for Schools",
        badgeVariant: "info",
        summary:
          "Institutional educator seat active through your school contract with full PD curriculum, admin.lurexa.org governance, insight.lurexa.org analytics, and verified LTX credential issuance.",
      };
    case "educator_teach_grant":
      return {
        label: "Verified Educator Grant (educator.teach_grant)",
        badgeVariant: "success",
        summary:
          "Full Lurexa Teach Pro educator access granted via verified educator benefit (educator.teach_grant), including all 6 PD courses, simulator quotas, and LTX credentials.",
      };
    case "teach_starter":
    default:
      return {
        label: "Teach Starter",
        badgeVariant: "warning",
        summary:
          "Free preview access active: Provisional Educator Diagnostic, T1 Module 1 preview, and 25 Classroom Simulator turns/mo. Upgrade to Teach Pro to unlock all 6 PD courses and LTX credential issuance.",
      };
  }
}

function TeachBillingContent() {
  const searchParams = useSearchParams();
  const planParam = (searchParams.get("plan") ?? "").trim().toLowerCase();
  const marketParam = (searchParams.get("market") ?? "").trim().toLowerCase();
  const checkoutParam = (searchParams.get("checkout") ?? "").trim().toLowerCase();
  const { user, loading: authLoading } = useTeachAuth();

  const [market, setMarket] = useState<MarketMode>(() => (marketParam === "us" ? "us" : "dr"));
  const [accessState, setAccessState] = useState<{
    uid: string;
    access: TeachCommercialAccessView | null;
  } | null>(null);
  const [activeCheckoutKey, setActiveCheckoutKey] = useState<TeachPaddlePriceKey | null>(null);
  const [drModalOpen, setDrModalOpen] = useState(false);
  const [drLoading, setDrLoading] = useState(false);
  const [drError, setDrError] = useState<string | null>(null);
  const [drInvoiceState, setDrInvoiceState] = useState<TeachDrBankResponse | null>(null);
  const [selectedBankName, setSelectedBankName] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedAccountKey, setCopiedAccountKey] = useState<string | null>(null);
  const [checkoutPolicyAccepted, setCheckoutPolicyAccepted] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistPlanKey, setWaitlistPlanKey] = useState("teach_pro");
  const [waitlistLabel, setWaitlistLabel] = useState("Lurexa Teach Pro");
  const [waitlistCycle, setWaitlistCycle] = useState<"monthly" | "annual" | "one_time">("monthly");
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistNotice, setWaitlistNotice] = useState<InlineNotice | null>(null);
  const [notice, setNotice] = useState<InlineNotice | null>(() =>
    checkoutParam === "success"
      ? {
          tone: "success",
          title: "Checkout submitted",
          body: "Your card payment was submitted. Lurexa Core synchronizes your Teach Pro entitlement or capstone evaluation automatically once the verified webhook completes.",
        }
      : null,
  );

  useEffect(() => {
    if (!user) return;
    let active = true;
    const currentUid = user.uid;

    teachAuthenticatedFetch("/api/teach/entitlements", { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (!response.ok) {
          setAccessState({ uid: currentUid, access: null });
          return;
        }
        const data = (await response.json()) as { access?: TeachCommercialAccessView };
        if (active) {
          setAccessState({ uid: currentUid, access: data.access ?? null });
        }
      })
      .catch(() => {
        if (active) {
          setAccessState({ uid: currentUid, access: null });
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!planParam || typeof document === "undefined") return;
    const timer = window.setTimeout(() => {
      scrollToElementRespectingMotion(document.getElementById(`teach-plan-${planParam}`), "center");
    }, 120);
    return () => window.clearTimeout(timer);
  }, [planParam]);

  const loadingAccess = Boolean(user && accessState?.uid !== user.uid);
  const access = user && accessState?.uid === user.uid ? accessState.access : null;
  const userEmail = user?.email ?? undefined;
  const userUid = user?.uid;

  const ultraDiscount = access?.ultraBridgeDiscountEligible === true;
  const pricing = access?.pricing ?? DEFAULT_PRICING;
  const activeTier: TeachCommercialTier = access?.tier ?? "teach_starter";
  const hasFullTeachAccess = activeTier !== "teach_starter";
  const tierMeta = getTierDisplayMeta(activeTier);

  const drMonthlyDop = ultraDiscount ? 415 : 550;
  const drMonthlyUsd = ultraDiscount ? 6.71 : 8.95;

  const drReferenceCode = drInvoiceState?.referenceCode || buildDrBankReferenceCode(userUid || "guest", "TCH550");
  const serverAccounts = drInvoiceState?.bankConfig.accounts ?? [];
  const activeBankName = selectedBankName || serverAccounts[0]?.bankName || "";
  const whatsappReceiptUrl = drInvoiceState?.whatsappReceiptUrl || "";
  const mailtoFallbackUrl =
    drInvoiceState?.mailtoFallbackUrl
    || `mailto:billing@lurexa.org?subject=${encodeURIComponent(`Teach Pro DR Bank Transfer — ${drReferenceCode}`)}`;

  const schoolQuoteMailtoUrl = useMemo(() => {
    const lines = [
      "Hello Lurexa Team, I would like an institutional quote for Lurexa Teach for Schools.",
      `Market: ${market === "dr" ? "Dominican Republic / LATAM" : "US / Global"}`,
      ...(userEmail ? [`Contact email: ${userEmail}`] : []),
      "Interested in: Educator PD seats, admin.lurexa.org governance & insight.lurexa.org analytics.",
    ].join("\n");
    return `mailto:billing@lurexa.org?subject=${encodeURIComponent("Lurexa Teach for Schools Quote Request")}&body=${encodeURIComponent(lines)}`;
  }, [market, userEmail]);

  const handleCopyReferenceCode = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(drReferenceCode);
      }
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // Non-fatal clipboard fallback
    }
  };

  const handleCopyAccountNumber = async (accountNumber: string, key: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(accountNumber);
      }
      setCopiedAccountKey(key);
      setTimeout(() => setCopiedAccountKey(null), 2500);
    } catch {
      setCopiedAccountKey(null);
    }
  };

  const openDrCheckout = async () => {
    if (!checkoutPolicyAccepted) {
      setNotice({
        tone: "info",
        title: "Policy & age-eligibility confirmation required",
        body: "Please check the confirmation box above to confirm age eligibility (18+) and accept our Terms of Service, Privacy Policy, and Refund Policy before checking out.",
      });
      if (typeof document !== "undefined") {
        scrollToElementRespectingMotion(document.getElementById("teach-billing-policy-consent"), "center");
      }
      return;
    }

    if (!user) {
      setNotice({
        tone: "info",
        title: "Sign in required for DR bank transfer",
        body: "Please sign in with your Lurexa Educator identity first so we can link your transfer reference code and pending verification invoice to your account.",
      });
      return;
    }

    setCopiedCode(false);
    setCopiedAccountKey(null);
    setDrError(null);
    setDrInvoiceState(null);
    setSelectedBankName("");
    setDrModalOpen(true);
    setDrLoading(true);
    try {
      const response = await teachAuthenticatedFetch("/api/teach/billing/dr-bank-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => ({}))) as TeachDrBankResponse & { error?: string };
      if (!response.ok || !payload.referenceCode) {
        throw new Error(payload.error ?? "Unable to initialize DR bank transfer invoice.");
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

  const openCardWaitlist = (input: {
    planKey: string;
    label: string;
    cycle: "monthly" | "annual" | "one_time";
  }) => {
    setWaitlistNotice(null);
    setWaitlistPlanKey(input.planKey);
    setWaitlistLabel(input.label);
    setWaitlistCycle(input.cycle);
    setWaitlistEmail((prev) => prev || user?.email || "");
    setWaitlistOpen(true);
  };

  const handleSubmitWaitlist = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = waitlistEmail.trim();
    if (!trimmedEmail) {
      setWaitlistNotice({
        tone: "error",
        title: "Email required",
        body: "Please enter the email address where we should notify you when card checkout opens.",
      });
      return;
    }
    setWaitlistSubmitting(true);
    setWaitlistNotice(null);
    try {
      const response = await teachAuthenticatedFetch("/api/teach/billing/card-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          planKey: waitlistPlanKey,
          market,
          billingCycle: waitlistCycle,
          sourceSurface: "teach-billing",
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        alreadyRegistered?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to join card checkout waitlist.");
      }
      setWaitlistNotice({
        tone: "success",
        title: payload.alreadyRegistered ? "Already on the waitlist" : "Added to card checkout waitlist",
        body: `We will notify ${trimmedEmail} as soon as international card checkout opens for ${waitlistLabel}. In the DR, 0%-fee DR Bank Transfer is available now.`,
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

  const handleStartPaddleCheckout = async (priceKey: TeachPaddlePriceKey) => {
    if (!checkoutPolicyAccepted) {
      setNotice({
        tone: "info",
        title: "Policy & age-eligibility confirmation required",
        body: "Please check the confirmation box above to confirm age eligibility (18+) and accept our Terms of Service, Privacy Policy, and Refund Policy before checking out.",
      });
      if (typeof document !== "undefined") {
        scrollToElementRespectingMotion(document.getElementById("teach-billing-policy-consent"), "center");
      }
      return;
    }

    if (!user) {
      setNotice({
        tone: "info",
        title: "Sign in to continue to checkout",
        body: "Please sign in with your Lurexa Educator identity first so we can bind your Teach Pro entitlement or capstone evaluation to your account.",
      });
      return;
    }

    setActiveCheckoutKey(priceKey);
    setNotice(null);

    try {
      const returnUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/billing?checkout=success`
          : undefined;

      const response = await teachAuthenticatedFetch("/api/teach/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceKey,
          ...(returnUrl ? { returnUrl } : {}),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        transactionId?: string;
        checkoutUrl?: string;
        error?: string;
        code?: string;
      };

      if (response.status === 503 && payload.code === "paddle_not_configured") {
        setNotice({
          tone: "info",
          title: "Card checkout is opening soon",
          body:
            market === "dr"
              ? "International card checkout is not yet configured in this environment. You can activate Lurexa Teach Pro immediately via 0%-fee DR Bank Transfer below, or email billing@lurexa.org."
              : "International card checkout is not yet active in this environment. Please join the waitlist or contact billing@lurexa.org.",
        });
        return;
      }

      if (!response.ok || (!payload.checkoutUrl && !payload.transactionId)) {
        setNotice({
          tone: "error",
          title: "Unable to start checkout",
          body: payload.error ?? "We could not initialize card checkout right now. Please try again.",
        });
        return;
      }

      if (payload.transactionId && ensurePaddleInitialized()) {
        const paddle = getWindowPaddle();
        if (paddle?.Checkout?.open) {
          paddle.Checkout.open({ transactionId: payload.transactionId });
          return;
        }
      }

      if (payload.checkoutUrl) {
        window.location.assign(payload.checkoutUrl);
      }
    } catch {
      setNotice({
        tone: "error",
        title: "Network error",
        body: "Could not reach the Lurexa Teach checkout endpoint. Please check your connection and try again.",
      });
    } finally {
      setActiveCheckoutKey(null);
    }
  };

  const usMonthlyPriceKey: TeachPaddlePriceKey = ultraDiscount
    ? "teach_pro_us_monthly_ultra25"
    : "teach_pro_us_monthly";
  const usAnnualPriceKey: TeachPaddlePriceKey = ultraDiscount
    ? "teach_pro_us_annual_ultra25"
    : "teach_pro_us_annual";

  return (
    <TeachShell active="Billing">
      {PADDLE_CLIENT_TOKEN ? (
        <Script
          src="https://cdn.paddle.com/paddle/v2/paddle.js"
          strategy="afterInteractive"
          onLoad={() => {
            ensurePaddleInitialized();
          }}
        />
      ) : null}
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
        {/* Hero & Market Switcher */}
        <section className="rounded-[34px] bg-gradient-to-br from-[var(--color-brand-navy)] via-[var(--color-brand-navy)] to-[var(--lx-primary)] p-7 text-white shadow-xl sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-[var(--lx-accent)]">
                LUREXA TEACH · PLANS &amp; BILLING
              </p>
              <h1 className="mt-3 text-3xl font-black tracking-[-.045em] text-white sm:text-5xl">
                Professional educator credentials, backed by real practice.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-indigo-100">
                Lurexa Teach is the independent educator development platform for English proficiency,
                classroom methodology, AI micro-teaching simulation, and verifiable LTX credentials.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-indigo-200">
                Billing Region &amp; Currency
              </span>
              <div
                role="group"
                aria-label="Select billing market"
                className="inline-flex rounded-2xl border border-white/20 bg-white/10 p-1 backdrop-blur-xs"
              >
                <button
                  type="button"
                  aria-pressed={market === "dr"}
                  onClick={() => setMarket("dr")}
                  className={`min-h-10 rounded-xl px-4 text-xs font-extrabold transition ${
                    market === "dr"
                      ? "bg-white text-[var(--color-brand-navy)] shadow-sm"
                      : "text-indigo-100 hover:bg-white/10"
                  }`}
                >
                  Dominican Republic / LATAM (RD$ DOP)
                </button>
                <button
                  type="button"
                  aria-pressed={market === "us"}
                  onClick={() => setMarket("us")}
                  className={`min-h-10 rounded-xl px-4 text-xs font-extrabold transition ${
                    market === "us"
                      ? "bg-white text-[var(--color-brand-navy)] shadow-sm"
                      : "text-indigo-100 hover:bg-white/10"
                  }`}
                >
                  US / Global (USD)
                </button>
              </div>
              <p className="text-[11px] text-indigo-200">
                {market === "dr"
                  ? `PPP Anchor: 1 USD = RD$${FX_DOP_PER_USD.toFixed(2)} · 0%-fee DR Bank Transfer active now${CARD_CHECKOUT_ENABLED ? " or Quarterly/Annual Card" : ""}`
                  : CARD_CHECKOUT_ENABLED
                    ? "Instant card, Apple Pay & PayPal checkout"
                    : "International card checkout opening soon — join the waitlist below"}
              </p>
            </div>
          </div>
        </section>

        {/* Pre-MoR Card Waitlist Notice */}
        {!CARD_CHECKOUT_ENABLED && market === "us" ? (
          <section
            role="status"
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100"
          >
            <div className="space-y-0.5">
              <p className="font-black">International USD card checkout is opening soon</p>
              <p className="opacity-90">
                Join the waitlist on any plan below to be notified first. Paying locally in the Dominican Republic? Switch to RD$ DOP for immediate 0%-fee DR Bank Transfer activation.
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setMarket("dr")}>
              Switch to DR Bank Transfer (RD$) →
            </Button>
          </section>
        ) : null}

        {/* Ultra Bridge 25% Discount Banner */}
        {ultraDiscount ? (
          <section
            aria-label="Ultra Bridge Discount Unlocked"
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[26px] border-2 border-[var(--lx-accent)] bg-gradient-to-r from-[var(--lx-primary)]/10 via-[var(--lx-surface)] to-[var(--lx-accent)]/15 p-5 shadow-sm"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">25% Ultra Bridge Discount Unlocked</Badge>
                <span className="text-xs font-extrabold text-[var(--lx-primary)]">
                  Verified Active Ultra / Guided + B1+ Proficiency
                </span>
              </div>
              <p className="text-sm font-bold text-[var(--lx-ink)]">
                Your 25% educator bridge discount is active automatically:{" "}
                <span className="text-[var(--lx-primary)]">
                  {formatUsd(pricing.usMonthlyUsd)}/mo or {formatUsd(pricing.usAnnualUsd)}/yr (US) · ~{formatUsd(drMonthlyUsd)}/mo {formatDop(drMonthlyDop)} (DR Bank)
                </span>
                .
              </p>
            </div>
            <Badge variant="info">Applied server-side at checkout</Badge>
          </section>
        ) : null}

        {/* Required Checkout Policy & Age-Eligibility Confirmation */}
        <section aria-label="Checkout policy and age eligibility confirmation" className="mt-6">
          <PolicyConsentCheckbox
            id="teach-billing-policy-consent"
            mode="checkout"
            checked={checkoutPolicyAccepted}
            onChange={setCheckoutPolicyAccepted}
            required
          />
        </section>

        {/* Current Account Entitlement Status Banner */}
        <section className="mt-6 rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)]">
          {authLoading ? (
            <p className="text-sm font-bold text-[var(--lx-muted)]">Checking your Lurexa Teach access…</p>
          ) : !user ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[var(--lx-primary)]">
                  YOUR EDUCATOR ACCOUNT
                </p>
                <h2 className="mt-1 text-xl font-black text-[var(--lx-ink)]">
                  Sign in to view your current Teach tier and Ultra Bridge eligibility
                </h2>
                <p className="mt-1 text-sm text-[var(--lx-muted)]">
                  One Lurexa identity unlocks Teach Starter preview, Teach Pro subscriptions, school seats, or verified educator grants.
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 text-sm font-extrabold text-white shadow-sm transition hover:opacity-95"
              >
                Sign in to Lurexa Teach →
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="max-w-3xl space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[var(--lx-muted)]">
                    CURRENT TEACH STATUS
                  </span>
                  <Badge variant={tierMeta.badgeVariant}>
                    {loadingAccess ? "Loading…" : tierMeta.label}
                  </Badge>
                  {access?.expiresAt ? (
                    <span className="text-xs font-bold text-[var(--lx-muted)]">
                      Renews / expires {formatShortDate(access.expiresAt)}
                    </span>
                  ) : null}
                </div>
                <p className="text-sm leading-6 text-[var(--lx-muted)]">{tierMeta.summary}</p>
              </div>

              <div className="flex flex-wrap gap-3 text-xs">
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3">
                  <p className="font-bold text-[var(--lx-muted)]">Simulator Practice Turns</p>
                  <p className="mt-0.5 text-lg font-black text-[var(--lx-ink)]">
                    {(access?.monthlySimulatorTurns ?? 25).toLocaleString("en-US")}/mo
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3">
                  <p className="font-bold text-[var(--lx-muted)]">Simulator Voice</p>
                  <p className="mt-0.5 text-lg font-black text-[var(--lx-ink)]">
                    {access?.monthlySimulatorVoiceMinutes ?? 0} min/mo
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3">
                  <p className="font-bold text-[var(--lx-muted)]">LTX Credentials</p>
                  <p className="mt-0.5 text-lg font-black text-[var(--lx-ink)]">
                    {access?.canIssueCredentials ? "Enabled" : "Starter Preview"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Inline Notice */}
        {notice ? (
          <section
            role={notice.tone === "error" ? "alert" : "status"}
            className={`mt-6 rounded-2xl border p-4 text-sm shadow-xs ${
              notice.tone === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                : notice.tone === "error"
                  ? "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100"
                  : "border-indigo-300 bg-indigo-50 text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-100"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-black">{notice.title}</p>
                <p className="mt-1 text-xs leading-5 opacity-90">{notice.body}</p>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss message"
                className="rounded-lg px-2 py-1 text-xs font-extrabold opacity-75 hover:opacity-100"
              >
                ✕
              </button>
            </div>
          </section>
        ) : null}

        {/* Primary 3-Tier Commercial Plan Grid */}
        <section className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* 1. Teach Starter */}
          <Card
            title="Teach Starter"
            subtitle="Explore the Lurexa Teach methodology and complete your provisional educator diagnostic."
            action={
              <Badge variant={activeTier === "teach_starter" ? "warning" : "default"}>
                {activeTier === "teach_starter" && user ? "Current Plan" : "Free Preview"}
              </Badge>
            }
            className="flex flex-col justify-between"
          >
            <div className="flex flex-1 flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black tracking-[-.04em] text-[var(--lx-ink)]">$0</span>
                    <span className="text-xs font-bold text-[var(--lx-muted)]">forever</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--lx-muted)]">
                    No credit card required · Start with T1 Module 1 right away.
                  </p>
                </div>

                <ul className="space-y-2.5 text-xs leading-5 text-[var(--lx-ink)]">
                  <li className="flex items-start gap-2">
                    <span className="font-black text-emerald-600">✓</span>
                    <span>Provisional Educator Diagnostic &amp; CEFR readiness snapshot</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-black text-emerald-600">✓</span>
                    <span>
                      <strong>T1 Module 1 preview</strong> (Lesson staging &amp; communicative arc)
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-black text-emerald-600">✓</span>
                    <span>25 Classroom Simulator practice turns / month</span>
                  </li>
                  <li className="flex items-start gap-2 text-[var(--lx-muted)]">
                    <span className="font-black text-amber-600">✕</span>
                    <span>
                      <strong>No LTX-... credential issuance</strong> (eligibility preview only)
                    </span>
                  </li>
                </ul>
              </div>

              <div className="border-t border-[var(--lx-border)] pt-4">
                <Link
                  href="/courses/t1-the-first-coherent-lesson"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-sm font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/50"
                >
                  Open T1 Module 1 Preview →
                </Link>
              </div>
            </div>
          </Card>

          {/* 2. Lurexa Teach Pro */}
          <div id="teach-plan-teach_pro" className="flex">
            <Card
              title="Lurexa Teach Pro"
              subtitle="Complete educator PD catalog, classroom simulation studio, peer coaching, and LTX credentials."
              action={
                <Badge variant={activeTier === "teach_pro" ? "success" : "info"}>
                  {activeTier === "teach_pro"
                    ? "Active Plan"
                    : ultraDiscount
                      ? "25% Ultra Bridge"
                      : planParam === "teach_pro"
                        ? "Selected Plan"
                        : "Most Popular"}
                </Badge>
              }
              className={`flex w-full flex-col justify-between border-2 border-[var(--lx-primary)] ${
                planParam === "teach_pro" ? "shadow-xl ring-2 ring-[var(--lx-primary)]/30" : "ring-1 ring-[var(--lx-primary)]/15"
              }`}
            >
              <div className="flex flex-1 flex-col justify-between space-y-6">
                <div className="space-y-4">
                  {market === "dr" ? (
                    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="text-3xl font-black tracking-[-.04em] text-[var(--lx-ink)]">
                            {formatDop(drMonthlyDop)}/mo
                          </span>
                          <span className="ml-2 text-xs font-extrabold text-[var(--lx-primary)]">
                            ~{formatUsd(drMonthlyUsd)}/mo
                          </span>
                        </div>
                        {ultraDiscount ? (
                          <span className="text-xs font-bold text-[var(--lx-muted)] line-through">
                            $8.95/mo · RD$550
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[var(--lx-muted)]">
                        0%-fee DR Bank Transfer active now · Quarterly/Annual card:{" "}
                        <strong>{formatUsd(pricing.drQuarterlyUsd)}/qtr</strong> ·{" "}
                        <strong>{formatUsd(pricing.drAnnualUsd)}/yr</strong>
                        {ultraDiscount ? " (Ultra 25% reflected)" : ""}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="text-3xl font-black tracking-[-.04em] text-[var(--lx-ink)]">
                            {formatUsd(pricing.usMonthlyUsd)}/mo
                          </span>
                          <span className="ml-2 text-xs font-extrabold text-[var(--lx-primary)]">
                            or {formatUsd(pricing.usAnnualUsd)}/yr
                          </span>
                        </div>
                        {ultraDiscount ? (
                          <span className="text-xs font-bold text-[var(--lx-muted)] line-through">
                            {formatUsd(DEFAULT_PRICING.usMonthlyUsd)}/mo · {formatUsd(DEFAULT_PRICING.usAnnualUsd)}/yr
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[var(--lx-muted)]">
                        {ultraDiscount
                          ? "25% Ultra Bridge Discount automatically applied to US Monthly & Annual plans."
                          : "Save ~17% with annual billing · Cancel anytime."}
                      </p>
                    </div>
                  )}

                  <ul className="space-y-2.5 text-xs leading-5 text-[var(--lx-ink)]">
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>
                        All <strong>6 hydrated PD courses</strong> (T1–T5 + Contrastive Multi-L1 Phonology)
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>
                        <strong>1,000 Classroom Simulator practice turns</strong> +{" "}
                        <strong>60 guided voice mins/mo</strong>
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>Peer Glow / Grow / Next Move feedback studio &amp; evidence portfolio</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>
                        Verified public <strong>LTX-... credentials</strong> (B2+ required for English-teaching certification; B1+ can earn T1–T2 pedagogy micro-credentials)
                      </span>
                    </li>
                  </ul>

                  <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-[11px] leading-5 text-[var(--lx-muted)]">
                    <strong>Product scope:</strong> Lurexa Teach Pro is an independent educator subscription and{" "}
                    <strong>excludes Learn Plus, Coach Plus, and Lurexa Ultra</strong>.
                  </p>
                </div>

                <div className="space-y-2.5 border-t border-[var(--lx-border)] pt-4">
                  {hasFullTeachAccess ? (
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-center text-xs font-extrabold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                      ✓ Full Lurexa Teach Pro access is active on your account
                    </div>
                  ) : market === "dr" ? (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        className="w-full"
                        onClick={() => void openDrCheckout()}
                      >
                        Pay via DR Bank Transfer ({formatDop(drMonthlyDop)}/mo · 0% Fee) →
                      </Button>
                      {CARD_CHECKOUT_ENABLED ? (
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            isLoading={activeCheckoutKey === "teach_pro_dr_quarterly"}
                            onClick={() => void handleStartPaddleCheckout("teach_pro_dr_quarterly")}
                          >
                            Card {formatUsd(pricing.drQuarterlyUsd)}/qtr
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            isLoading={activeCheckoutKey === "teach_pro_dr_annual"}
                            onClick={() => void handleStartPaddleCheckout("teach_pro_dr_annual")}
                          >
                            Card {formatUsd(pricing.drAnnualUsd)}/yr
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          onClick={() =>
                            openCardWaitlist({
                              planKey: "teach_pro",
                              label: "Lurexa Teach Pro",
                              cycle: "monthly",
                            })
                          }
                        >
                          Join International Card Waitlist →
                        </Button>
                      )}
                    </>
                  ) : CARD_CHECKOUT_ENABLED ? (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        className="w-full"
                        isLoading={activeCheckoutKey === usMonthlyPriceKey}
                        onClick={() => void handleStartPaddleCheckout(usMonthlyPriceKey)}
                      >
                        Subscribe Monthly ({formatUsd(pricing.usMonthlyUsd)}/mo) →
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="w-full"
                        isLoading={activeCheckoutKey === usAnnualPriceKey}
                        onClick={() => void handleStartPaddleCheckout(usAnnualPriceKey)}
                      >
                        Subscribe Annual ({formatUsd(pricing.usAnnualUsd)}/yr) →
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        className="w-full"
                        onClick={() =>
                          openCardWaitlist({
                            planKey: "teach_pro",
                            label: "Lurexa Teach Pro (USD)",
                            cycle: "monthly",
                          })
                        }
                      >
                        Join International Card Waitlist →
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => setMarket("dr")}
                      >
                        Or Pay Now via DR Bank Transfer ({formatDop(drMonthlyDop)}/mo)
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* 3. Teach for Schools */}
          <div id="teach-plan-teach_for_schools" className="flex">
            <Card
              title="Teach for Schools"
              subtitle="Institutional educator PD seats with cohort analytics and administrative governance."
              action={
                <Badge variant={activeTier === "teach_for_schools" ? "info" : "default"}>
                  {activeTier === "teach_for_schools" ? "Active Contract" : "Contract Quote"}
                </Badge>
              }
              className="flex w-full flex-col justify-between"
            >
              <div className="flex flex-1 flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-2xl font-black tracking-[-.03em] text-[var(--lx-ink)]">
                      Custom institutional quote
                    </p>
                    <p className="mt-1 text-xs text-[var(--lx-muted)]">
                      Volume licensing tailored to faculty size, term length, and onboarding scope (DOP or USD invoicing).
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-xs leading-5 text-[var(--lx-ink)]">
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>All Teach Pro PD courses, simulator quotas &amp; verified LTX credentials</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>
                        <strong>admin.lurexa.org</strong> seat governance, role controls &amp; educator grant provisioning
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>
                        <strong>insight.lurexa.org</strong> faculty CEFR &amp; competency progress analytics
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-black text-emerald-600">✓</span>
                      <span>Dedicated onboarding &amp; school-wide invoice billing (DOP or USD)</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
                  <a
                    href={schoolQuoteMailtoUrl}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--color-brand-navy)] px-4 text-sm font-extrabold text-white shadow-sm transition hover:opacity-95"
                  >
                    Request Institutional Quote →
                  </a>
                  <a
                    href="mailto:billing@lurexa.org?subject=Lurexa%20Teach%20for%20Schools%20Quote%20Request"
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/50"
                  >
                    Email billing@lurexa.org
                  </a>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Optional Capstone Certification Evaluation Card */}
        <section className="mt-8">
          <Card
            title="Optional Capstone Certification Evaluation"
            subtitle="Human-reviewed rubric evaluation and public LTX-... credential audit by a certified Lurexa mentor."
            action={<Badge variant="info">{pricing.capstoneReviewUsdRange} one-time</Badge>}
          >
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="space-y-2 text-xs leading-6 text-[var(--lx-muted)]">
                <p>
                  Submit your recorded lesson plan defense, micro-teaching artifact, and CEFR mediation
                  reflection for structured human rubric evaluation. Automated simulations never
                  self-certify — human mentor verification underpins every verified{" "}
                  <code className="rounded bg-[var(--lx-canvas)] px-1.5 py-0.5 font-mono font-bold text-[var(--lx-primary)]">
                    LTX-...
                  </code>{" "}
                  capstone award.
                </p>
                <p className="font-semibold text-[var(--lx-ink)]">
                  Includes written Glow / Grow / Next Move rubric report, human verification sign-off,
                  and shareable public verification link.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                {CARD_CHECKOUT_ENABLED ? (
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={activeCheckoutKey === "teach_capstone_review_us"}
                    onClick={() => void handleStartPaddleCheckout("teach_capstone_review_us")}
                  >
                    Purchase Capstone Evaluation →
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() =>
                      openCardWaitlist({
                        planKey: "teach_capstone_review",
                        label: "Capstone Certification Evaluation",
                        cycle: "one_time",
                      })
                    }
                  >
                    Join Card Waitlist for Capstone Evaluation →
                  </Button>
                )}
                <Link
                  href="/certifications"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-xs font-extrabold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/50"
                >
                  View Credential Requirements
                </Link>
              </div>
            </div>
          </Card>
        </section>

        {/* Commercial Governance Note */}
        <section className="mt-8 rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-xs leading-6 text-[var(--lx-muted)]">
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[var(--lx-primary)]">
            LUREXA CORE COMMERCIAL GOVERNANCE
          </p>
          <p className="mt-2">
            All subscriptions, verified educator grants (<code className="font-mono">educator.teach_grant</code>),
            and institutional seats are governed by Lurexa Core. Your Learn student classrooms remain strictly
            separate from your Lurexa Teach professional development record, while sharing one unified Lurexa
            identity.
          </p>
        </section>
      </main>

      {/* DR Local Bank Transfer + WhatsApp Checkout Modal */}
      <Modal
        isOpen={drModalOpen}
        onClose={() => setDrModalOpen(false)}
        title="DR Bank Transfer — Lurexa Teach Pro (30 days)"
      >
        <div className="space-y-5 pt-1 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Exact Transfer Amount (30 days)
              </p>
              <p className="mt-1 text-2xl font-black text-[var(--lx-ink)]">
                {formatDop(drInvoiceState?.invoice.amountDop ?? drMonthlyDop)}
              </p>
              {ultraDiscount ? (
                <p className="mt-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  25% Ultra Bridge Discount applied (regular RD$550)
                </p>
              ) : null}
            </div>
            <div className="text-right">
              <Badge variant="success">0% Bank Fee</Badge>
              <p className="mt-1 text-[11px] font-semibold text-[var(--lx-muted)]">
                ~{formatUsd((drInvoiceState?.invoice.amountDop ?? drMonthlyDop) / FX_DOP_PER_USD)} USD (1 USD = RD${FX_DOP_PER_USD.toFixed(2)})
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
              <div className="space-y-2 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                    1. Include this Reference Code in Transfer Memo
                  </span>
                  {copiedCode ? <Badge variant="success">Copied</Badge> : null}
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2.5">
                  <code className="font-mono text-sm font-black tracking-wide text-[var(--lx-primary)]">
                    {drReferenceCode}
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
                    : `Linked to your Lurexa Educator account (${user?.email ?? user?.uid}).`}
                </p>
              </div>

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
                            <span className="font-extrabold text-[var(--lx-ink)]">{account.bankName}</span>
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

              <div className="space-y-2 border-t border-[var(--lx-border)] pt-4">
                <p className="text-[11px] text-[var(--lx-muted)]">
                  3. Send a screenshot of your transfer receipt. Our admin team verifies and activates your canonical Lurexa Teach Pro entitlement.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button type="button" variant="secondary" onClick={() => setDrModalOpen(false)}>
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

      {/* International Card Checkout Waitlist Modal */}
      <Modal
        isOpen={waitlistOpen}
        onClose={() => setWaitlistOpen(false)}
        title={`Card Checkout Waitlist — ${waitlistLabel}`}
      >
        <form onSubmit={(event) => void handleSubmitWaitlist(event)} className="space-y-4 pt-1 text-xs">
          <p className="leading-5 text-[var(--lx-muted)]">
            International USD card checkout is currently completing payment-processor onboarding. Enter your email and we will notify you first as soon as card checkout opens for <strong>{waitlistLabel}</strong>.
          </p>
          <div className="space-y-1.5">
            <label htmlFor="teach-card-waitlist-email" className="block font-bold text-[var(--lx-ink)]">
              Email address
            </label>
            <input
              id="teach-card-waitlist-email"
              type="email"
              required
              autoComplete="email"
              value={waitlistEmail}
              onChange={(event) => setWaitlistEmail(event.target.value)}
              placeholder="educator@school.edu"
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
            <Button type="button" variant="secondary" onClick={() => setWaitlistOpen(false)}>
              Close
            </Button>
            <Button type="submit" variant="primary" isLoading={waitlistSubmitting}>
              Notify Me When Card Opens →
            </Button>
          </div>
        </form>
      </Modal>
    </TeachShell>
  );
}

export default function TeachBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--lx-canvas)] p-8 text-xs font-bold text-[var(--lx-muted)]">
          Loading Lurexa Teach plans…
        </div>
      }
    >
      <TeachBillingContent />
    </Suspense>
  );
}
