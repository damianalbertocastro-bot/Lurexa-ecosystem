import type { CommercialEntitlementSnapshot, CommercialPlanKey } from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";
import {
  buildDrBankReferenceCode,
  DR_BANK_TRANSFER_PLANS,
  type DrBankTransferPlan,
} from "./dr-bank-transfer";
import {
  buildBankRenewalWhatsAppUrl,
  classifyBankRenewalReminderStage,
  type BankRenewalReminderStage,
} from "./whatsapp-retention";

export interface WhatsAppRetentionDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface WhatsAppRetentionQueryLike {
  where?(field: string, op: string, value: unknown): WhatsAppRetentionQueryLike;
  limit?(count: number): WhatsAppRetentionQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface WhatsAppRetentionFirestoreLike {
  collection(name: string): WhatsAppRetentionQueryLike & {
    doc(id: string): {
      id?: string;
      get(): Promise<WhatsAppRetentionDocSnapshot>;
    };
  };
}

export type BankRenewalEntitlementSource = "manual_bank_transfer" | "school_student_upgrade";

export interface DueBankRenewalReminder {
  entitlementId: string;
  userId: string;
  userEmail?: string;
  source: BankRenewalEntitlementSource;
  planKey?: CommercialPlanKey;
  planLabel: string;
  referenceCode: string;
  amountDop: number;
  expiresAtIso: string;
  daysRemaining: number;
  stage: Exclude<BankRenewalReminderStage, "none">;
  whatsAppUrl: string;
}

export interface ListDueBankRenewalRemindersInput {
  now?: Date;
  includeRecentlyExpiredDays?: number;
  limit?: number;
  whatsappNumber?: string;
  databaseOverride?: WhatsAppRetentionFirestoreLike;
}

const BANK_RENEWAL_SOURCES: ReadonlySet<string> = new Set<BankRenewalEntitlementSource>([
  "manual_bank_transfer",
  "school_student_upgrade",
]);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function findBankPlanForKey(planKey?: CommercialPlanKey): DrBankTransferPlan | undefined {
  if (!planKey) return undefined;
  return Object.values(DR_BANK_TRANSFER_PLANS).find((plan) => plan.planKey === planKey);
}

function stagePriority(stage: Exclude<BankRenewalReminderStage, "none">): number {
  switch (stage) {
    case "day_29":
      return 0;
    case "expired":
      return 1;
    case "day_26":
      return 2;
  }
}

function resolveDatabase(
  databaseOverride?: WhatsAppRetentionFirestoreLike,
): WhatsAppRetentionFirestoreLike {
  return databaseOverride ?? (getServerFirestore() as unknown as WhatsAppRetentionFirestoreLike);
}

/**
 * Scans active Dominican bank-transfer and school-student-upgrade entitlements in
 * `billing_entitlements`, identifies those in Day 26 / Day 29 / recently expired windows,
 * deduplicates multi-product grants, and returns ready-to-click WhatsApp reminder links.
 */
export async function listDueBankRenewalReminders(
  input?: ListDueBankRenewalRemindersInput,
): Promise<DueBankRenewalReminder[]> {
  const database = resolveDatabase(input?.databaseOverride);
  const now = input?.now ?? new Date();
  const nowMs = now.getTime();
  const maxExpiredDays = Math.max(0, input?.includeRecentlyExpiredDays ?? 7);
  const maxItems = Math.max(1, Math.min(200, input?.limit ?? 100));

  let query: WhatsAppRetentionQueryLike = database.collection("billing_entitlements");
  if (query.where) {
    query = query.where("status", "==", "active");
  }
  if (query.limit) {
    query = query.limit(500);
  }

  const snap = await query.get();
  if (snap.empty) {
    return [];
  }

  const seenGrantKeys = new Set<string>();
  const rawCandidates: Array<{
    entitlement: CommercialEntitlementSnapshot;
    entitlementId: string;
    userId: string;
    source: BankRenewalEntitlementSource;
    expiresAtIso: string;
    daysRemaining: number;
    stage: Exclude<BankRenewalReminderStage, "none">;
  }> = [];

  for (const doc of snap.docs) {
    const data = doc.data() as unknown as Partial<CommercialEntitlementSnapshot>;
    if (data.status !== "active") continue;
    if (!data.source || !BANK_RENEWAL_SOURCES.has(data.source)) continue;

    const userId = typeof data.userId === "string" ? data.userId.trim() : "";
    const expiresAtIso = typeof data.expiresAt === "string" ? data.expiresAt.trim() : "";
    if (!userId || !expiresAtIso) continue;

    const expiresMs = Date.parse(expiresAtIso);
    if (!Number.isFinite(expiresMs)) continue;

    const stage = classifyBankRenewalReminderStage({ expiresAtIso, now });
    if (stage === "none") continue;

    const daysRemaining = Math.round(((expiresMs - nowMs) / MS_PER_DAY) * 100) / 100;
    if (stage === "expired" && Math.abs(daysRemaining) > maxExpiredDays) {
      continue;
    }

    const entitlementId = (typeof data.id === "string" && data.id.trim()) || doc.id;
    const grantPrefix = entitlementId.replace(/_(LEARN|COACH|TEACH)$/, "");
    const dedupeKey = `${userId}|${data.referenceCode?.trim() || grantPrefix}`;
    if (seenGrantKeys.has(dedupeKey)) {
      continue;
    }
    seenGrantKeys.add(dedupeKey);

    rawCandidates.push({
      entitlement: data as CommercialEntitlementSnapshot,
      entitlementId,
      userId,
      source: data.source as BankRenewalEntitlementSource,
      expiresAtIso,
      daysRemaining,
      stage,
    });
  }

  const reminders: DueBankRenewalReminder[] = [];
  for (const candidate of rawCandidates) {
    let userEmail: string | undefined;
    let userWhatsappNumber: string | undefined;

    try {
      const userSnap = await database.collection("users").doc(candidate.userId).get();
      if (userSnap.exists) {
        const userData = userSnap.data() ?? {};
        if (typeof userData.email === "string" && userData.email.trim()) {
          userEmail = userData.email.trim();
        }
        if (typeof userData.whatsappNumber === "string" && userData.whatsappNumber.trim()) {
          userWhatsappNumber = userData.whatsappNumber.trim();
        } else if (typeof userData.phoneNumber === "string" && userData.phoneNumber.trim()) {
          userWhatsappNumber = userData.phoneNumber.trim();
        }
      }
    } catch {
      // Defensive: user metadata lookup failure must not drop a due renewal reminder
    }

    const matchedPlan = findBankPlanForKey(candidate.entitlement.planKey);
    const planLabel = matchedPlan?.nameEs ?? matchedPlan?.name ?? candidate.entitlement.planKey ?? "Lurexa Plan";
    const amountDop =
      typeof candidate.entitlement.amountPaid === "number"
      && Number.isFinite(candidate.entitlement.amountPaid)
      && candidate.entitlement.amountPaid > 0
      && candidate.entitlement.currency !== "USD"
        ? candidate.entitlement.amountPaid
        : (matchedPlan?.amountDop ?? 430);

    const referenceCode =
      candidate.entitlement.referenceCode?.trim()
      || buildDrBankReferenceCode(candidate.userId, matchedPlan?.code ?? "RENOV");

    const whatsAppUrl = buildBankRenewalWhatsAppUrl({
      whatsappNumber: input?.whatsappNumber ?? userWhatsappNumber,
      userEmail,
      referenceCode,
      planLabel,
      amountDop,
      stage: candidate.stage,
      expiresAtIso: candidate.expiresAtIso,
    });

    reminders.push({
      entitlementId: candidate.entitlementId,
      userId: candidate.userId,
      ...(userEmail ? { userEmail } : {}),
      source: candidate.source,
      ...(candidate.entitlement.planKey ? { planKey: candidate.entitlement.planKey } : {}),
      planLabel,
      referenceCode,
      amountDop,
      expiresAtIso: candidate.expiresAtIso,
      daysRemaining: candidate.daysRemaining,
      stage: candidate.stage,
      whatsAppUrl,
    });
  }

  return reminders
    .sort((a, b) => {
      const pDiff = stagePriority(a.stage) - stagePriority(b.stage);
      if (pDiff !== 0) return pDiff;
      return a.expiresAtIso.localeCompare(b.expiresAtIso);
    })
    .slice(0, maxItems);
}
