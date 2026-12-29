import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  CAPABILITY_REGISTRY,
  type AIRoleplayCapability,
  type BusinessContract,
  type TeacherInterventionBrief,
} from "../../packages/types/src";
import { SubscriptionService } from "../../packages/backend/src/subscription.service";
import {
  QuotaEnforcementServerService,
  type QuotaFirestoreLike,
  type QuotaTransactionLike,
} from "../../packages/backend/src/core/quota-enforcement.server";
import { resolveCanonicalCommercialEntitlements } from "../../packages/backend/src/capability-enforcement.server";
import {
  estimateTtsCostUsd,
  selectSpeechProvider,
  synthesizeGoogleTtsRestWithCache,
} from "../../packages/backend/src/speech-gateway.server";
import {
  buildTtsCacheKey,
  buildZeroEgressMediaUrl,
} from "../../packages/backend/src/media-edge-cache.server";
import {
  DEFAULT_GEMINI_LIVE_MODEL,
  isGeminiLiveEnabled,
  resolveGeminiLiveModel,
} from "../../packages/backend/src/coach-platform.server";
import {
  DR_BANK_TRANSFER_PLANS,
  buildDrBankReferenceCode,
  buildWhatsAppReceiptUrl,
  getDrBankTransferConfig,
} from "../../packages/backend/src/billing/dr-bank-transfer";
import {
  createPendingDrBankInvoice,
  getServerDrBankTransferInstructions,
  registerBillingCardWaitlist,
  type BillingDbLike,
} from "../../packages/backend/src/billing/dr-bank-transfer.server";
import {
  grantManualEntitlement,
  listManualEntitlements,
  revokeManualEntitlement,
  type ManualGrantFirestoreLike,
  type ManualGrantQueryLike,
} from "../../packages/backend/src/billing/manual-entitlement-grant.server";
import {
  advanceHumanTeacherOverrideSession,
  buildHumanTeacherOverridePromptBlock,
  filterActiveHumanTeacherOverrides,
  isAuthoritativeTeacherRole,
} from "../../packages/backend/src/teacher-intervention.server";
import { buildLearnTutorSystemInstruction } from "../../packages/backend/src/learn-tutor.server";
import {
  ThinkingBubbleValidationError,
  applyThinkingBubbleActionPure,
  buildMindSuggestionCalibrationRecord,
  synthesizeThinkingBubblesFromEvidence,
} from "../../packages/backend/src/mind-thinking-bubbles.server";

interface MockDocRef {
  readonly collectionName: string;
  readonly id: string;
  get(): Promise<{ exists: boolean; id: string; data(): Record<string, unknown> | undefined }>;
  set(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<void>;
  collection(subCollection: string): {
    doc(subId: string): {
      get(): Promise<{ exists: boolean; id: string; data(): Record<string, unknown> | undefined }>;
    };
  };
}

/**
 * Deterministic in-memory transactional Firestore mock supporting:
 * - Atomic serialized transactions (mutex + deferred staged commits, zero TOCTOU overspend)
 * - Optional injected transaction persistence errors for fail-closed tests
 * - Collection doc get/set, chained where/limit queries, and subcollection lookups
 */
function createInMemoryFirestore(options?: {
  seed?: Record<string, Record<string, Record<string, unknown>>>;
  failTransactionsWith?: Error | null;
}): {
  db: QuotaFirestoreLike & ManualGrantFirestoreLike;
  store: Map<string, Map<string, Record<string, unknown>>>;
  stats: { transactionCount: number };
} {
  const store = new Map<string, Map<string, Record<string, unknown>>>();

  const ensureCollection = (name: string): Map<string, Record<string, unknown>> => {
    let col = store.get(name);
    if (!col) {
      col = new Map();
      store.set(name, col);
    }
    return col;
  };

  if (options?.seed) {
    for (const [colName, docs] of Object.entries(options.seed)) {
      const col = ensureCollection(colName);
      for (const [docId, value] of Object.entries(docs)) {
        col.set(docId, structuredClone(value));
      }
    }
  }

  let txLock: Promise<void> = Promise.resolve();
  const stats = { transactionCount: 0 };

  const makeDocRef = (collectionName: string, id: string): MockDocRef => ({
    collectionName,
    id,
    async get() {
      const existing = ensureCollection(collectionName).get(id);
      return {
        exists: existing !== undefined,
        id,
        data: () => (existing !== undefined ? structuredClone(existing) : undefined),
      };
    },
    async set(data: Record<string, unknown>, setOptions?: { merge?: boolean }) {
      const col = ensureCollection(collectionName);
      const prev = setOptions?.merge ? col.get(id) ?? {} : {};
      col.set(id, structuredClone({ ...prev, ...data }));
    },
    collection(subCollection: string) {
      const subName = `${collectionName}/${id}/${subCollection}`;
      return {
        doc(subId: string) {
          return {
            async get() {
              const existing = ensureCollection(subName).get(subId);
              return {
                exists: existing !== undefined,
                id: subId,
                data: () => (existing !== undefined ? structuredClone(existing) : undefined),
              };
            },
          };
        },
      };
    },
  });

  const makeQuery = (
    collectionName: string,
    filters: Array<{ field: string; op: string; value: unknown }> = [],
    maxCount?: number,
  ): ManualGrantQueryLike => ({
    where(field: string, op: string, value: unknown) {
      return makeQuery(collectionName, [...filters, { field, op, value }], maxCount);
    },
    limit(count: number) {
      return makeQuery(collectionName, filters, count);
    },
    async get() {
      const col = ensureCollection(collectionName);
      let matched = Array.from(col.entries()).filter(([, row]) =>
        filters.every((filter) => {
          if (filter.op === "==") return row[filter.field] === filter.value;
          return true;
        }),
      );
      if (typeof maxCount === "number") {
        matched = matched.slice(0, maxCount);
      }
      return {
        empty: matched.length === 0,
        docs: matched.map(([docId, row]) => ({
          id: docId,
          data: () => structuredClone(row),
        })),
      };
    },
  });

  const db = {
    collection(name: string) {
      const baseQuery = makeQuery(name);
      return {
        ...baseQuery,
        doc(id: string) {
          return makeDocRef(name, id);
        },
        where(field: string, op: string, value: unknown) {
          return makeQuery(name, [{ field, op, value }]);
        },
      };
    },
    async runTransaction<T>(fn: (tx: QuotaTransactionLike) => Promise<T>): Promise<T> {
      const previous = txLock;
      let release!: () => void;
      txLock = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      try {
        stats.transactionCount += 1;
        if (options?.failTransactionsWith) {
          throw options.failTransactionsWith;
        }
        const stagedWrites: Array<{
          ref: MockDocRef;
          data: Record<string, unknown>;
          merge: boolean;
        }> = [];

        const tx: QuotaTransactionLike = {
          async get(rawRef: unknown) {
            const ref = rawRef as MockDocRef;
            // Yield microtask to verify concurrency serialization under Promise.all
            await Promise.resolve();
            const existing = ensureCollection(ref.collectionName).get(ref.id);
            return {
              exists: existing !== undefined,
              data: () => (existing !== undefined ? structuredClone(existing) : undefined),
            };
          },
          set(rawRef: unknown, data: Record<string, unknown>, setOptions?: { merge?: boolean }) {
            stagedWrites.push({
              ref: rawRef as MockDocRef,
              data: structuredClone(data),
              merge: Boolean(setOptions?.merge),
            });
            return tx;
          },
        };

        const result = await fn(tx);
        for (const write of stagedWrites) {
          const col = ensureCollection(write.ref.collectionName);
          const prev = write.merge ? col.get(write.ref.id) ?? {} : {};
          col.set(write.ref.id, structuredClone({ ...prev, ...write.data }));
        }
        return result;
      } finally {
        release();
      }
    },
  } as unknown as QuotaFirestoreLike & ManualGrantFirestoreLike;

  return { db, store, stats };
}

function futureIso(days = 30): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(days = 5): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function makeOverride(overrides: Partial<TeacherInterventionBrief> = {}): TeacherInterventionBrief {
  return {
    id: overrides.id ?? "ovr_1",
    learnerId: overrides.learnerId ?? "learner_1",
    teacherId: overrides.teacherId ?? "teacher_1",
    organizationId: overrides.organizationId ?? "org_1",
    courseId: overrides.courseId ?? "english-a1",
    status: overrides.status ?? "responded",
    recentLessonId: overrides.recentLessonId ?? null,
    evidenceSummary: overrides.evidenceSummary ?? {
      recentEvidenceTypes: ["spoken_evidence"],
      recentActivityIds: [],
      latestEvidenceAt: "2026-12-08T00:00:00.000Z",
    },
    learningSignals: overrides.learningSignals ?? {
      recommendations: ["Practice /s/-clusters"],
      activeTargets: ["s_cluster_epenthesis"],
    },
    createdAt: overrides.createdAt ?? "2026-12-08T00:00:00.000Z",
    authority: overrides.authority ?? "human_teacher",
    overrideStatus: overrides.overrideStatus ?? "active",
    expiresAfterSessions: overrides.expiresAfterSessions ?? 3,
    sessionsElapsed: overrides.sessionsElapsed ?? 0,
    teacherInterventionNote:
      overrides.teacherInterventionNote ?? "Prioritize initial /s/-cluster onset clarity in workplace dialogues.",
    targetPhonemesOrPatterns: overrides.targetPhonemesOrPatterns ?? ["s_cluster_epenthesis"],
    ...overrides,
  };
}

describe("1. Atomic Fail-Closed Quota Enforcement (QuotaEnforcementServerService)", () => {
  it("immediately rejects invalid unitsToConsume (0, -5, NaN, Infinity) and blank actorId", async () => {
    const { db, stats } = createInMemoryFirestore();

    for (const badUnits of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const res = await QuotaEnforcementServerService.assertAndConsumeQuota({
        actorId: "learner_basic",
        usageType: "ai_turns",
        unitsToConsume: badUnits,
        databaseOverride: db,
      });
      assert.equal(res.allowed, false, `Expected units=${badUnits} to be rejected`);
      assert.equal(res.quotaExceeded, false);
    }

    const blankActor = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "   ",
      usageType: "ai_turns",
      unitsToConsume: 1,
      databaseOverride: db,
    });
    assert.equal(blankActor.allowed, false);
    assert.equal(stats.transactionCount, 0, "Invalid inputs must fail before hitting Firestore transactions");
  });

  it("serializes read + check + write inside runTransaction with zero TOCTOU overspend under concurrency", async () => {
    const { db, store, stats } = createInMemoryFirestore({
      seed: {
        users: {
          learner_concurrent: { role: "student", subscriptionTier: "basic" },
        },
      },
    });

    // Basic limit is 40 AI turns/mo; fire 50 concurrent 1-turn requests.
    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        QuotaEnforcementServerService.assertAndConsumeQuota({
          actorId: "learner_concurrent",
          product: "LEARN",
          usageType: "ai_turns",
          unitsToConsume: 1,
          databaseOverride: db,
        }),
      ),
    );

    const allowed = results.filter((r) => r.allowed);
    const denied = results.filter((r) => !r.allowed);

    assert.equal(allowed.length, 40, "Exactly 40 concurrent requests should be allowed on Basic");
    assert.equal(denied.length, 10, "Exactly 10 excess concurrent requests should be denied");
    assert.equal(denied.every((r) => r.quotaExceeded === true), true);
    assert.equal(stats.transactionCount, 50);

    const ledgers = store.get("usage-ledgers");
    assert.ok(ledgers && ledgers.size === 1);
    const [ledger] = Array.from(ledgers.values());
    assert.equal(ledger?.aiTurnsUsed, 40);
  });

  it("fails closed when runTransaction throws a persistence error", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          learner_err: { role: "student", subscriptionTier: "ultra" },
        },
      },
      failTransactionsWith: new Error("Simulated Firestore transaction outage"),
    });

    const res = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "learner_err",
      product: "LEARN",
      usageType: "ai_turns",
      unitsToConsume: 1,
      databaseOverride: db,
    });

    assert.equal(res.allowed, false);
    assert.equal(res.quotaExceeded, false);
    assert.match(res.message ?? "", /failed/i);
  });

  it("tracks & deduplicates offline_modules and blocks 2nd unique module on learn_plus", async () => {
    const { db, store } = createInMemoryFirestore({
      seed: {
        users: {
          learner_lp: { role: "student", subscriptionTier: "plus", planKey: "learn_plus", subscribedProduct: "LEARN" },
        },
        billing_entitlements: {
          ent_lp: {
            id: "ent_lp",
            userId: "learner_lp",
            product: "LEARN",
            tier: "plus",
            planKey: "learn_plus",
            status: "active",
            expiresAt: futureIso(30),
            updatedAt: new Date().toISOString(),
          },
        },
      },
    });

    // 1st unique module succeeds
    const first = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "learner_lp",
      product: "LEARN",
      usageType: "offline_modules",
      unitsToConsume: 1,
      moduleId: "A1.M1",
      databaseOverride: db,
    });
    assert.equal(first.allowed, true);
    assert.equal(first.currentUsage, 1);
    assert.equal(first.limit, 1);
    assert.equal(first.remaining, 0);

    // Repeating same moduleId deduplicates cleanly without consuming another slot
    const duplicate = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "learner_lp",
      product: "LEARN",
      usageType: "offline_modules",
      unitsToConsume: 1,
      moduleId: "A1.M1",
      databaseOverride: db,
    });
    assert.equal(duplicate.allowed, true);
    assert.equal(duplicate.currentUsage, 1);

    // 2nd unique module is blocked on learn_plus
    const second = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "learner_lp",
      product: "LEARN",
      usageType: "offline_modules",
      unitsToConsume: 1,
      moduleId: "A1.M2",
      databaseOverride: db,
    });
    assert.equal(second.allowed, false);
    assert.equal(second.quotaExceeded, true);
    assert.equal(second.limit, 1);

    const [ledger] = Array.from(store.get("usage-ledgers")!.values());
    assert.equal(ledger?.offlineModulesUsed, 1);
    assert.deepEqual(ledger?.offlineModuleIds, ["A1.M1"]);
  });

  it("resolves canonical limits from billing_entitlements, ignoring stale users.subscriptionTier and downgrading expired/revoked docs to basic", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          // Stale ultra projection, but canonical entitlement is expired
          u_expired: { role: "student", subscriptionTier: "ultra", planKey: "ultra" },
          // Stale ultra projection, but canonical entitlement is revoked
          u_revoked: { role: "student", subscriptionTier: "ultra", planKey: "ultra" },
          // Stale basic projection, but canonical entitlement is active learn_plus
          u_active: { role: "student", subscriptionTier: "basic", planKey: "basic" },
        },
        billing_entitlements: {
          ent_exp: {
            id: "ent_exp",
            userId: "u_expired",
            product: "LEARN",
            tier: "ultra",
            planKey: "ultra",
            status: "active",
            expiresAt: pastIso(2),
            updatedAt: pastIso(32),
          },
          ent_rev: {
            id: "ent_rev",
            userId: "u_revoked",
            product: "LEARN",
            tier: "ultra",
            planKey: "ultra",
            status: "revoked",
            expiresAt: futureIso(20),
            updatedAt: new Date().toISOString(),
          },
          ent_act: {
            id: "ent_act",
            userId: "u_active",
            product: "LEARN",
            tier: "plus",
            planKey: "learn_plus",
            status: "active",
            expiresAt: futureIso(30),
            updatedAt: new Date().toISOString(),
          },
        },
      },
    });

    const expiredRes = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_expired",
      product: "LEARN",
      usageType: "ai_turns",
      unitsToConsume: 41,
      databaseOverride: db,
    });
    assert.equal(expiredRes.allowed, false);
    assert.equal(expiredRes.activeTier, "BASIC");
    assert.equal(expiredRes.planKey, "basic");
    assert.equal(expiredRes.limit, 40);

    const revokedRes = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_revoked",
      product: "LEARN",
      usageType: "voice_minutes",
      unitsToConsume: 26,
      databaseOverride: db,
    });
    assert.equal(revokedRes.allowed, false);
    assert.equal(revokedRes.activeTier, "BASIC");
    assert.equal(revokedRes.planKey, "basic");
    assert.equal(revokedRes.limit, 25);

    const activeRes = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_active",
      product: "LEARN",
      usageType: "ai_turns",
      unitsToConsume: 100,
      databaseOverride: db,
    });
    assert.equal(activeRes.allowed, true);
    assert.equal(activeRes.planKey, "learn_plus");
    assert.equal(activeRes.limit, 1000);
  });

  it("enforces asymmetric v2.0 quotas across Basic, Learn Plus, Coach Plus, School Student Upgrade, and Ultra (including 60m live voice cap counted against 360m total)", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const forceOfflineFailFast =
      !process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (forceOfflineFailFast) {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    }
    try {
      const { db, store } = createInMemoryFirestore({
      seed: {
        users: {
          u_basic: { role: "student" },
          u_learn_plus: { role: "student" },
          u_coach_plus: { role: "student" },
          u_school: { role: "student" },
          u_ultra: { role: "student" },
          u_ultra_voice_full: { role: "student" },
        },
        billing_entitlements: {
          e_lp: {
            id: "e_lp",
            userId: "u_learn_plus",
            product: "LEARN",
            tier: "plus",
            planKey: "learn_plus",
            status: "active",
            expiresAt: futureIso(30),
          },
          e_cp: {
            id: "e_cp",
            userId: "u_coach_plus",
            product: "COACH",
            tier: "plus",
            planKey: "coach_plus",
            status: "active",
            expiresAt: futureIso(30),
          },
          e_school: {
            id: "e_school",
            userId: "u_school",
            product: "LEARN",
            tier: "plus",
            planKey: "school_student_upgrade",
            source: "school_student_upgrade",
            status: "active",
            expiresAt: futureIso(30),
          },
          e_ultra: {
            id: "e_ultra",
            userId: "u_ultra",
            product: "COACH",
            tier: "ultra",
            planKey: "ultra",
            status: "active",
            expiresAt: futureIso(30),
          },
          e_ultra_full: {
            id: "e_ultra_full",
            userId: "u_ultra_voice_full",
            product: "COACH",
            tier: "ultra",
            planKey: "ultra",
            status: "active",
            expiresAt: futureIso(30),
          },
        },
      },
    });

    // Basic: 40 AI turns / 25 voice mins
    const basicAi = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_basic",
      product: "LEARN",
      usageType: "ai_turns",
      unitsToConsume: 40,
      databaseOverride: db,
    });
    assert.equal(basicAi.allowed, true);
    assert.equal(basicAi.limit, 40);
    const basicVoiceOver = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_basic",
      product: "LEARN",
      usageType: "voice_minutes",
      unitsToConsume: 26,
      databaseOverride: db,
    });
    assert.equal(basicVoiceOver.allowed, false);
    assert.equal(basicVoiceOver.limit, 25);

    // Learn Plus: 1,000 AI turns / 60 voice mins
    const lpAi = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_learn_plus",
      product: "LEARN",
      usageType: "ai_turns",
      unitsToConsume: 1000,
      databaseOverride: db,
    });
    assert.equal(lpAi.allowed, true);
    assert.equal(lpAi.limit, 1000);
    const lpVoice = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_learn_plus",
      product: "LEARN",
      usageType: "voice_minutes",
      unitsToConsume: 60,
      databaseOverride: db,
    });
    assert.equal(lpVoice.allowed, true);
    assert.equal(lpVoice.limit, 60);

    // Coach Plus: 300 AI turns / 180 voice mins (Chirp 3: HD)
    const cpAi = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_coach_plus",
      product: "COACH",
      usageType: "ai_turns",
      unitsToConsume: 300,
      databaseOverride: db,
    });
    assert.equal(cpAi.allowed, true);
    assert.equal(cpAi.limit, 300);
    const cpVoice = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_coach_plus",
      product: "COACH",
      usageType: "voice_minutes",
      unitsToConsume: 180,
      databaseOverride: db,
    });
    assert.equal(cpVoice.allowed, true);
    assert.equal(cpVoice.limit, 180);
    assert.equal(cpVoice.chirp3HdVoiceMinutes, 180);

    // School Student Upgrade: 1,000 AI turns / 150 voice mins, streaming_audio denied
    const schoolAi = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_school",
      product: "LEARN",
      usageType: "ai_turns",
      unitsToConsume: 1000,
      databaseOverride: db,
    });
    assert.equal(schoolAi.allowed, true);
    assert.equal(schoolAi.limit, 1000);
    const schoolVoice = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_school",
      product: "COACH",
      usageType: "voice_minutes",
      unitsToConsume: 150,
      databaseOverride: db,
    });
    assert.equal(schoolVoice.allowed, true);
    assert.equal(schoolVoice.limit, 150);
    const schoolLive = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_school",
      product: "COACH",
      usageType: "streaming_audio",
      unitsToConsume: 1,
      databaseOverride: db,
    });
    assert.equal(schoolLive.allowed, false);
    assert.equal(schoolLive.limit, 0);

    // Ultra: 2,500 AI turns / 360 total voice mins, streaming_audio capped at 60m AND counted against 360m total
    const ultraAi = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra",
      product: "COACH",
      usageType: "ai_turns",
      unitsToConsume: 2500,
      databaseOverride: db,
    });
    assert.equal(ultraAi.allowed, true);
    assert.equal(ultraAi.limit, 2500);

    const ultraLive40 = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra",
      product: "COACH",
      usageType: "streaming_audio",
      unitsToConsume: 40,
      databaseOverride: db,
    });
    assert.equal(ultraLive40.allowed, true);
    assert.equal(ultraLive40.limit, 60);
    assert.equal(ultraLive40.remaining, 20);

    // Exceeds 60m live cap (40 + 25 = 65 > 60)
    const ultraLiveOver = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra",
      product: "COACH",
      usageType: "streaming_audio",
      unitsToConsume: 25,
      databaseOverride: db,
    });
    assert.equal(ultraLiveOver.allowed, false);
    assert.equal(ultraLiveOver.quotaExceeded, true);
    assert.equal(ultraLiveOver.limit, 60);

    // Remaining 20 live mins succeed (60/60 live, 60/360 total voice)
    const ultraLive20 = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra",
      product: "COACH",
      usageType: "streaming_audio",
      unitsToConsume: 20,
      databaseOverride: db,
    });
    assert.equal(ultraLive20.allowed, true);
    assert.equal(ultraLive20.currentUsage, 60);
    assert.equal(ultraLive20.remaining, 0);

    // Because 60 live mins counted against total 360 voice mins, only 300 cascaded voice mins remain!
    const ultraVoice301 = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra",
      product: "COACH",
      usageType: "voice_minutes",
      unitsToConsume: 301,
      databaseOverride: db,
    });
    assert.equal(ultraVoice301.allowed, false);
    assert.equal(ultraVoice301.currentUsage, 60);
    assert.equal(ultraVoice301.limit, 360);

    const ultraVoice300 = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra",
      product: "COACH",
      usageType: "voice_minutes",
      unitsToConsume: 300,
      databaseOverride: db,
    });
    assert.equal(ultraVoice300.allowed, true);
    assert.equal(ultraVoice300.currentUsage, 360);
    assert.equal(ultraVoice300.remaining, 0);

    // Verify ledger persisted both liveVoiceMinutesUsed=60 and voiceMinutesUsed=360
    const ultraLedgerEntry = Array.from(store.get("usage-ledgers")!.entries()).find(([key]) =>
      key.startsWith("u_ultra_"),
    )?.[1];
    assert.equal(ultraLedgerEntry?.liveVoiceMinutesUsed, 60);
    assert.equal(ultraLedgerEntry?.voiceMinutesUsed, 360);

    // Also verify live voice is blocked when total 360 voice cap would be exceeded (e.g., 350 cascaded + 15 live > 360)
    await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra_voice_full",
      product: "COACH",
      usageType: "voice_minutes",
      unitsToConsume: 350,
      databaseOverride: db,
    });
    const blockedByTotalCap = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: "u_ultra_voice_full",
      product: "COACH",
      usageType: "streaming_audio",
      unitsToConsume: 15,
      databaseOverride: db,
    });
    assert.equal(blockedByTotalCap.allowed, false);
    assert.equal(blockedByTotalCap.quotaExceeded, true);
    assert.equal(blockedByTotalCap.limit, 360);
    } finally {
      if (forceOfflineFailFast) {
        if (prevNodeEnv === undefined) {
          delete (process.env as Record<string, string | undefined>).NODE_ENV;
        } else {
          (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
        }
      }
    }
  });
});

describe("2. Single-Product Plus Isolation & Teach Capabilities (SubscriptionService)", () => {
  it("isolates Learn Plus on COACH to Basic quotas and capabilities", () => {
    for (const input of [
      { tier: "plus" as const, subscribedProduct: "LEARN" as const, product: "COACH" as const },
      { planKey: "learn_plus" as const, product: "COACH" as const },
    ]) {
      const resolved = SubscriptionService.resolveEntitlements(input);
      assert.equal(resolved.planKey, "basic");
      assert.equal(resolved.monthlyAiTurns, 40);
      assert.equal(resolved.monthlyVoiceMinutes, 25);
      assert.equal(resolved.capabilities.includes("offline_learning"), false);
      assert.equal(resolved.capabilities.includes("premium_voice"), false);
      assert.deepEqual(resolved.capabilities, ["coach_access"]);
      assert.equal(resolved.allowCrossProductSync, false);
    }
  });

  it("isolates Coach Plus on LEARN to Basic quotas and locks non-trial Learn modules", () => {
    for (const input of [
      { tier: "plus" as const, subscribedProduct: "COACH" as const, product: "LEARN" as const },
      { planKey: "coach_plus" as const, product: "LEARN" as const },
    ]) {
      const resolved = SubscriptionService.resolveEntitlements(input);
      assert.equal(resolved.planKey, "basic");
      assert.equal(resolved.monthlyAiTurns, 40);
      assert.equal(resolved.monthlyVoiceMinutes, 25);
      assert.equal(resolved.capabilities.includes("offline_learning"), false);
      assert.equal(resolved.capabilities.includes("premium_voice"), false);
      assert.deepEqual(resolved.capabilities, ["curriculum_access"]);
    }

    assert.equal(
      SubscriptionService.isModuleUnlocked("plus", "B1.M2", undefined, {
        product: "LEARN",
        subscribedProduct: "COACH",
      }),
      false,
    );
    assert.equal(
      SubscriptionService.isModuleUnlocked("plus", "B1.M2", undefined, {
        product: "LEARN",
        planKey: "coach_plus",
      }),
      false,
    );
    // Trial A1 module remains accessible on Learn Basic fallback
    assert.equal(
      SubscriptionService.isModuleUnlocked("plus", "A1.M1", undefined, {
        product: "LEARN",
        subscribedProduct: "COACH",
      }),
      true,
    );
  });

  it("grants Basic on COACH only coach_access (never curriculum_access)", () => {
    const basicCoach = SubscriptionService.resolveEntitlements({
      tier: "basic",
      product: "COACH",
    });
    assert.deepEqual(basicCoach.capabilities, ["coach_access"]);
    assert.equal(basicCoach.capabilities.includes("curriculum_access"), false);
  });

  it("populates TEACH capabilities and quotas for teach_starter (25/0) and teach_pro (1,000/60)", () => {
    const starter = SubscriptionService.resolveEntitlements({
      planKey: "teach_starter",
      product: "TEACH",
    });
    assert.equal(starter.planKey, "teach_starter");
    assert.equal(starter.monthlyAiTurns, 25);
    assert.equal(starter.monthlyVoiceMinutes, 0);
    assert.deepEqual(starter.capabilities, ["teach_starter_access", "teach_simulator"]);

    const pro = SubscriptionService.resolveEntitlements({
      planKey: "teach_pro",
      product: "TEACH",
    });
    assert.equal(pro.planKey, "teach_pro");
    assert.equal(pro.monthlyAiTurns, 1000);
    assert.equal(pro.monthlyVoiceMinutes, 60);
    assert.deepEqual(pro.capabilities, ["teach_starter_access", "teach_pro_access", "teach_simulator"]);
  });

  it("enables allowCrossProductSync ONLY on ultra, guided_*, school_student_upgrade, and business_contract", () => {
    const allowedPlans = [
      "ultra",
      "guided_pod",
      "guided_1on1_tactical",
      "guided_1on1_intensive",
      "school_student_upgrade",
    ] as const;

    for (const planKey of allowedPlans) {
      const resolved = SubscriptionService.resolveEntitlements({ planKey, product: "LEARN" });
      assert.equal(resolved.allowCrossProductSync, true, `${planKey} must enable allowCrossProductSync`);
    }

    const businessContract: BusinessContract = {
      model: "organization_contract",
      targetMarket: "small_medium",
      productAccess: ["LEARN", "COACH"],
      usageModel: "pooled_with_optional_individual_limits",
      capabilities: ["cross_product_sync", "premium_voice"],
      support: "negotiated",
      customization: [],
      pricing: "contract_quote",
      usageAllowance: { monthlyAiTurns: 5000, monthlyVoiceMinutes: 1000 },
    };
    const businessResolved = SubscriptionService.resolveEntitlements({
      product: "LEARN",
      businessContract,
    });
    assert.equal(businessResolved.source, "business_contract");
    assert.equal(businessResolved.allowCrossProductSync, true);

    const disallowedCases = [
      { planKey: "basic" as const, product: "LEARN" as const },
      { planKey: "learn_plus" as const, product: "LEARN" as const },
      { planKey: "coach_plus" as const, product: "COACH" as const },
      { planKey: "teach_starter" as const, product: "TEACH" as const },
      { planKey: "teach_pro" as const, product: "TEACH" as const },
    ];
    for (const testCase of disallowedCases) {
      const resolved = SubscriptionService.resolveEntitlements(testCase);
      assert.equal(
        resolved.allowCrossProductSync,
        false,
        `${testCase.planKey} must never enable allowCrossProductSync`,
      );
    }
  });
});

describe("3. Speech Gateway v2.0 Lock (selectSpeechProvider & CAPABILITY_REGISTRY)", () => {
  it("contains zero elevenlabs speech providers and registers all v2.0 Coach & Teach capabilities", () => {
    for (const entry of CAPABILITY_REGISTRY) {
      assert.notEqual(
        String(entry.speechProvider).toLowerCase(),
        "elevenlabs",
        `Capability ${entry.id} must not use retired elevenlabs provider`,
      );
      assert.equal(
        /elevenlabs/i.test(JSON.stringify(entry)),
        false,
        `Capability ${entry.id} must not reference elevenlabs anywhere`,
      );
    }

    for (const requiredId of [
      "coach_pronunciation_audio",
      "coach_cascaded_voice_reply",
      "educator.teach_grant",
      "teach.classroom_simulator",
    ]) {
      const found = CAPABILITY_REGISTRY.find((entry) => entry.id === requiredId);
      assert.ok(found, `Expected capability ${requiredId} in CAPABILITY_REGISTRY`);
      assert.equal(found.enabled, true, `Capability ${requiredId} must be enabled`);
    }

    const liveStreaming = CAPABILITY_REGISTRY.find((entry) => entry.id === "coach.live_streaming");
    assert.ok(liveStreaming, "coach.live_streaming must be registered");
    assert.equal(
      liveStreaming.planEntitlementSource.includes("plus"),
      false,
      "coach.live_streaming must NOT include 'plus' in planEntitlementSource",
    );
    assert.equal(liveStreaming.quota.metric, "voice_minutes");
    assert.equal(liveStreaming.quota.amount, 60);
  });

  it("routes selectSpeechProvider across Chirp 3: HD mins 1-180, Ultra Neural2 step-down at 180+, and Neural2 for other plans & multi-speaker SSML", () => {
    // Coach Plus mins 1-180 -> google_chirp3_hd
    assert.equal(
      selectSpeechProvider({ chirp3HdVoiceMinutes: 180, voiceMinutesUsedBefore: 0, isMultiSpeakerSsml: false }),
      "google_chirp3_hd",
    );
    assert.equal(
      selectSpeechProvider({ chirp3HdVoiceMinutes: 180, voiceMinutesUsedBefore: 179.5, isMultiSpeakerSsml: false }),
      "google_chirp3_hd",
    );

    // Ultra mins 1-180 -> google_chirp3_hd, mins 180+ -> google_neural2 step-down
    assert.equal(
      selectSpeechProvider({ chirp3HdVoiceMinutes: 180, voiceMinutesUsedBefore: 90, isMultiSpeakerSsml: false }),
      "google_chirp3_hd",
    );
    assert.equal(
      selectSpeechProvider({ chirp3HdVoiceMinutes: 180, voiceMinutesUsedBefore: 180, isMultiSpeakerSsml: false }),
      "google_neural2",
    );
    assert.equal(
      selectSpeechProvider({ chirp3HdVoiceMinutes: 180, voiceMinutesUsedBefore: 310, isMultiSpeakerSsml: false }),
      "google_neural2",
    );

    // Basic, Learn Plus, School Student Upgrade, Teach Pro (chirp3HdVoiceMinutes = 0) -> google_neural2
    for (const planKey of ["basic", "learn_plus", "school_student_upgrade", "teach_pro"] as const) {
      const product = planKey === "teach_pro" ? "TEACH" : "LEARN";
      const ent = SubscriptionService.resolveEntitlements({ planKey, product });
      assert.equal(
        selectSpeechProvider({
          chirp3HdVoiceMinutes: ent.chirp3HdVoiceMinutes ?? 0,
          voiceMinutesUsedBefore: 0,
          isMultiSpeakerSsml: false,
        }),
        "google_neural2",
        `${planKey} must resolve google_neural2`,
      );
    }

    // Multi-speaker SSML always resolves google_neural2 even with Chirp 3: HD allowance remaining
    assert.equal(
      selectSpeechProvider({ chirp3HdVoiceMinutes: 180, voiceMinutesUsedBefore: 5, isMultiSpeakerSsml: true }),
      "google_neural2",
    );
  });
});

describe("4. DR Bank Transfer & Manual Entitlement Grants", () => {
  it("builds deterministic sanitized LRX- reference codes", () => {
    const refA = buildDrBankReferenceCode("usr-9a8b7c-xyz!", "stu_300");
    const refB = buildDrBankReferenceCode("usr-9a8b7c-xyz!", "stu_300");
    assert.equal(refA, refB);
    assert.equal(refA.startsWith("LRX-"), true);
    assert.equal(refA, "LRX-USR9A8-STU300");

    // Short UID pads deterministically to 6 characters
    assert.equal(buildDrBankReferenceCode("ab!", "LRN430"), "LRX-AB0000-LRN430");
  });

  it("parses DR bank account & WhatsApp env config and falls back safely when unconfigured or malformed", () => {
    const defaults = getDrBankTransferConfig({});
    assert.equal(defaults.accountsConfigured, false);
    assert.equal(defaults.whatsappConfigured, false);
    assert.ok(defaults.accounts.length >= 3);
    assert.equal(defaults.accounts.every((a) => a.isPlaceholder === true), true);

    const malformed = getDrBankTransferConfig({
      NEXT_PUBLIC_LUREXA_DR_BANK_ACCOUNTS_JSON: "{not-valid-json",
      NEXT_PUBLIC_LUREXA_WHATSAPP_NUMBER: "123",
    });
    assert.equal(malformed.accountsConfigured, false);
    assert.equal(malformed.whatsappConfigured, false);

    const configured = getDrBankTransferConfig({
      NEXT_PUBLIC_LUREXA_WHATSAPP_NUMBER: "+1 (809) 555-8822",
      NEXT_PUBLIC_LUREXA_DR_BANK_ACCOUNTS_JSON: JSON.stringify([
        {
          bankName: "Banreservas",
          accountType: "Cuenta Corriente",
          accountNumber: "9601234567",
          accountHolder: "Lurexa SRL",
          rncOrId: "132-00001-1",
          currency: "DOP",
        },
      ]),
    });
    assert.equal(configured.accountsConfigured, true);
    assert.equal(configured.whatsappConfigured, true);
    assert.equal(configured.whatsappNumber, "18095558822");
    assert.equal(configured.accounts.length, 1);
    assert.equal(configured.accounts[0]?.bankName, "Banreservas");
    assert.equal(configured.accounts[0]?.isPlaceholder, false);
  });

  it("builds valid wa.me receipt URLs and includes school_student_upgrade at RD$300", () => {
    const plan = DR_BANK_TRANSFER_PLANS.school_student_upgrade;
    assert.ok(plan);
    assert.equal(plan.amountDop, 300);
    assert.equal(plan.planKey, "school_student_upgrade");
    assert.equal(plan.durationDays, 30);

    const url = buildWhatsAppReceiptUrl({
      referenceCode: "LRX-STU123-STU300",
      planName: plan.nameEs,
      amountDop: plan.amountDop,
      bankName: "Banreservas",
      userEmail: "estudiante@escuela.do",
      whatsappNumber: "+1-809-555-1234",
    });
    assert.equal(url.startsWith("https://wa.me/18095551234?text="), true);
    const parsed = new URL(url);
    const decodedText = parsed.searchParams.get("text") ?? "";
    assert.equal(decodedText.includes("LRX-STU123-STU300"), true);
    assert.equal(decodedText.includes("RD$300"), true);
    assert.equal(decodedText.includes("Banreservas"), true);
  });

  it("grants, lists, and revokes manual entitlements atomically with audit logs and canonical downgrade", async () => {
    const { db, store } = createInMemoryFirestore();
    const fixedNow = new Date("2026-12-08T10:00:00.000Z");

    const granted = await grantManualEntitlement({
      userId: "student_dr_1",
      planKey: "school_student_upgrade",
      source: "manual_bank_transfer",
      durationDays: 30,
      referenceCode: "LRX-STU123-STU300",
      amountPaid: 300,
      currency: "DOP",
      adminActorId: "superadmin_1",
      now: fixedNow,
      databaseOverride: db,
    });

    assert.equal(granted.entitlements.length, 2, "school_student_upgrade grants LEARN and COACH snapshots");
    assert.equal(store.get("billing_manual_grants_audit")?.has(granted.auditId), true);

    const listed = await listManualEntitlements({ userId: "student_dr_1", databaseOverride: db });
    assert.equal(listed.length, 2);

    const activeCanonical = await resolveCanonicalCommercialEntitlements({
      learnerId: "student_dr_1",
      product: "LEARN",
      now: new Date("2026-12-10T10:00:00.000Z"),
      databaseOverride: db,
    });
    assert.equal(activeCanonical.planKey, "school_student_upgrade");
    assert.equal(activeCanonical.monthlyAiTurns, 1000);
    assert.equal(activeCanonical.monthlyVoiceMinutes, 150);

    // Rejects individual manual grant for organization "business" planKey and invalid path separators
    await assert.rejects(
      () =>
        grantManualEntitlement({
          userId: "student_dr_1",
          planKey: "business",
          source: "manual_bank_transfer",
          durationDays: 30,
          adminActorId: "superadmin_1",
          now: fixedNow,
          databaseOverride: db,
        }),
      /institutional billing/i,
    );
    await assert.rejects(
      () =>
        grantManualEntitlement({
          userId: "../escape",
          planKey: "ultra",
          source: "manual_bank_transfer",
          durationDays: 30,
          adminActorId: "superadmin_1",
          now: fixedNow,
          databaseOverride: db,
        }),
      /Invalid userId/i,
    );

    // Revoking a single product doc from a multi-product grant atomically revokes sibling product docs too
    const revoked = await revokeManualEntitlement({
      entitlementId: granted.entitlementIds[0]!,
      adminActorId: "superadmin_1",
      reason: "Duplicate receipt reversal",
      now: new Date("2026-12-11T10:00:00.000Z"),
      databaseOverride: db,
    });
    assert.equal(revoked.userId, "student_dr_1");
    assert.equal(store.get("billing_manual_grants_audit")?.has(revoked.auditId), true);

    for (const product of ["LEARN", "COACH"] as const) {
      const afterRevoke = await resolveCanonicalCommercialEntitlements({
        learnerId: "student_dr_1",
        product,
        now: new Date("2026-12-12T10:00:00.000Z"),
        databaseOverride: db,
      });
      assert.equal(afterRevoke.planKey, "basic", `Sibling ${product} doc must also be revoked`);
      assert.equal(afterRevoke.monthlyAiTurns, 40);
    }
  });

  it("denies cross-tenant businessContract elevation when enforceOrgMembership is false and learner is not a member", async () => {
    const { db } = createInMemoryFirestore({
      users: {
        free_outsider: { subscriptionTier: "basic" },
      },
      organizations: {
        org_paid_school: {
          businessContract: {
            model: "organization_contract",
            targetMarket: "small_medium",
            productAccess: ["LEARN", "COACH"],
            usageModel: "pooled_with_optional_individual_limits",
            capabilities: ["cross_product_sync", "live_streaming"],
            support: "negotiated",
            customization: [],
            pricing: "contract_quote",
            usageAllowance: { monthlyAiTurns: 9000, monthlyVoiceMinutes: 2000 },
          },
        },
      },
    });

    const resolved = await resolveCanonicalCommercialEntitlements({
      learnerId: "free_outsider",
      product: "LEARN",
      organizationId: "org_paid_school",
      enforceOrgMembership: false,
      databaseOverride: db,
    });
    assert.equal(resolved.hasBusinessAccess, false);
    assert.equal(resolved.planKey, "basic");
    assert.equal(resolved.monthlyAiTurns, 40);
  });

  it("locks planKey and billing/quota/mind server-owned collections in firestore.rules", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    assert.equal(rules.includes('"planKey"'), true, "firestore.rules must lock planKey in privilegedUserFields");
    assert.equal(rules.includes('"paddleCustomerId"'), true);
    assert.equal(rules.includes('"paddleSubscriptionId"'), true);
    assert.equal(rules.includes('"humanCredits"'), true);
    assert.match(rules, /match \/mind-suggestions\/\{[^}]+\}\s*\{\s*allow read, write: if false;/);
    assert.match(rules, /match \/usage-ledgers\/\{[^}]+\}\s*\{\s*allow read, write: if false;/);
  });
});

describe("5. Human-Overrides-AI & Teacher-Only AI Thinking Bubbles", () => {
  it("filters active human teacher overrides and excludes resolved, expired, or non-human entries", () => {
    const active = makeOverride({ id: "active_1", sessionsElapsed: 1, expiresAfterSessions: 3 });
    const resolved = makeOverride({ id: "resolved_1", overrideStatus: "resolved", sessionsElapsed: 1 });
    const expired = makeOverride({ id: "expired_1", overrideStatus: "active", sessionsElapsed: 3, expiresAfterSessions: 3 });
    const aiOnly = makeOverride({ id: "ai_1", authority: "ai_suggested" as TeacherInterventionBrief["authority"] });

    const filtered = filterActiveHumanTeacherOverrides([resolved, expired, aiOnly, active]);
    assert.deepEqual(
      filtered.map((item) => item.id),
      ["active_1"],
    );
  });

  it("advances override sessions and auto-resolves on session 3", () => {
    const initial = makeOverride({ sessionsElapsed: 0, expiresAfterSessions: 3, overrideStatus: "active" });

    const after1 = advanceHumanTeacherOverrideSession(initial, "2026-12-08T01:00:00.000Z");
    assert.equal(after1.sessionsElapsed, 1);
    assert.equal(after1.overrideStatus, "active");
    assert.equal(after1.resolvedAt, undefined);

    const after2 = advanceHumanTeacherOverrideSession(after1, "2026-12-08T02:00:00.000Z");
    assert.equal(after2.sessionsElapsed, 2);
    assert.equal(after2.overrideStatus, "active");

    const after3 = advanceHumanTeacherOverrideSession(after2, "2026-12-08T03:00:00.000Z");
    assert.equal(after3.sessionsElapsed, 3);
    assert.equal(after3.overrideStatus, "resolved");
    assert.equal(after3.resolvedAt, "2026-12-08T03:00:00.000Z");
  });

  it("prepends AUTHORITATIVE HUMAN TEACHER OVERRIDE at index 0 of buildLearnTutorSystemInstruction", () => {
    const activeOverride = makeOverride({
      teacherInterventionNote: "Hold gentle /s/-cluster focus on 'speak' and 'schedule'.",
    });

    const overrideBlock = buildHumanTeacherOverridePromptBlock([activeOverride]);
    assert.equal(overrideBlock.startsWith("### AUTHORITATIVE HUMAN TEACHER OVERRIDE"), true);

    const capability: AIRoleplayCapability = {
      id: "cap_roleplay_1",
      kind: "ai_roleplay",
      title: "Workplace Scheduling Call",
      cefr: "B1",
      language: "en",
      instructions: "Confirm a client appointment clearly.",
      competencyIds: ["en.speaking.b1.workplace"],
      correctionPolicy: "natural_recast",
      scenario: {
        role: "Operations Coordinator",
        situation: "Confirming a Tuesday meeting schedule.",
        learnerGoal: "Confirm date, time, and next step.",
        openingLine: "Hi! Ready to confirm our Tuesday schedule?",
        minimumTurns: 2,
        maximumTurns: 5,
      },
    };

    const withOverride = buildLearnTutorSystemInstruction({
      capability,
      contextSummary: "CEFR: B1",
      turnIndex: 1,
      activeTeacherOverrides: [activeOverride],
    });
    assert.equal(withOverride.indexOf("### AUTHORITATIVE HUMAN TEACHER OVERRIDE"), 0);
    assert.equal(withOverride.includes("Hold gentle /s/-cluster focus"), true);

    const withoutOverride = buildLearnTutorSystemInstruction({
      capability,
      contextSummary: "CEFR: B1",
      turnIndex: 1,
      activeTeacherOverrides: [],
    });
    assert.equal(withoutOverride.includes("AUTHORITATIVE HUMAN TEACHER OVERRIDE"), false);
  });

  it("synthesizes teacher_only Thinking Bubbles and validates accept/edit/dismiss transitions & calibration records", () => {
    const bubbles = synthesizeThinkingBubblesFromEvidence({
      learnerId: "learner_do_1",
      organizationId: "org_school_1",
      courseId: "english-a2",
      now: "2026-12-08T12:00:00.000Z",
      spokenEvidence: [
        {
          id: "sp_1",
          activityId: "act_1",
          durationMs: 14_000,
          observedAt: "2026-12-08T11:30:00.000Z",
          detectedPatterns: ["s_cluster_epenthesis"],
        },
      ],
      learnerProfile: {
        cefrLevel: "A2",
        identifiedDominicanTransfers: ["s_cluster_epenthesis"],
        weakSkills: [{ skill: "speaking", score: 54 }],
      },
    });

    assert.ok(bubbles.length >= 2 && bubbles.length <= 3);
    for (const bubble of bubbles) {
      assert.equal(bubble.visibility, "teacher_only");
      assert.equal(bubble.status, "pending");
    }

    const target = bubbles[0]!;

    // accept
    const accepted = applyThinkingBubbleActionPure({
      suggestion: target,
      teacherActorId: "teacher_1",
      action: "accept",
      now: "2026-12-08T12:05:00.000Z",
    });
    assert.equal(accepted.updatedSuggestion.status, "accepted");
    assert.equal(accepted.updatedSuggestion.visibility, "teacher_only");
    assert.equal(accepted.shouldPinOverride, true);
    assert.equal(accepted.pinnedNote, target.suggestedTeacherNote);
    assert.equal(accepted.calibration.action, "accept");
    assert.equal(accepted.calibration.wasEdited, false);

    // edit with empty note throws ThinkingBubbleValidationError
    assert.throws(
      () =>
        applyThinkingBubbleActionPure({
          suggestion: target,
          teacherActorId: "teacher_1",
          action: "edit",
          editedNote: "   ",
        }),
      ThinkingBubbleValidationError,
    );

    // edit with valid note
    const edited = applyThinkingBubbleActionPure({
      suggestion: target,
      teacherActorId: "teacher_1",
      action: "edit",
      editedNote: "Focus on 'start' and 'speak' in customer greeting roleplay.",
      now: "2026-12-08T12:06:00.000Z",
    });
    assert.equal(edited.updatedSuggestion.status, "edited_and_pinned");
    assert.equal(edited.shouldPinOverride, true);
    assert.equal(edited.pinnedNote, "Focus on 'start' and 'speak' in customer greeting roleplay.");
    assert.equal(edited.calibration.action, "edit");
    assert.equal(edited.calibration.wasEdited, true);

    // dismiss
    const dismissed = applyThinkingBubbleActionPure({
      suggestion: target,
      teacherActorId: "teacher_1",
      action: "dismiss",
      now: "2026-12-08T12:07:00.000Z",
    });
    assert.equal(dismissed.updatedSuggestion.status, "dismissed");
    assert.equal(dismissed.shouldPinOverride, false);
    assert.equal(dismissed.pinnedNote, null);
    assert.equal(dismissed.calibration.action, "dismiss");
    assert.equal(dismissed.calibration.wasEdited, false);

    // Explicit deterministic calibration record helper
    const cal = buildMindSuggestionCalibrationRecord({
      suggestion: target,
      teacherActorId: "teacher_1",
      action: "edit",
      id: "mcal_fixed_1",
      now: "2026-12-08T12:08:00.000Z",
    });
    assert.equal(cal.id, "mcal_fixed_1");
    assert.equal(cal.suggestionId, target.id);
    assert.equal(cal.wasEdited, true);
  });

  it("enforces authoritative teacher roles (rejecting students and accepting teacher/educator/admin/superadmin)", () => {
    assert.equal(isAuthoritativeTeacherRole("student"), false);
    assert.equal(isAuthoritativeTeacherRole("learner"), false);
    assert.equal(isAuthoritativeTeacherRole(""), false);
    assert.equal(isAuthoritativeTeacherRole(null), false);
    assert.equal(isAuthoritativeTeacherRole(undefined), false);

    for (const allowedRole of ["teacher", "educator", "admin", "superadmin", "super_admin", "owner", "TEACHER"]) {
      assert.equal(isAuthoritativeTeacherRole(allowedRole), true, `Expected role '${allowedRole}' to be accepted`);
    }
  });
});

describe("Step 1A — Server DR Bank Invoices, Card Waitlist, Edge REST+R2 TTS & Gemini Live Soft-Gate", () => {
  it("prefers server-only LUREXA_* bank env vars and strips placeholder account numbers in getServerDrBankTransferInstructions", () => {
    const unconfigured = getServerDrBankTransferInstructions({});
    assert.equal(unconfigured.accountsConfigured, false);
    assert.deepEqual(unconfigured.accounts, []);
    assert.equal(/PENDIENTE-CONFIGURAR/i.test(JSON.stringify(unconfigured)), false);

    const placeholderOnly = getServerDrBankTransferInstructions({
      LUREXA_DR_BANK_ACCOUNTS_JSON: JSON.stringify([
        {
          bankName: "Banreservas",
          accountType: "Cuenta Corriente",
          accountNumber: "PENDIENTE-CONFIGURAR-123",
          accountHolder: "Lurexa SRL",
          currency: "DOP",
        },
      ]),
    });
    assert.equal(placeholderOnly.accountsConfigured, false);
    assert.deepEqual(placeholderOnly.accounts, []);

    const serverWins = getServerDrBankTransferInstructions({
      LUREXA_WHATSAPP_NUMBER: "+1 (809) 555-9999",
      NEXT_PUBLIC_LUREXA_WHATSAPP_NUMBER: "+1 (809) 555-0000",
      LUREXA_DR_BANK_ACCOUNTS_JSON: JSON.stringify([
        {
          bankName: "Banco Popular",
          accountType: "Cuenta Ahorros",
          accountNumber: "7788990011",
          accountHolder: "Lurexa SRL",
          currency: "DOP",
        },
      ]),
      NEXT_PUBLIC_LUREXA_DR_BANK_ACCOUNTS_JSON: JSON.stringify([
        {
          bankName: "Legacy Bank",
          accountType: "Cuenta Corriente",
          accountNumber: "1111111111",
          accountHolder: "Old",
          currency: "DOP",
        },
      ]),
    });
    assert.equal(serverWins.whatsappConfigured, true);
    assert.equal(serverWins.whatsappNumber, "18095559999");
    assert.equal(serverWins.accountsConfigured, true);
    assert.equal(serverWins.accounts.length, 1);
    assert.equal(serverWins.accounts[0]?.bankName, "Banco Popular");
    assert.equal(/PENDIENTE-CONFIGURAR/i.test(JSON.stringify(serverWins)), false);
  });

  it("includes Guided DR bank transfer plans with authoritative DOP pricing", () => {
    assert.equal(DR_BANK_TRANSFER_PLANS.guided_pod_monthly.amountDop, 2400);
    assert.equal(DR_BANK_TRANSFER_PLANS.guided_1on1_tactical_monthly.amountDop, 4200);
    assert.equal(DR_BANK_TRANSFER_PLANS.guided_1on1_intensive_monthly.amountDop, 7800);
  });

  it("creates idempotent pending_verification invoices and marks them paid upon manual entitlement grant", async () => {
    const { db, store } = createInMemoryFirestore();
    const billingDb = db as unknown as BillingDbLike;
    const fixedNow = new Date("2026-12-20T12:00:00.000Z");

    const first = await createPendingDrBankInvoice({
      userId: "dr_learner_1",
      userEmail: "learner@lurexa.example",
      planId: "teach_pro_monthly",
      amountDopOverride: 415,
      env: {},
      now: fixedNow,
      databaseOverride: billingDb,
    });
    assert.equal(first.invoice.status, "pending_verification");
    assert.equal(first.invoice.amountDop, 415);
    assert.equal(first.bankConfig.accountsConfigured, false);
    assert.equal(/PENDIENTE-CONFIGURAR/i.test(JSON.stringify(first)), false);

    const second = await createPendingDrBankInvoice({
      userId: "dr_learner_1",
      userEmail: "learner@lurexa.example",
      planId: "teach_pro_monthly",
      amountDopOverride: 415,
      env: {},
      now: new Date("2026-12-21T12:00:00.000Z"),
      databaseOverride: billingDb,
    });
    assert.equal(second.invoice.id, first.invoice.id);
    assert.equal(store.get("billing_invoices")?.size, 1);

    await grantManualEntitlement({
      userId: "dr_learner_1",
      planKey: "teach_pro",
      source: "manual_bank_transfer",
      durationDays: 30,
      referenceCode: first.referenceCode,
      amountPaid: 415,
      currency: "DOP",
      adminActorId: "superadmin_1",
      now: new Date("2026-12-21T13:00:00.000Z"),
      databaseOverride: db,
    });

    const updatedInvoice = store.get("billing_invoices")?.get(first.invoice.id);
    assert.equal(updatedInvoice?.status, "paid");
    assert.equal(typeof updatedInvoice?.paidAt, "string");
  });

  it("deduplicates card checkout waitlist signups case-insensitively", async () => {
    const { db, store } = createInMemoryFirestore();
    const billingDb = db as unknown as BillingDbLike;

    const first = await registerBillingCardWaitlist({
      email: "Learner@Example.COM",
      planKey: "ultra",
      market: "us",
      billingCycle: "monthly",
      product: "LEARN",
      sourceSurface: "learn-billing",
      databaseOverride: billingDb,
    });
    assert.equal(first.alreadyRegistered, false);
    assert.equal(first.email, "learner@example.com");

    const duplicate = await registerBillingCardWaitlist({
      email: "learner@example.com",
      planKey: "ULTRA",
      market: "us",
      billingCycle: "annual",
      product: "LEARN",
      sourceSurface: "learn-billing",
      databaseOverride: billingDb,
    });
    assert.equal(duplicate.alreadyRegistered, true);
    assert.equal(duplicate.waitlistId, first.waitlistId);
    assert.equal(store.get("billing_card_waitlist")?.size, 1);
  });

  it("builds media.lurexa.org URLs, deterministic TTS cache keys, and executes REST+R2 TTS with retry/no-retry semantics", async () => {
    assert.equal(
      buildZeroEgressMediaUrl("tts-cache/v1/test.mp3", undefined),
      "https://media.lurexa.org/tts-cache/v1/test.mp3",
    );

    const keyA = buildTtsCacheKey({
      provider: "google_neural2",
      voiceName: "en-US-Neural2-F",
      languageCode: "en-US",
      speakingRate: 1,
      textOrSsml: "Hello world",
    });
    const keyB = buildTtsCacheKey({
      provider: "google_neural2",
      voiceName: "en-US-Neural2-F",
      languageCode: "en-US",
      speakingRate: 1,
      textOrSsml: "Hello world",
    });
    assert.equal(keyA, keyB);
    assert.equal(keyA.startsWith("tts-cache/v1/google_neural2/en-us-neural2-f/"), true);
    assert.equal(estimateTtsCostUsd("google_neural2", 100, true), 0);
    assert.equal(estimateTtsCostUsd("google_neural2", 100, false) > 0, true);
    assert.equal(estimateTtsCostUsd("google_chirp3_hd", 100, false) > estimateTtsCostUsd("google_neural2", 100, false), true);

    // 1. Missing service account fails closed with exact message
    await assert.rejects(
      () =>
        synthesizeGoogleTtsRestWithCache({
          provider: "google_neural2",
          languageCode: "en-US",
          voiceName: "en-US-Neural2-F",
          synthesisInput: { text: "Hello" },
          speakingRate: 1,
          cachePolicy: "none",
          rawServiceAccountJson: "",
        }),
      /Google Cloud TTS provider is not configured for this runtime\./,
    );

    // 2. Cache HIT returns cached bytes with 0 fetch calls and $0 cost
    let hitFetchCalls = 0;
    const cachedMp3 = new Uint8Array([1, 2, 3, 4]);
    const hitResult = await synthesizeGoogleTtsRestWithCache({
      provider: "google_neural2",
      languageCode: "en-US",
      voiceName: "en-US-Neural2-F",
      synthesisInput: { text: "Hello world" },
      speakingRate: 1,
      cachePolicy: "shared_curriculum",
      getCached: async () => ({ bytes: cachedMp3, contentType: "audio/mpeg" }),
      fetchImpl: async () => {
        hitFetchCalls += 1;
        throw new Error("fetch should not be called on cache HIT");
      },
    });
    assert.equal(hitResult.cacheHit, true);
    assert.equal(hitResult.estimatedCostUsd, 0);
    assert.equal(hitFetchCalls, 0);
    assert.deepEqual(new Uint8Array(hitResult.bytes), cachedMp3);

    // Ephemeral RSA keypair for deterministic RS256 JWT signing tests
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const saJson = JSON.stringify({
      project_id: "lurexa-test-project",
      client_email: "tts@lurexa-test-project.iam.gserviceaccount.com",
      private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    });
    const synthesizedBytes = Buffer.from("fake-mp3-audio");

    // 3. Cache MISS exchanges JWT for OAuth token, calls REST TTS with x-goog-user-project, writes R2 cache
    let storedKey = "";
    let sawUserProjectHeader = "";
    const missResult = await synthesizeGoogleTtsRestWithCache({
      provider: "google_neural2",
      languageCode: "en-US",
      voiceName: "en-US-Neural2-F",
      synthesisInput: { text: "Cache miss phrase" },
      speakingRate: 1,
      cachePolicy: "shared_curriculum",
      rawServiceAccountJson: saJson,
      getCached: async () => null,
      putCached: async (key) => {
        storedKey = key;
        return true;
      },
      fetchImpl: async (url, init) => {
        const target = String(url);
        if (target.includes("oauth2.googleapis.com/token")) {
          return new Response(JSON.stringify({ access_token: "tok-test", expires_in: 3600 }), { status: 200 });
        }
        assert.equal(target, "https://texttospeech.googleapis.com/v1/text:synthesize");
        const headers = new Headers(init?.headers);
        sawUserProjectHeader = headers.get("x-goog-user-project") ?? "";
        return new Response(JSON.stringify({ audioContent: synthesizedBytes.toString("base64") }), { status: 200 });
      },
    });
    assert.equal(missResult.cacheHit, false);
    assert.equal(missResult.estimatedCostUsd > 0, true);
    assert.equal(sawUserProjectHeader, "lurexa-test-project");
    assert.equal(storedKey, missResult.cacheKey);
    assert.deepEqual(Buffer.from(missResult.bytes), synthesizedBytes);

    // 4. HTTP 503 retries once and succeeds
    let retryTtsCalls = 0;
    const retryResult = await synthesizeGoogleTtsRestWithCache({
      provider: "google_neural2",
      languageCode: "en-US",
      voiceName: "en-US-Neural2-F",
      synthesisInput: { text: "Retry phrase" },
      speakingRate: 1,
      cachePolicy: "none",
      rawServiceAccountJson: saJson,
      sleepImpl: async () => undefined,
      fetchImpl: async (url) => {
        if (String(url).includes("oauth2.googleapis.com/token")) {
          return new Response(JSON.stringify({ access_token: "tok-test", expires_in: 3600 }), { status: 200 });
        }
        retryTtsCalls += 1;
        if (retryTtsCalls === 1) {
          return new Response("upstream unavailable", { status: 503 });
        }
        return new Response(JSON.stringify({ audioContent: synthesizedBytes.toString("base64") }), { status: 200 });
      },
    });
    assert.equal(retryTtsCalls, 2);
    assert.deepEqual(Buffer.from(retryResult.bytes), synthesizedBytes);

    // 5. HTTP 403 does NOT retry and throws
    let forbiddenTtsCalls = 0;
    await assert.rejects(
      () =>
        synthesizeGoogleTtsRestWithCache({
          provider: "google_neural2",
          languageCode: "en-US",
          voiceName: "en-US-Neural2-F",
          synthesisInput: { text: "Forbidden phrase" },
          speakingRate: 1,
          cachePolicy: "none",
          rawServiceAccountJson: saJson,
          sleepImpl: async () => undefined,
          fetchImpl: async (url) => {
            if (String(url).includes("oauth2.googleapis.com/token")) {
              return new Response(JSON.stringify({ access_token: "tok-test", expires_in: 3600 }), { status: 200 });
            }
            forbiddenTtsCalls += 1;
            return new Response("forbidden", { status: 403 });
          },
        }),
      /Google Cloud TTS request failed \(403\)/,
    );
    assert.equal(forbiddenTtsCalls, 1);
  });

  it("soft-gates Gemini Live by default and checks capability & business authorization before soft-gate return", () => {
    assert.equal(isGeminiLiveEnabled({}), false);
    assert.equal(isGeminiLiveEnabled({ LUREXA_ENABLE_GEMINI_LIVE: "false" }), false);
    assert.equal(isGeminiLiveEnabled({ LUREXA_ENABLE_GEMINI_LIVE: "true" }), true);
    assert.equal(isGeminiLiveEnabled({ LUREXA_ENABLE_GEMINI_LIVE: "TRUE" }), true);

    assert.equal(resolveGeminiLiveModel({}), DEFAULT_GEMINI_LIVE_MODEL);
    assert.equal(
      resolveGeminiLiveModel({ LUREXA_GEMINI_LIVE_MODEL: "models/gemini-live-custom" }),
      "gemini-live-custom",
    );

    const coachSource = readFileSync(
      path.join(process.cwd(), "packages/backend/src/coach-platform.server.ts"),
      "utf8",
    );
    const fnStart = coachSource.indexOf("async createStreamingToken(");
    assert.ok(fnStart > 0, "createStreamingToken must exist");
    const fnBody = coachSource.slice(fnStart);
    const idxAuthCapability = fnBody.indexOf("authorizeCommercialCapability(");
    const idxBusinessCap = fnBody.indexOf('businessContract.capabilities.includes("live_streaming")');
    const idxSoftGate = fnBody.indexOf("if (!isGeminiLiveEnabled())");
    const idxQuotaConsume = fnBody.indexOf("assertAndConsumeQuota(");
    const idxAuthTokens = fnBody.indexOf("generativelanguage.googleapis.com/v1beta/auth_tokens");

    assert.ok(idxAuthCapability > 0 && idxAuthCapability < idxSoftGate);
    assert.ok(idxBusinessCap > 0 && idxBusinessCap < idxSoftGate);
    assert.ok(idxSoftGate > 0 && idxSoftGate < idxQuotaConsume);
    assert.ok(idxSoftGate < idxAuthTokens);
  });
});
