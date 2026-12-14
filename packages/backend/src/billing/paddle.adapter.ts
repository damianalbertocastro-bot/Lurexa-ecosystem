import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type {
  BillingCustomer,
  BillingInterval,
  BillingStatus,
  BillingWebhookEvent,
  CanonicalSubscriptionTier,
  CommercialInvoice,
  CommercialPayment,
  CommercialPlanKey,
  CommercialSubscription,
  InvoiceStatus,
  PaddleCustomData,
  PaymentStatus,
  ProductEntryPoint,
} from "@lurexa/types";
import type {
  BillingCheckoutSessionInput,
  BillingProviderAdapter,
  VerifiedWebhookPayload,
} from "./billing-provider.adapter";

export type PaddleEnvironment = "sandbox" | "production";

export const PADDLE_SANDBOX_API_BASE_URL = "https://sandbox-api.paddle.com";
export const PADDLE_PRODUCTION_API_BASE_URL = "https://api.paddle.com";
export const PADDLE_WEBHOOK_TOLERANCE_SECONDS = 300;

/**
 * Paddle Billing v2 economics policy:
 * Because Paddle charges 5% + $0.50 per transaction, low-ticket DR monthly plans
 * (< ~$10 USD, e.g., Learn Plus RD$430, Coach Plus RD$490, School Student Upgrade RD$300,
 * Teach Pro RD$550) MUST be billed via quarterly/annual Paddle intervals or 0%-fee
 * Dominican local bank transfer instead of monthly Paddle checkouts.
 */
export const PADDLE_MINIMUM_ECONOMICS_POLICY = {
  minimumSingleTransactionUsd: 10,
  disallowedLowTicketMonthlyKeys: [
    "learn_plus_dr_monthly",
    "coach_plus_dr_monthly",
    "school_student_upgrade_dr_monthly",
    "teach_pro_dr_monthly",
  ] as const,
} as const;

export const PADDLE_COMMERCIAL_PRICE_KEYS = [
  "learn_plus_us_monthly",
  "learn_plus_us_annual",
  "coach_plus_us_monthly",
  "coach_plus_us_annual",
  "ultra_us_monthly",
  "ultra_us_annual",
  "ultra_dr_monthly",
  "ultra_dr_annual",
  "learn_plus_dr_quarterly",
  "learn_plus_dr_annual",
  "coach_plus_dr_quarterly",
  "coach_plus_dr_annual",
  "guided_pod_us_monthly",
  "guided_1on1_tactical_us_monthly",
  "guided_1on1_intensive_us_monthly",
  "teach_pro_us_monthly",
  "teach_pro_us_annual",
  "teach_pro_us_monthly_ultra25",
  "teach_pro_us_annual_ultra25",
  "teach_pro_dr_quarterly",
  "teach_pro_dr_annual",
  "teach_capstone_review_us",
  "async_review_pack_us",
  "live_25m_single_us",
  "live_25m_4pack_us",
  "live_50m_single_us",
  "live_50m_4pack_us",
] as const;

export type PaddleCommercialPriceKey = (typeof PADDLE_COMMERCIAL_PRICE_KEYS)[number];

export interface PaddleWebhookEnvelope {
  event_id: string;
  event_type: string;
  occurred_at?: string;
  notification_id?: string;
  data: Record<string, unknown>;
}

export interface VerifyPaddleWebhookOptions {
  secret?: string;
  toleranceSeconds?: number;
  nowSeconds?: number;
}

export interface CreatePaddleCheckoutTransactionInput extends BillingCheckoutSessionInput {
  quantity?: number;
  customData?: PaddleCustomData & Record<string, unknown>;
}

export interface PaddleAdapterOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}

type PaddleObject = Record<string, unknown>;

const VALID_PRODUCTS: ReadonlySet<ProductEntryPoint> = new Set([
  "LEARN",
  "COACH",
  "TEACH",
  "ADMIN",
  "STUDIO",
  "INSIGHT",
]);

const VALID_PLAN_KEYS: ReadonlySet<CommercialPlanKey> = new Set([
  "basic",
  "learn_plus",
  "coach_plus",
  "ultra",
  "guided_pod",
  "guided_1on1_tactical",
  "guided_1on1_intensive",
  "school_student_upgrade",
  "teach_starter",
  "teach_pro",
  "business",
]);

const HEX_PATTERN = /^[0-9a-fA-F]+$/;

function getSourceEnv(env?: Record<string, string | undefined>): Record<string, string | undefined> {
  return env ?? (typeof process !== "undefined" && process.env ? process.env : {});
}

function requiredSecret(name: string, env?: Record<string, string | undefined>): string {
  const value = getSourceEnv(env)[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function recordValue(value: unknown): PaddleObject | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as PaddleObject)
    : undefined;
}

function minorUnitsToMajor(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number((value / 100).toFixed(2));
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Number((parsed / 100).toFixed(2));
    }
  }
  return 0;
}

function normalizeCurrency(value: unknown): "USD" | "DOP" {
  return String(value ?? "USD").toUpperCase() === "DOP" ? "DOP" : "USD";
}

function normalizeProduct(value: unknown): ProductEntryPoint | undefined {
  const upper = stringValue(value)?.toUpperCase() as ProductEntryPoint | undefined;
  return upper && VALID_PRODUCTS.has(upper) ? upper : undefined;
}

function normalizePlanKey(value: unknown): CommercialPlanKey | undefined {
  const lower = stringValue(value)?.toLowerCase() as CommercialPlanKey | undefined;
  return lower && VALID_PLAN_KEYS.has(lower) ? lower : undefined;
}

function inferTierFromCustomData(
  rawTier: unknown,
  planKey?: CommercialPlanKey,
): CanonicalSubscriptionTier {
  const normalized = stringValue(rawTier)?.toLowerCase();
  if (normalized === "basic" || normalized === "plus" || normalized === "ultra") {
    return normalized;
  }
  if (!planKey) return "basic";
  switch (planKey) {
    case "ultra":
    case "guided_pod":
    case "guided_1on1_tactical":
    case "guided_1on1_intensive":
    case "business":
      return "ultra";
    case "learn_plus":
    case "coach_plus":
    case "teach_pro":
    case "school_student_upgrade":
      return "plus";
    case "basic":
    case "teach_starter":
      return "basic";
  }
}

function mapPaddleBillingInterval(billingCycle: unknown): BillingInterval {
  const cycle = recordValue(billingCycle);
  const interval = stringValue(cycle?.interval)?.toLowerCase();
  const frequency = Number(cycle?.frequency ?? 1);
  if (interval === "year") return "annual";
  if (interval === "month" && frequency === 3) return "quarterly";
  return "monthly";
}

function mapPaddleSubscriptionStatus(status: unknown): BillingStatus {
  switch (stringValue(status)?.toLowerCase()) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
      return "canceled";
    case "paused":
      return "incomplete";
    default:
      return "incomplete";
  }
}

function mapPaddleInvoiceStatus(status: unknown): InvoiceStatus {
  switch (stringValue(status)?.toLowerCase()) {
    case "paid":
    case "completed":
      return "paid";
    case "billed":
    case "ready":
      return "open";
    case "canceled":
      return "void";
    case "past_due":
      return "uncollectible";
    default:
      return "draft";
  }
}

function mapPaddlePaymentStatus(txStatus: unknown, payments: unknown): PaymentStatus {
  const firstPayment = Array.isArray(payments) ? recordValue(payments[0]) : undefined;
  const paymentStatus = stringValue(firstPayment?.status)?.toLowerCase();
  if (paymentStatus === "captured" || paymentStatus === "authorized") return "succeeded";
  if (paymentStatus === "error" || paymentStatus === "action_required") return "failed";

  switch (stringValue(txStatus)?.toLowerCase()) {
    case "paid":
    case "completed":
      return "succeeded";
    case "canceled":
    case "past_due":
      return "failed";
    default:
      return "pending";
  }
}

/**
 * Resolves the active Paddle Billing v2 environment.
 * Defaults to `"sandbox"` unless `PADDLE_ENVIRONMENT` is explicitly `"production"`.
 */
export function resolvePaddleEnvironment(
  env?: Record<string, string | undefined>,
): PaddleEnvironment {
  const raw = getSourceEnv(env).PADDLE_ENVIRONMENT?.trim().toLowerCase();
  return raw === "production" ? "production" : "sandbox";
}

/**
 * Resolves the Paddle Billing v2 API base URL for the active environment.
 */
export function resolvePaddleApiBaseUrl(env?: Record<string, string | undefined>): string {
  return resolvePaddleEnvironment(env) === "production"
    ? PADDLE_PRODUCTION_API_BASE_URL
    : PADDLE_SANDBOX_API_BASE_URL;
}

/**
 * Guards against routing sub-$10 DR monthly plans through Paddle checkout where
 * 5% + $0.50 merchant-of-record fees erode unit economics.
 */
export function assertPaddleEconomicsEligible(priceKey: string): void {
  const normalized = priceKey.trim().toLowerCase();
  if (
    (PADDLE_MINIMUM_ECONOMICS_POLICY.disallowedLowTicketMonthlyKeys as readonly string[]).includes(
      normalized,
    )
  ) {
    throw new Error(
      `Price key "${priceKey}" is ineligible for Paddle monthly billing due to minimum transaction economics ($${PADDLE_MINIMUM_ECONOMICS_POLICY.minimumSingleTransactionUsd} USD floor). Use a quarterly/annual Paddle interval or DR local bank transfer.`,
    );
  }
}

/**
 * Resolves a Lurexa commercial price key (e.g. `learn_plus_us_monthly`, `ultra_dr_annual`)
 * to a Paddle Billing v2 `pri_...` price ID using `PADDLE_PRICE_MAP_JSON`.
 */
export function resolvePaddlePriceId(
  priceKey: string,
  env?: Record<string, string | undefined>,
): string {
  const trimmedKey = priceKey.trim();
  if (!trimmedKey) {
    throw new Error("A commercial priceKey is required to resolve a Paddle price ID.");
  }
  assertPaddleEconomicsEligible(trimmedKey);

  const rawMap = requiredSecret("PADDLE_PRICE_MAP_JSON", env);
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawMap);
  } catch {
    throw new Error("PADDLE_PRICE_MAP_JSON is not valid JSON.");
  }

  const priceMap = recordValue(parsed);
  if (!priceMap) {
    throw new Error("PADDLE_PRICE_MAP_JSON must be a JSON object mapping commercial price keys to Paddle pri_ IDs.");
  }

  const priceId = stringValue(priceMap[trimmedKey]);
  if (!priceId || !priceId.startsWith("pri_")) {
    throw new Error(
      `Paddle price ID not configured for commercial price key "${trimmedKey}" (expected pri_... in PADDLE_PRICE_MAP_JSON).`,
    );
  }
  return priceId;
}

/**
 * Parses and verifies a Paddle Billing v2 `Paddle-Signature` header (`ts=<unix>;h1=<hex>[;h1=<hex>]`).
 * Supports multiple `h1=` signatures for zero-downtime webhook secret rotation.
 */
export function verifyPaddleWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  options?: VerifyPaddleWebhookOptions & { env?: Record<string, string | undefined> },
): { timestampSeconds: number } {
  if (!rawBody) {
    throw new Error("Paddle webhook payload is empty.");
  }
  if (!signatureHeader || !signatureHeader.trim()) {
    throw new Error("Missing Paddle-Signature webhook header.");
  }

  const parts = signatureHeader
    .split(";")
    .map((segment) => segment.trim())
    .filter(Boolean);

  let timestampRaw: string | undefined;
  const candidateSignatures: string[] = [];

  for (const part of parts) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex <= 0) continue;
    const key = part.slice(0, separatorIndex).trim();
    const value = part.slice(separatorIndex + 1).trim();
    if (key === "ts" && value) {
      if (timestampRaw !== undefined) {
        throw new Error("Malformed Paddle-Signature header: duplicate ts parameter.");
      }
      timestampRaw = value;
    } else if (key === "h1" && value) {
      candidateSignatures.push(value);
    }
  }

  if (!timestampRaw || candidateSignatures.length === 0) {
    throw new Error("Malformed Paddle-Signature header: expected ts and at least one h1 signature.");
  }

  if (!/^\d+$/.test(timestampRaw)) {
    throw new Error("Invalid Paddle-Signature timestamp.");
  }

  const timestampSeconds = Number(timestampRaw);
  const nowSeconds = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const toleranceSeconds = options?.toleranceSeconds ?? PADDLE_WEBHOOK_TOLERANCE_SECONDS;

  if (!Number.isFinite(timestampSeconds) || Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) {
    throw new Error("Paddle webhook timestamp is outside the allowed replay tolerance.");
  }

  const secret = options?.secret?.trim() || requiredSecret("PADDLE_WEBHOOK_SECRET", options?.env);
  const signedPayload = `${timestampRaw}:${rawBody}`;
  const expectedDigest = Buffer.from(
    createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex"),
    "hex",
  );

  const isValid = candidateSignatures.some((candidate) => {
    if (candidate.length % 2 !== 0 || !HEX_PATTERN.test(candidate)) {
      return false;
    }
    const candidateBuffer = Buffer.from(candidate, "hex");
    return (
      candidateBuffer.length === expectedDigest.length
      && timingSafeEqual(candidateBuffer, expectedDigest)
    );
  });

  if (!isValid) {
    throw new Error("Invalid Paddle webhook signature.");
  }

  return { timestampSeconds };
}

function mapPaddleSubscriptionRecord(sub: PaddleObject): CommercialSubscription {
  const customData = recordValue(sub.custom_data) ?? {};
  const billingPeriod = recordValue(sub.current_billing_period);
  const scheduledChange = recordValue(sub.scheduled_change);
  const planKey = normalizePlanKey(customData.planKey ?? customData.plan_key);
  const product = normalizeProduct(customData.product);
  const tier = inferTierFromCustomData(customData.tier, planKey);
  const providerSubscriptionId = stringValue(sub.id) ?? "";

  return {
    id: providerSubscriptionId ? `paddle_${providerSubscriptionId}` : "",
    customerId: stringValue(sub.customer_id) ?? "",
    userId: stringValue(customData.userId ?? customData.user_id),
    organizationId: stringValue(customData.organizationId ?? customData.organization_id),
    tier,
    ...(planKey ? { planKey } : {}),
    ...(product ? { product } : {}),
    billingInterval: mapPaddleBillingInterval(sub.billing_cycle),
    status: mapPaddleSubscriptionStatus(sub.status),
    provider: "paddle",
    providerSubscriptionId: providerSubscriptionId || undefined,
    currentPeriodStart:
      stringValue(billingPeriod?.starts_at)
      ?? stringValue(sub.started_at)
      ?? stringValue(sub.created_at)
      ?? new Date().toISOString(),
    currentPeriodEnd:
      stringValue(billingPeriod?.ends_at)
      ?? stringValue(sub.next_billed_at)
      ?? stringValue(billingPeriod?.starts_at)
      ?? new Date().toISOString(),
    cancelAtPeriodEnd:
      stringValue(scheduledChange?.action)?.toLowerCase() === "cancel",
  };
}

function mapPaddleTransactionToInvoice(tx: PaddleObject): CommercialInvoice {
  const details = recordValue(tx.details);
  const totals = recordValue(details?.totals);
  const billingPeriod = recordValue(tx.billing_period);
  const txId = stringValue(tx.id) ?? "";
  const subscriptionId = stringValue(tx.subscription_id);
  const createdAt = stringValue(tx.created_at) ?? new Date().toISOString();
  const billedAt = stringValue(tx.billed_at);
  const status = mapPaddleInvoiceStatus(tx.status);

  return {
    id: txId ? `paddle_${txId}` : "",
    customerId: stringValue(tx.customer_id) ?? "",
    ...(subscriptionId ? { subscriptionId: `paddle_${subscriptionId}` } : {}),
    billingPeriodStart: stringValue(billingPeriod?.starts_at) ?? createdAt,
    billingPeriodEnd: stringValue(billingPeriod?.ends_at) ?? stringValue(billingPeriod?.starts_at) ?? createdAt,
    currency: normalizeCurrency(tx.currency_code ?? totals?.currency_code),
    subtotalUsd: minorUnitsToMajor(totals?.subtotal),
    taxUsd: minorUnitsToMajor(totals?.tax),
    totalUsd: minorUnitsToMajor(totals?.total),
    status,
    providerInvoiceId: txId || undefined,
    issuedAt: createdAt,
    paidAt: status === "paid" ? (billedAt ?? stringValue(tx.updated_at) ?? createdAt) : undefined,
  };
}

function mapPaddleTransactionToPayment(tx: PaddleObject): CommercialPayment {
  const details = recordValue(tx.details);
  const totals = recordValue(details?.totals);
  const txId = stringValue(tx.id) ?? "";

  return {
    id: txId ? `paddle_${txId}` : "",
    customerId: stringValue(tx.customer_id) ?? "",
    invoiceId: txId ? `paddle_${txId}` : undefined,
    currency: normalizeCurrency(tx.currency_code ?? totals?.currency_code),
    amountUsd: minorUnitsToMajor(totals?.total),
    status: mapPaddlePaymentStatus(tx.status, tx.payments),
    provider: "paddle",
    providerPaymentId: txId || undefined,
    createdAt: stringValue(tx.created_at) ?? new Date().toISOString(),
  };
}

export class PaddleBillingProviderAdapter implements BillingProviderAdapter {
  readonly provider = "paddle" as const;

  private readonly envOverride?: Record<string, string | undefined>;
  private readonly fetchImpl: typeof fetch;

  constructor(options?: PaddleAdapterOptions) {
    this.envOverride = options?.env;
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  private getApiBaseUrl(): string {
    return resolvePaddleApiBaseUrl(this.envOverride);
  }

  private async paddleRequest<T>(
    path: string,
    init: RequestInit = {},
    options?: { allowNotFound?: boolean },
  ): Promise<T | null> {
    const apiKey = requiredSecret("PADDLE_API_KEY", this.envOverride);
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const response = await this.fetchImpl(`${this.getApiBaseUrl()}${normalizedPath}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });

    if (options?.allowNotFound && response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Paddle API request failed (${response.status}): ${errorBody}`);
    }

    return (await response.json()) as T;
  }

  async createCheckoutTransaction(
    input: CreatePaddleCheckoutTransactionInput,
  ): Promise<{ providerSessionId: string; checkoutUrl: string }> {
    const rawPriceRef = input.priceReference.trim();
    const priceId = rawPriceRef.startsWith("pri_")
      ? rawPriceRef
      : resolvePaddlePriceId(rawPriceRef, this.envOverride);

    const quantity =
      typeof input.quantity === "number" && Number.isInteger(input.quantity) && input.quantity > 0
        ? input.quantity
        : 1;

    const payload: Record<string, unknown> = {
      items: [{ price_id: priceId, quantity }],
    };

    if (input.customerId?.trim()) {
      payload.customer_id = input.customerId.trim();
    }

    const customData: Record<string, unknown> = {
      ...(input.customData ?? {}),
      ...(input.customerEmail?.trim() && !input.customData?.customerEmail
        ? { customerEmail: input.customerEmail.trim() }
        : {}),
      ...(!rawPriceRef.startsWith("pri_") && !input.customData?.priceKey
        ? { priceKey: rawPriceRef }
        : {}),
    };
    if (Object.keys(customData).length > 0) {
      payload.custom_data = customData;
    }

    if (input.successUrl?.trim()) {
      payload.checkout = { url: input.successUrl.trim() };
    }

    const result = await this.paddleRequest<{
      data?: { id?: string; checkout?: { url?: string | null } | null };
    }>("/transactions", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const txId = stringValue(result?.data?.id);
    const checkoutUrl = stringValue(result?.data?.checkout?.url);
    if (!txId || !checkoutUrl) {
      throw new Error("Paddle did not return a transaction ID and checkout URL.");
    }

    return {
      providerSessionId: txId,
      checkoutUrl,
    };
  }

  async createCheckoutSession(
    input: BillingCheckoutSessionInput,
  ): Promise<{ providerSessionId: string; checkoutUrl: string }> {
    return this.createCheckoutTransaction(input);
  }

  async createPortalSession(providerCustomerId: string): Promise<{ portalUrl: string }> {
    const customerId = providerCustomerId.trim();
    if (!customerId) {
      throw new Error("providerCustomerId is required to create a Paddle customer portal session.");
    }

    const result = await this.paddleRequest<{
      data?: {
        id?: string;
        urls?: {
          general?: { overview?: string };
        };
      };
    }>(`/customers/${encodeURIComponent(customerId)}/portal-sessions`, {
      method: "POST",
      body: JSON.stringify({}),
    });

    const portalUrl = stringValue(result?.data?.urls?.general?.overview);
    if (!portalUrl) {
      throw new Error("Paddle did not return a customer portal overview URL.");
    }

    return { portalUrl };
  }

  async getCustomer(providerCustomerId: string): Promise<BillingCustomer | null> {
    const response = await this.paddleRequest<{ data?: PaddleObject }>(
      `/customers/${encodeURIComponent(providerCustomerId)}`,
      { method: "GET" },
      { allowNotFound: true },
    );
    const customer = response?.data;
    if (!customer) return null;

    const customData = recordValue(customer.custom_data) ?? {};
    const organizationId = stringValue(customData.organizationId ?? customData.organization_id);
    const id = stringValue(customer.id) ?? providerCustomerId;

    return {
      id: `paddle_${id}`,
      type: organizationId ? "organization" : "individual",
      userId: stringValue(customData.userId ?? customData.user_id),
      organizationId,
      email: stringValue(customer.email) ?? "",
      currency: "USD",
      providerCustomerId: id,
    };
  }

  async getSubscription(providerSubscriptionId: string): Promise<CommercialSubscription | null> {
    const response = await this.paddleRequest<{ data?: PaddleObject }>(
      `/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      { method: "GET" },
      { allowNotFound: true },
    );
    if (!response?.data) return null;
    return mapPaddleSubscriptionRecord(response.data);
  }

  async listSubscriptions(
    input: { customerId?: string; limit?: number } = {},
  ): Promise<CommercialSubscription[]> {
    const query = new URLSearchParams({
      per_page: String(Math.min(Math.max(input.limit ?? 100, 1), 200)),
    });
    if (input.customerId?.trim()) {
      query.set("customer_id", input.customerId.trim());
    }
    const response = await this.paddleRequest<{ data?: PaddleObject[] }>(
      `/subscriptions?${query.toString()}`,
      { method: "GET" },
    );
    return (response?.data ?? []).map(mapPaddleSubscriptionRecord);
  }

  async getInvoice(providerInvoiceId: string): Promise<CommercialInvoice | null> {
    const response = await this.paddleRequest<{ data?: PaddleObject }>(
      `/transactions/${encodeURIComponent(providerInvoiceId)}`,
      { method: "GET" },
      { allowNotFound: true },
    );
    if (!response?.data) return null;
    return mapPaddleTransactionToInvoice(response.data);
  }

  async listInvoices(
    input: { customerId?: string; limit?: number } = {},
  ): Promise<CommercialInvoice[]> {
    const query = new URLSearchParams({
      per_page: String(Math.min(Math.max(input.limit ?? 100, 1), 200)),
    });
    if (input.customerId?.trim()) {
      query.set("customer_id", input.customerId.trim());
    }
    const response = await this.paddleRequest<{ data?: PaddleObject[] }>(
      `/transactions?${query.toString()}`,
      { method: "GET" },
    );
    return (response?.data ?? []).map(mapPaddleTransactionToInvoice);
  }

  async getPayment(providerPaymentId: string): Promise<CommercialPayment | null> {
    const response = await this.paddleRequest<{ data?: PaddleObject }>(
      `/transactions/${encodeURIComponent(providerPaymentId)}`,
      { method: "GET" },
      { allowNotFound: true },
    );
    if (!response?.data) return null;
    return mapPaddleTransactionToPayment(response.data);
  }

  async listPayments(
    input: { customerId?: string; limit?: number } = {},
  ): Promise<CommercialPayment[]> {
    const query = new URLSearchParams({
      per_page: String(Math.min(Math.max(input.limit ?? 100, 1), 200)),
    });
    if (input.customerId?.trim()) {
      query.set("customer_id", input.customerId.trim());
    }
    const response = await this.paddleRequest<{ data?: PaddleObject[] }>(
      `/transactions?${query.toString()}`,
      { method: "GET" },
    );
    return (response?.data ?? []).map(mapPaddleTransactionToPayment);
  }

  async verifyWebhook(
    rawBody: string,
    signatureHeader: string,
    options?: VerifyPaddleWebhookOptions,
  ): Promise<VerifiedWebhookPayload & { occurredAt: string }> {
    verifyPaddleWebhookSignature(rawBody, signatureHeader, {
      ...options,
      env: this.envOverride,
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new Error("Invalid Paddle webhook JSON payload.");
    }

    const envelope = recordValue(parsed);
    const eventId = stringValue(envelope?.event_id);
    const eventType = stringValue(envelope?.event_type);
    const data = recordValue(envelope?.data);
    if (!eventId || !eventType || !data) {
      throw new Error("Invalid Paddle webhook payload: missing event_id, event_type, or data.");
    }

    const occurredAt = stringValue(envelope?.occurred_at) ?? new Date().toISOString();

    return {
      eventId,
      eventType,
      occurredAt,
      payloadHash: createHash("sha256").update(rawBody, "utf8").digest("hex"),
      rawEvent: {
        event_id: eventId,
        event_type: eventType,
        occurred_at: occurredAt,
        notification_id: stringValue(envelope?.notification_id),
        data,
      } satisfies PaddleWebhookEnvelope,
    };
  }

  normalizeWebhookEvent(input: {
    eventId: string;
    eventType: string;
    payloadHash: string;
    receivedAt: string;
  }): BillingWebhookEvent {
    return {
      id: `paddle_${input.eventId}`,
      provider: "paddle",
      providerEventId: input.eventId,
      eventType: input.eventType,
      receivedAt: input.receivedAt,
      status: "received",
      payloadHash: input.payloadHash,
    };
  }
}

export const paddleBillingProvider = new PaddleBillingProviderAdapter();
