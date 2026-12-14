import type {
  BillingCustomer,
  BillingWebhookEvent,
  CommercialInvoice,
  CommercialPayment,
  CommercialSubscription,
} from "@lurexa/types";

export interface BillingCheckoutSessionInput {
  customerId?: string;
  customerEmail?: string;
  priceReference: string;
  successUrl: string;
  cancelUrl?: string;
  customData?: Record<string, unknown>;
}

export interface VerifiedWebhookPayload {
  eventId: string;
  eventType: string;
  occurredAt?: string;
  payloadHash: string;
  rawEvent: unknown;
}

/**
 * Provider adapters translate external payment state into Lurexa Core billing
 * events. Product authorization must never depend on this interface directly.
 */
export interface BillingProviderAdapter {
  readonly provider: "paddle" | "stripe";

  createCheckoutSession(
    input: BillingCheckoutSessionInput,
  ): Promise<{ providerSessionId: string; checkoutUrl: string }>;

  createPortalSession?(providerCustomerId: string): Promise<{ portalUrl: string }>;

  getCustomer(providerCustomerId: string): Promise<BillingCustomer | null>;

  getSubscription(providerSubscriptionId: string): Promise<CommercialSubscription | null>;
  listSubscriptions(input?: { customerId?: string; limit?: number }): Promise<CommercialSubscription[]>;

  getInvoice(providerInvoiceId: string): Promise<CommercialInvoice | null>;
  listInvoices(input?: { customerId?: string; limit?: number }): Promise<CommercialInvoice[]>;

  getPayment(providerPaymentId: string): Promise<CommercialPayment | null>;
  listPayments(input?: { customerId?: string; limit?: number }): Promise<CommercialPayment[]>;

  verifyWebhook(
    payload: string,
    signature: string,
  ): Promise<VerifiedWebhookPayload>;

  normalizeWebhookEvent(input: {
    eventId: string;
    eventType: string;
    payloadHash: string;
    receivedAt: string;
  }): BillingWebhookEvent;
}

/**
 * This is intentionally a provider-agnostic adapter contract.
 * Payment provider HTTP/SDK calls belong strictly behind this boundary.
 */
