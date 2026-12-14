import { randomUUID } from "node:crypto";
import type {
  TeacherPayoutEntry,
  TeacherPayoutStatus,
  TeacherPayoutWorkType,
} from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";
import { FX_DOP_PER_USD } from "./dr-bank-transfer";

export { FX_DOP_PER_USD };

export interface TeacherPayoutDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface TeacherPayoutTransactionLike {
  get(ref: unknown): Promise<TeacherPayoutDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface TeacherPayoutQueryLike {
  where?(field: string, op: string, value: unknown): TeacherPayoutQueryLike;
  limit?(count: number): TeacherPayoutQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface TeacherPayoutFirestoreLike {
  collection(name: string): TeacherPayoutQueryLike & {
    doc(id: string): {
      id?: string;
      get(): Promise<TeacherPayoutDocSnapshot>;
    };
  };
  runTransaction<T>(fn: (tx: TeacherPayoutTransactionLike) => Promise<T>): Promise<T>;
}

const VALID_WORK_TYPES: ReadonlySet<TeacherPayoutWorkType> = new Set([
  "guided_pod_50m",
  "guided_1on1_tactical_25m",
  "guided_1on1_intensive_50m",
  "b2c_async_review",
]);

function assertSafeDocSegment(value: string, label: string): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new Error(`Invalid ${label} for teacher payout operation.`);
  }
  return trimmed;
}

function assertValidPayoutMonth(payoutMonth: string): string {
  const trimmed = typeof payoutMonth === "string" ? payoutMonth.trim() : "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed)) {
    throw new Error(`Invalid payoutMonth "${String(payoutMonth)}". Expected YYYY-MM.`);
  }
  return trimmed;
}

export function formatPayoutMonth(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export interface CalculateTeacherPayoutInput {
  workType: TeacherPayoutWorkType;
  learnerCount: number;
  fxRateDopPerUsd?: number;
}

export interface CalculatedTeacherPayout {
  workType: TeacherPayoutWorkType;
  learnerCount: number;
  baseAmountDop: number;
  seatBonusDop: number;
  totalAmountDop: number;
  fxRateDopPerUsd: number;
  amountUsd: number;
}

/**
 * Pure Commercial v2.0 Teacher Payroll Calculator (DOP-anchored with FX_DOP_PER_USD = 61.42):
 * - guided_pod_50m: RD$550 base + RD$100 seat bonus when learnerCount >= 5 (RD$650 total)
 * - guided_1on1_tactical_25m: RD$225 ($3.66)
 * - guided_1on1_intensive_50m: RD$400 ($6.51)
 * - b2c_async_review: RD$50 ($0.81)
 */
export function calculateTeacherPayout(
  input: CalculateTeacherPayoutInput,
): CalculatedTeacherPayout {
  if (!VALID_WORK_TYPES.has(input.workType)) {
    throw new Error(`Unsupported teacher payout workType: ${String(input.workType)}`);
  }
  if (
    typeof input.learnerCount !== "number"
    || !Number.isFinite(input.learnerCount)
    || input.learnerCount < 1
    || !Number.isInteger(input.learnerCount)
  ) {
    throw new Error("learnerCount must be a positive finite integer.");
  }

  const fx = input.fxRateDopPerUsd ?? FX_DOP_PER_USD;
  if (typeof fx !== "number" || !Number.isFinite(fx) || fx <= 0) {
    throw new Error("fxRateDopPerUsd must be a positive finite number.");
  }

  let baseAmountDop: number;
  let seatBonusDop = 0;

  switch (input.workType) {
    case "guided_pod_50m":
      baseAmountDop = 550;
      seatBonusDop = input.learnerCount >= 5 ? 100 : 0;
      break;
    case "guided_1on1_tactical_25m":
      baseAmountDop = 225;
      break;
    case "guided_1on1_intensive_50m":
      baseAmountDop = 400;
      break;
    case "b2c_async_review":
      baseAmountDop = 50;
      break;
  }

  const totalAmountDop = baseAmountDop + seatBonusDop;
  const amountUsd = Math.round((totalAmountDop / fx) * 100) / 100;

  return {
    workType: input.workType,
    learnerCount: input.learnerCount,
    baseAmountDop,
    seatBonusDop,
    totalAmountDop,
    fxRateDopPerUsd: fx,
    amountUsd,
  };
}

function resolveDatabase(databaseOverride?: TeacherPayoutFirestoreLike): TeacherPayoutFirestoreLike {
  return databaseOverride ?? (getServerFirestore() as unknown as TeacherPayoutFirestoreLike);
}

export interface QueuePendingPayoutInput {
  teacherId: string;
  sessionId?: string;
  reviewId?: string;
  workType: TeacherPayoutWorkType;
  learnerCount: number;
  payoutId?: string;
  notes?: string;
  now?: Date;
  databaseOverride?: TeacherPayoutFirestoreLike;
}

/**
 * Queues a `pending_completion` teacher payout entry in `teacher_payout_ledger/{id}`.
 */
export async function queuePendingPayout(
  input: QueuePendingPayoutInput,
): Promise<TeacherPayoutEntry> {
  const teacherId = assertSafeDocSegment(input.teacherId, "teacherId");
  const sessionId = input.sessionId ? assertSafeDocSegment(input.sessionId, "sessionId") : undefined;
  const reviewId = input.reviewId ? assertSafeDocSegment(input.reviewId, "reviewId") : undefined;
  const payoutId = input.payoutId
    ? assertSafeDocSegment(input.payoutId, "payoutId")
    : sessionId
      ? `payout_session_${sessionId}`
      : `payout_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 10)}`;

  const calc = calculateTeacherPayout({
    workType: input.workType,
    learnerCount: input.learnerCount,
  });

  const database = resolveDatabase(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const entry: TeacherPayoutEntry = {
    id: payoutId,
    teacherId,
    ...(sessionId ? { sessionId } : {}),
    ...(reviewId ? { reviewId } : {}),
    workType: calc.workType,
    learnerCount: calc.learnerCount,
    baseAmountDop: calc.baseAmountDop,
    seatBonusDop: calc.seatBonusDop,
    totalAmountDop: calc.totalAmountDop,
    fxRateDopPerUsd: calc.fxRateDopPerUsd,
    amountUsd: calc.amountUsd,
    status: "pending_completion",
    payoutMonth: formatPayoutMonth(now),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const docRef = database.collection("teacher_payout_ledger").doc(payoutId);
  await database.runTransaction(async (tx) => {
    const existing = await tx.get(docRef);
    if (existing.exists) {
      throw new Error(`Teacher payout ledger entry already exists: ${payoutId}`);
    }
    tx.set(docRef, entry as unknown as Record<string, unknown>, { merge: false });
  });

  return entry;
}

export interface MarkPayoutPayableInput {
  payoutId: string;
  notes?: string;
  now?: Date;
  databaseOverride?: TeacherPayoutFirestoreLike;
}

/**
 * Transitions a `pending_completion` teacher payout entry to `payable`.
 */
export async function markPayoutPayable(
  input: MarkPayoutPayableInput,
): Promise<TeacherPayoutEntry> {
  const payoutId = assertSafeDocSegment(input.payoutId, "payoutId");
  const database = resolveDatabase(input.databaseOverride);
  const nowIso = (input.now ?? new Date()).toISOString();
  const docRef = database.collection("teacher_payout_ledger").doc(payoutId);

  return database.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new Error(`Teacher payout entry not found: ${payoutId}`);
    }
    const existing = snap.data() as unknown as TeacherPayoutEntry;
    if (existing.status === "payable") {
      return existing;
    }
    if (existing.status !== "pending_completion") {
      throw new Error(
        `Cannot mark payout ${payoutId} as payable from status "${existing.status}".`,
      );
    }

    const updated: TeacherPayoutEntry = {
      ...existing,
      status: "payable",
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      updatedAt: nowIso,
    };

    tx.set(docRef, updated as unknown as Record<string, unknown>, { merge: true });
    return updated;
  });
}

export interface VoidPayoutInput {
  payoutId: string;
  status: "voided_early_cancel" | "voided_teacher_cancel";
  notes?: string;
  now?: Date;
  databaseOverride?: TeacherPayoutFirestoreLike;
}

/**
 * Voids an unsettled teacher payout entry, setting `totalAmountDop` and `amountUsd` to 0.
 */
export async function voidPayout(input: VoidPayoutInput): Promise<TeacherPayoutEntry> {
  const payoutId = assertSafeDocSegment(input.payoutId, "payoutId");
  if (input.status !== "voided_early_cancel" && input.status !== "voided_teacher_cancel") {
    throw new Error(`Invalid void payout status: ${String(input.status)}`);
  }

  const database = resolveDatabase(input.databaseOverride);
  const nowIso = (input.now ?? new Date()).toISOString();
  const docRef = database.collection("teacher_payout_ledger").doc(payoutId);

  return database.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new Error(`Teacher payout entry not found: ${payoutId}`);
    }
    const existing = snap.data() as unknown as TeacherPayoutEntry;
    if (existing.status === "paid") {
      throw new Error(`Cannot void payout ${payoutId} because it has already been paid.`);
    }

    const updated: TeacherPayoutEntry = {
      ...existing,
      totalAmountDop: 0,
      amountUsd: 0,
      status: input.status,
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      updatedAt: nowIso,
    };

    tx.set(docRef, updated as unknown as Record<string, unknown>, { merge: true });
    return updated;
  });
}

export interface RecordB2cAsyncReviewPayoutInput {
  teacherId: string;
  reviewId: string;
  notes?: string;
  now?: Date;
  databaseOverride?: TeacherPayoutFirestoreLike;
}

export interface RecordB2cAsyncReviewPayoutResult {
  entry: TeacherPayoutEntry;
  idempotentReplay: boolean;
}

/**
 * Idempotently records an RD$50 (`payable`) B2C asynchronous review payout keyed on
 * `payout_review_${reviewId}`.
 */
export async function recordB2cAsyncReviewPayout(
  input: RecordB2cAsyncReviewPayoutInput,
): Promise<RecordB2cAsyncReviewPayoutResult> {
  const teacherId = assertSafeDocSegment(input.teacherId, "teacherId");
  const reviewId = assertSafeDocSegment(input.reviewId, "reviewId");
  const payoutId = `payout_review_${reviewId}`;

  const calc = calculateTeacherPayout({
    workType: "b2c_async_review",
    learnerCount: 1,
  });

  const database = resolveDatabase(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const docRef = database.collection("teacher_payout_ledger").doc(payoutId);

  return database.runTransaction(async (tx) => {
    const existingSnap = await tx.get(docRef);
    if (existingSnap.exists) {
      return {
        entry: existingSnap.data() as unknown as TeacherPayoutEntry,
        idempotentReplay: true,
      };
    }

    const entry: TeacherPayoutEntry = {
      id: payoutId,
      teacherId,
      reviewId,
      workType: calc.workType,
      learnerCount: 1,
      baseAmountDop: calc.baseAmountDop,
      seatBonusDop: calc.seatBonusDop,
      totalAmountDop: calc.totalAmountDop,
      fxRateDopPerUsd: calc.fxRateDopPerUsd,
      amountUsd: calc.amountUsd,
      status: "payable",
      payoutMonth: formatPayoutMonth(now),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    tx.set(docRef, entry as unknown as Record<string, unknown>, { merge: false });
    return {
      entry,
      idempotentReplay: false,
    };
  });
}

export interface ListTeacherPayoutsInput {
  teacherId?: string;
  payoutMonth?: string;
  status?: TeacherPayoutStatus;
  limit?: number;
  databaseOverride?: TeacherPayoutFirestoreLike;
}

export async function listTeacherPayouts(
  input?: ListTeacherPayoutsInput,
): Promise<TeacherPayoutEntry[]> {
  const database = resolveDatabase(input?.databaseOverride);
  const teacherId = input?.teacherId?.trim();
  const payoutMonth = input?.payoutMonth?.trim();
  const status = input?.status;
  const maxItems = Math.max(1, Math.min(500, input?.limit ?? 100));

  let query: TeacherPayoutQueryLike = database.collection("teacher_payout_ledger");
  if (teacherId && query.where) {
    query = query.where("teacherId", "==", teacherId);
  }
  if (payoutMonth && query.where) {
    query = query.where("payoutMonth", "==", payoutMonth);
  }
  if (status && query.where) {
    query = query.where("status", "==", status);
  }
  if (query.limit) {
    query = query.limit(Math.max(maxItems * 2, 200));
  }

  const snap = await query.get();
  if (snap.empty) return [];

  return snap.docs
    .map((doc) => ({
      ...(doc.data() as unknown as TeacherPayoutEntry),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((entry) => {
      if (teacherId && entry.teacherId !== teacherId) return false;
      if (payoutMonth && entry.payoutMonth !== payoutMonth) return false;
      if (status && entry.status !== status) return false;
      return true;
    })
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, maxItems);
}

export interface SettleMonthlyPayoutsInput {
  teacherId: string;
  payoutMonth: string;
  adminActorId: string;
  notes?: string;
  now?: Date;
  databaseOverride?: TeacherPayoutFirestoreLike;
}

export interface SettleMonthlyPayoutsResult {
  teacherId: string;
  payoutMonth: string;
  settledCount: number;
  settledEntryIds: string[];
  totalAmountDop: number;
  totalAmountUsd: number;
  settledAt: string;
  settledByAdminId: string;
}

/**
 * Atomically transitions all `payable` entries for `(teacherId, payoutMonth)` to `paid`
 * and returns the settlement totals in DOP and USD.
 */
export async function settleMonthlyPayouts(
  input: SettleMonthlyPayoutsInput,
): Promise<SettleMonthlyPayoutsResult> {
  const teacherId = assertSafeDocSegment(input.teacherId, "teacherId");
  const payoutMonth = assertValidPayoutMonth(input.payoutMonth);
  const adminActorId = assertSafeDocSegment(input.adminActorId, "adminActorId");
  const database = resolveDatabase(input.databaseOverride);
  const settledAt = (input.now ?? new Date()).toISOString();

  const candidates = await listTeacherPayouts({
    teacherId,
    payoutMonth,
    status: "payable",
    limit: 500,
    databaseOverride: database,
  });

  if (candidates.length === 0) {
    return {
      teacherId,
      payoutMonth,
      settledCount: 0,
      settledEntryIds: [],
      totalAmountDop: 0,
      totalAmountUsd: 0,
      settledAt,
      settledByAdminId: adminActorId,
    };
  }

  return database.runTransaction(async (tx) => {
    const refs = candidates.map((item) => ({
      id: item.id,
      ref: database.collection("teacher_payout_ledger").doc(item.id),
    }));

    // Firestore invariant: perform all reads before writes.
    const verifiedPayable: Array<{ ref: unknown; entry: TeacherPayoutEntry }> = [];
    for (const item of refs) {
      const snap = await tx.get(item.ref);
      if (!snap.exists) continue;
      const entry = snap.data() as unknown as TeacherPayoutEntry;
      if (
        entry.teacherId === teacherId
        && entry.payoutMonth === payoutMonth
        && entry.status === "payable"
      ) {
        verifiedPayable.push({ ref: item.ref, entry });
      }
    }

    let totalAmountDop = 0;
    let totalAmountUsdRaw = 0;
    const settledEntryIds: string[] = [];

    for (const { ref, entry } of verifiedPayable) {
      const updated: TeacherPayoutEntry = {
        ...entry,
        status: "paid",
        settledAt,
        settledByAdminId: adminActorId,
        ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        updatedAt: settledAt,
      };
      tx.set(ref, updated as unknown as Record<string, unknown>, { merge: true });
      totalAmountDop += entry.totalAmountDop;
      totalAmountUsdRaw += entry.amountUsd;
      settledEntryIds.push(entry.id);
    }

    return {
      teacherId,
      payoutMonth,
      settledCount: settledEntryIds.length,
      settledEntryIds,
      totalAmountDop,
      totalAmountUsd: Math.round(totalAmountUsdRaw * 100) / 100,
      settledAt,
      settledByAdminId: adminActorId,
    };
  });
}
