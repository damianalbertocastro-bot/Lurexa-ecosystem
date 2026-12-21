import type {
  BillingStatus,
  BillingWebhookEvent,
  CanonicalOrganizationBillingRecord,
  CanonicalSubscriptionTier,
  CommercialEntitlementSnapshot,
  CommercialInvoice,
  CommercialPayment,
  CommercialPlanKey,
  CommercialSubscription,
  PaddleCreditGrantPayload,
  PaddleCreditGrantType,
  PaddleCustomData,
  PaymentStatus,
  ProductEntryPoint,
} from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";
import { SubscriptionService } from "../subscription.service";
import {
  paddleBillingProvider,
  type PaddleBillingProviderAdapter,
  type PaddleWebhookEnvelope,
  type VerifyPaddleWebhookOptions,
} from "./paddle.adapter";

export const DEFAULT_PAST_DUE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export interface PaddleWebhookDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface PaddleWebhookDocRef {
  id?: string;
  get(): Promise<PaddleWebhookDocSnapshot>;
}

export interface PaddleWebhookTransactionLike {
  get(ref: unknown): Promise<PaddleWebhookDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface PaddleWebhookFirestoreLike {
  collection(name: string): {
    doc(id: string): PaddleWebhookDocRef;
  };
  runTransaction<T>(fn: (tx: PaddleWebhookTransactionLike) => Promise<T>): Promise<T>;
}

export interface ProcessPaddleWebhookOptions {
  databaseOverride?: PaddleWebhookFirestoreLike;
  providerOverride?: Pick<PaddleBillingProviderAdapter, "verifyWebhook" | "normalizeWebhookEvent">;
  verifyOptions?: VerifyPaddleWebhookOptions;
  pastDueGraceMs?: number;
  now?: Date;
}

export interface ProcessPaddleWebhookResult {
  duplicate: boolean;
  status: "processed" | "ignored";
  eventId: string;
  eventType: string;
  entitlementSynchronized: boolean;
  creditsGranted: number;
  creditsReversed: number;
}

export interface HumanCreditBalances {
  async_review: number;
  live_25m: number;
  live_50m: number;
  guided_pod: number;
}

type PaddleObject = Record<string, unknown>;

const VALID_CREDIT_TYPES: ReadonlySet<PaddleCreditGrantType> = new Set([
  "async_review",
  "live_25m",
  "live_50m",
  "guided_pod",
]);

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

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function safeDocSegment(value: unknown): string | undefined {
  const raw = stringValue(value);
  if (!raw || raw.includes("/") || raw.includes("..")) return undefined;
  return raw;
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

function normalizeCreditGrant(value: unknown): PaddleCreditGrantPayload | undefined {
  const obj = recordValue(value);
  if (!obj) return undefined;
  const creditType = stringValue(obj.creditType ?? obj.credit_type) as PaddleCreditGrantType | undefined;
  const rawQuantity = Number(obj.quantity);
  if (!creditType || !VALID_CREDIT_TYPES.has(creditType)) return undefined;
  if (!Number.isInteger(rawQuantity) || rawQuantity <= 0) return undefined;

  const rawExpires = obj.expiresInDays ?? obj.expires_in_days;
  const expiresInDays =
    typeof rawExpires === "number" && Number.isFinite(rawExpires) && rawExpires > 0
      ? Math.floor(rawExpires)
      : undefined;

  return {
    creditType,
    quantity: rawQuantity,
    ...(expiresInDays !== undefined ? { expiresInDays } : {}),
  };
}

/**
 * Pure monotonic timestamp comparison guarding canonical Core state against stale
 * out-of-order webhook deliveries.
 */
export function providerEventIsAtLeastAsNew(current: unknown, incoming: string): boolean {
  if (typeof current !== "string" || !current.trim()) return true;
  const currentMs = Date.parse(current);
  const incomingMs = Date.parse(incoming);
  if (!Number.isFinite(currentMs) || !Number.isFinite(incomingMs)) return true;
  return incomingMs >= currentMs;
}

/**
 * Extracts and validates `custom_data` from a Paddle Billing v2 event object.
 */
export function extractPaddleCustomData(data: Record<string, unknown>): PaddleCustomData {
  const raw = recordValue(data.custom_data) ?? {};
  const userId = safeDocSegment(raw.userId ?? raw.user_id);
  const organizationId = safeDocSegment(raw.organizationId ?? raw.organization_id);
  const tier = stringValue(raw.tier)?.toLowerCase();
  const planKey = normalizePlanKey(raw.planKey ?? raw.plan_key);
  const product = normalizeProduct(raw.product);
  const creditGrant = normalizeCreditGrant(raw.creditGrant ?? raw.credit_grant);

  return {
    ...(userId ? { userId } : {}),
    ...(organizationId ? { organizationId } : {}),
    ...(tier ? { tier } : {}),
    ...(planKey ? { planKey } : {}),
    ...(product ? { product } : {}),
    ...(creditGrant ? { creditGrant } : {}),
  };
}

/**
 * Resolves the canonical subscription tier projection for a commercial plan key or raw tier.
 */
export function tierForCommercialPlan(
  planKey?: CommercialPlanKey,
  fallbackTier?: string,
): CanonicalSubscriptionTier {
  if (planKey) {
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
  const lower = stringValue(fallbackTier)?.toLowerCase();
  if (lower === "ultra" || lower === "plus" || lower === "basic") {
    return lower;
  }
  return "basic";
}

/**
 * Infers a canonical `CommercialPlanKey` when only `tier` + `product` were provided.
 */
export function inferCommercialPlanKey(
  planKey?: CommercialPlanKey,
  tier?: string,
  product?: ProductEntryPoint,
): CommercialPlanKey {
  if (planKey) return planKey;
  const normalizedTier = tierForCommercialPlan(undefined, tier);
  if (normalizedTier === "ultra") return "ultra";
  if (normalizedTier === "plus") {
    if (product === "COACH") return "coach_plus";
    if (product === "TEACH") return "teach_pro";
    return "learn_plus";
  }
  return product === "TEACH" ? "teach_starter" : "basic";
}

/**
 * Returns the canonical product scopes granted by a commercial plan key.
 */
export function productsForCommercialPlan(
  planKey?: CommercialPlanKey,
  fallbackProduct?: ProductEntryPoint,
): ProductEntryPoint[] {
  switch (planKey) {
    case "ultra":
    case "guided_pod":
    case "guided_1on1_tactical":
    case "guided_1on1_intensive":
    case "school_student_upgrade":
      return ["LEARN", "COACH"];
    case "learn_plus":
    case "basic":
      return ["LEARN"];
    case "coach_plus":
      return ["COACH"];
    case "teach_pro":
    case "teach_starter":
      return ["TEACH"];
    case "business":
      return ["LEARN", "COACH", "TEACH"];
    default:
      return fallbackProduct ? [fallbackProduct] : ["LEARN"];
  }
}

/**
 * Maps Guided subscription plans to their monthly human coaching credit grant (4 credits / cycle).
 */
export function resolveGuidedCreditGrant(
  planKey?: CommercialPlanKey,
): { creditType: PaddleCreditGrantType; quantity: number } | null {
  switch (planKey) {
    case "guided_pod":
      return { creditType: "guided_pod", quantity: 4 };
    case "guided_1on1_tactical":
      return { creditType: "live_25m", quantity: 4 };
    case "guided_1on1_intensive":
      return { creditType: "live_50m", quantity: 4 };
    default:
      return null;
  }
}

/**
 * Evaluates whether a `subscription.past_due` event has crossed the allowed grace period
 * and should revoke entitlements immediately.
 */
export function shouldRevokeForPastDue(
  occurredAt: string,
  currentPeriodEnd?: string,
  pastDueSince?: string,
  graceMs: number = DEFAULT_PAST_DUE_GRACE_MS,
): boolean {
  const occurredMs = Date.parse(occurredAt);
  if (!Number.isFinite(occurredMs)) return true;

  if (pastDueSince) {
    const pastDueMs = Date.parse(pastDueSince);
    if (Number.isFinite(pastDueMs) && occurredMs - pastDueMs >= graceMs) {
      return true;
    }
  }

  if (currentPeriodEnd) {
    const periodEndMs = Date.parse(currentPeriodEnd);
    if (Number.isFinite(periodEndMs)) {
      return occurredMs >= periodEndMs + graceMs;
    }
  }

  return true;
}

function mapBillingInterval(billingCycle: unknown): CommercialSubscription["billingInterval"] {
  const cycle = recordValue(billingCycle);
  const interval = stringValue(cycle?.interval)?.toLowerCase();
  const frequency = Number(cycle?.frequency ?? 1);
  if (interval === "year") return "annual";
  if (interval === "month" && frequency === 3) return "quarterly";
  return "monthly";
}

function mapSubscriptionStatus(status: unknown, eventType: string): BillingStatus {
  if (eventType === "subscription.canceled") return "canceled";
  if (eventType === "subscription.past_due") return "past_due";

  switch (stringValue(status)?.toLowerCase()) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
      return "canceled";
    default:
      return "incomplete";
  }
}

export function parsePaddleSubscriptionFromEvent(
  event: PaddleWebhookEnvelope,
): CommercialSubscription | null {
  const data = event.data;
  const subId = safeDocSegment(data.id);
  const customerId = stringValue(data.customer_id);
  if (!subId || !customerId) return null;

  const customData = extractPaddleCustomData(data);
  const billingPeriod = recordValue(data.current_billing_period);
  const scheduledChange = recordValue(data.scheduled_change);
  const planKey = inferCommercialPlanKey(customData.planKey, customData.tier, customData.product);
  const tier = tierForCommercialPlan(planKey, customData.tier);
  const targetProducts = productsForCommercialPlan(planKey, customData.product);
  const primaryProduct = customData.product ?? targetProducts[0];

  const fallbackIso = event.occurred_at ?? new Date().toISOString();
  const currentPeriodStart =
    stringValue(billingPeriod?.starts_at)
    ?? stringValue(data.started_at)
    ?? stringValue(data.created_at)
    ?? fallbackIso;
  const currentPeriodEnd =
    stringValue(billingPeriod?.ends_at)
    ?? stringValue(data.next_billed_at)
    ?? currentPeriodStart;

  return {
    id: `paddle_${subId}`,
    customerId,
    ...(customData.userId ? { userId: customData.userId } : {}),
    ...(customData.organizationId ? { organizationId: customData.organizationId } : {}),
    tier,
    planKey,
    ...(primaryProduct ? { product: primaryProduct } : {}),
    billingInterval: mapBillingInterval(data.billing_cycle),
    status: mapSubscriptionStatus(data.status, event.event_type),
    provider: "paddle",
    providerSubscriptionId: subId,
    currentPeriodStart,
    currentPeriodEnd,
    cancelAtPeriodEnd:
      stringValue(scheduledChange?.action)?.toLowerCase() === "cancel",
    providerEventCreatedAt: event.occurred_at,
  };
}

export function parsePaddleInvoiceFromTransactionEvent(
  event: PaddleWebhookEnvelope,
  occurredAt: string,
): CommercialInvoice | null {
  const data = event.data;
  const txId = safeDocSegment(data.id);
  const customerId = stringValue(data.customer_id);
  if (!txId || !customerId) return null;

  const details = recordValue(data.details);
  const totals = recordValue(details?.totals);
  const billingPeriod = recordValue(data.billing_period);
  const subId = safeDocSegment(data.subscription_id);
  const createdAt = stringValue(data.created_at) ?? occurredAt;
  const isCompleted = event.event_type === "transaction.completed";

  return {
    id: `paddle_${txId}`,
    customerId,
    ...(subId ? { subscriptionId: `paddle_${subId}` } : {}),
    billingPeriodStart: stringValue(billingPeriod?.starts_at) ?? createdAt,
    billingPeriodEnd:
      stringValue(billingPeriod?.ends_at) ?? stringValue(billingPeriod?.starts_at) ?? createdAt,
    currency: normalizeCurrency(data.currency_code ?? totals?.currency_code),
    subtotalUsd: minorUnitsToMajor(totals?.subtotal),
    taxUsd: minorUnitsToMajor(totals?.tax),
    totalUsd: minorUnitsToMajor(totals?.total),
    status: isCompleted ? "paid" : "open",
    providerInvoiceId: txId,
    issuedAt: createdAt,
    paidAt: isCompleted ? (stringValue(data.billed_at) ?? occurredAt) : undefined,
    providerEventCreatedAt: occurredAt,
  };
}

export function parsePaddlePaymentFromTransactionEvent(
  event: PaddleWebhookEnvelope,
  status: PaymentStatus,
  occurredAt: string,
): CommercialPayment | null {
  const data = event.data;
  const txId = safeDocSegment(data.id);
  const customerId = stringValue(data.customer_id);
  if (!txId || !customerId) return null;

  const details = recordValue(data.details);
  const totals = recordValue(details?.totals);

  return {
    id: `paddle_${txId}`,
    customerId,
    invoiceId: `paddle_${txId}`,
    currency: normalizeCurrency(data.currency_code ?? totals?.currency_code),
    amountUsd: minorUnitsToMajor(totals?.total),
    status,
    provider: "paddle",
    providerPaymentId: txId,
    createdAt: stringValue(data.created_at) ?? occurredAt,
    providerEventCreatedAt: occurredAt,
  };
}

function emptyCreditBalances(existing?: Record<string, unknown>): HumanCreditBalances {
  const raw = recordValue(existing?.balances) ?? {};
  const numeric = (value: unknown): number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
  return {
    async_review: numeric(raw.async_review),
    live_25m: numeric(raw.live_25m),
    live_50m: numeric(raw.live_50m),
    guided_pod: numeric(raw.guided_pod),
  };
}

function sanitizeKeySegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

function buildSubscriptionEntitlementSnapshot(input: {
  subscription: CommercialSubscription;
  product: ProductEntryPoint;
  planKey: CommercialPlanKey;
  tier: CanonicalSubscriptionTier;
  isRevoked: boolean;
  revokedAt?: string;
  nowIso: string;
}): CommercialEntitlementSnapshot {
  const resolved = SubscriptionService.resolveEntitlements({
    tier: input.tier,
    planKey: input.planKey,
    product: input.product,
    subscribedProduct: input.product,
  });

  return {
    id: `${input.subscription.id}_${input.product}`,
    subscriptionId: input.subscription.id,
    customerId: input.subscription.customerId,
    ...(input.subscription.userId ? { userId: input.subscription.userId } : {}),
    product: input.product,
    tier: input.tier,
    planKey: input.planKey,
    capabilities: input.isRevoked ? [] : resolved.capabilities,
    monthlyAiTurns: input.isRevoked ? 0 : resolved.monthlyAiTurns,
    monthlyVoiceMinutes: input.isRevoked ? 0 : resolved.monthlyVoiceMinutes,
    monthlyLiveVoiceMinutes: input.isRevoked ? 0 : (resolved.monthlyLiveVoiceMinutes ?? 0),
    chirp3HdVoiceMinutes: input.isRevoked ? 0 : (resolved.chirp3HdVoiceMinutes ?? 0),
    offlineModulesAllowed: input.isRevoked ? 0 : resolved.offlineModulesAllowed,
    streamingAudioEnabled: input.isRevoked ? false : resolved.streamingAudioEnabled,
    allowCrossProductSync: input.isRevoked ? false : (resolved.allowCrossProductSync ?? false),
    effectiveAt: input.subscription.currentPeriodStart,
    expiresAt: input.isRevoked
      ? (input.revokedAt ?? input.subscription.currentPeriodEnd)
      : input.subscription.currentPeriodEnd,
    source: "paddle_subscription",
    status: input.isRevoked ? "revoked" : "active",
    updatedAt: input.nowIso,
  };
}

export class PaddleWebhookService {
  private readonly defaultDatabase?: PaddleWebhookFirestoreLike;
  private readonly defaultProvider: Pick<
    PaddleBillingProviderAdapter,
    "verifyWebhook" | "normalizeWebhookEvent"
  >;
  private readonly defaultPastDueGraceMs: number;

  constructor(options?: {
    databaseOverride?: PaddleWebhookFirestoreLike;
    providerOverride?: Pick<PaddleBillingProviderAdapter, "verifyWebhook" | "normalizeWebhookEvent">;
    pastDueGraceMs?: number;
  }) {
    this.defaultDatabase = options?.databaseOverride;
    this.defaultProvider = options?.providerOverride ?? paddleBillingProvider;
    this.defaultPastDueGraceMs = options?.pastDueGraceMs ?? DEFAULT_PAST_DUE_GRACE_MS;
  }

  async processWebhook(
    rawBody: string,
    signatureHeader: string,
    options?: ProcessPaddleWebhookOptions,
  ): Promise<ProcessPaddleWebhookResult> {
    const provider = options?.providerOverride ?? this.defaultProvider;
    const verified = await provider.verifyWebhook(rawBody, signatureHeader, options?.verifyOptions);
    const event = verified.rawEvent as PaddleWebhookEnvelope;
    const occurredAt = verified.occurredAt ?? event.occurred_at ?? new Date().toISOString();
    const now = options?.now ?? new Date();
    const nowIso = now.toISOString();
    const pastDueGraceMs = options?.pastDueGraceMs ?? this.defaultPastDueGraceMs;

    const normalized: BillingWebhookEvent = {
      ...provider.normalizeWebhookEvent({
        eventId: verified.eventId,
        eventType: verified.eventType,
        payloadHash: verified.payloadHash,
        receivedAt: nowIso,
      }),
      providerEventCreatedAt: occurredAt,
    };

    const database: PaddleWebhookFirestoreLike =
      options?.databaseOverride
      ?? this.defaultDatabase
      ?? (getServerFirestore() as unknown as PaddleWebhookFirestoreLike);

    const eventRef = database.collection("billing_webhook_events").doc(normalized.id);

    // Fast-path idempotency guard before starting a transaction.
    const precheck = await eventRef.get();
    if (precheck.exists && precheck.data()?.status === "processed") {
      return {
        duplicate: true,
        status: "ignored",
        eventId: verified.eventId,
        eventType: verified.eventType,
        entitlementSynchronized: false,
        creditsGranted: 0,
        creditsReversed: 0,
      };
    }

    const txResult = await database.runTransaction(async (transaction) => {
      const existingEvent = await transaction.get(eventRef);
      if (existingEvent.exists && existingEvent.data()?.status === "processed") {
        return {
          duplicate: true,
          status: "ignored" as const,
          entitlementSynchronized: false,
          creditsGranted: 0,
          creditsReversed: 0,
          activatedTeachUserId: null as string | null,
        };
      }

      let entitlementSynchronized = false;
      let creditsGranted = 0;
      let creditsReversed = 0;
      let activatedTeachUserId: string | null = null;

      const eventType = event.event_type;

      // =====================================================================
      // 1. Subscription lifecycle events
      // =====================================================================
      if (
        eventType === "subscription.created"
        || eventType === "subscription.updated"
        || eventType === "subscription.canceled"
        || eventType === "subscription.past_due"
      ) {
        const parsedSub = parsePaddleSubscriptionFromEvent(event);
        if (parsedSub) {
          const subscriptionRef = database.collection("billing_subscriptions").doc(parsedSub.id);
          const subscriptionSnap = await transaction.get(subscriptionRef);
          const existingSub = subscriptionSnap.exists
            ? (subscriptionSnap.data() as Partial<CommercialSubscription> & { pastDueSince?: string })
            : undefined;

          const effectiveUserId = parsedSub.userId ?? safeDocSegment(existingSub?.userId);
          const effectiveOrgId = parsedSub.organizationId ?? safeDocSegment(existingSub?.organizationId);
          const effectivePlanKey =
            extractPaddleCustomData(event.data).planKey
            ?? normalizePlanKey(existingSub?.planKey)
            ?? parsedSub.planKey
            ?? "basic";
          const effectiveTier = tierForCommercialPlan(effectivePlanKey, parsedSub.tier);
          const targetProducts = productsForCommercialPlan(
            effectivePlanKey,
            parsedSub.product ?? existingSub?.product,
          );
          const guidedGrant = resolveGuidedCreditGrant(effectivePlanKey);

          const periodKey = sanitizeKeySegment(parsedSub.currentPeriodStart);
          const guidedLedgerId = `paddle_sub_${parsedSub.providerSubscriptionId}_${periodKey}`;

          // Phase 1: all remaining reads before any write
          const orgRef = effectiveOrgId
            ? database.collection("organizations").doc(effectiveOrgId)
            : null;
          const orgSnap = orgRef ? await transaction.get(orgRef) : null;

          const userTrialRef = effectiveUserId
            ? database.collection("billing_trials").doc(effectiveUserId)
            : null;
          const userTrialSnap = userTrialRef ? await transaction.get(userTrialRef) : null;

          const humanCreditsRef =
            effectiveUserId && guidedGrant
              ? database.collection("human_credits").doc(effectiveUserId)
              : null;
          const humanCreditsSnap = humanCreditsRef ? await transaction.get(humanCreditsRef) : null;

          const guidedLedgerRef =
            effectiveUserId && guidedGrant
              ? database.collection("human_credit_ledger").doc(guidedLedgerId)
              : null;
          const guidedLedgerSnap = guidedLedgerRef ? await transaction.get(guidedLedgerRef) : null;

          // Phase 2: writes
          const isNewer = providerEventIsAtLeastAsNew(existingSub?.providerEventCreatedAt, occurredAt);

          if (isNewer) {
            const mergedSub: CommercialSubscription & { pastDueSince?: string | null } = {
              ...parsedSub,
              ...(effectiveUserId ? { userId: effectiveUserId } : {}),
              ...(effectiveOrgId ? { organizationId: effectiveOrgId } : {}),
              planKey: effectivePlanKey,
              tier: effectiveTier,
              product: targetProducts[0],
              providerEventCreatedAt: occurredAt,
              pastDueSince:
                eventType === "subscription.past_due"
                  ? (existingSub?.pastDueSince ?? occurredAt)
                  : null,
            };

            const isCanceled =
              eventType === "subscription.canceled"
              || mergedSub.status === "canceled"
              || mergedSub.status === "unpaid";
            const isPastDueRevoked =
              eventType === "subscription.past_due"
              && shouldRevokeForPastDue(
                occurredAt,
                mergedSub.currentPeriodEnd,
                existingSub?.pastDueSince,
                pastDueGraceMs,
              );
            const shouldRevoke = isCanceled || isPastDueRevoked;

            transaction.set(
              subscriptionRef,
              mergedSub as unknown as Record<string, unknown>,
              { merge: true },
            );

            // Authoritative server-side organization billing contract sync (requires business plan + bound org provider identity)
            if (orgRef && orgSnap?.exists && effectivePlanKey === "business") {
              const billing = orgSnap.data()?.billing as
                | CanonicalOrganizationBillingRecord
                | undefined;
              const matchesBoundSubscription =
                !billing?.providerSubscriptionId
                || billing.providerSubscriptionId === mergedSub.providerSubscriptionId;
              const matchesBoundCustomer =
                !billing?.providerCustomerId
                || billing.providerCustomerId === mergedSub.customerId;
              if (
                billing?.schemaVersion === 1
                && matchesBoundSubscription
                && matchesBoundCustomer
                && providerEventIsAtLeastAsNew(billing.latestProviderEventCreatedAt, occurredAt)
              ) {
                const mappedOrgStatus: CanonicalOrganizationBillingRecord["status"] =
                  isCanceled
                    ? "canceled"
                    : eventType === "subscription.past_due"
                      ? "past_due"
                      : mergedSub.status === "active" || mergedSub.status === "trialing"
                        ? "active"
                        : billing.status;

                const nextBilling: CanonicalOrganizationBillingRecord = {
                  ...billing,
                  status: mappedOrgStatus,
                  providerCustomerId: mergedSub.customerId || billing.providerCustomerId,
                  providerSubscriptionId:
                    mergedSub.providerSubscriptionId ?? billing.providerSubscriptionId,
                  latestProviderEventCreatedAt: occurredAt,
                };

                transaction.set(
                  orgRef,
                  { billing: nextBilling, updatedAt: nowIso },
                  { merge: true },
                );

                for (const orgProduct of billing.productAccess) {
                  const resolvedOrg = billing.businessContract
                    ? SubscriptionService.resolveEntitlements({
                        product: orgProduct,
                        businessContract: billing.businessContract,
                      })
                    : null;

                  const orgEntitlement: CommercialEntitlementSnapshot = {
                    id: `org_${effectiveOrgId}_${orgProduct}`,
                    subscriptionId: mergedSub.id,
                    customerId: billing.customerId,
                    organizationId: effectiveOrgId,
                    product: orgProduct,
                    tier: "ultra",
                    planKey: "business",
                    capabilities: shouldRevoke
                      ? []
                      : (resolvedOrg?.capabilities ?? billing.capabilities),
                    monthlyAiTurns: shouldRevoke
                      ? 0
                      : (resolvedOrg?.monthlyAiTurns
                        ?? billing.businessContract?.usageAllowance?.monthlyAiTurns
                        ?? 0),
                    monthlyVoiceMinutes: shouldRevoke
                      ? 0
                      : (resolvedOrg?.monthlyVoiceMinutes
                        ?? billing.businessContract?.usageAllowance?.monthlyVoiceMinutes
                        ?? 0),
                    monthlyLiveVoiceMinutes: shouldRevoke
                      ? 0
                      : (resolvedOrg?.monthlyLiveVoiceMinutes ?? 0),
                    chirp3HdVoiceMinutes: shouldRevoke
                      ? 0
                      : (resolvedOrg?.chirp3HdVoiceMinutes ?? 0),
                    offlineModulesAllowed: shouldRevoke
                      ? 0
                      : (resolvedOrg?.offlineModulesAllowed ?? Number.MAX_SAFE_INTEGER),
                    streamingAudioEnabled: shouldRevoke
                      ? false
                      : (resolvedOrg?.streamingAudioEnabled
                        ?? billing.capabilities.includes("live_streaming")),
                    allowCrossProductSync: shouldRevoke
                      ? false
                      : (resolvedOrg?.allowCrossProductSync
                        ?? billing.capabilities.includes("cross_product_sync")),
                    effectiveAt: billing.currentPeriodStart,
                    expiresAt: shouldRevoke ? occurredAt : billing.currentPeriodEnd,
                    source: "org_contract",
                    status: shouldRevoke ? "revoked" : "active",
                    updatedAt: nowIso,
                  };

                  transaction.set(
                    database.collection("billing_entitlements").doc(orgEntitlement.id!),
                    orgEntitlement as unknown as Record<string, unknown>,
                    { merge: true },
                  );
                  entitlementSynchronized = true;
                }
              }
            }

            // Individual subscription entitlement projection
            if (effectiveUserId && !effectiveOrgId) {
              for (const product of targetProducts) {
                const snapshot = buildSubscriptionEntitlementSnapshot({
                  subscription: mergedSub,
                  product,
                  planKey: effectivePlanKey,
                  tier: effectiveTier,
                  isRevoked: shouldRevoke,
                  revokedAt: occurredAt,
                  nowIso,
                });

                transaction.set(
                  database.collection("billing_entitlements").doc(snapshot.id!),
                  snapshot as unknown as Record<string, unknown>,
                  { merge: true },
                );
              }

              // Compatibility projection on users/{userId}
              transaction.set(
                database.collection("users").doc(effectiveUserId),
                shouldRevoke
                  ? {
                      paddleCustomerId: mergedSub.customerId,
                      paddleSubscriptionId: mergedSub.providerSubscriptionId ?? null,
                      subscriptionTier: "basic",
                      planKey: "basic",
                      subscribedProduct: null,
                      subscriptionProduct: null,
                      subscriptionSource: "paddle_subscription",
                      updatedAt: nowIso,
                    }
                  : {
                      paddleCustomerId: mergedSub.customerId,
                      paddleSubscriptionId: mergedSub.providerSubscriptionId ?? null,
                      subscriptionTier: effectiveTier,
                      planKey: effectivePlanKey,
                      subscribedProduct: targetProducts.length === 1 ? targetProducts[0] : null,
                      subscriptionProduct: targetProducts.length === 1 ? targetProducts[0] : null,
                      subscriptionSource: "paddle_subscription",
                      updatedAt: nowIso,
                    },
                { merge: true },
              );

              // Convert active 7-day Plus trial when learner subscribes via Paddle
              if (!shouldRevoke && userTrialRef && userTrialSnap?.exists) {
                const trialData = userTrialSnap.data();
                if (trialData?.status === "active") {
                  transaction.set(
                    userTrialRef,
                    { status: "converted", convertedAt: nowIso },
                    { merge: true },
                  );
                  const trialEntitlementId = safeDocSegment(trialData.entitlementId);
                  if (trialEntitlementId) {
                    transaction.set(
                      database.collection("billing_entitlements").doc(trialEntitlementId),
                      { status: "revoked", updatedAt: nowIso },
                      { merge: true },
                    );
                  }
                }
              }

              // Guided monthly human credit grant (4 credits on creation or billing period renewal)
              if (
                !shouldRevoke
                && guidedGrant
                && humanCreditsRef
                && guidedLedgerRef
                && !guidedLedgerSnap?.exists
              ) {
                const isInitialCreation = eventType === "subscription.created";
                const isRenewal =
                  eventType === "subscription.updated"
                  && Boolean(existingSub?.currentPeriodStart)
                  && existingSub?.currentPeriodStart !== mergedSub.currentPeriodStart;

                if (isInitialCreation || isRenewal) {
                  const balances = emptyCreditBalances(humanCreditsSnap?.data());
                  const nextBalance = balances[guidedGrant.creditType] + guidedGrant.quantity;
                  balances[guidedGrant.creditType] = nextBalance;

                  transaction.set(
                    humanCreditsRef,
                    {
                      userId: effectiveUserId,
                      balances,
                      updatedAt: nowIso,
                    },
                    { merge: true },
                  );

                  transaction.set(
                    guidedLedgerRef,
                    {
                      id: guidedLedgerId,
                      userId: effectiveUserId,
                      creditType: guidedGrant.creditType,
                      delta: guidedGrant.quantity,
                      balanceAfter: nextBalance,
                      source: "guided_monthly_allowance",
                      reason: "paddle_subscription_grant",
                      referenceId: mergedSub.providerSubscriptionId,
                      provider: "paddle",
                      providerEventId: verified.eventId,
                      providerSubscriptionId: mergedSub.providerSubscriptionId,
                      planKey: effectivePlanKey,
                      expiresAt: mergedSub.currentPeriodEnd,
                      createdAt: nowIso,
                    },
                    { merge: false },
                  );
                  creditsGranted += guidedGrant.quantity;
                }
              }

              if (!shouldRevoke && targetProducts.includes("TEACH")) {
                activatedTeachUserId = effectiveUserId;
              }

              entitlementSynchronized = true;
            }
          }
        }
      }

      // =====================================================================
      // 2. Transaction completed (invoices, payments, one-off credit packs)
      // =====================================================================
      if (eventType === "transaction.completed") {
        const invoice = parsePaddleInvoiceFromTransactionEvent(event, occurredAt);
        const payment = parsePaddlePaymentFromTransactionEvent(event, "succeeded", occurredAt);
        const customData = extractPaddleCustomData(event.data);
        const rawCustomData = recordValue(event.data.custom_data);
        const priceKey = stringValue(rawCustomData?.priceKey ?? rawCustomData?.price_key);
        const txId = safeDocSegment(event.data.id);

        const invoiceRef = invoice ? database.collection("billing_invoices").doc(invoice.id) : null;
        const paymentRef = payment ? database.collection("billing_payments").doc(payment.id) : null;
        const creditUserId = customData.userId;
        const creditGrant = customData.creditGrant;
        const creditLedgerId = txId ? `paddle_tx_${txId}` : undefined;
        const isPaidCapstoneReview = priceKey === "teach_capstone_review_us" && Boolean(creditUserId && txId);
        const capstoneAssessmentId = isPaidCapstoneReview ? `paddle_capstone_${txId}` : undefined;

        const humanCreditsRef =
          creditUserId && creditGrant
            ? database.collection("human_credits").doc(creditUserId)
            : null;
        const txLedgerRef =
          creditUserId && creditGrant && creditLedgerId
            ? database.collection("human_credit_ledger").doc(creditLedgerId)
            : null;
        const capstoneAssessmentRef =
          isPaidCapstoneReview && capstoneAssessmentId
            ? database.collection("teachAssessments").doc(capstoneAssessmentId)
            : null;
        const capstoneReviewRef =
          isPaidCapstoneReview && txId
            ? database.collection("teach_capstone_reviews").doc(txId)
            : null;

        // Phase 1: reads
        const invoiceSnap = invoiceRef ? await transaction.get(invoiceRef) : null;
        const paymentSnap = paymentRef ? await transaction.get(paymentRef) : null;
        const humanCreditsSnap = humanCreditsRef ? await transaction.get(humanCreditsRef) : null;
        const txLedgerSnap = txLedgerRef ? await transaction.get(txLedgerRef) : null;
        const capstoneAssessmentSnap = capstoneAssessmentRef
          ? await transaction.get(capstoneAssessmentRef)
          : null;
        const capstoneReviewSnap = capstoneReviewRef
          ? await transaction.get(capstoneReviewRef)
          : null;

        // Phase 2: writes
        if (
          invoice
          && invoiceRef
          && providerEventIsAtLeastAsNew(invoiceSnap?.data()?.providerEventCreatedAt, occurredAt)
        ) {
          transaction.set(
            invoiceRef,
            invoice as unknown as Record<string, unknown>,
            { merge: true },
          );
        }

        if (
          payment
          && paymentRef
          && providerEventIsAtLeastAsNew(paymentSnap?.data()?.providerEventCreatedAt, occurredAt)
        ) {
          transaction.set(
            paymentRef,
            {
              ...(payment as unknown as Record<string, unknown>),
              ...(creditUserId ? { userId: creditUserId } : {}),
              ...(creditGrant ? { creditGrant } : {}),
            },
            { merge: true },
          );
        }

        if (
          isPaidCapstoneReview
          && creditUserId
          && txId
          && capstoneAssessmentId
          && capstoneAssessmentRef
          && capstoneReviewRef
        ) {
          if (!capstoneAssessmentSnap?.exists) {
            transaction.set(
              capstoneAssessmentRef,
              {
                id: capstoneAssessmentId,
                userId: creditUserId,
                domains: ["cefr", "teaching-competency"],
                requestedCompetencyIds: ["capstone-certification"],
                educatorNote: `Paid Human-Reviewed Capstone Certification (Paddle tx ${txId})`,
                status: "requested",
                paidTransactionId: txId,
                requestedAt: nowIso,
                updatedAt: nowIso,
              },
              { merge: false },
            );
          }
          if (!capstoneReviewSnap?.exists) {
            transaction.set(
              capstoneReviewRef,
              {
                id: txId,
                assessmentId: capstoneAssessmentId,
                userId: creditUserId,
                priceKey,
                provider: "paddle",
                providerEventId: verified.eventId,
                providerTransactionId: txId,
                status: "requested",
                createdAt: nowIso,
                updatedAt: nowIso,
              },
              { merge: false },
            );
          }
          entitlementSynchronized = true;
        }

        if (
          creditUserId
          && creditGrant
          && creditLedgerId
          && humanCreditsRef
          && txLedgerRef
          && !txLedgerSnap?.exists
        ) {
          const balances = emptyCreditBalances(humanCreditsSnap?.data());
          const nextBalance = balances[creditGrant.creditType] + creditGrant.quantity;
          balances[creditGrant.creditType] = nextBalance;

          const expiresAt =
            creditGrant.expiresInDays !== undefined
              ? new Date(now.getTime() + creditGrant.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
              : undefined;

          transaction.set(
            humanCreditsRef,
            {
              userId: creditUserId,
              balances,
              updatedAt: nowIso,
            },
            { merge: true },
          );

          transaction.set(
            txLedgerRef,
            {
              id: creditLedgerId,
              userId: creditUserId,
              creditType: creditGrant.creditType,
              delta: creditGrant.quantity,
              balanceAfter: nextBalance,
              source: "paddle_transaction",
              reason: "paddle_transaction_grant",
              referenceId: txId,
              provider: "paddle",
              providerEventId: verified.eventId,
              providerTransactionId: txId,
              ...(expiresAt ? { expiresAt } : {}),
              createdAt: nowIso,
            },
            { merge: false },
          );
          creditsGranted += creditGrant.quantity;
          entitlementSynchronized = true;
        }
      }

      // =====================================================================
      // 3. Transaction payment failed
      // =====================================================================
      if (eventType === "transaction.payment_failed") {
        const payment = parsePaddlePaymentFromTransactionEvent(event, "failed", occurredAt);
        if (payment) {
          const paymentRef = database.collection("billing_payments").doc(payment.id);
          const paymentSnap = await transaction.get(paymentRef);
          if (providerEventIsAtLeastAsNew(paymentSnap.data()?.providerEventCreatedAt, occurredAt)) {
            transaction.set(
              paymentRef,
              payment as unknown as Record<string, unknown>,
              { merge: true },
            );
          }
        }
      }

      // =====================================================================
      // 4. Adjustments (refunds & chargebacks)
      // =====================================================================
      if (eventType === "adjustment.created" || eventType === "adjustment.updated") {
        const adjustmentId = safeDocSegment(event.data.id) ?? verified.eventId;
        const action = stringValue(event.data.action)?.toLowerCase();
        const status = stringValue(event.data.status)?.toLowerCase();
        const adjustmentType = stringValue(event.data.type)?.toLowerCase() ?? "full";
        const txId = safeDocSegment(event.data.transaction_id);
        const directSubId = safeDocSegment(event.data.subscription_id);

        const isRefundOrChargeback = action === "refund" || action === "chargeback";
        const isApproved = status === "approved";
        const isFullAdjustment = adjustmentType !== "partial";

        if (isRefundOrChargeback && isApproved) {
          // Phase 1: reads
          const paymentRef = txId
            ? database.collection("billing_payments").doc(`paddle_${txId}`)
            : null;
          const invoiceRef = txId
            ? database.collection("billing_invoices").doc(`paddle_${txId}`)
            : null;
          const txLedgerRef = txId
            ? database.collection("human_credit_ledger").doc(`paddle_tx_${txId}`)
            : null;
          const adjLedgerId = `paddle_adj_${adjustmentId}`;
          const adjLedgerRef = database.collection("human_credit_ledger").doc(adjLedgerId);

          const paymentSnap = paymentRef ? await transaction.get(paymentRef) : null;
          const invoiceSnap = invoiceRef ? await transaction.get(invoiceRef) : null;
          const txLedgerSnap = txLedgerRef ? await transaction.get(txLedgerRef) : null;
          const adjLedgerSnap = await transaction.get(adjLedgerRef);

          const linkedSubDocId = directSubId
            ? `paddle_${directSubId}`
            : safeDocSegment(invoiceSnap?.data()?.subscriptionId);
          const subscriptionRef = linkedSubDocId
            ? database.collection("billing_subscriptions").doc(linkedSubDocId)
            : null;
          const subscriptionSnap = subscriptionRef ? await transaction.get(subscriptionRef) : null;

          const txLedgerData = txLedgerSnap?.exists ? txLedgerSnap.data() : undefined;
          const creditUserId = safeDocSegment(txLedgerData?.userId);
          const humanCreditsRef =
            isFullAdjustment && creditUserId && !adjLedgerSnap.exists
              ? database.collection("human_credits").doc(creditUserId)
              : null;
          const humanCreditsSnap = humanCreditsRef ? await transaction.get(humanCreditsRef) : null;

          // Phase 2: writes
          if (paymentRef && paymentSnap?.exists) {
            transaction.set(
              paymentRef,
              {
                status: isFullAdjustment ? "refunded" : "partially_refunded",
                providerEventCreatedAt: occurredAt,
                updatedAt: nowIso,
              },
              { merge: true },
            );
          }

          if (isFullAdjustment) {
            // Reverse granted human_credits clamped at 0 with immutable ledger entry
            if (txLedgerData && creditUserId && humanCreditsRef && !adjLedgerSnap.exists) {
              const creditType = stringValue(txLedgerData.creditType) as
                | PaddleCreditGrantType
                | undefined;
              const grantedQty = Number(txLedgerData.delta ?? 0);
              if (creditType && VALID_CREDIT_TYPES.has(creditType) && grantedQty > 0) {
                const balances = emptyCreditBalances(humanCreditsSnap?.data());
                const currentBalance = balances[creditType];
                const nextBalance = Math.max(0, currentBalance - grantedQty);
                const actualReversed = currentBalance - nextBalance;
                balances[creditType] = nextBalance;

                transaction.set(
                  humanCreditsRef,
                  {
                    userId: creditUserId,
                    balances,
                    updatedAt: nowIso,
                  },
                  { merge: true },
                );

                transaction.set(
                  adjLedgerRef,
                  {
                    id: adjLedgerId,
                    userId: creditUserId,
                    creditType,
                    delta: -actualReversed,
                    requestedReversal: grantedQty,
                    balanceAfter: nextBalance,
                    source: "paddle_adjustment_reversal",
                    reason: "paddle_adjustment_reversal",
                    referenceId: adjustmentId,
                    adjustmentAction: action,
                    provider: "paddle",
                    providerEventId: verified.eventId,
                    providerAdjustmentId: adjustmentId,
                    ...(txId ? { providerTransactionId: txId } : {}),
                    createdAt: nowIso,
                  },
                  { merge: false },
                );
                creditsReversed += actualReversed;
                entitlementSynchronized = true;
              }
            }

            // Revoke associated subscription entitlement
            if (subscriptionRef && subscriptionSnap?.exists) {
              const subData = subscriptionSnap.data() as Partial<CommercialSubscription>;
              const subUserId = safeDocSegment(subData.userId);
              const subPlanKey = normalizePlanKey(subData.planKey);
              const subProducts = productsForCommercialPlan(subPlanKey, subData.product);

              transaction.set(
                subscriptionRef,
                {
                  status: "canceled",
                  providerEventCreatedAt: occurredAt,
                  updatedAt: nowIso,
                },
                { merge: true },
              );

              for (const product of subProducts) {
                transaction.set(
                  database.collection("billing_entitlements").doc(`${linkedSubDocId}_${product}`),
                  {
                    status: "revoked",
                    capabilities: [],
                    monthlyAiTurns: 0,
                    monthlyVoiceMinutes: 0,
                    monthlyLiveVoiceMinutes: 0,
                    chirp3HdVoiceMinutes: 0,
                    offlineModulesAllowed: 0,
                    streamingAudioEnabled: false,
                    allowCrossProductSync: false,
                    expiresAt: occurredAt,
                    notes: `Revoked due to approved Paddle ${action} (${adjustmentId}).`,
                    updatedAt: nowIso,
                  },
                  { merge: true },
                );
              }

              if (subUserId) {
                transaction.set(
                  database.collection("users").doc(subUserId),
                  {
                    subscriptionTier: "basic",
                    planKey: "basic",
                    subscribedProduct: null,
                    subscriptionProduct: null,
                    updatedAt: nowIso,
                  },
                  { merge: true },
                );
              }

              entitlementSynchronized = true;
            }
          }
        }
      }

      transaction.set(
        eventRef,
        {
          ...normalized,
          status: "processed",
          processedAt: nowIso,
        },
        { merge: true },
      );

      return {
        duplicate: false,
        status: "processed" as const,
        entitlementSynchronized,
        creditsGranted,
        creditsReversed,
        activatedTeachUserId,
      };
    });

    if (txResult.activatedTeachUserId && !options?.databaseOverride) {
      try {
        const { TeachReviewServerService } = await import("../teach-review.server");
        await TeachReviewServerService.reconcileEducatorState(
          txResult.activatedTeachUserId,
          "system:teach-entitlement-activated",
        );
      } catch {
        // Non-blocking: billing activation already committed
      }
    }

    return {
      duplicate: txResult.duplicate,
      status: txResult.status,
      eventId: normalized.providerEventId,
      eventType: normalized.eventType,
      entitlementSynchronized: txResult.entitlementSynchronized,
      creditsGranted: txResult.creditsGranted,
      creditsReversed: txResult.creditsReversed,
    };
  }
}

const defaultPaddleWebhookService = new PaddleWebhookService();

/**
 * Processes an incoming Paddle Billing v2 webhook with signature verification,
 * transactional idempotency, monotonic ordering, entitlement projection, and
 * human-credit grants/reversals.
 */
export async function processPaddleWebhook(
  rawBody: string,
  signatureHeader: string,
  options?: ProcessPaddleWebhookOptions,
): Promise<ProcessPaddleWebhookResult> {
  return defaultPaddleWebhookService.processWebhook(rawBody, signatureHeader, options);
}
