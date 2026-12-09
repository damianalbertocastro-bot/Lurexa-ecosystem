import { createHash, randomUUID } from "node:crypto";
import type {
  HumanCreditAccount,
  HumanCreditBalances,
  HumanCreditLedgerEntry,
  HumanCreditLedgerSource,
  HumanCreditType,
} from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";

export interface HumanCreditsDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface HumanCreditsTransactionLike {
  get(ref: unknown): Promise<HumanCreditsDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface HumanCreditsQueryLike {
  where?(field: string, op: string, value: unknown): HumanCreditsQueryLike;
  limit?(count: number): HumanCreditsQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface HumanCreditsFirestoreLike {
  collection(name: string): HumanCreditsQueryLike & {
    doc(id: string): {
      id?: string;
      get(): Promise<HumanCreditsDocSnapshot>;
    };
  };
  runTransaction<T>(fn: (tx: HumanCreditsTransactionLike) => Promise<T>): Promise<T>;
}

export const HUMAN_CREDIT_TYPES: readonly HumanCreditType[] = [
  "async_review",
  "live_25m",
  "live_50m",
  "guided_pod",
] as const;

const VALID_CREDIT_TYPE_SET: ReadonlySet<string> = new Set(HUMAN_CREDIT_TYPES);

const VALID_LEDGER_SOURCE_SET: ReadonlySet<HumanCreditLedgerSource> = new Set([
  "paddle_transaction",
  "manual_bank_transfer",
  "guided_monthly_allowance",
  "session_booking",
  "session_cancellation_refund",
  "paddle_adjustment_reversal",
]);

export function createEmptyHumanCreditBalances(): HumanCreditBalances {
  return {
    async_review: 0,
    live_25m: 0,
    live_50m: 0,
    guided_pod: 0,
  };
}

export function normalizeHumanCreditBalances(raw: unknown): HumanCreditBalances {
  const balances = createEmptyHumanCreditBalances();
  if (!raw || typeof raw !== "object") {
    return balances;
  }
  const source = raw as Record<string, unknown>;
  for (const key of HUMAN_CREDIT_TYPES) {
    const val = source[key];
    if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
      balances[key] = Math.floor(val);
    }
  }
  return balances;
}

export function assertValidCreditUserId(userId: string): string {
  const trimmed = typeof userId === "string" ? userId.trim() : "";
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new Error("Invalid userId for human credit operation.");
  }
  return trimmed;
}

export function assertValidHumanCreditType(creditType: string): HumanCreditType {
  if (typeof creditType !== "string" || !VALID_CREDIT_TYPE_SET.has(creditType)) {
    throw new Error(`Invalid human credit type: ${String(creditType)}`);
  }
  return creditType as HumanCreditType;
}

function assertPositiveQuantity(quantity: number): number {
  if (
    typeof quantity !== "number"
    || !Number.isFinite(quantity)
    || quantity <= 0
    || !Number.isInteger(quantity)
  ) {
    throw new Error("Human credit quantity must be a positive finite integer.");
  }
  return quantity;
}

function assertValidLedgerSource(source: HumanCreditLedgerSource): HumanCreditLedgerSource {
  if (!VALID_LEDGER_SOURCE_SET.has(source)) {
    throw new Error(`Invalid human credit ledger source: ${String(source)}`);
  }
  return source;
}

function assertNonEmptyReason(reason: string): string {
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  if (!trimmed) {
    throw new Error("A non-empty reason is required for human credit ledger entries.");
  }
  return trimmed;
}

export function buildDeterministicCreditLedgerId(
  action: "grant" | "consume" | "refund",
  userId: string,
  creditType: HumanCreditType,
  referenceId: string,
): string {
  const digest = createHash("sha256")
    .update(`${action}|${userId}|${creditType}|${referenceId}`)
    .digest("hex")
    .slice(0, 28);
  return `hcl_${action}_${digest}`;
}

function resolveDatabase(databaseOverride?: HumanCreditsFirestoreLike): HumanCreditsFirestoreLike {
  return databaseOverride ?? (getServerFirestore() as unknown as HumanCreditsFirestoreLike);
}

function parseAccountFromSnapshot(
  userId: string,
  snap: HumanCreditsDocSnapshot,
  fallbackIso: string,
): HumanCreditAccount {
  if (!snap.exists) {
    return {
      userId,
      balances: createEmptyHumanCreditBalances(),
      updatedAt: fallbackIso,
    };
  }
  const data = snap.data() ?? {};
  return {
    userId,
    balances: normalizeHumanCreditBalances(data.balances),
    updatedAt: typeof data.updatedAt === "string" && data.updatedAt ? data.updatedAt : fallbackIso,
  };
}

export interface GetHumanCreditAccountInput {
  userId: string;
  databaseOverride?: HumanCreditsFirestoreLike;
}

export async function getHumanCreditAccount(
  input: GetHumanCreditAccountInput,
): Promise<HumanCreditAccount> {
  const userId = assertValidCreditUserId(input.userId);
  const database = resolveDatabase(input.databaseOverride);
  const snap = await database.collection("human_credits").doc(userId).get();
  return parseAccountFromSnapshot(userId, snap, new Date(0).toISOString());
}

export interface GrantHumanCreditsInput {
  userId: string;
  creditType: HumanCreditType;
  quantity: number;
  source: HumanCreditLedgerSource;
  reason: string;
  referenceId?: string;
  expiresInDays?: number;
  now?: Date;
  databaseOverride?: HumanCreditsFirestoreLike;
}

export interface HumanCreditMutationResult {
  account: HumanCreditAccount;
  ledgerEntry: HumanCreditLedgerEntry;
  idempotentReplay: boolean;
}

/**
 * Atomically grants human credits inside a Firestore transaction and appends an immutable
 * ledger record. When `referenceId` is provided, re-running with the same `(userId, creditType, referenceId)`
 * is idempotent and returns the existing ledger entry without double-granting.
 */
export async function grantHumanCredits(
  input: GrantHumanCreditsInput,
): Promise<HumanCreditMutationResult> {
  const userId = assertValidCreditUserId(input.userId);
  const creditType = assertValidHumanCreditType(input.creditType);
  const quantity = assertPositiveQuantity(input.quantity);
  const source = assertValidLedgerSource(input.source);
  const reason = assertNonEmptyReason(input.reason);
  const referenceId = input.referenceId?.trim() || undefined;

  if (
    input.expiresInDays !== undefined
    && (typeof input.expiresInDays !== "number"
      || !Number.isFinite(input.expiresInDays)
      || input.expiresInDays <= 0)
  ) {
    throw new Error("expiresInDays must be a positive finite number when provided.");
  }

  const database = resolveDatabase(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const expiresAt =
    input.expiresInDays !== undefined
      ? new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
      : undefined;

  const ledgerId = referenceId
    ? buildDeterministicCreditLedgerId("grant", userId, creditType, referenceId)
    : `hcl_grant_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 12)}`;

  const accountRef = database.collection("human_credits").doc(userId);
  const ledgerRef = database.collection("human_credit_ledger").doc(ledgerId);

  return database.runTransaction(async (tx) => {
    const accountSnap = await tx.get(accountRef);
    const ledgerSnap = referenceId ? await tx.get(ledgerRef) : null;

    if (ledgerSnap?.exists) {
      const existingLedger = ledgerSnap.data() as unknown as HumanCreditLedgerEntry;
      const existingAccount = parseAccountFromSnapshot(userId, accountSnap, nowIso);
      return {
        account: existingAccount,
        ledgerEntry: existingLedger,
        idempotentReplay: true,
      };
    }

    const current = parseAccountFromSnapshot(userId, accountSnap, nowIso);
    const nextBalances: HumanCreditBalances = {
      ...current.balances,
      [creditType]: current.balances[creditType] + quantity,
    };

    const nextAccount: HumanCreditAccount = {
      userId,
      balances: nextBalances,
      updatedAt: nowIso,
    };

    const ledgerEntry: HumanCreditLedgerEntry = {
      id: ledgerId,
      userId,
      creditType,
      delta: quantity,
      reason,
      source,
      ...(referenceId ? { referenceId } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      createdAt: nowIso,
    };

    tx.set(accountRef, nextAccount as unknown as Record<string, unknown>, { merge: true });
    tx.set(ledgerRef, ledgerEntry as unknown as Record<string, unknown>, { merge: false });

    return {
      account: nextAccount,
      ledgerEntry,
      idempotentReplay: false,
    };
  });
}

export interface ConsumeHumanCreditInput {
  userId: string;
  creditType: HumanCreditType;
  quantity?: number;
  source?: HumanCreditLedgerSource;
  reason: string;
  referenceId?: string;
  now?: Date;
  databaseOverride?: HumanCreditsFirestoreLike;
}

/**
 * Atomically consumes human credits inside a Firestore transaction.
 * Fails closed when the learner's balance is lower than `quantity`.
 */
export async function consumeHumanCredit(
  input: ConsumeHumanCreditInput,
): Promise<HumanCreditMutationResult> {
  const userId = assertValidCreditUserId(input.userId);
  const creditType = assertValidHumanCreditType(input.creditType);
  const quantity = assertPositiveQuantity(input.quantity ?? 1);
  const source = assertValidLedgerSource(input.source ?? "session_booking");
  const reason = assertNonEmptyReason(input.reason);
  const referenceId = input.referenceId?.trim() || undefined;

  const database = resolveDatabase(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const ledgerId = referenceId
    ? buildDeterministicCreditLedgerId("consume", userId, creditType, referenceId)
    : `hcl_consume_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 12)}`;

  const accountRef = database.collection("human_credits").doc(userId);
  const ledgerRef = database.collection("human_credit_ledger").doc(ledgerId);

  return database.runTransaction(async (tx) => {
    const accountSnap = await tx.get(accountRef);
    const ledgerSnap = referenceId ? await tx.get(ledgerRef) : null;

    if (ledgerSnap?.exists) {
      const existingLedger = ledgerSnap.data() as unknown as HumanCreditLedgerEntry;
      const existingAccount = parseAccountFromSnapshot(userId, accountSnap, nowIso);
      return {
        account: existingAccount,
        ledgerEntry: existingLedger,
        idempotentReplay: true,
      };
    }

    const current = parseAccountFromSnapshot(userId, accountSnap, nowIso);
    const available = current.balances[creditType];
    if (available < quantity) {
      throw new Error(
        `Insufficient ${creditType} human credits: required ${quantity}, available ${available}.`,
      );
    }

    const nextBalances: HumanCreditBalances = {
      ...current.balances,
      [creditType]: available - quantity,
    };

    const nextAccount: HumanCreditAccount = {
      userId,
      balances: nextBalances,
      updatedAt: nowIso,
    };

    const ledgerEntry: HumanCreditLedgerEntry = {
      id: ledgerId,
      userId,
      creditType,
      delta: -quantity,
      reason,
      source,
      ...(referenceId ? { referenceId } : {}),
      createdAt: nowIso,
    };

    tx.set(accountRef, nextAccount as unknown as Record<string, unknown>, { merge: true });
    tx.set(ledgerRef, ledgerEntry as unknown as Record<string, unknown>, { merge: false });

    return {
      account: nextAccount,
      ledgerEntry,
      idempotentReplay: false,
    };
  });
}

export interface RefundHumanCreditInput {
  userId: string;
  creditType: HumanCreditType;
  quantity?: number;
  reason: string;
  referenceId?: string;
  now?: Date;
  databaseOverride?: HumanCreditsFirestoreLike;
}

/**
 * Atomically refunds human credits inside a Firestore transaction (e.g. early student cancel
 * or teacher cancel). Idempotent when `referenceId` is provided.
 */
export async function refundHumanCredit(
  input: RefundHumanCreditInput,
): Promise<HumanCreditMutationResult> {
  const userId = assertValidCreditUserId(input.userId);
  const creditType = assertValidHumanCreditType(input.creditType);
  const quantity = assertPositiveQuantity(input.quantity ?? 1);
  const reason = assertNonEmptyReason(input.reason);
  const referenceId = input.referenceId?.trim() || undefined;

  const database = resolveDatabase(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const ledgerId = referenceId
    ? buildDeterministicCreditLedgerId("refund", userId, creditType, referenceId)
    : `hcl_refund_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 12)}`;

  const accountRef = database.collection("human_credits").doc(userId);
  const ledgerRef = database.collection("human_credit_ledger").doc(ledgerId);

  return database.runTransaction(async (tx) => {
    const accountSnap = await tx.get(accountRef);
    const ledgerSnap = referenceId ? await tx.get(ledgerRef) : null;

    if (ledgerSnap?.exists) {
      const existingLedger = ledgerSnap.data() as unknown as HumanCreditLedgerEntry;
      const existingAccount = parseAccountFromSnapshot(userId, accountSnap, nowIso);
      return {
        account: existingAccount,
        ledgerEntry: existingLedger,
        idempotentReplay: true,
      };
    }

    const current = parseAccountFromSnapshot(userId, accountSnap, nowIso);
    const nextBalances: HumanCreditBalances = {
      ...current.balances,
      [creditType]: current.balances[creditType] + quantity,
    };

    const nextAccount: HumanCreditAccount = {
      userId,
      balances: nextBalances,
      updatedAt: nowIso,
    };

    const ledgerEntry: HumanCreditLedgerEntry = {
      id: ledgerId,
      userId,
      creditType,
      delta: quantity,
      reason,
      source: "session_cancellation_refund",
      ...(referenceId ? { referenceId } : {}),
      createdAt: nowIso,
    };

    tx.set(accountRef, nextAccount as unknown as Record<string, unknown>, { merge: true });
    tx.set(ledgerRef, ledgerEntry as unknown as Record<string, unknown>, { merge: false });

    return {
      account: nextAccount,
      ledgerEntry,
      idempotentReplay: false,
    };
  });
}
