import type {
  BillingReconciliationIssue,
  CommercialEntitlementSnapshot,
  CommercialInvoice,
  CommercialPayment,
  CommercialSubscription,
} from "@lurexa/types";
import { getServerFirebaseAuth, getServerFirestore } from "../firebase-admin.server";
import { SubscriptionService } from "../subscription.service";
import type { BillingProviderAdapter } from "./billing-provider.adapter";
import { paddleBillingProvider } from "./paddle.adapter";
import { stripeBillingProvider } from "./stripe.adapter";

export class BillingReconciliationAuthError extends Error {
  readonly statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403) {
    super(message);
    this.name = "BillingReconciliationAuthError";
    this.statusCode = statusCode;
  }
}

export interface ReconciliationFirestoreLike {
  collection(name: string): {
    limit(count: number): {
      get(): Promise<{
        docs: Array<{ id: string; data(): Record<string, unknown> }>;
      }>;
    };
  };
}

export interface ReconcileBillingInput {
  customerId?: string;
  limit?: number;
  provider?: "paddle" | "stripe";
  databaseOverride?: ReconciliationFirestoreLike;
  providerOverride?: BillingProviderAdapter;
  verifyIdTokenOverride?: (token: string) => Promise<Record<string, unknown>>;
  now?: Date;
}

export interface ReconcileBillingResult {
  provider: "paddle" | "stripe";
  checked: number;
  issues: BillingReconciliationIssue[];
  reconciledAt: string;
}

async function requireSuperAdmin(
  authorization: string | null,
  verifyIdTokenOverride?: (token: string) => Promise<Record<string, unknown>>,
): Promise<void> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new BillingReconciliationAuthError("Authentication is required.", 401);
  }
  const rawToken = authorization.slice(7).trim();
  if (!rawToken) {
    throw new BillingReconciliationAuthError("Authentication is required.", 401);
  }
  const verify = verifyIdTokenOverride
    ?? ((token: string) =>
      getServerFirebaseAuth().verifyIdToken(token) as Promise<Record<string, unknown>>);
  let decoded: Record<string, unknown>;
  try {
    decoded = await verify(rawToken);
  } catch {
    throw new BillingReconciliationAuthError("Authentication is required.", 401);
  }
  if (decoded.role !== "super_admin") {
    throw new BillingReconciliationAuthError("Superadmin access is required.", 403);
  }
}

function sameNumber(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

function issue(
  entity: BillingReconciliationIssue["entity"],
  entityId: string,
  code: BillingReconciliationIssue["code"],
  details: string,
  detectedAt: string,
): BillingReconciliationIssue {
  return { entity, entityId, code, details, detectedAt };
}

function matchesProviderRecord(
  provider: "paddle" | "stripe",
  recordProvider: string | undefined,
  recordId: string,
): boolean {
  if (recordProvider) {
    return recordProvider === provider;
  }
  return recordId.startsWith(`${provider}_`);
}

async function runProviderReconciliation(
  authorization: string | null,
  adapter: BillingProviderAdapter,
  input?: ReconcileBillingInput,
): Promise<ReconcileBillingResult> {
  await requireSuperAdmin(authorization, input?.verifyIdTokenOverride);

  const database: ReconciliationFirestoreLike =
    input?.databaseOverride ?? (getServerFirestore() as unknown as ReconciliationFirestoreLike);
  const now = input?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const providerName = adapter.provider;
  const providerLabel = providerName === "paddle" ? "Paddle" : "Stripe";
  const limit = Math.min(Math.max(input?.limit ?? 100, 1), 500);
  const providerLimit = Math.min(limit, 100);

  const [subscriptionsSnapshot, invoicesSnapshot, paymentsSnapshot, entitlementsSnapshot] =
    await Promise.all([
      database.collection("billing_subscriptions").limit(limit).get(),
      database.collection("billing_invoices").limit(limit).get(),
      database.collection("billing_payments").limit(limit).get(),
      database.collection("billing_entitlements").limit(limit).get(),
    ]);

  const [providerSubscriptions, providerInvoices, providerPayments] = await Promise.all([
    adapter.listSubscriptions({ customerId: input?.customerId, limit: providerLimit }),
    adapter.listInvoices({ customerId: input?.customerId, limit: providerLimit }),
    adapter.listPayments({ customerId: input?.customerId, limit: providerLimit }),
  ]);

  const issues: BillingReconciliationIssue[] = [];
  let checked = 0;

  const subscriptions = subscriptionsSnapshot.docs
    .map((doc) => ({
      ...(doc.data() as unknown as CommercialSubscription),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((record) => matchesProviderRecord(providerName, record.provider, record.id))
    .filter((record) => !input?.customerId || record.customerId === input.customerId);

  for (const local of subscriptions) {
    checked += 1;
    if (!local.providerSubscriptionId) {
      issues.push(
        issue(
          "subscription",
          local.id,
          "missing_canonical",
          "Canonical subscription has no provider subscription reference.",
          nowIso,
        ),
      );
      continue;
    }
    try {
      const provider = await adapter.getSubscription(local.providerSubscriptionId);
      if (!provider) {
        issues.push(
          issue(
            "subscription",
            local.id,
            "missing_canonical",
            `Provider subscription could not be retrieved from ${providerLabel}.`,
            nowIso,
          ),
        );
        continue;
      }
      if (provider.status !== local.status) {
        issues.push(
          issue(
            "subscription",
            local.id,
            "status_mismatch",
            `Canonical status is ${local.status}; ${providerLabel} status is ${provider.status}.`,
            nowIso,
          ),
        );
      }
      if (
        provider.currentPeriodStart !== local.currentPeriodStart
        || provider.currentPeriodEnd !== local.currentPeriodEnd
      ) {
        issues.push(
          issue(
            "subscription",
            local.id,
            "period_mismatch",
            `Canonical subscription period differs from ${providerLabel} state.`,
            nowIso,
          ),
        );
      }
    } catch (error) {
      issues.push(
        issue(
          "subscription",
          local.id,
          "provider_reference_mismatch",
          error instanceof Error ? error.message : `${providerLabel} lookup failed.`,
          nowIso,
        ),
      );
    }
  }

  const invoices = invoicesSnapshot.docs
    .map((doc) => ({
      ...(doc.data() as unknown as CommercialInvoice),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((record) => matchesProviderRecord(providerName, undefined, record.id))
    .filter((record) => !input?.customerId || record.customerId === input.customerId);

  for (const local of invoices) {
    checked += 1;
    if (!local.providerInvoiceId) {
      issues.push(
        issue(
          "invoice",
          local.id,
          "missing_canonical",
          "Canonical invoice has no provider invoice reference.",
          nowIso,
        ),
      );
      continue;
    }
    try {
      const provider = await adapter.getInvoice(local.providerInvoiceId);
      if (!provider) {
        issues.push(
          issue(
            "invoice",
            local.id,
            "missing_canonical",
            `Provider invoice could not be retrieved from ${providerLabel}.`,
            nowIso,
          ),
        );
        continue;
      }
      if (provider.status !== local.status) {
        issues.push(
          issue(
            "invoice",
            local.id,
            "status_mismatch",
            `Canonical status is ${local.status}; ${providerLabel} status is ${provider.status}.`,
            nowIso,
          ),
        );
      }
      if (
        !sameNumber(provider.totalUsd, local.totalUsd)
        || !sameNumber(provider.subtotalUsd, local.subtotalUsd)
        || !sameNumber(provider.taxUsd, local.taxUsd)
      ) {
        issues.push(
          issue(
            "invoice",
            local.id,
            "amount_mismatch",
            `Canonical invoice monetary totals differ from ${providerLabel} state.`,
            nowIso,
          ),
        );
      }
      if (
        provider.billingPeriodStart !== local.billingPeriodStart
        || provider.billingPeriodEnd !== local.billingPeriodEnd
      ) {
        issues.push(
          issue(
            "invoice",
            local.id,
            "period_mismatch",
            `Canonical invoice billing period differs from ${providerLabel} state.`,
            nowIso,
          ),
        );
      }
    } catch (error) {
      issues.push(
        issue(
          "invoice",
          local.id,
          "provider_reference_mismatch",
          error instanceof Error ? error.message : `${providerLabel} lookup failed.`,
          nowIso,
        ),
      );
    }
  }

  const payments = paymentsSnapshot.docs
    .map((doc) => ({
      ...(doc.data() as unknown as CommercialPayment),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((record) => matchesProviderRecord(providerName, record.provider, record.id))
    .filter((record) => !input?.customerId || record.customerId === input.customerId);

  for (const local of payments) {
    checked += 1;
    if (!local.providerPaymentId) {
      issues.push(
        issue(
          "payment",
          local.id,
          "missing_canonical",
          "Canonical payment has no provider payment reference.",
          nowIso,
        ),
      );
      continue;
    }
    try {
      const provider = await adapter.getPayment(local.providerPaymentId);
      if (!provider) {
        issues.push(
          issue(
            "payment",
            local.id,
            "missing_canonical",
            `Provider payment could not be retrieved from ${providerLabel}.`,
            nowIso,
          ),
        );
        continue;
      }
      if (provider.status !== local.status) {
        issues.push(
          issue(
            "payment",
            local.id,
            "status_mismatch",
            `Canonical status is ${local.status}; ${providerLabel} status is ${provider.status}.`,
            nowIso,
          ),
        );
      }
      if (!sameNumber(provider.amountUsd, local.amountUsd)) {
        issues.push(
          issue(
            "payment",
            local.id,
            "amount_mismatch",
            `Canonical payment amount differs from ${providerLabel} state.`,
            nowIso,
          ),
        );
      }
    } catch (error) {
      issues.push(
        issue(
          "payment",
          local.id,
          "provider_reference_mismatch",
          error instanceof Error ? error.message : `${providerLabel} lookup failed.`,
          nowIso,
        ),
      );
    }
  }

  const localSubscriptionIds = new Set(
    subscriptions.map((record) => record.providerSubscriptionId).filter(Boolean),
  );
  for (const provider of providerSubscriptions) {
    if (provider.providerSubscriptionId && !localSubscriptionIds.has(provider.providerSubscriptionId)) {
      issues.push(
        issue(
          "subscription",
          provider.providerSubscriptionId,
          "missing_canonical",
          `Provider subscription exists in ${providerLabel} but has no canonical Core billing subscription.`,
          nowIso,
        ),
      );
    }
  }

  const localInvoiceIds = new Set(
    invoices.map((record) => record.providerInvoiceId).filter(Boolean),
  );
  for (const provider of providerInvoices) {
    if (provider.providerInvoiceId && !localInvoiceIds.has(provider.providerInvoiceId)) {
      issues.push(
        issue(
          "invoice",
          provider.providerInvoiceId,
          "missing_canonical",
          `Provider invoice exists in ${providerLabel} but has no canonical Core billing invoice.`,
          nowIso,
        ),
      );
    }
  }

  const localPaymentIds = new Set(
    payments.map((record) => record.providerPaymentId).filter(Boolean),
  );
  for (const provider of providerPayments) {
    if (provider.providerPaymentId && !localPaymentIds.has(provider.providerPaymentId)) {
      issues.push(
        issue(
          "payment",
          provider.providerPaymentId,
          "missing_canonical",
          `Provider payment exists in ${providerLabel} but has no canonical Core billing payment.`,
          nowIso,
        ),
      );
    }
  }

  const entitlements = entitlementsSnapshot.docs
    .map((doc) => ({
      ...(doc.data() as unknown as CommercialEntitlementSnapshot),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((record) => !input?.customerId || record.customerId === input.customerId);

  const activeEntitlementsBySubId = new Set<string>();

  for (const entitlement of entitlements) {
    checked += 1;
    const entId = entitlement.id ?? entitlement.subscriptionId ?? "unknown";

    if (
      entitlement.status === "active"
      && entitlement.expiresAt
      && Date.parse(entitlement.expiresAt) <= nowMs
    ) {
      issues.push(
        issue(
          "entitlement",
          entId,
          "expired_entitlement",
          "Entitlement is marked active but its expiry is in the past.",
          nowIso,
        ),
      );
    }

    if (entitlement.status === "active" && entitlement.subscriptionId) {
      activeEntitlementsBySubId.add(entitlement.subscriptionId);
    }

    if (
      (entitlement.source === "paddle_subscription" || entitlement.source === "individual_subscription")
      && entitlement.subscriptionId
    ) {
      const subscription = subscriptions.find((record) => record.id === entitlement.subscriptionId);
      if (subscription) {
        if (
          (subscription.status === "canceled" || subscription.status === "unpaid")
          && entitlement.status === "active"
        ) {
          issues.push(
            issue(
              "entitlement",
              entId,
              "status_mismatch",
              `Entitlement is still active while canonical subscription ${subscription.id} is ${subscription.status}.`,
              nowIso,
            ),
          );
          continue;
        }

        if (subscription.status === "active" || subscription.status === "trialing") {
          const expected = SubscriptionService.resolveEntitlements({
            tier: subscription.tier,
            planKey: subscription.planKey ?? entitlement.planKey,
            product: entitlement.product,
            subscribedProduct: entitlement.product,
          });

          const missingCapabilities = expected.capabilities.filter(
            (capability) => !entitlement.capabilities.includes(capability),
          );
          if (missingCapabilities.length > 0) {
            issues.push(
              issue(
                "entitlement",
                entId,
                "status_mismatch",
                `Entitlement capability projection is missing capabilities (${missingCapabilities.join(", ")}) resolved from canonical subscription ${subscription.id}.`,
                nowIso,
              ),
            );
          }

          if (
            entitlement.monthlyAiTurns !== expected.monthlyAiTurns
            || entitlement.monthlyVoiceMinutes !== expected.monthlyVoiceMinutes
            || (expected.chirp3HdVoiceMinutes ?? 0) !== (entitlement.chirp3HdVoiceMinutes ?? 0)
          ) {
            issues.push(
              issue(
                "entitlement",
                entId,
                "status_mismatch",
                `Entitlement quota projection drifted from canonical subscription ${subscription.id} (expected AI=${expected.monthlyAiTurns}, voice=${expected.monthlyVoiceMinutes}, chirp3=${expected.chirp3HdVoiceMinutes ?? 0}).`,
                nowIso,
              ),
            );
          }
        }
      }
    }
  }

  for (const subscription of subscriptions) {
    if (
      (subscription.status === "active" || subscription.status === "trialing")
      && !activeEntitlementsBySubId.has(subscription.id)
    ) {
      issues.push(
        issue(
          "entitlement",
          subscription.id,
          "missing_entitlement",
          `Active canonical subscription ${subscription.id} has no corresponding active billing_entitlements snapshot.`,
          nowIso,
        ),
      );
    }
  }

  return {
    provider: providerName,
    checked,
    issues,
    reconciledAt: nowIso,
  };
}

/**
 * Reconciles canonical Core billing records (`billing_subscriptions`, `billing_invoices`,
 * `billing_payments`, `billing_entitlements`) against Paddle Billing v2.
 * Requires a verified `super_admin` bearer token.
 */
export async function reconcilePaddleBilling(
  authorization: string | null,
  input?: ReconcileBillingInput,
): Promise<ReconcileBillingResult> {
  const adapter = input?.providerOverride ?? paddleBillingProvider;
  return runProviderReconciliation(authorization, adapter, input);
}

/**
 * @deprecated Use `reconcilePaddleBilling` instead. Retained as a transitional
 * compatibility wrapper during the Paddle Billing v2 migration.
 */
export async function reconcileStripeBilling(
  authorization: string | null,
  input?: ReconcileBillingInput,
): Promise<ReconcileBillingResult> {
  if (input?.provider === "stripe") {
    return runProviderReconciliation(
      authorization,
      input.providerOverride ?? stripeBillingProvider,
      input,
    );
  }
  return reconcilePaddleBilling(authorization, input);
}
