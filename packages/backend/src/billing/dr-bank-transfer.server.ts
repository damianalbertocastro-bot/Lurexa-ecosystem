import { createHash } from "node:crypto";
import type { CommercialInvoice, CommercialPlanKey, ProductEntryPoint } from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";
import {
  DR_BANK_ACTIVATION_SLA,
  DR_BANK_TRANSFER_PLANS,
  FX_DOP_PER_USD,
  buildDrBankReferenceCode,
  buildWhatsAppReceiptUrl,
  getDrBankTransferConfig,
  type DrBankAccountInfo,
  type DrBankTransferPlanId,
} from "./dr-bank-transfer";

export interface BillingDbDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface BillingDbQueryLike {
  where?(field: string, op: string, value: unknown): BillingDbQueryLike;
  limit?(count: number): BillingDbQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface BillingDbDocRef {
  id?: string;
  get(): Promise<BillingDbDocSnapshot>;
  set(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<unknown>;
}

export interface BillingDbLike {
  collection(name: string): BillingDbQueryLike & {
    doc(id: string): BillingDbDocRef;
  };
}

export interface ServerDrBankTransferInstructions {
  whatsappNumber: string;
  whatsappConfigured: boolean;
  accounts: DrBankAccountInfo[];
  accountsConfigured: boolean;
  supportEmail: string;
  activationSla: typeof DR_BANK_ACTIVATION_SLA;
}

/**
 * Returns Dominican Republic bank transfer instructions from server-only env vars
 * (with transitional fallback to NEXT_PUBLIC_* vars) while NEVER exposing
 * `PENDIENTE-CONFIGURAR-*` placeholder account numbers to clients.
 */
export function getServerDrBankTransferInstructions(
  env?: Record<string, string | undefined>,
): ServerDrBankTransferInstructions {
  const config = getDrBankTransferConfig(env);
  const safeAccounts = config.accountsConfigured
    ? config.accounts.filter((acct) => !acct.isPlaceholder && !/PENDIENTE-CONFIGURAR/i.test(acct.accountNumber))
    : [];
  const accountsConfigured = safeAccounts.length > 0;

  return {
    whatsappNumber: config.whatsappConfigured ? config.whatsappNumber : "",
    whatsappConfigured: config.whatsappConfigured,
    accounts: accountsConfigured ? safeAccounts : [],
    accountsConfigured,
    supportEmail: "billing@lurexa.org",
    activationSla: DR_BANK_ACTIVATION_SLA,
  };
}

export interface PendingDrBankInvoiceRecord extends CommercialInvoice {
  provider: "manual_bank_transfer";
  amountDop: number;
  userId: string;
  userEmail?: string;
  planId: DrBankTransferPlanId;
  planKey: CommercialPlanKey | null;
  addonType?: "async_review_pack_4" | "live_1on1_25m_single";
  planName: string;
  referenceCode: string;
  selectedBankName?: string;
  updatedAt: string;
}

export interface CreatePendingDrBankInvoiceInput {
  userId: string;
  planId: DrBankTransferPlanId;
  userEmail?: string;
  selectedBankName?: string;
  amountDopOverride?: number;
  env?: Record<string, string | undefined>;
  now?: Date;
  databaseOverride?: BillingDbLike;
}

export interface CreatePendingDrBankInvoiceResult {
  invoice: PendingDrBankInvoiceRecord;
  referenceCode: string;
  bankConfig: ServerDrBankTransferInstructions;
  whatsappReceiptUrl: string;
  mailtoFallbackUrl: string;
}

function buildMailtoFallbackUrl(input: {
  referenceCode: string;
  planName: string;
  amountDop: number;
  userEmail?: string;
  selectedBankName?: string;
}): string {
  const subject = `DR Bank Transfer Receipt — ${input.referenceCode}`;
  const lines = [
    "Hello Lurexa Billing team,",
    "",
    "Please find my Dominican bank transfer receipt attached:",
    `- Reference code: ${input.referenceCode}`,
    `- Plan: ${input.planName}`,
    `- Amount: RD$${Math.round(input.amountDop).toLocaleString("en-US")}`,
    ...(input.selectedBankName?.trim() ? [`- Bank: ${input.selectedBankName.trim()}`] : []),
    ...(input.userEmail?.trim() ? [`- Lurexa account email: ${input.userEmail.trim()}`] : []),
  ];
  return `mailto:billing@lurexa.org?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Creates (or idempotently refreshes within the same billing month) a Core
 * `billing_invoices` record in `pending_verification` status for a Rail 1 DR bank transfer.
 */
export async function createPendingDrBankInvoice(
  input: CreatePendingDrBankInvoiceInput,
): Promise<CreatePendingDrBankInvoiceResult> {
  const userId = input.userId?.trim();
  if (!userId) {
    throw new Error("Authenticated userId is required to create a pending bank transfer invoice.");
  }

  const plan = DR_BANK_TRANSFER_PLANS[input.planId];
  if (!plan) {
    throw new Error(`Unsupported DR bank transfer planId: ${String(input.planId)}`);
  }

  const amountDop =
    typeof input.amountDopOverride === "number"
    && Number.isFinite(input.amountDopOverride)
    && input.amountDopOverride > 0
      ? Math.round(input.amountDopOverride)
      : plan.amountDop;
  const usdEquivalent = Number((amountDop / FX_DOP_PER_USD).toFixed(2));

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const monthKey = nowIso.slice(0, 7);
  const periodEndIso = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000).toISOString();

  const referenceCode = buildDrBankReferenceCode(userId, plan.code);
  const invoiceId = `drbank_${referenceCode}_${monthKey}`;

  const bankConfig = getServerDrBankTransferInstructions(input.env);
  const selectedBankName =
    input.selectedBankName?.trim()
    || bankConfig.accounts[0]?.bankName
    || undefined;
  const userEmail = input.userEmail?.trim() || undefined;

  const database: BillingDbLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as BillingDbLike);
  const invoiceRef = database.collection("billing_invoices").doc(invoiceId);
  const existingSnap = await invoiceRef.get();
  const existingData = existingSnap.exists ? existingSnap.data() : undefined;

  const invoice: PendingDrBankInvoiceRecord = {
    id: invoiceId,
    customerId: `user_${userId}`,
    billingPeriodStart:
      typeof existingData?.billingPeriodStart === "string"
        ? existingData.billingPeriodStart
        : nowIso,
    billingPeriodEnd:
      typeof existingData?.billingPeriodEnd === "string"
        ? existingData.billingPeriodEnd
        : periodEndIso,
    currency: "DOP",
    subtotalUsd: usdEquivalent,
    taxUsd: 0,
    totalUsd: usdEquivalent,
    amountDop,
    status: existingData?.status === "paid" ? "paid" : "pending_verification",
    provider: "manual_bank_transfer",
    userId,
    ...(userEmail ? { userEmail } : {}),
    planId: plan.id,
    planKey: plan.planKey,
    ...(plan.addonType ? { addonType: plan.addonType } : {}),
    planName: plan.name,
    referenceCode,
    ...(selectedBankName ? { selectedBankName } : {}),
    issuedAt:
      typeof existingData?.issuedAt === "string" ? existingData.issuedAt : nowIso,
    ...(typeof existingData?.paidAt === "string" ? { paidAt: existingData.paidAt } : {}),
    updatedAt: nowIso,
  };

  await invoiceRef.set(invoice as unknown as Record<string, unknown>, { merge: true });

  const whatsappReceiptUrl = bankConfig.whatsappConfigured
    ? buildWhatsAppReceiptUrl({
        referenceCode,
        planName: plan.name,
        amountDop,
        ...(selectedBankName ? { bankName: selectedBankName } : {}),
        ...(userEmail ? { userEmail } : {}),
        whatsappNumber: bankConfig.whatsappNumber,
        env: input.env,
      })
    : "";

  const mailtoFallbackUrl = buildMailtoFallbackUrl({
    referenceCode,
    planName: plan.name,
    amountDop,
    ...(selectedBankName ? { selectedBankName } : {}),
    ...(userEmail ? { userEmail } : {}),
  });

  return {
    invoice,
    referenceCode,
    bankConfig,
    whatsappReceiptUrl,
    mailtoFallbackUrl,
  };
}

/**
 * Lists recent `pending_verification` DR bank transfer invoices belonging to a specific user.
 */
export async function listUserPendingDrBankInvoices(
  userId: string,
  databaseOverride?: BillingDbLike,
): Promise<PendingDrBankInvoiceRecord[]> {
  const cleanUserId = userId?.trim();
  if (!cleanUserId) return [];

  const database: BillingDbLike =
    databaseOverride ?? (getServerFirestore() as unknown as BillingDbLike);
  const collection = database.collection("billing_invoices");
  if (!collection.where) return [];

  let query = collection.where("userId", "==", cleanUserId);
  if (query.limit) {
    query = query.limit(25);
  }
  const snapshot = await query.get();
  if (snapshot.empty) return [];

  return snapshot.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }) as unknown as PendingDrBankInvoiceRecord)
    .filter((item) => item.provider === "manual_bank_transfer" && item.status === "pending_verification")
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

export interface RegisterCardWaitlistInput {
  email: string;
  planKey: string;
  market: "dr" | "us";
  billingCycle: "monthly" | "annual" | "one_time";
  product: Extract<ProductEntryPoint, "LEARN" | "COACH" | "TEACH">;
  sourceSurface: string;
  userId?: string;
  now?: Date;
  databaseOverride?: BillingDbLike;
}

export interface RegisterCardWaitlistResult {
  waitlistId: string;
  email: string;
  planKey: string;
  alreadyRegistered: boolean;
  status: "waiting";
  updatedAt: string;
}

/**
 * Idempotently persists an international/USD card checkout waitlist signup in Core
 * `billing_card_waitlist` while the active Global Merchant of Record clears review.
 */
export async function registerBillingCardWaitlist(
  input: RegisterCardWaitlistInput,
): Promise<RegisterCardWaitlistResult> {
  const email = input.email?.trim().toLowerCase() ?? "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("A valid email address is required.");
  }
  const planKey = input.planKey?.trim().toLowerCase() ?? "";
  if (!planKey) {
    throw new Error("planKey is required.");
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const digest = createHash("sha256").update(`${email}|${planKey}`).digest("hex").slice(0, 24);
  const waitlistId = `wl_${digest}`;

  const database: BillingDbLike =
    input.databaseOverride ?? (getServerFirestore() as unknown as BillingDbLike);
  const docRef = database.collection("billing_card_waitlist").doc(waitlistId);
  const existing = await docRef.get();
  const existingData = existing.exists ? existing.data() : undefined;

  const record: Record<string, unknown> = {
    id: waitlistId,
    email,
    planKey,
    market: input.market,
    billingCycle: input.billingCycle,
    product: input.product,
    sourceSurface: input.sourceSurface.trim().slice(0, 120) || "billing",
    status: "waiting",
    ...(input.userId?.trim() ? { userId: input.userId.trim() } : {}),
    createdAt: typeof existingData?.createdAt === "string" ? existingData.createdAt : nowIso,
    updatedAt: nowIso,
  };

  await docRef.set(record, { merge: true });

  return {
    waitlistId,
    email,
    planKey,
    alreadyRegistered: existing.exists,
    status: "waiting",
    updatedAt: nowIso,
  };
}
