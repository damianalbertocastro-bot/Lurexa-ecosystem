import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { CalendarSchedulingAdapter, CalendarTimeWindow } from "@lurexa/types";
import {
  consumeHumanCredit,
  getHumanCreditAccount,
  grantHumanCredits,
  refundHumanCredit,
  type HumanCreditsFirestoreLike,
} from "../../packages/backend/src/billing/human-credits.server";
import {
  FX_DOP_PER_USD,
  calculateTeacherPayout,
  listTeacherPayouts,
  markPayoutPayable,
  queuePendingPayout,
  recordB2cAsyncReviewPayout,
  settleMonthlyPayouts,
  voidPayout,
  type TeacherPayoutFirestoreLike,
} from "../../packages/backend/src/billing/teacher-payout-ledger.server";
import {
  CalendarSyncService,
  bookScheduledSession,
  buildDeterministicSlotLockId,
  buildIdempotentCalendarEventId,
  cancelScheduledSession,
  completeScheduledSession,
  computeBookableAvailabilitySlots,
  getTeacherAvailableSlots,
  upsertTeacherCalendarProfile,
  type CalendarSyncFirestoreLike,
} from "../../packages/backend/src/calendar-sync.service";
import {
  DAILY_MICRO_SHADOWING_PROMPTS,
  buildWhatsAppShadowingShareUrl,
  classifyBankRenewalReminderStage,
  getDailyMicroShadowingPrompt,
} from "../../packages/backend/src/billing/whatsapp-retention";
import {
  listDueBankRenewalReminders,
  type WhatsAppRetentionFirestoreLike,
} from "../../packages/backend/src/billing/whatsapp-retention.server";

// =============================================================================
// Atomic Serialized In-Memory Firestore Mock
// =============================================================================

interface MockDocRef {
  readonly collectionName: string;
  readonly id: string;
  get(): Promise<{ exists: boolean; id: string; data(): Record<string, unknown> | undefined }>;
}

class InMemoryFirestore
  implements
    HumanCreditsFirestoreLike,
    TeacherPayoutFirestoreLike,
    CalendarSyncFirestoreLike,
    WhatsAppRetentionFirestoreLike
{
  private readonly store = new Map<string, Map<string, Record<string, unknown>>>();
  private txTail: Promise<unknown> = Promise.resolve();

  private getCollectionMap(name: string): Map<string, Record<string, unknown>> {
    let col = this.store.get(name);
    if (!col) {
      col = new Map();
      this.store.set(name, col);
    }
    return col;
  }

  seed(collectionName: string, docId: string, data: Record<string, unknown>): void {
    this.getCollectionMap(collectionName).set(docId, structuredClone(data));
  }

  read(collectionName: string, docId: string): Record<string, unknown> | undefined {
    const doc = this.getCollectionMap(collectionName).get(docId);
    return doc ? structuredClone(doc) : undefined;
  }

  private buildQuery(
    collectionName: string,
    filters: Array<{ field: string; op: string; value: unknown }> = [],
    maxLimit?: number,
  ) {
    const self = this;
    return {
      where(field: string, op: string, value: unknown) {
        return self.buildQuery(collectionName, [...filters, { field, op, value }], maxLimit);
      },
      limit(count: number) {
        return self.buildQuery(collectionName, filters, count);
      },
      async get() {
        const col = self.getCollectionMap(collectionName);
        const matched: Array<{ id: string; data(): Record<string, unknown> }> = [];
        for (const [id, raw] of col.entries()) {
          const passes = filters.every((f) => {
            const actual = raw[f.field];
            if (f.op === "==") return actual === f.value;
            if (f.op === "array-contains") return Array.isArray(actual) && actual.includes(f.value);
            return true;
          });
          if (!passes) continue;
          const cloned = structuredClone(raw);
          matched.push({
            id,
            data: () => structuredClone(cloned),
          });
          if (maxLimit !== undefined && matched.length >= maxLimit) break;
        }
        return { empty: matched.length === 0, docs: matched };
      },
    };
  }

  collection(name: string) {
    const self = this;
    const query = this.buildQuery(name);
    return {
      ...query,
      doc(id: string): MockDocRef {
        return {
          collectionName: name,
          id,
          async get() {
            const existing = self.getCollectionMap(name).get(id);
            return {
              exists: existing !== undefined,
              id,
              data: () => (existing !== undefined ? structuredClone(existing) : undefined),
            };
          },
        };
      },
    };
  }

  runTransaction<T>(
    fn: (tx: {
      get(ref: unknown): Promise<{ exists: boolean; id: string; data(): Record<string, unknown> | undefined }>;
      set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): void;
    }) => Promise<T>,
  ): Promise<T> {
    const run = async (): Promise<T> => {
      const stagedWrites: Array<{
        ref: MockDocRef;
        data: Record<string, unknown>;
        merge: boolean;
      }> = [];

      const tx = {
        get: async (ref: unknown) => {
          const docRef = ref as MockDocRef;
          const existing = this.getCollectionMap(docRef.collectionName).get(docRef.id);
          return {
            exists: existing !== undefined,
            id: docRef.id,
            data: () => (existing !== undefined ? structuredClone(existing) : undefined),
          };
        },
        set: (ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }) => {
          stagedWrites.push({
            ref: ref as MockDocRef,
            data: structuredClone(data),
            merge: options?.merge === true,
          });
        },
      };

      const result = await fn(tx);

      for (const write of stagedWrites) {
        const col = this.getCollectionMap(write.ref.collectionName);
        if (write.merge) {
          const current = col.get(write.ref.id) ?? {};
          col.set(write.ref.id, { ...current, ...write.data });
        } else {
          col.set(write.ref.id, write.data);
        }
      }

      return result;
    };

    const next = this.txTail.then(run, run);
    this.txTail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }
}

// =============================================================================
// 1. Atomic Human Credits Ledger
// =============================================================================

describe("Human Credits Server — Atomic Ledger & Fail-Closed Guards", () => {
  it("grants, consumes, and refunds credits atomically and enforces idempotency on repeated referenceId", async () => {
    const db = new InMemoryFirestore();
    const now = new Date("2026-12-09T12:00:00.000Z");

    const granted = await grantHumanCredits({
      userId: "learner_cred_1",
      creditType: "live_25m",
      quantity: 4,
      source: "paddle_transaction",
      reason: "4-pack live 25m purchase",
      referenceId: "txn_pack_live25_001",
      expiresInDays: 90,
      now,
      databaseOverride: db,
    });
    assert.equal(granted.idempotentReplay, false);
    assert.equal(granted.account.balances.live_25m, 4);
    assert.equal(granted.ledgerEntry.delta, 4);
    assert.ok(granted.ledgerEntry.expiresAt);

    // Repeating same referenceId is idempotent and does not double-grant
    const replay = await grantHumanCredits({
      userId: "learner_cred_1",
      creditType: "live_25m",
      quantity: 4,
      source: "paddle_transaction",
      reason: "4-pack live 25m purchase",
      referenceId: "txn_pack_live25_001",
      now,
      databaseOverride: db,
    });
    assert.equal(replay.idempotentReplay, true);
    assert.equal(replay.account.balances.live_25m, 4);

    // Consume 1 credit
    const consumed = await consumeHumanCredit({
      userId: "learner_cred_1",
      creditType: "live_25m",
      quantity: 1,
      reason: "Booked session sess_1",
      referenceId: "sess_1",
      now,
      databaseOverride: db,
    });
    assert.equal(consumed.idempotentReplay, false);
    assert.equal(consumed.account.balances.live_25m, 3);
    assert.equal(consumed.ledgerEntry.delta, -1);

    // Refund 1 credit
    const refunded = await refundHumanCredit({
      userId: "learner_cred_1",
      creditType: "live_25m",
      quantity: 1,
      reason: "Early student cancel sess_1",
      referenceId: "sess_1",
      now,
      databaseOverride: db,
    });
    assert.equal(refunded.idempotentReplay, false);
    assert.equal(refunded.account.balances.live_25m, 4);
    assert.equal(refunded.ledgerEntry.source, "session_cancellation_refund");

    const account = await getHumanCreditAccount({
      userId: "learner_cred_1",
      databaseOverride: db,
    });
    assert.equal(account.balances.live_25m, 4);
  });

  it("fails closed when balance is insufficient and rejects invalid userId or non-positive quantities", async () => {
    const db = new InMemoryFirestore();

    await grantHumanCredits({
      userId: "learner_low_bal",
      creditType: "guided_pod",
      quantity: 1,
      source: "guided_monthly_allowance",
      reason: "Monthly pod grant",
      databaseOverride: db,
    });

    await assert.rejects(
      () =>
        consumeHumanCredit({
          userId: "learner_low_bal",
          creditType: "guided_pod",
          quantity: 2,
          reason: "Attempt overdraw",
          databaseOverride: db,
        }),
      /Insufficient guided_pod human credits/,
    );
    assert.equal(
      (await getHumanCreditAccount({ userId: "learner_low_bal", databaseOverride: db })).balances
        .guided_pod,
      1,
    );

    // Invalid userId segments
    for (const badUserId of ["", "   ", "user/nested", "user..escape"]) {
      await assert.rejects(
        () =>
          grantHumanCredits({
            userId: badUserId,
            creditType: "async_review",
            quantity: 1,
            source: "manual_bank_transfer",
            reason: "Test",
            databaseOverride: db,
          }),
        /Invalid userId/,
      );
    }

    // Non-positive or non-integer quantities
    for (const badQty of [0, -1, 1.5, Number.NaN]) {
      await assert.rejects(
        () =>
          grantHumanCredits({
            userId: "learner_ok",
            creditType: "async_review",
            quantity: badQty,
            source: "manual_bank_transfer",
            reason: "Test",
            databaseOverride: db,
          }),
        /positive finite integer/,
      );
    }
  });
});

// =============================================================================
// 2. Teacher Variable Payout Ledger
// =============================================================================

describe("Teacher Variable Payout Ledger — v2.0 DOP Rates & Monthly Settlement", () => {
  it("computes exact v2.0 rates at FX_DOP_PER_USD = 61.42", () => {
    assert.equal(FX_DOP_PER_USD, 61.42);

    // guided_pod_50m: 2-4 learners -> RD$550 (seatBonusDop: 0)
    for (const count of [2, 3, 4]) {
      const podSmall = calculateTeacherPayout({ workType: "guided_pod_50m", learnerCount: count });
      assert.equal(podSmall.baseAmountDop, 550);
      assert.equal(podSmall.seatBonusDop, 0);
      assert.equal(podSmall.totalAmountDop, 550);
      assert.equal(podSmall.amountUsd, 8.95);
    }

    // guided_pod_50m: 5-6 learners -> RD$650 (seatBonusDop: 100)
    for (const count of [5, 6]) {
      const podFull = calculateTeacherPayout({ workType: "guided_pod_50m", learnerCount: count });
      assert.equal(podFull.baseAmountDop, 550);
      assert.equal(podFull.seatBonusDop, 100);
      assert.equal(podFull.totalAmountDop, 650);
      assert.equal(podFull.amountUsd, 10.58);
    }

    // guided_1on1_tactical_25m -> RD$225 ($3.66)
    const tactical = calculateTeacherPayout({
      workType: "guided_1on1_tactical_25m",
      learnerCount: 1,
    });
    assert.equal(tactical.totalAmountDop, 225);
    assert.equal(tactical.amountUsd, 3.66);

    // guided_1on1_intensive_50m -> RD$400 ($6.51)
    const intensive = calculateTeacherPayout({
      workType: "guided_1on1_intensive_50m",
      learnerCount: 1,
    });
    assert.equal(intensive.totalAmountDop, 400);
    assert.equal(intensive.amountUsd, 6.51);

    // b2c_async_review -> RD$50 ($0.81)
    const review = calculateTeacherPayout({
      workType: "b2c_async_review",
      learnerCount: 1,
    });
    assert.equal(review.totalAmountDop, 50);
    assert.equal(review.amountUsd, 0.81);
  });

  it("records idempotent B2C async review payouts and settles only payable monthly entries", async () => {
    const db = new InMemoryFirestore();
    const decDate = new Date("2026-12-10T15:00:00.000Z");

    // 1) B2C async review (payable, RD$50 / $0.81) — idempotent on reviewId
    const rev1 = await recordB2cAsyncReviewPayout({
      teacherId: "teacher_maria",
      reviewId: "rev_audio_001",
      now: decDate,
      databaseOverride: db,
    });
    assert.equal(rev1.idempotentReplay, false);
    assert.equal(rev1.entry.status, "payable");
    assert.equal(rev1.entry.totalAmountDop, 50);
    assert.equal(rev1.entry.amountUsd, 0.81);

    const rev1Replay = await recordB2cAsyncReviewPayout({
      teacherId: "teacher_maria",
      reviewId: "rev_audio_001",
      now: decDate,
      databaseOverride: db,
    });
    assert.equal(rev1Replay.idempotentReplay, true);

    // 2) Guided pod 5 learners -> payable (RD$650 / $10.58)
    const podPay = await queuePendingPayout({
      teacherId: "teacher_maria",
      sessionId: "sess_pod_1",
      workType: "guided_pod_50m",
      learnerCount: 5,
      now: decDate,
      databaseOverride: db,
    });
    await markPayoutPayable({ payoutId: podPay.id, now: decDate, databaseOverride: db });

    // 3) Intensive 50m -> payable (RD$400 / $6.51)
    const intPay = await queuePendingPayout({
      teacherId: "teacher_maria",
      sessionId: "sess_int_1",
      workType: "guided_1on1_intensive_50m",
      learnerCount: 1,
      now: decDate,
      databaseOverride: db,
    });
    await markPayoutPayable({ payoutId: intPay.id, now: decDate, databaseOverride: db });

    // 4) Pending completion (must NOT be settled)
    const pendingPay = await queuePendingPayout({
      teacherId: "teacher_maria",
      sessionId: "sess_pending_1",
      workType: "guided_1on1_tactical_25m",
      learnerCount: 1,
      now: decDate,
      databaseOverride: db,
    });

    // 5) Voided early cancel (must NOT be settled)
    const voidedPay = await queuePendingPayout({
      teacherId: "teacher_maria",
      sessionId: "sess_void_1",
      workType: "guided_1on1_tactical_25m",
      learnerCount: 1,
      now: decDate,
      databaseOverride: db,
    });
    await voidPayout({
      payoutId: voidedPay.id,
      status: "voided_early_cancel",
      now: decDate,
      databaseOverride: db,
    });

    // Settle December 2026
    const settlement = await settleMonthlyPayouts({
      teacherId: "teacher_maria",
      payoutMonth: "2026-12",
      adminActorId: "superadmin_1",
      now: new Date("2026-12-31T20:00:00.000Z"),
      databaseOverride: db,
    });

    assert.equal(settlement.settledCount, 3);
    assert.equal(settlement.totalAmountDop, 50 + 650 + 400); // RD$1,100
    assert.equal(settlement.totalAmountUsd, 17.9); // 0.81 + 10.58 + 6.51 = 17.90
    assert.equal(settlement.settledByAdminId, "superadmin_1");

    // Verify status transitions
    assert.equal(db.read("teacher_payout_ledger", rev1.entry.id)?.status, "paid");
    assert.equal(db.read("teacher_payout_ledger", podPay.id)?.status, "paid");
    assert.equal(db.read("teacher_payout_ledger", intPay.id)?.status, "paid");
    assert.equal(db.read("teacher_payout_ledger", pendingPay.id)?.status, "pending_completion");
    assert.equal(db.read("teacher_payout_ledger", voidedPay.id)?.status, "voided_early_cancel");

    const remainingPayable = await listTeacherPayouts({
      teacherId: "teacher_maria",
      payoutMonth: "2026-12",
      status: "payable",
      databaseOverride: db,
    });
    assert.equal(remainingPayable.length, 0);
  });
});

// =============================================================================
// 3. Zero-OAuth Service Account Google Calendar Bridge (CalendarSyncService)
// =============================================================================

describe("CalendarSyncService — Deterministic Locks, Slot Slicing, Atomic Booking & 24h Policy", () => {
  function createMockCalendarAdapter(options?: {
    availableBlocks?: CalendarTimeWindow[];
    busyBlocks?: CalendarTimeWindow[];
  }) {
    const upsertedEvents: Array<{
      availabilityCalendarId: string;
      eventId: string;
      startsAtUtcIso: string;
      endsAtUtcIso: string;
    }> = [];
    const deletedEvents: Array<{ availabilityCalendarId: string; eventId: string }> = [];

    const adapter: CalendarSchedulingAdapter = {
      listAvailableBlocks: async () => options?.availableBlocks ?? [],
      queryBusyBlocks: async () => options?.busyBlocks ?? [],
      upsertBookedEvent: async (input) => {
        upsertedEvents.push({
          availabilityCalendarId: input.availabilityCalendarId,
          eventId: input.eventId,
          startsAtUtcIso: input.startsAtUtcIso,
          endsAtUtcIso: input.endsAtUtcIso,
        });
        return {
          eventId: input.eventId,
          htmlLink: `https://calendar.google.com/event?eid=${input.eventId}`,
        };
      },
      deleteBookedEvent: async (input) => {
        deletedEvents.push({
          availabilityCalendarId: input.availabilityCalendarId,
          eventId: input.eventId,
        });
      },
    };

    return { adapter, upsertedEvents, deletedEvents };
  }

  async function seedTeacherAndLearner(
    db: InMemoryFirestore,
    teacherId: string,
    learnerId: string,
    creditType: "live_25m" | "live_50m" | "guided_pod",
    qty: number,
  ) {
    await upsertTeacherCalendarProfile(
      {
        teacherId,
        displayName: "Profe Elena",
        availabilityCalendarId: "cal_elena@group.calendar.google.com",
        primaryCalendarEmail: "elena@lurexa.org",
        staticMeetingUrl: "https://meet.google.com/abc-defg-hij",
        timezone: "America/Santo_Domingo",
        minNoticeHours: 12,
        bufferMinutes: 10,
        maxPodSeats: 6,
      },
      db,
    );
    await grantHumanCredits({
      userId: learnerId,
      creditType,
      quantity: qty,
      source: "paddle_transaction",
      reason: "Test seed",
      databaseOverride: db,
    });
  }

  it("produces deterministic slotLockIds and Google-Calendar-compliant bk+28hex event IDs", () => {
    const lock1 = buildDeterministicSlotLockId("teacher_01", "2026-12-15T14:00:00.000Z");
    const lock2 = buildDeterministicSlotLockId("teacher_01", "2026-12-15T14:00:00Z");
    assert.equal(lock1, lock2);
    assert.equal(lock1, "slot_teacher_01_2026-12-15T14-00-00Z");
    assert.ok(!lock1.includes("/") && !lock1.includes(".."));

    const eventId1 = buildIdempotentCalendarEventId(lock1);
    const eventId2 = buildIdempotentCalendarEventId(lock2);
    assert.equal(eventId1, eventId2);
    assert.match(eventId1, /^bk[0-9a-f]{28}$/);
    assert.equal(eventId1.length, 30);
  });

  it("slices AVAILABLE windows by 25m/50m + 10m buffer while respecting minNoticeHours, freeBusy, and existing slot locks", () => {
    const now = new Date("2026-12-14T00:00:00.000Z");
    const teacherId = "teacher_slots";

    // Block 1: 06:00-08:00 (only 6h away -> excluded by minNoticeHours = 12)
    // Block 2: 14:00-17:00 (3h window):
    //   50m + 10m buffer -> 14:00-14:50, 15:00-15:50, 16:00-16:50
    //   freeBusy conflicts with 15:00-15:50 (15:15-15:45)
    //   bookedSlotLockIds holds 16:00
    //   => ONLY 14:00-14:50 remains!
    const preBookedLock = buildDeterministicSlotLockId(teacherId, "2026-12-14T16:00:00.000Z");

    const slots50 = computeBookableAvailabilitySlots({
      teacherId,
      teacherDisplayName: "Profe Elena",
      availableBlocks: [
        { startUtcIso: "2026-12-14T06:00:00.000Z", endUtcIso: "2026-12-14T08:00:00.000Z" },
        { startUtcIso: "2026-12-14T14:00:00.000Z", endUtcIso: "2026-12-14T17:00:00.000Z" },
      ],
      busyBlocks: [
        { startUtcIso: "2026-12-14T15:15:00.000Z", endUtcIso: "2026-12-14T15:45:00.000Z" },
      ],
      bookedSlotLockIds: new Set([preBookedLock]),
      durationMinutes: 50,
      sessionType: "guided_1on1_intensive",
      bufferMinutes: 10,
      minNoticeHours: 12,
      now,
      staticMeetingUrl: "https://meet.google.com/abc-defg-hij",
    });

    assert.equal(slots50.length, 1);
    assert.equal(slots50[0]!.startsAtUtcIso, "2026-12-14T14:00:00.000Z");
    assert.equal(slots50[0]!.endsAtUtcIso, "2026-12-14T14:50:00.000Z");

    // 25m + 10m buffer = 35m step in a 2h window (14:00-16:00):
    // 14:00-14:25, 14:35-15:00, 15:10-15:35 (next 15:45-16:10 exceeds 16:00)
    const slots25 = computeBookableAvailabilitySlots({
      teacherId,
      availableBlocks: [
        { startUtcIso: "2026-12-14T14:00:00.000Z", endUtcIso: "2026-12-14T16:00:00.000Z" },
      ],
      busyBlocks: [],
      bookedSlotLockIds: new Set(),
      durationMinutes: 25,
      sessionType: "guided_1on1_tactical",
      bufferMinutes: 10,
      minNoticeHours: 12,
      now,
    });

    assert.deepEqual(
      slots25.map((s) => [s.startsAtUtcIso, s.endsAtUtcIso]),
      [
        ["2026-12-14T14:00:00.000Z", "2026-12-14T14:25:00.000Z"],
        ["2026-12-14T14:35:00.000Z", "2026-12-14T15:00:00.000Z"],
        ["2026-12-14T15:10:00.000Z", "2026-12-14T15:35:00.000Z"],
      ],
    );
  });

  it("atomically books a session, syncs Google Calendar, and rejects concurrent/duplicate double-booking on the same slot", async () => {
    const db = new InMemoryFirestore();
    await seedTeacherAndLearner(db, "teacher_elena", "learner_a", "live_25m", 2);
    await grantHumanCredits({
      userId: "learner_b",
      creditType: "live_25m",
      quantity: 2,
      source: "paddle_transaction",
      reason: "Test seed learner B",
      databaseOverride: db,
    });

    const mockCal = createMockCalendarAdapter();
    const startsAtUtcIso = "2026-12-20T15:00:00.000Z";
    const now = new Date("2026-12-18T12:00:00.000Z");

    // Simulate concurrent booking contention for the exact same (teacherId, startsAtUtcIso)
    const outcomes = await Promise.allSettled([
      bookScheduledSession({
        teacherId: "teacher_elena",
        learnerId: "learner_a",
        sessionType: "guided_1on1_tactical",
        startsAtUtcIso,
        now,
        databaseOverride: db,
        calendarAdapterOverride: mockCal.adapter,
      }),
      bookScheduledSession({
        teacherId: "teacher_elena",
        learnerId: "learner_b",
        sessionType: "guided_1on1_tactical",
        startsAtUtcIso,
        now,
        databaseOverride: db,
        calendarAdapterOverride: mockCal.adapter,
      }),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
    const rejected = outcomes.filter((o) => o.status === "rejected");
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.match(String((rejected[0] as PromiseRejectedResult).reason), /already booked/);

    const booked = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof bookScheduledSession>>>).value;
    assert.equal(booked.calendarSynced, true);
    assert.equal(booked.payout.status, "pending_completion");
    assert.equal(booked.payout.totalAmountDop, 225);
    assert.equal(mockCal.upsertedEvents.length, 1);
    assert.equal(mockCal.upsertedEvents[0]!.eventId, booked.session.calendarEventId);

    // Winner had 1 credit deducted; loser kept all 2 credits intact
    const winnerId = booked.session.learnerIds[0]!;
    const loserId = winnerId === "learner_a" ? "learner_b" : "learner_a";
    assert.equal((await getHumanCreditAccount({ userId: winnerId, databaseOverride: db })).balances.live_25m, 1);
    assert.equal((await getHumanCreditAccount({ userId: loserId, databaseOverride: db })).balances.live_25m, 2);
  });

  it("enforces the 24-hour cancellation policy (early student, late student, no-show, teacher cancel, and unauthorized cross-user guard)", async () => {
    const db = new InMemoryFirestore();
    await seedTeacherAndLearner(db, "teacher_elena", "learner_policy", "live_50m", 4);
    const mockCal = createMockCalendarAdapter();

    // --- Case A: Student cancel >= 24h before start -> refund credit, delete event, void payout, release lock ---
    const earlyBooked = await bookScheduledSession({
      teacherId: "teacher_elena",
      learnerId: "learner_policy",
      sessionType: "guided_1on1_intensive",
      startsAtUtcIso: "2026-12-22T18:00:00.000Z",
      now: new Date("2026-12-18T12:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    assert.equal((await getHumanCreditAccount({ userId: "learner_policy", databaseOverride: db })).balances.live_50m, 3);

    // Unauthorized cross-user cancel attempt MUST fail
    await assert.rejects(
      () =>
        cancelScheduledSession({
          sessionId: earlyBooked.session.id,
          actorId: "stranger_student",
          canceledBy: "student",
          now: new Date("2026-12-20T18:00:00.000Z"),
          databaseOverride: db,
          calendarAdapterOverride: mockCal.adapter,
        }),
      /Unauthorized/,
    );
    await assert.rejects(
      () =>
        cancelScheduledSession({
          sessionId: earlyBooked.session.id,
          actorId: "wrong_teacher",
          canceledBy: "teacher",
          now: new Date("2026-12-20T18:00:00.000Z"),
          databaseOverride: db,
          calendarAdapterOverride: mockCal.adapter,
        }),
      /Unauthorized/,
    );

    const earlyCancel = await cancelScheduledSession({
      sessionId: earlyBooked.session.id,
      actorId: "learner_policy",
      canceledBy: "student",
      now: new Date("2026-12-21T17:00:00.000Z"), // 25h before start
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    assert.equal(earlyCancel.session.status, "canceled_by_student_early");
    assert.equal(earlyCancel.refundedCredit, true);
    assert.equal(earlyCancel.calendarEventDeleted, true);
    assert.equal(earlyCancel.payout?.status, "voided_early_cancel");
    assert.equal(earlyCancel.payout?.totalAmountDop, 0);
    assert.equal(db.read("scheduling", earlyBooked.session.slotLockId)?.status, "released");
    assert.equal((await getHumanCreditAccount({ userId: "learner_policy", databaseOverride: db })).balances.live_50m, 4);

    // --- Case B: Student cancel < 24h -> credit forfeited, payout marked payable at full rate (RD$400) ---
    const lateBooked = await bookScheduledSession({
      teacherId: "teacher_elena",
      learnerId: "learner_policy",
      sessionType: "guided_1on1_intensive",
      startsAtUtcIso: "2026-12-23T18:00:00.000Z",
      now: new Date("2026-12-18T12:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    const lateCancel = await cancelScheduledSession({
      sessionId: lateBooked.session.id,
      actorId: "learner_policy",
      canceledBy: "student",
      now: new Date("2026-12-23T06:00:00.000Z"), // 12h before start
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    assert.equal(lateCancel.session.status, "canceled_by_student_late");
    assert.equal(lateCancel.refundedCredit, false);
    assert.equal(lateCancel.payout?.status, "payable");
    assert.equal(lateCancel.payout?.totalAmountDop, 400);
    assert.equal((await getHumanCreditAccount({ userId: "learner_policy", databaseOverride: db })).balances.live_50m, 3);

    // --- Case C: Student no-show -> credit forfeited, payout marked payable (RD$400) ---
    const noShowBooked = await bookScheduledSession({
      teacherId: "teacher_elena",
      learnerId: "learner_policy",
      sessionType: "guided_1on1_intensive",
      startsAtUtcIso: "2026-12-24T18:00:00.000Z",
      now: new Date("2026-12-18T12:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    // Student cannot invoke isNoShow (domain-layer teacher-only guard)
    await assert.rejects(
      () =>
        cancelScheduledSession({
          sessionId: noShowBooked.session.id,
          actorId: "learner_policy",
          canceledBy: "student",
          isNoShow: true,
          now: new Date("2026-12-24T18:15:00.000Z"),
          databaseOverride: db,
          calendarAdapterOverride: mockCal.adapter,
        }),
      /only the assigned teacher may mark a session as student no-show/i,
    );

    const noShowCancel = await cancelScheduledSession({
      sessionId: noShowBooked.session.id,
      actorId: "teacher_elena",
      canceledBy: "teacher",
      isNoShow: true,
      now: new Date("2026-12-24T18:15:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    assert.equal(noShowCancel.session.status, "student_no_show");
    assert.equal(noShowCancel.refundedCredit, false);
    assert.equal(noShowCancel.payout?.status, "payable");
    assert.equal(noShowCancel.payout?.totalAmountDop, 400);

    // Unbooked availability slots must never expose private staticMeetingUrl
    const publicSlots = await getTeacherAvailableSlots({
      teacherId: "teacher_elena",
      sessionType: "live_pack_25m",
      rangeStartUtcIso: "2026-12-25T10:00:00.000Z",
      rangeEndUtcIso: "2026-12-25T20:00:00.000Z",
      now: new Date("2026-12-18T12:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    for (const slot of publicSlots) {
      assert.equal(slot.staticMeetingUrl, undefined, "Unbooked slots must not leak staticMeetingUrl");
    }

    // Reject self-booking and booking in the past
    await assert.rejects(
      () =>
        bookScheduledSession({
          teacherId: "teacher_elena",
          learnerId: "teacher_elena",
          sessionType: "live_pack_25m",
          startsAtUtcIso: "2026-12-26T14:00:00.000Z",
          now: new Date("2026-12-18T12:00:00.000Z"),
          databaseOverride: db,
          calendarAdapterOverride: mockCal.adapter,
        }),
      /book a live session with themselves/i,
    );
    await assert.rejects(
      () =>
        bookScheduledSession({
          teacherId: "teacher_elena",
          learnerId: "learner_policy",
          sessionType: "live_pack_25m",
          startsAtUtcIso: "2026-12-17T14:00:00.000Z",
          now: new Date("2026-12-18T12:00:00.000Z"),
          databaseOverride: db,
          calendarAdapterOverride: mockCal.adapter,
        }),
      /in the past/i,
    );
    assert.equal((await getHumanCreditAccount({ userId: "learner_policy", databaseOverride: db })).balances.live_50m, 2);

    // --- Case D: Teacher cancel -> instant refund, delete calendar event, void payout RD$0, WhatsApp reschedule URL ---
    const teacherCancelBooked = await bookScheduledSession({
      teacherId: "teacher_elena",
      learnerId: "learner_policy",
      sessionType: "guided_1on1_intensive",
      startsAtUtcIso: "2026-12-25T18:00:00.000Z",
      now: new Date("2026-12-18T12:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    const teacherCancel = await cancelScheduledSession({
      sessionId: teacherCancelBooked.session.id,
      actorId: "teacher_elena",
      canceledBy: "teacher",
      reason: "Power outage",
      now: new Date("2026-12-25T16:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });
    assert.equal(teacherCancel.session.status, "canceled_by_teacher");
    assert.equal(teacherCancel.refundedCredit, true);
    assert.equal(teacherCancel.calendarEventDeleted, true);
    assert.equal(teacherCancel.payout?.status, "voided_teacher_cancel");
    assert.equal(teacherCancel.payout?.totalAmountDop, 0);
    assert.ok(teacherCancel.whatsAppRescheduleUrl?.startsWith("https://wa.me/"));
    assert.equal((await getHumanCreditAccount({ userId: "learner_policy", databaseOverride: db })).balances.live_50m, 2);
  });

  it("enforces assigned teacher ownership in completeScheduledSession and promotes payout to payable", async () => {
    const db = new InMemoryFirestore();
    await seedTeacherAndLearner(db, "teacher_elena", "learner_comp", "live_25m", 1);
    const mockCal = createMockCalendarAdapter();

    const booked = await CalendarSyncService.bookScheduledSession({
      teacherId: "teacher_elena",
      learnerId: "learner_comp",
      sessionType: "guided_1on1_tactical",
      startsAtUtcIso: "2026-12-26T15:00:00.000Z",
      now: new Date("2026-12-20T12:00:00.000Z"),
      databaseOverride: db,
      calendarAdapterOverride: mockCal.adapter,
    });

    await assert.rejects(
      () =>
        completeScheduledSession({
          sessionId: booked.session.id,
          teacherActorId: "teacher_impostor",
          databaseOverride: db,
        }),
      /Unauthorized/,
    );

    const completed = await completeScheduledSession({
      sessionId: booked.session.id,
      teacherActorId: "teacher_elena",
      now: new Date("2026-12-26T15:30:00.000Z"),
      databaseOverride: db,
    });

    assert.equal(completed.session.status, "completed");
    assert.equal(completed.payout?.status, "payable");
    assert.equal(completed.payout?.totalAmountDop, 225);
  });
});

// =============================================================================
// 4. WhatsApp Retention & Day 26/29 Bank Renewal Reminders
// =============================================================================

describe("WhatsApp Retention — 14-Day Micro-Shadowing & Day 26/29 Bank Renewal Reminders", () => {
  it("provides 14 deterministic micro-shadowing prompts free of accent-erasure language and builds valid wa.me links", () => {
    assert.equal(DAILY_MICRO_SHADOWING_PROMPTS.length, 14);

    const accentErasurePatterns = [
      /erase your accent/i,
      /eliminate your accent/i,
      /lose your accent/i,
      /sound like a native/i,
      /eliminar tu acento/i,
      /sin acento/i,
      /borra tu acento/i,
    ];

    const seenIds = new Set<string>();
    for (const prompt of DAILY_MICRO_SHADOWING_PROMPTS) {
      assert.ok(!seenIds.has(prompt.promptId));
      seenIds.add(prompt.promptId);

      const combinedText = `${prompt.title} ${prompt.targetPattern} ${prompt.sentenceEn} ${prompt.tipEs}`;
      for (const forbidden of accentErasurePatterns) {
        assert.doesNotMatch(
          combinedText,
          forbidden,
          `Prompt ${prompt.promptId} must prioritize intelligibility, never accent erasure`,
        );
      }
    }

    // Deterministic rotation across 14 consecutive days, wrapping back on day 15
    const baseUtc = Date.UTC(2026, 11, 1);
    const firstDayPrompt = getDailyMicroShadowingPrompt(new Date(baseUtc));
    const rotatedSet = new Set<string>();
    for (let d = 0; d < 14; d += 1) {
      rotatedSet.add(getDailyMicroShadowingPrompt(new Date(baseUtc + d * 86_400_000)).promptId);
    }
    assert.equal(rotatedSet.size, 14);
    assert.equal(
      getDailyMicroShadowingPrompt(new Date(baseUtc + 14 * 86_400_000)).promptId,
      firstDayPrompt.promptId,
    );

    const shareUrl = buildWhatsAppShadowingShareUrl({
      prompt: firstDayPrompt,
      coachBaseUrl: "https://coach.lurexa.org/",
      whatsappNumber: "+1 (809) 555-0199",
    });
    assert.ok(shareUrl.startsWith("https://wa.me/18095550199?text="));
    const decoded = decodeURIComponent(shareUrl.split("?text=")[1]!);
    assert.ok(decoded.includes(firstDayPrompt.sentenceEn));
    assert.ok(decoded.includes(`https://coach.lurexa.org${firstDayPrompt.coachDeepLinkPath}`));
  });

  it("classifies Day 26, Day 29, Expired, and None renewal reminder windows accurately", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");

    assert.equal(
      classifyBankRenewalReminderStage({ expiresAtIso: "2026-12-15T12:00:00.000Z", now }), // 5 days left
      "none",
    );
    assert.equal(
      classifyBankRenewalReminderStage({ expiresAtIso: "2026-12-14T12:00:00.000Z", now }), // 4 days left -> day_26
      "day_26",
    );
    assert.equal(
      classifyBankRenewalReminderStage({ expiresAtIso: "2026-12-11T12:00:00.000Z", now }), // 1 day left -> day_29
      "day_29",
    );
    assert.equal(
      classifyBankRenewalReminderStage({ expiresAtIso: "2026-12-10T12:00:00.000Z", now }), // 0 days left -> expired
      "expired",
    );
    assert.equal(
      classifyBankRenewalReminderStage({ expiresAtIso: "2026-12-08T12:00:00.000Z", now }), // -2 days -> expired
      "expired",
    );
  });

  it("lists due bank renewal reminders deduplicated across multi-product grants with LRX reference and DOP amount", async () => {
    const db = new InMemoryFirestore();
    const now = new Date("2026-12-10T12:00:00.000Z");

    db.seed("users", "learner_ultra_dr", {
      email: "carlos@example.do",
      whatsappNumber: "18095551234",
    });
    db.seed("users", "learner_lp_dr", {
      email: "sofia@example.do",
    });

    // Multi-product manual bank grant (Ultra grants both _LEARN and _COACH docs with same referenceCode)
    const ultraCommon = {
      customerId: "manual_learner_ultra_dr",
      userId: "learner_ultra_dr",
      tier: "ultra",
      planKey: "ultra",
      capabilities: ["curriculum_access", "coach_access"],
      monthlyAiTurns: 300,
      monthlyVoiceMinutes: 90,
      offlineModulesAllowed: 5,
      streamingAudioEnabled: true,
      effectiveAt: "2026-11-11T12:00:00.000Z",
      expiresAt: "2026-12-11T10:00:00.000Z", // < 1 day -> day_29
      source: "manual_bank_transfer",
      status: "active",
      referenceCode: "LRX-ULTRA-8821",
      currency: "DOP",
      amountPaid: 890,
      updatedAt: "2026-11-11T12:00:00.000Z",
    };
    db.seed("billing_entitlements", "manual_grant_1_LEARN", {
      ...ultraCommon,
      id: "manual_grant_1_LEARN",
      product: "LEARN",
    });
    db.seed("billing_entitlements", "manual_grant_1_COACH", {
      ...ultraCommon,
      id: "manual_grant_1_COACH",
      product: "COACH",
    });

    // Single-product Day 26 bank grant
    db.seed("billing_entitlements", "manual_grant_2_LEARN", {
      id: "manual_grant_2_LEARN",
      customerId: "manual_learner_lp_dr",
      userId: "learner_lp_dr",
      product: "LEARN",
      tier: "plus",
      planKey: "learn_plus",
      capabilities: ["curriculum_access"],
      monthlyAiTurns: 200,
      monthlyVoiceMinutes: 30,
      offlineModulesAllowed: 3,
      streamingAudioEnabled: false,
      effectiveAt: "2026-11-14T12:00:00.000Z",
      expiresAt: "2026-12-14T10:00:00.000Z", // ~3.9 days -> day_26
      source: "manual_bank_transfer",
      status: "active",
      referenceCode: "LRX-LP-4410",
      currency: "DOP",
      amountPaid: 430,
      updatedAt: "2026-11-14T12:00:00.000Z",
    });

    // Non-bank Paddle subscription expiring soon MUST NOT appear in bank renewal queue
    db.seed("billing_entitlements", "paddle_sub_999_LEARN", {
      id: "paddle_sub_999_LEARN",
      customerId: "ctm_999",
      userId: "learner_paddle",
      product: "LEARN",
      tier: "plus",
      planKey: "learn_plus",
      capabilities: ["curriculum_access"],
      monthlyAiTurns: 200,
      monthlyVoiceMinutes: 30,
      offlineModulesAllowed: 3,
      streamingAudioEnabled: false,
      effectiveAt: "2026-11-11T12:00:00.000Z",
      expiresAt: "2026-12-11T10:00:00.000Z",
      source: "paddle_subscription",
      status: "active",
      updatedAt: "2026-11-11T12:00:00.000Z",
    });

    const reminders = await listDueBankRenewalReminders({
      now,
      databaseOverride: db,
    });

    // Deduplicated to 2 (Ultra LEARN+COACH collapsed into 1; Paddle excluded)
    assert.equal(reminders.length, 2);
    // Ordered by urgency: day_29 first, then day_26
    assert.equal(reminders[0]!.stage, "day_29");
    assert.equal(reminders[0]!.userId, "learner_ultra_dr");
    assert.equal(reminders[0]!.referenceCode, "LRX-ULTRA-8821");
    assert.equal(reminders[0]!.amountDop, 890);
    assert.ok(reminders[0]!.whatsAppUrl.startsWith("https://wa.me/18095551234?text="));

    const decodedUrgent = decodeURIComponent(reminders[0]!.whatsAppUrl.split("?text=")[1]!);
    assert.ok(decodedUrgent.includes("LRX-ULTRA-8821"));
    assert.ok(decodedUrgent.includes("RD$890"));
    assert.ok(decodedUrgent.includes("carlos@example.do"));

    assert.equal(reminders[1]!.stage, "day_26");
    assert.equal(reminders[1]!.referenceCode, "LRX-LP-4410");
    assert.equal(reminders[1]!.amountDop, 430);
    const decodedDay26 = decodeURIComponent(reminders[1]!.whatsAppUrl.split("?text=")[1]!);
    assert.ok(decodedDay26.includes("LRX-LP-4410"));
    assert.ok(decodedDay26.includes("RD$430"));
  });
});
