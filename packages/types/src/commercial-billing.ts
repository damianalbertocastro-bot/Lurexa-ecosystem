import type {
  BusinessContract,
  CanonicalSubscriptionTier,
  CommercialPlanKey,
  ProductEntryPoint,
  EntitlementCapability,
} from "./subscription";

export type BillingCustomerType = "individual" | "organization";
export type BillingInterval = "monthly" | "quarterly" | "annual";
export type BillingProviderType = "stripe" | "paddle" | "manual_bank_transfer";
export type CommercialEntitlementSource =
  | "paddle_subscription"
  | "manual_bank_transfer"
  | "org_contract"
  | "educator_benefit"
  | "trial_grant"
  | "school_student_upgrade"
  | "individual_subscription"
  | "business_contract"
  | "explicit_entitlement";

export type BillingStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "unpaid";

export type InvoiceStatus = "draft" | "open" | "pending_verification" | "paid" | "void" | "uncollectible";
export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded" | "partially_refunded";

export interface BillingCustomer {
  id: string;
  type: BillingCustomerType;
  userId?: string;
  organizationId?: string;
  email: string;
  currency: "USD" | "DOP";
  providerCustomerId?: string;
}

export interface CommercialSubscription {
  id: string;
  customerId: string;
  userId?: string;
  organizationId?: string;
  tier: CanonicalSubscriptionTier;
  planKey?: CommercialPlanKey;
  product?: ProductEntryPoint;
  billingInterval: BillingInterval;
  status: BillingStatus;
  provider: BillingProviderType;
  providerSubscriptionId?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  /** Provider event creation time used to prevent stale out-of-order events from regressing Core state. */
  providerEventCreatedAt?: string;
}

export interface CommercialEntitlementSnapshot {
  id?: string;
  subscriptionId?: string;
  customerId: string;
  userId?: string;
  organizationId?: string;
  product: ProductEntryPoint;
  tier?: string;
  planKey?: CommercialPlanKey;
  capabilities: EntitlementCapability[];
  monthlyAiTurns: number;
  monthlyVoiceMinutes: number;
  monthlyLiveVoiceMinutes?: number;
  chirp3HdVoiceMinutes?: number;
  offlineModulesAllowed: number;
  streamingAudioEnabled: boolean;
  allowCrossProductSync?: boolean;
  effectiveAt: string;
  expiresAt?: string;
  source: CommercialEntitlementSource;
  status: "active" | "scheduled" | "expired" | "revoked";
  referenceCode?: string;
  grantedByAdminId?: string;
  notes?: string;
  currency?: "USD" | "DOP";
  amountPaid?: number;
  updatedAt: string;
}

export type PaddleWebhookEventType =
  | "subscription.created"
  | "subscription.updated"
  | "subscription.canceled"
  | "subscription.past_due"
  | "transaction.completed"
  | "transaction.payment_failed"
  | "adjustment.created"
  | "adjustment.updated";

export type PaddleCreditGrantType = "async_review" | "live_25m" | "live_50m" | "guided_pod";

export interface PaddleCreditGrantPayload {
  creditType: PaddleCreditGrantType;
  quantity: number;
  expiresInDays?: number;
}

export interface PaddleCustomData {
  userId?: string;
  tier?: string;
  planKey?: CommercialPlanKey;
  product?: ProductEntryPoint;
  organizationId?: string;
  creditGrant?: PaddleCreditGrantPayload;
}

export type BillingLifecycleEventType =
  | PaddleWebhookEventType
  | "checkout.session.completed"
  | "customer.subscription.created"
  | "customer.subscription.updated"
  | "customer.subscription.deleted"
  | "invoice.created"
  | "invoice.finalized"
  | "invoice.paid"
  | "invoice.payment_failed"
  | "invoice.voided"
  | "invoice.marked_uncollectible";

export interface BillingReconciliationIssue {
  entity: "subscription" | "invoice" | "payment" | "entitlement";
  entityId: string;
  code:
    | "missing_canonical"
    | "provider_reference_mismatch"
    | "amount_mismatch"
    | "status_mismatch"
    | "period_mismatch"
    | "expired_entitlement"
    | "missing_entitlement";
  details: string;
  detectedAt: string;
}

export interface CommercialInvoice {
  id: string;
  customerId: string;
  subscriptionId?: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  currency: "USD" | "DOP";
  subtotalUsd: number;
  taxUsd: number;
  totalUsd: number;
  status: InvoiceStatus;
  providerInvoiceId?: string;
  issuedAt?: string;
  dueAt?: string;
  paidAt?: string;
  providerEventCreatedAt?: string;
}

export interface CommercialPayment {
  id: string;
  customerId: string;
  invoiceId?: string;
  currency: "USD" | "DOP";
  amountUsd: number;
  status: PaymentStatus;
  provider: BillingProviderType;
  providerPaymentId?: string;
  createdAt: string;
  providerEventCreatedAt?: string;
}

export interface UsageChargeLine {
  capabilityId: string;
  product: ProductEntryPoint | "CAMPUS";
  metric: "ai_turns" | "voice_minutes" | "seats";
  quantity: number;
  includedQuantity: number;
  billableQuantity: number;
  unitPriceUsd?: number;
  amountUsd?: number;
}

export interface BusinessBillingAccount {
  organizationId: string;
  customerId: string;
  contract: BusinessContract;
  billingInterval: BillingInterval;
  status: BillingStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  seatAllowance: number;
  usageLines: UsageChargeLine[];
}

export type InstitutionalBillingProfile = "free_community" | "standard_institutional" | "campus_pro" | "enterprise_legacy_migration";
export type OrganizationCommercialModel = "campus" | "business";
export type CanonicalOrganizationBillingStatus = "draft" | "trialing" | "active" | "past_due" | "paused" | "canceled" | "expired";

export interface CanonicalOrganizationBillingRecord {
  schemaVersion: 1;
  customerId: string;
  organizationId: string;
  commercialModel: OrganizationCommercialModel;
  institutionalProfile?: InstitutionalBillingProfile;
  status: CanonicalOrganizationBillingStatus;
  billingInterval: BillingInterval;
  currentPeriodStart: string;
  currentPeriodEnd?: string;
  seatAllowance: number;
  productAccess: ProductEntryPoint[];
  capabilities: EntitlementCapability[];
  businessContract?: BusinessContract;
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  /** Latest accepted provider event for organization billing state. */
  latestProviderEventCreatedAt?: string;
  migratedFrom?: { source: "legacy_organization_fields"; legacyPlan?: string; legacyPlanTier?: string; migratedAt: string };
}

export interface AdminBillingAccount {
  customerId: string;
  organizationId: string;
  organizationName: string;
  contactEmail: string;
  commercialModel: OrganizationCommercialModel;
  institutionalProfile?: InstitutionalBillingProfile;
  status: CanonicalOrganizationBillingStatus;
  billingInterval: BillingInterval;
  currentPeriodStart: string;
  currentPeriodEnd?: string;
  seatAllowance: number;
  usedSeats: number;
  productAccess: ProductEntryPoint[];
  capabilities: EntitlementCapability[];
  businessContract?: BusinessContract;
  invoices: CommercialInvoice[];
  payments: CommercialPayment[];
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  migratedFromLegacy: boolean;
}

export interface LegacyBillingMigrationResult {
  migrated: number;
  alreadyCanonical: number;
  skipped: number;
  failures: Array<{ organizationId: string; reason: string }>;
}

/**
 * Payment-provider state is an input to Core billing, never the authorization authority.
 * Entitlements must be resolved from the canonical commercial model after payment events.
 */
export interface BillingWebhookEvent {
  id: string;
  provider: BillingProviderType;
  eventType: string;
  providerEventId: string;
  receivedAt: string;
  processedAt?: string;
  status: "received" | "processed" | "ignored" | "failed";
  payloadHash: string;
  /** Provider event creation time, distinct from local receipt time. */
  providerEventCreatedAt?: string;
}
