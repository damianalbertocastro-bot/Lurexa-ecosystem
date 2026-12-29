import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  BusinessContract,
  EducatorProfile,
  PhonemicPatternKey,
  SevenSkillKey,
  TeachCefrLevel,
  TeachEnrollment,
  TeachEvidenceSubmission,
} from "../../packages/types/src";
import {
  TEACH_MVP_COURSES,
  TEACH_MVP_CREDENTIALS,
} from "../../packages/backend/src/teach-catalog";
import { evaluateTeachCredential } from "../../packages/backend/src/teach-credential";
import {
  TEACH_PRO_ULTRA_DISCOUNT_PERCENT,
  TEACH_STARTER_PREVIEW_COURSE_ID,
  calculateTeachProPricing,
  evaluateTeachModuleAccess,
  resolveTeachCommercialAccess,
} from "../../packages/backend/src/teach-entitlements.server";
import {
  PADDLE_COMMERCIAL_PRICE_KEYS,
  assertPaddleEconomicsEligible,
} from "../../packages/backend/src/billing/paddle.adapter";
import type { CanonicalEntitlementDbLike } from "../../packages/backend/src/capability-enforcement.server";
import {
  BusinessUsageService,
  type BusinessUsageFirestoreLike,
  type BusinessUsageTransactionLike,
} from "../../packages/backend/src/business-usage.server";
import {
  COHORT_PHONEMIC_PATTERNS,
  CohortAnalyticsAuthorizationError,
  buildCohortPhonemicHeatmap,
  buildLearnerLiveSkillProfile,
  getAuthorizedCohortPhonemicHeatmap,
  getAuthorizedLearnerSkillProfile,
  normalizePhonemicPatternKey,
  type CohortAnalyticsFirestoreLike,
  type CohortLearnerProfileInput,
  type CohortSpokenEvidenceInput,
  type LearnerProgressRecordInput,
} from "../../packages/backend/src/cohort-phonemic-heatmap.server";

// ---------------------------------------------------------------------------
// Fast, deterministic in-memory Firestore mock (zero GCP metadata lookups)
// ---------------------------------------------------------------------------

interface MockDocSnapshot {
  exists: boolean;
  id: string;
  data(): Record<string, unknown> | undefined;
}

interface MockQuerySnapshot {
  empty: boolean;
  size: number;
  docs: Array<{ id: string; data(): Record<string, unknown> }>;
}

interface MockQueryLike {
  where(field: string, op: string, value: unknown): MockQueryLike;
  limit(count: number): MockQueryLike;
  get(): Promise<MockQuerySnapshot>;
}

interface MockCollectionLike extends MockQueryLike {
  doc(id: string): MockDocRef;
}

interface MockDocRef {
  readonly collectionName: string;
  readonly id: string;
  get(): Promise<MockDocSnapshot>;
  set(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<void>;
  collection(subCollection: string): MockCollectionLike;
}

type UnifiedFirestoreMock = CanonicalEntitlementDbLike &
  BusinessUsageFirestoreLike &
  CohortAnalyticsFirestoreLike;

function createInMemoryFirestore(options?: {
  seed?: Record<string, Record<string, Record<string, unknown>>>;
  failTransactionsWith?: Error | null;
}): {
  db: UnifiedFirestoreMock;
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

  const makeQuery = (
    collectionName: string,
    filters: Array<{ field: string; op: string; value: unknown }> = [],
    maxCount?: number,
  ): MockQueryLike => ({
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
        size: matched.length,
        docs: matched.map(([docId, row]) => ({
          id: docId,
          data: () => structuredClone(row),
        })),
      };
    },
  });

  const makeCollection = (collectionName: string): MockCollectionLike => {
    const baseQuery = makeQuery(collectionName);
    return {
      ...baseQuery,
      doc(id: string) {
        return makeDocRef(collectionName, id);
      },
      where(field: string, op: string, value: unknown) {
        return makeQuery(collectionName, [{ field, op, value }]);
      },
      limit(count: number) {
        return makeQuery(collectionName, [], count);
      },
    };
  };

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
      const prev = setOptions?.merge ? (col.get(id) ?? {}) : {};
      col.set(id, structuredClone({ ...prev, ...data }));
    },
    collection(subCollection: string) {
      return makeCollection(`${collectionName}/${id}/${subCollection}`);
    },
  });

  const db = {
    collection(name: string) {
      return makeCollection(name);
    },
    async runTransaction<T>(fn: (tx: BusinessUsageTransactionLike) => Promise<T>): Promise<T> {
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

        const tx: BusinessUsageTransactionLike = {
          async get(rawRef: unknown) {
            const ref = rawRef as MockDocRef;
            await Promise.resolve();
            const existing = ensureCollection(ref.collectionName).get(ref.id);
            return {
              exists: existing !== undefined,
              id: ref.id,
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
          const prev = write.merge ? (col.get(write.ref.id) ?? {}) : {};
          col.set(write.ref.id, structuredClone({ ...prev, ...write.data }));
        }
        return result;
      } finally {
        release();
      }
    },
  } as unknown as UnifiedFirestoreMock;

  return { db, store, stats };
}

function futureIso(days = 30): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function makeEducatorProfile(
  verifiedCefrLevel?: TeachCefrLevel,
  overrides: Partial<EducatorProfile> = {},
): EducatorProfile {
  return {
    userId: overrides.userId ?? "edu_candidate_1",
    displayName: overrides.displayName ?? "Ana Teacher",
    ...(verifiedCefrLevel ? { verifiedCefrLevel } : {}),
    interests: [],
    goals: [],
    competencies: [],
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeCompletedEnrollment(courseId: string, userId = "edu_candidate_1"): TeachEnrollment {
  return {
    id: `enroll_${courseId}`,
    userId,
    courseId,
    status: "completed",
    completedModuleIds: ["mod_1", "mod_2", "mod_3"],
    progressPercent: 100,
    enrolledAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-10T00:00:00.000Z",
    completedAt: "2026-09-10T00:00:00.000Z",
  };
}

function makeVerifiedEvidence(
  competencyId: string,
  userId = "edu_candidate_1",
): TeachEvidenceSubmission {
  return {
    id: `ev_${competencyId}`,
    userId,
    title: `Verified artifact for ${competencyId}`,
    description: "Portfolio evidence reviewed and verified by mentor.",
    type: "artifact",
    competencyIds: [competencyId],
    status: "verified",
    reviewerId: "mentor_1",
    createdAt: "2026-09-05T00:00:00.000Z",
    updatedAt: "2026-09-08T00:00:00.000Z",
    verifiedAt: "2026-09-08T00:00:00.000Z",
  };
}

function makeBusinessContract(
  overrides: Partial<BusinessContract> = {},
): BusinessContract {
  return {
    model: "organization_contract",
    targetMarket: "small_medium",
    productAccess: ["LEARN", "COACH", "TEACH"],
    learnerOrSeatAllowance: 25,
    usageModel: "pooled_with_optional_individual_limits",
    capabilities: [
      "analytics",
      "reporting",
      "role_management",
      "teacher_admin_management",
    ],
    support: "negotiated",
    customization: [],
    pricing: "contract_quote",
    usageAllowance: {
      monthlyAiTurns: 500,
      monthlyVoiceMinutes: 120,
      monthlyLiveVoiceMinutes: 60,
      learnerOrSeatAllowance: 25,
      perSeatMonthlyAiTurns: 100,
      perSeatMonthlyVoiceMinutes: 30,
      perSeatMonthlyLiveVoiceMinutes: 15,
    },
    ...overrides,
  };
}

// Prevent Firebase Admin fallback inside getEducatorBenefitEntitlements from attempting
// slow GCP metadata server discovery when running offline unit tests.
let prevNodeEnv: string | undefined;
let forcedOfflineFailFast = false;

before(() => {
  prevNodeEnv = process.env.NODE_ENV;
  if (!process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    forcedOfflineFailFast = true;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  }
});

after(() => {
  if (forcedOfflineFailFast) {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
  }
});

// ===========================================================================
// Suite 1 — Lurexa Teach B2+ Credential Floor
// ===========================================================================
describe("Suite 1 — Lurexa Teach B2+ Credential Floor", () => {
  const credentialById = new Map(TEACH_MVP_CREDENTIALS.map((cred) => [cred.id, cred]));

  it("allows t1-the-first-coherent-lesson for a B1 candidate with completed T1 course + verified lesson-planning evidence (Pre-Service / Assistant Track)", () => {
    const t1 = credentialById.get("t1-the-first-coherent-lesson");
    assert.ok(t1, "t1-the-first-coherent-lesson must exist in TEACH_MVP_CREDENTIALS");

    const b1Profile = makeEducatorProfile("B1");
    const enrollments = [makeCompletedEnrollment("t1-the-first-coherent-lesson")];
    const evidence = [makeVerifiedEvidence("lesson-planning")];

    const result = evaluateTeachCredential(t1, b1Profile, enrollments, evidence);
    assert.equal(result.eligible, true);
    assert.equal(
      result.requirements.every((r) => r.met),
      true,
    );

    // Missing verified evidence must still fail T1
    const withoutEvidence = evaluateTeachCredential(t1, b1Profile, enrollments, []);
    assert.equal(withoutEvidence.eligible, false);
  });

  it("scopes t2-pronunciation-clearer-instruction as a B1+ pedagogy micro-credential (fails A2/undefined, passes B1/B2/C1)", () => {
    const t2 = credentialById.get("t2-pronunciation-clearer-instruction");
    assert.ok(t2, "t2-pronunciation-clearer-instruction must exist in TEACH_MVP_CREDENTIALS");
    assert.equal(t2.credentialTrack, "pedagogy_micro_credential");
    assert.equal(t2.guidedRosterEligible, false);

    const enrollments = [makeCompletedEnrollment("pronunciation-clearer-instruction")];
    const evidence = [makeVerifiedEvidence("pronunciation-pedagogy")];

    assert.equal(evaluateTeachCredential(t2, makeEducatorProfile(undefined), enrollments, evidence).eligible, false);
    assert.equal(evaluateTeachCredential(t2, makeEducatorProfile("A2"), enrollments, evidence).eligible, false);
    assert.equal(evaluateTeachCredential(t2, makeEducatorProfile("B1"), enrollments, evidence).eligible, true);
    assert.equal(evaluateTeachCredential(t2, makeEducatorProfile("B2"), enrollments, evidence).eligible, true);
    assert.equal(evaluateTeachCredential(t2, makeEducatorProfile("C1"), enrollments, evidence).eligible, true);
  });

  it("enforces B2 minimum verified CEFR floor on all 6 English-teaching/specialist certifications (fails B1/undefined, passes B2/C1)", () => {
    const b2FloorCredentials: Array<{
      credentialId: string;
      courseId: string;
      competencyId: string;
    }> = [
      {
        credentialId: "t3-interactive-learning-delivery",
        courseId: "teaching-speaking-confidence",
        competencyId: "speaking-instruction",
      },
      {
        credentialId: "t4-cefr-adaptation-and-assessment",
        courseId: "assessment-supports-learning",
        competencyId: "assessment-for-learning",
      },
      {
        credentialId: "credential-specialized-industry-instructor",
        courseId: "teaching-specialized-industry-english",
        competencyId: "industry-pedagogy",
      },
      {
        credentialId: "credential-contrastive-phonology-specialist",
        courseId: "contrastive-phonology-multi-l1-pedagogy",
        competencyId: "contrastive-phonology",
      },
      {
        credentialId: "speaking-instruction-foundations",
        courseId: "teaching-speaking-confidence",
        competencyId: "speaking-instruction",
      },
      {
        credentialId: "ai-informed-teaching-essentials",
        courseId: "ai-literacy-language-teachers",
        competencyId: "ai-literacy",
      },
    ];

    for (const item of b2FloorCredentials) {
      const def = credentialById.get(item.credentialId);
      assert.ok(def, `Expected credential ${item.credentialId} in TEACH_MVP_CREDENTIALS`);
      assert.equal(def.credentialTrack, "english_teaching_certification");
      assert.equal(def.guidedRosterEligible, true);

      const enrollments = [makeCompletedEnrollment(item.courseId)];
      const evidence = [makeVerifiedEvidence(item.competencyId)];

      // Fails when verifiedCefrLevel is undefined
      const resUndefined = evaluateTeachCredential(
        def,
        makeEducatorProfile(undefined),
        enrollments,
        evidence,
      );
      assert.equal(
        resUndefined.eligible,
        false,
        `${item.credentialId} must FAIL when verifiedCefrLevel is undefined`,
      );
      assert.equal(
        resUndefined.requirements.find((r) => r.requirementId === "cefr")?.met,
        false,
      );

      // Fails when verifiedCefrLevel is B1
      const resB1 = evaluateTeachCredential(
        def,
        makeEducatorProfile("B1"),
        enrollments,
        evidence,
      );
      assert.equal(
        resB1.eligible,
        false,
        `${item.credentialId} must FAIL when verifiedCefrLevel is B1`,
      );
      assert.equal(
        resB1.requirements.find((r) => r.requirementId === "cefr")?.met,
        false,
      );

      // Passes when verifiedCefrLevel is B2
      const resB2 = evaluateTeachCredential(
        def,
        makeEducatorProfile("B2"),
        enrollments,
        evidence,
      );
      assert.equal(
        resB2.eligible,
        true,
        `${item.credentialId} must PASS when verifiedCefrLevel is B2`,
      );

      // Passes when verifiedCefrLevel is C1
      const resC1 = evaluateTeachCredential(
        def,
        makeEducatorProfile("C1"),
        enrollments,
        evidence,
      );
      assert.equal(
        resC1.eligible,
        true,
        `${item.credentialId} must PASS when verifiedCefrLevel is C1`,
      );
    }
  });

  it("enforces C1 verified CEFR floor on t5-pedagogical-leadership-mastery and c1-english-for-educators (fails B2, passes C1)", () => {
    const c1FloorCredentials: Array<{
      credentialId: string;
      courseId: string;
      competencyId?: string;
    }> = [
      {
        credentialId: "t5-pedagogical-leadership-mastery",
        courseId: "ai-literacy-language-teachers",
        competencyId: "ai-literacy",
      },
      {
        credentialId: "c1-english-for-educators",
        courseId: "english-educators-b2-c1",
      },
    ];

    for (const item of c1FloorCredentials) {
      const def = credentialById.get(item.credentialId);
      assert.ok(def, `Expected credential ${item.credentialId} in TEACH_MVP_CREDENTIALS`);

      const enrollments = [makeCompletedEnrollment(item.courseId)];
      const evidence = item.competencyId ? [makeVerifiedEvidence(item.competencyId)] : [];

      const resB2 = evaluateTeachCredential(
        def,
        makeEducatorProfile("B2"),
        enrollments,
        evidence,
      );
      assert.equal(
        resB2.eligible,
        false,
        `${item.credentialId} must FAIL when verifiedCefrLevel is B2`,
      );
      assert.equal(
        resB2.requirements.find((r) => r.requirementId === "cefr")?.met,
        false,
      );

      const resC1 = evaluateTeachCredential(
        def,
        makeEducatorProfile("C1"),
        enrollments,
        evidence,
      );
      assert.equal(
        resC1.eligible,
        true,
        `${item.credentialId} must PASS when verifiedCefrLevel is C1`,
      );
    }
  });
});

// ===========================================================================
// Suite 2 — Teach Commercial Entitlements, Module Gating & 25% Ultra Bridge
// ===========================================================================
describe("Suite 2 — Teach Commercial Entitlements, Module Gating & 25% Ultra Bridge Discount", () => {
  it("calculates standard and 25% Ultra Bridge discounted Teach Pro pricing accurately", () => {
    const standard = calculateTeachProPricing(false);
    assert.equal(standard.drMonthlyUsd, 8.99);
    assert.equal(standard.drMonthlyDop, 550);
    assert.equal(standard.usMonthlyUsd, 16.99);
    assert.equal(standard.usAnnualUsd, 139);

    const discounted = calculateTeachProPricing(true);
    assert.equal(TEACH_PRO_ULTRA_DISCOUNT_PERCENT, 25);
    assert.equal(discounted.drMonthlyUsd, 6.74);
    assert.equal(discounted.drMonthlyDop, 415);
    assert.equal(discounted.usMonthlyUsd, 12.74);
    assert.equal(discounted.usAnnualUsd, 104.25);
  });

  it("gates teach_starter to T1 Module 1 only while unlocking all 6 core courses for teach_pro, teach_for_schools, and educator_teach_grant", () => {
    const coreSixCourseIds = [
      "t1-the-first-coherent-lesson",
      "english-educators-b2-c1",
      "pronunciation-clearer-instruction",
      "teaching-speaking-confidence",
      "assessment-supports-learning",
      "ai-literacy-language-teachers",
    ];

    const coreSixCourses = coreSixCourseIds.map((id) => {
      const found = TEACH_MVP_COURSES.find((c) => c.id === id);
      assert.ok(found, `Expected course ${id} in TEACH_MVP_COURSES`);
      return found;
    });

    const t1Course = coreSixCourses[0]!;
    assert.equal(t1Course.id, TEACH_STARTER_PREVIEW_COURSE_ID);
    assert.ok(t1Course.modules.length >= 4);

    // teach_starter allows T1 Module 1 (order 1 / index 0) even if modules are passed unsorted
    const reversedT1Modules = [...t1Course.modules].reverse();
    const t1Mod1Decision = evaluateTeachModuleAccess({
      tier: "teach_starter",
      courseId: t1Course.id,
      moduleId: t1Course.modules[0]!.id,
      courseModules: reversedT1Modules,
    });
    assert.equal(t1Mod1Decision.allowed, true);

    // teach_starter denies T1 Module 2+ with requiredPlan: "teach_pro"
    for (const mod of t1Course.modules.slice(1)) {
      const decision = evaluateTeachModuleAccess({
        tier: "teach_starter",
        courseId: t1Course.id,
        moduleId: mod.id,
        courseModules: t1Course.modules,
      });
      assert.equal(decision.allowed, false, `teach_starter must deny T1 module ${mod.id}`);
      assert.equal(decision.requiredPlan, "teach_pro");
    }

    // teach_starter denies every module of the other 5 courses
    for (const course of coreSixCourses.slice(1)) {
      for (const mod of course.modules) {
        const decision = evaluateTeachModuleAccess({
          tier: "teach_starter",
          courseId: course.id,
          moduleId: mod.id,
          courseModules: course.modules,
        });
        assert.equal(
          decision.allowed,
          false,
          `teach_starter must deny ${course.id}/${mod.id}`,
        );
        assert.equal(decision.requiredPlan, "teach_pro");
      }
    }

    // Paid/granted/institutional tiers unlock all 6 courses & all modules
    const unlockedTiers = ["teach_pro", "teach_for_schools", "educator_teach_grant"] as const;
    for (const tier of unlockedTiers) {
      for (const course of coreSixCourses) {
        for (const mod of course.modules) {
          const decision = evaluateTeachModuleAccess({
            tier,
            courseId: course.id,
            moduleId: mod.id,
            courseModules: course.modules,
          });
          assert.equal(
            decision.allowed,
            true,
            `${tier} must unlock ${course.id}/${mod.id}`,
          );
        }
      }
    }
  });

  it("resolves Basic, Teach Pro, Educator Teach Grant, Business Teach, Ultra+B1/B2 Bridge, and Ultra+A2 via resolveTeachCommercialAccess", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          u_basic: { role: "student", subscriptionTier: "basic" },
          u_teach_pro: { role: "student" },
          u_educator_grant: { role: "teacher" },
          u_school_teacher: { role: "teacher", organizationId: "org_school_1" },
          u_ultra_b1: { role: "student" },
          u_ultra_b2: { role: "student" },
          u_ultra_a2: { role: "student" },
        },
        organizations: {
          org_school_1: {
            name: "Colegio Horizonte",
            businessContract: makeBusinessContract({
              productAccess: ["LEARN", "TEACH"],
              usageAllowance: {
                monthlyAiTurns: 2500,
                monthlyVoiceMinutes: 240,
              },
            }),
          },
        },
        billing_entitlements: {
          ent_teach_pro: {
            id: "ent_teach_pro",
            userId: "u_teach_pro",
            product: "TEACH",
            tier: "plus",
            planKey: "teach_pro",
            status: "active",
            capabilities: ["teach_starter_access", "teach_pro_access", "teach_simulator"],
            monthlyAiTurns: 1000,
            monthlyVoiceMinutes: 60,
            expiresAt: futureIso(30),
          },
          ent_edu_grant: {
            id: "ent_edu_grant",
            userId: "u_educator_grant",
            product: "TEACH",
            source: "educator_benefit",
            status: "active",
            capabilities: ["educator_teach_grant"],
            expiresAt: futureIso(90),
          },
          ent_ultra_b1: {
            id: "ent_ultra_b1",
            userId: "u_ultra_b1",
            product: "LEARN",
            tier: "ultra",
            planKey: "ultra",
            status: "active",
            expiresAt: futureIso(30),
          },
          ent_ultra_b2: {
            id: "ent_ultra_b2",
            userId: "u_ultra_b2",
            product: "LEARN",
            tier: "ultra",
            planKey: "ultra",
            status: "active",
            expiresAt: futureIso(30),
          },
          ent_ultra_a2: {
            id: "ent_ultra_a2",
            userId: "u_ultra_a2",
            product: "LEARN",
            tier: "ultra",
            planKey: "ultra",
            status: "active",
            expiresAt: futureIso(30),
          },
        },
        educatorProfiles: {
          u_ultra_b1: { verifiedCefrLevel: "B1" },
          u_ultra_b2: { verifiedCefrLevel: "B2" },
        },
        "learner-profiles": {
          u_ultra_a2: { proficiency: { cefr: "A2" } },
        },
      },
    });

    // 1. Basic user
    const basicSnap = await resolveTeachCommercialAccess({
      userId: "u_basic",
      databaseOverride: db,
    });
    assert.equal(basicSnap.tier, "teach_starter");
    assert.equal(basicSnap.canAccessAllCourses, false);
    assert.equal(basicSnap.canIssueCredentials, false);
    assert.equal(basicSnap.monthlySimulatorTurns, 25);
    assert.equal(basicSnap.monthlySimulatorVoiceMinutes, 0);
    assert.equal(basicSnap.ultraBridgeDiscountEligible, false);
    assert.equal(basicSnap.ultraBridgeDiscountPercent, 0);
    assert.equal(basicSnap.pricing.usMonthlyUsd, 16.99);

    // 2. Active Teach Pro entitlement
    const teachProSnap = await resolveTeachCommercialAccess({
      userId: "u_teach_pro",
      databaseOverride: db,
    });
    assert.equal(teachProSnap.tier, "teach_pro");
    assert.equal(teachProSnap.canAccessAllCourses, true);
    assert.equal(teachProSnap.canIssueCredentials, true);
    assert.equal(teachProSnap.monthlySimulatorTurns, 1000);
    assert.equal(teachProSnap.monthlySimulatorVoiceMinutes, 60);

    // 3. Active educator_benefit (educator_teach_grant)
    const grantSnap = await resolveTeachCommercialAccess({
      userId: "u_educator_grant",
      databaseOverride: db,
    });
    assert.equal(grantSnap.tier, "educator_teach_grant");
    assert.equal(grantSnap.canAccessAllCourses, true);
    assert.equal(grantSnap.canIssueCredentials, true);
    assert.ok(grantSnap.monthlySimulatorTurns >= 1000);
    assert.ok(grantSnap.monthlySimulatorVoiceMinutes >= 60);

    // 4. Active Business TEACH org contract
    const schoolSnap = await resolveTeachCommercialAccess({
      userId: "u_school_teacher",
      organizationId: "org_school_1",
      databaseOverride: db,
    });
    assert.equal(schoolSnap.tier, "teach_for_schools");
    assert.equal(schoolSnap.canAccessAllCourses, true);
    assert.equal(schoolSnap.canIssueCredentials, true);

    // 5. Active Ultra + verified B1 (and B2) learner:
    //    Gets 25% Ultra Bridge discount, while staying on teach_starter (NEVER auto-bundled!)
    for (const userId of ["u_ultra_b1", "u_ultra_b2"] as const) {
      const bridgeSnap = await resolveTeachCommercialAccess({
        userId,
        databaseOverride: db,
      });
      assert.equal(
        bridgeSnap.tier,
        "teach_starter",
        `${userId}: Teach Pro must NEVER be auto-bundled into Ultra`,
      );
      assert.equal(bridgeSnap.canAccessAllCourses, false);
      assert.equal(bridgeSnap.canIssueCredentials, false);
      assert.equal(bridgeSnap.ultraBridgeDiscountEligible, true);
      assert.equal(bridgeSnap.ultraBridgeDiscountPercent, 25);
      assert.equal(bridgeSnap.pricing.usMonthlyUsd, 12.74);
      assert.equal(bridgeSnap.pricing.drMonthlyUsd, 6.74);
      assert.equal(bridgeSnap.pricing.drMonthlyDop, 415);
      assert.equal(bridgeSnap.pricing.usAnnualUsd, 104.25);
    }

    // 6. Active Ultra + A2 learner: NOT eligible for Ultra Bridge discount
    const ultraA2Snap = await resolveTeachCommercialAccess({
      userId: "u_ultra_a2",
      databaseOverride: db,
    });
    assert.equal(ultraA2Snap.tier, "teach_starter");
    assert.equal(ultraA2Snap.ultraBridgeDiscountEligible, false);
    assert.equal(ultraA2Snap.ultraBridgeDiscountPercent, 0);
    assert.equal(ultraA2Snap.pricing.usMonthlyUsd, 16.99);
  });

  it("includes new Teach Pro & capstone Paddle price keys in PADDLE_COMMERCIAL_PRICE_KEYS and passes economics validation", () => {
    const expectedNewKeys = [
      "teach_pro_us_monthly_ultra25",
      "teach_pro_us_annual_ultra25",
      "teach_pro_dr_quarterly",
      "teach_pro_dr_annual",
      "teach_capstone_review_us",
    ] as const;

    for (const key of expectedNewKeys) {
      assert.ok(
        (PADDLE_COMMERCIAL_PRICE_KEYS as readonly string[]).includes(key),
        `Expected ${key} in PADDLE_COMMERCIAL_PRICE_KEYS`,
      );
      assert.doesNotThrow(
        () => assertPaddleEconomicsEligible(key),
        `Expected ${key} to pass assertPaddleEconomicsEligible`,
      );
    }

    // Sub-$10 DR monthly plan remains blocked by Paddle minimum economics floor
    assert.throws(
      () => assertPaddleEconomicsEligible("teach_pro_dr_monthly"),
      /ineligible for Paddle monthly billing/i,
    );
  });
});

// ===========================================================================
// Suite 3 — Business Pooled Quotas, Per-Seat Caps & Tenant Isolation
// ===========================================================================
describe("Suite 3 — Business Pooled Quotas, Per-Seat Caps & Tenant Isolation", () => {
  const fixedNow = new Date("2026-12-10T12:00:00.000Z");
  const monthKey = "2026-12";

  it("atomically writes both business-usage and business-usage-seats inside runTransaction", async () => {
    const { db, store, stats } = createInMemoryFirestore({
      seed: {
        users: {
          learner_a: { role: "student", organizationId: "org_acme" },
        },
        organizations: {
          org_acme: {
            name: "Acme BPO",
            billing: { status: "active" },
            businessContract: makeBusinessContract({
              usageAllowance: {
                monthlyAiTurns: 300,
                monthlyVoiceMinutes: 90,
                perSeatMonthlyAiTurns: 50,
                perSeatMonthlyVoiceMinutes: 20,
              },
            }),
          },
        },
        "organizations/org_acme/members": {
          learner_a: { role: "student", status: "active" },
        },
      },
    });

    const applied = await BusinessUsageService.consumeIfBusiness({
      learnerId: "learner_a",
      organizationId: "org_acme",
      aiTurns: 12,
      voiceMinutes: 5,
      product: "COACH",
      now: fixedNow,
      databaseOverride: db,
    });

    assert.equal(applied, true);
    assert.equal(stats.transactionCount, 1);

    const poolDoc = store.get("business-usage")?.get(`org_acme_${monthKey}`);
    const seatDoc = store.get("business-usage-seats")?.get(`org_acme_${monthKey}_learner_a`);
    assert.ok(poolDoc, "Expected business-usage/{orgId}_{monthKey} document to be written");
    assert.ok(
      seatDoc,
      "Expected business-usage-seats/{orgId}_{monthKey}_{learnerId} document to be written",
    );
    assert.equal(poolDoc.aiTurnsUsed, 12);
    assert.equal(poolDoc.voiceMinutesUsed, 5);
    assert.equal(seatDoc.aiTurnsUsed, 12);
    assert.equal(seatDoc.voiceMinutesUsed, 5);
    assert.equal(seatDoc.learnerId, "learner_a");
  });

  it("enforces per-seat AI turns and voice minute caps independently while allowing other seats to draw from the org pool", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          learner_a: { role: "student", organizationId: "org_caps" },
          learner_b: { role: "student", organizationId: "org_caps" },
        },
        organizations: {
          org_caps: {
            name: "Cap Org",
            billing: { status: "active" },
            businessContract: makeBusinessContract({
              usageAllowance: {
                monthlyAiTurns: 200,
                monthlyVoiceMinutes: 60,
                perSeatMonthlyAiTurns: 20,
                perSeatMonthlyVoiceMinutes: 10,
              },
            }),
          },
        },
        "organizations/org_caps/members": {
          learner_a: { role: "student", status: "active" },
          learner_b: { role: "student", status: "active" },
        },
      },
    });

    // Learner A consumes their exact per-seat AI turns cap (20) and voice cap (10)
    await BusinessUsageService.consumeIfBusiness({
      learnerId: "learner_a",
      organizationId: "org_caps",
      aiTurns: 20,
      voiceMinutes: 10,
      product: "LEARN",
      now: fixedNow,
      databaseOverride: db,
    });

    // Learner A is blocked on both additional AI turns and voice minutes
    await assert.rejects(
      () =>
        BusinessUsageService.consumeIfBusiness({
          learnerId: "learner_a",
          organizationId: "org_caps",
          aiTurns: 1,
          product: "LEARN",
          now: fixedNow,
          databaseOverride: db,
        }),
      /Per-seat monthly AI\/voice allowance reached/i,
    );

    await assert.rejects(
      () =>
        BusinessUsageService.consumeIfBusiness({
          learnerId: "learner_a",
          organizationId: "org_caps",
          voiceMinutes: 1,
          product: "COACH",
          now: fixedNow,
          databaseOverride: db,
        }),
      /Per-seat monthly AI\/voice allowance reached/i,
    );

    // Learner B in the same org can still consume from the remaining org pool
    const learnerBApplied = await BusinessUsageService.consumeIfBusiness({
      learnerId: "learner_b",
      organizationId: "org_caps",
      aiTurns: 15,
      voiceMinutes: 8,
      product: "COACH",
      now: fixedNow,
      databaseOverride: db,
    });
    assert.equal(learnerBApplied, true);

    const poolUsage = await BusinessUsageService.getCurrentUsage("org_caps", fixedNow, db);
    assert.equal(poolUsage.aiTurnsUsed, 35);
    assert.equal(poolUsage.voiceMinutesUsed, 18);

    const seatA = await BusinessUsageService.getSeatUsage("org_caps", "learner_a", fixedNow, db);
    const seatB = await BusinessUsageService.getSeatUsage("org_caps", "learner_b", fixedNow, db);
    assert.equal(seatA.aiTurnsUsed, 20);
    assert.equal(seatB.aiTurnsUsed, 15);
  });

  it("enforces org-wide pooled cap across multiple seats and fails closed without mutating usage on overflow", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          learner_a: { role: "student", organizationId: "org_pool" },
          learner_b: { role: "student", organizationId: "org_pool" },
        },
        organizations: {
          org_pool: {
            billing: { status: "active" },
            businessContract: makeBusinessContract({
              usageAllowance: {
                monthlyAiTurns: 30,
                monthlyVoiceMinutes: 15,
              },
            }),
          },
        },
      },
    });

    await BusinessUsageService.consumeIfBusiness({
      learnerId: "learner_a",
      organizationId: "org_pool",
      aiTurns: 20,
      voiceMinutes: 10,
      now: fixedNow,
      databaseOverride: db,
    });

    await BusinessUsageService.consumeIfBusiness({
      learnerId: "learner_b",
      organizationId: "org_pool",
      aiTurns: 10,
      voiceMinutes: 5,
      now: fixedNow,
      databaseOverride: db,
    });

    // Pool is now exhausted (30/30 turns, 15/15 mins) — fail closed
    await assert.rejects(
      () =>
        BusinessUsageService.consumeIfBusiness({
          learnerId: "learner_b",
          organizationId: "org_pool",
          aiTurns: 1,
          now: fixedNow,
          databaseOverride: db,
        }),
      /Business monthly AI usage allowance exceeded/i,
    );

    await assert.rejects(
      () =>
        BusinessUsageService.consumeIfBusiness({
          learnerId: "learner_a",
          organizationId: "org_pool",
          voiceMinutes: 1,
          now: fixedNow,
          databaseOverride: db,
        }),
      /Business monthly voice allowance exceeded/i,
    );

    const finalPool = await BusinessUsageService.getCurrentUsage("org_pool", fixedNow, db);
    assert.equal(finalPool.aiTurnsUsed, 30);
    assert.equal(finalPool.voiceMinutesUsed, 15);
  });

  it("enforces tenant isolation by rejecting cross-tenant spoofed organizationId", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          learner_org_a: { role: "student", organizationId: "org_a" },
          suspended_member: { role: "student", organizationId: "org_b" },
        },
        organizations: {
          org_a: {
            billing: { status: "active" },
            businessContract: makeBusinessContract(),
          },
          org_b: {
            billing: { status: "active" },
            businessContract: makeBusinessContract(),
          },
        },
        "organizations/org_a/members": {
          learner_org_a: { role: "student", status: "active" },
        },
        "organizations/org_b/members": {
          suspended_member: { role: "student", status: "suspended" },
        },
      },
    });

    await assert.rejects(
      () =>
        BusinessUsageService.consumeIfBusiness({
          learnerId: "learner_org_a",
          organizationId: "org_b",
          aiTurns: 5,
          now: fixedNow,
          databaseOverride: db,
        }),
      /Learner is not an active member of the requested organization\./,
    );

    await assert.rejects(
      () =>
        BusinessUsageService.consumeIfBusiness({
          learnerId: "suspended_member",
          organizationId: "org_b",
          aiTurns: 5,
          now: fixedNow,
          databaseOverride: db,
        }),
      /Learner is not an active member of the requested organization\./,
    );
  });

  it("fails closed when organization billing.status is canceled, expired, or past_due", async () => {
    for (const badStatus of ["canceled", "expired", "past_due"] as const) {
      const { db } = createInMemoryFirestore({
        seed: {
          users: {
            learner_1: { role: "student", organizationId: `org_${badStatus}` },
          },
          organizations: {
            [`org_${badStatus}`]: {
              billing: { status: badStatus },
              businessContract: makeBusinessContract(),
            },
          },
        },
      });

      await assert.rejects(
        () =>
          BusinessUsageService.consumeIfBusiness({
            learnerId: "learner_1",
            organizationId: `org_${badStatus}`,
            aiTurns: 1,
            now: fixedNow,
            databaseOverride: db,
          }),
        /Organization billing contract is not active\./,
        `Expected billing.status="${badStatus}" to fail closed`,
      );
    }
  });

  it("rejects negative, NaN, and Infinity usage units", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: { learner_1: { role: "student", organizationId: "org_valid" } },
        organizations: {
          org_valid: {
            billing: { status: "active" },
            businessContract: makeBusinessContract(),
          },
        },
      },
    });

    const invalidNumbers = [-1, -0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const badValue of invalidNumbers) {
      await assert.rejects(
        () =>
          BusinessUsageService.consumeIfBusiness({
            learnerId: "learner_1",
            organizationId: "org_valid",
            aiTurns: badValue,
            now: fixedNow,
            databaseOverride: db,
          }),
        /Invalid aiTurns: must be a non-negative finite number\./,
      );

      await assert.rejects(
        () =>
          BusinessUsageService.consumeCurrentUsage({
            organizationId: "org_valid",
            learnerId: "learner_1",
            voiceMinutes: badValue,
            now: fixedNow,
            databaseOverride: db,
          }),
        /Invalid voiceMinutes: must be a non-negative finite number\./,
      );

      await assert.rejects(
        () =>
          BusinessUsageService.consumeCurrentUsage({
            organizationId: "org_valid",
            learnerId: "learner_1",
            liveVoiceMinutes: badValue,
            now: fixedNow,
            databaseOverride: db,
          }),
        /Invalid liveVoiceMinutes: must be a non-negative finite number\./,
      );
    }
  });

  it("accurately computes remaining pooled quotas, per-seat caps, and active seat count in getBusinessPoolSummary", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        users: {
          seat_1: { role: "student", organizationId: "org_summary" },
          seat_2: { role: "student", organizationId: "org_summary" },
        },
        organizations: {
          org_summary: {
            billing: { status: "active" },
            businessContract: makeBusinessContract({
              learnerOrSeatAllowance: 40,
              usageAllowance: {
                monthlyAiTurns: 1000,
                monthlyVoiceMinutes: 300,
                learnerOrSeatAllowance: 40,
                perSeatMonthlyAiTurns: 120,
                perSeatMonthlyVoiceMinutes: 45,
                perSeatMonthlyLiveVoiceMinutes: 20,
              },
            }),
          },
        },
        // Prior month seat doc must NOT be counted in activeSeatCount for 2026-12
        "business-usage-seats": {
          org_summary_2026_11_old_seat: {
            organizationId: "org_summary",
            learnerId: "old_seat",
            monthKey: "2026-11",
            aiTurnsUsed: 15,
            voiceMinutesUsed: 5,
          },
        },
      },
    });

    await BusinessUsageService.consumeIfBusiness({
      learnerId: "seat_1",
      organizationId: "org_summary",
      aiTurns: 40,
      voiceMinutes: 12,
      now: fixedNow,
      databaseOverride: db,
    });
    await BusinessUsageService.consumeIfBusiness({
      learnerId: "seat_2",
      organizationId: "org_summary",
      aiTurns: 60,
      voiceMinutes: 18,
      now: fixedNow,
      databaseOverride: db,
    });

    const summary = await BusinessUsageService.getBusinessPoolSummary({
      organizationId: "org_summary",
      now: fixedNow,
      databaseOverride: db,
    });

    assert.equal(summary.organizationId, "org_summary");
    assert.equal(summary.monthKey, monthKey);
    assert.equal(summary.billingStatus, "active");
    assert.equal(summary.seatAllowance, 40);
    assert.equal(summary.activeSeatCount, 2);
    assert.deepEqual(summary.pooledUsage, {
      aiTurnsUsed: 100,
      aiTurnsLimit: 1000,
      aiTurnsRemaining: 900,
      voiceMinutesUsed: 30,
      voiceMinutesLimit: 300,
      voiceMinutesRemaining: 270,
    });
    assert.deepEqual(summary.perSeatCaps, {
      aiTurns: 120,
      voiceMinutes: 45,
      liveVoiceMinutes: 20,
    });
  });
});

// ===========================================================================
// Suite 4 — Cohort Phonemic Heatmaps, Privacy Suppression & Live 7-Skill Profile
// ===========================================================================
describe("Suite 4 — Cohort Phonemic Heatmaps, Privacy Suppression & Live 7-Skill Profile", () => {
  const fixedNow = new Date("2026-12-10T15:00:00.000Z");

  it("exposes all 6 canonical patterns in COHORT_PHONEMIC_PATTERNS with zero accent-erasure wording", () => {
    const expectedKeys: PhonemicPatternKey[] = [
      "coda_weakening",
      "s_cluster_epenthesis",
      "dental_fricative_th",
      "vowel_tense_lax_i",
      "bilabial_labiodental_bv",
      "stress_rhythm_intonation",
    ];

    assert.equal(COHORT_PHONEMIC_PATTERNS.length, 6);
    assert.deepEqual(
      COHORT_PHONEMIC_PATTERNS.map((p) => p.patternKey),
      expectedKeys,
    );

    const forbiddenPhrases = [
      "native-like accent",
      "eliminate accent",
      "erase accent",
      "sound like a native",
    ];

    for (const pattern of COHORT_PHONEMIC_PATTERNS) {
      const text = [
        pattern.label,
        pattern.ipaContrast,
        pattern.recommendedTeacherMove,
        ...pattern.exampleWords,
      ]
        .join(" ")
        .toLowerCase();

      for (const phrase of forbiddenPhrases) {
        assert.equal(
          text.includes(phrase),
          false,
          `Pattern ${pattern.patternKey} must not contain accent-erasure phrase "${phrase}"`,
        );
      }
    }
  });

  it("maps canonical keys and alias strings accurately via normalizePhonemicPatternKey", () => {
    const cases: Array<[string, PhonemicPatternKey | null]> = [
      ["coda_weakening", "coda_weakening"],
      ["final_consonant_deletion", "coda_weakening"],
      ["DO-ENG-PRO-001", "coda_weakening"],
      ["/-t/", "coda_weakening"],
      ["s_cluster_epenthesis", "s_cluster_epenthesis"],
      ["initial_s_cluster", "s_cluster_epenthesis"],
      ["eschool", "s_cluster_epenthesis"],
      ["/st-/", "s_cluster_epenthesis"],
      ["dental_fricative_th", "dental_fricative_th"],
      ["th_stopping", "dental_fricative_th"],
      ["/θ/", "dental_fricative_th"],
      ["vowel_tense_lax_i", "vowel_tense_lax_i"],
      ["ship_sheep", "vowel_tense_lax_i"],
      ["/iː/ vs /ɪ/", "vowel_tense_lax_i"],
      ["bilabial_labiodental_bv", "bilabial_labiodental_bv"],
      ["/b/ vs /v/", "bilabial_labiodental_bv"],
      ["bv_confusion", "bilabial_labiodental_bv"],
      ["stress_rhythm_intonation", "stress_rhythm_intonation"],
      ["connected_speech", "stress_rhythm_intonation"],
      ["prosody_mismatch", "stress_rhythm_intonation"],
      // Positive verification markers & empty strings must return null
      ["coda control verified", null],
      ["th mastered", null],
      ["   ", null],
      ["unrelated_metric", null],
    ];

    for (const [input, expected] of cases) {
      assert.equal(
        normalizePhonemicPatternKey(input),
        expected,
        `normalizePhonemicPatternKey(${JSON.stringify(input)})`,
      );
    }
  });

  it("suppresses cohort_aggregate heatmap cells when fewer than 3 learners are evaluated", () => {
    const profiles: CohortLearnerProfileInput[] = [
      { learnerId: "l_1", organizationId: "org_small", l1Variety: "es-DO" },
      { learnerId: "l_2", organizationId: "org_small", l1Variety: "es-PR" },
    ];
    const spoken: CohortSpokenEvidenceInput[] = [
      {
        learnerId: "l_1",
        organizationId: "org_small",
        intelligibilityScore: 62,
        detectedPatterns: ["coda_weakening"],
      },
      {
        learnerId: "l_2",
        organizationId: "org_small",
        intelligibilityScore: 68,
        detectedPatterns: ["s_cluster_epenthesis"],
      },
    ];

    const report = buildCohortPhonemicHeatmap({
      organizationId: "org_small",
      privacyMode: "cohort_aggregate",
      learnerProfiles: profiles,
      spokenEvidence: spoken,
      now: fixedNow,
    });

    assert.equal(report.totalLearnersEvaluated, 2);
    assert.equal(report.suppressedForPrivacy, true);
    assert.ok(report.privacyNotice && report.privacyNotice.length > 0);
    assert.deepEqual(report.topPriorityPatterns, []);
    assert.deepEqual(report.l1Distribution, {
      "es-DO": 0,
      "es-PR": 0,
      "es-MX": 0,
      "es-CO": 0,
      other: 0,
    });
    for (const cell of report.cells) {
      assert.equal(cell.affectedLearnerCount, 0);
      assert.equal(cell.occurrenceCount, 0);
      assert.equal(cell.prevalencePercent, 0);
      assert.equal(cell.avgIntelligibilityScore, 0);
      assert.deepEqual(cell.l1Breakdown, {
        "es-DO": 0,
        "es-PR": 0,
        "es-MX": 0,
        "es-CO": 0,
        other: 0,
      });
    }
  });

  it("computes accurate prevalence, intelligibility, severity, L1 breakdown, priority patterns, and L1 filtering for cohorts with >= 3 learners", () => {
    const profiles: CohortLearnerProfileInput[] = [
      { learnerId: "l_do", organizationId: "org_latam", l1Variety: "es-DO" },
      { learnerId: "l_pr", organizationId: "org_latam", l1Variety: "es-PR" },
      { learnerId: "l_mx", organizationId: "org_latam", l1Variety: "es-MX" },
      { learnerId: "l_co", organizationId: "org_latam", l1Variety: "es-CO" },
    ];

    const spoken: CohortSpokenEvidenceInput[] = [
      // coda_weakening affects 3/4 learners (75% -> priority), scores: 60, 70, 50 => avg 60
      {
        learnerId: "l_do",
        organizationId: "org_latam",
        intelligibilityScore: 60,
        detectedPatterns: ["coda_weakening", "s_cluster_epenthesis"],
      },
      {
        learnerId: "l_pr",
        organizationId: "org_latam",
        intelligibilityScore: 70,
        detectedPatterns: ["coda_weakening"],
      },
      {
        learnerId: "l_mx",
        organizationId: "org_latam",
        intelligibilityScore: 50,
        detectedPatterns: ["coda_weakening", "vowel_tense_lax_i"],
      },
      // bilabial_labiodental_bv affects 1/4 learners (25% -> moderate), score 82
      {
        learnerId: "l_co",
        organizationId: "org_latam",
        intelligibilityScore: 82,
        detectedPatterns: ["bilabial_labiodental_bv"],
      },
    ];

    const report = buildCohortPhonemicHeatmap({
      organizationId: "org_latam",
      privacyMode: "cohort_aggregate",
      learnerProfiles: profiles,
      spokenEvidence: spoken,
      now: fixedNow,
    });

    assert.equal(report.suppressedForPrivacy, false);
    assert.equal(report.totalLearnersEvaluated, 4);
    assert.deepEqual(report.l1Distribution, {
      "es-DO": 1,
      "es-PR": 1,
      "es-MX": 1,
      "es-CO": 1,
      other: 0,
    });

    const codaCell = report.cells.find((c) => c.patternKey === "coda_weakening")!;
    assert.equal(codaCell.affectedLearnerCount, 3);
    assert.equal(codaCell.occurrenceCount, 3);
    assert.equal(codaCell.prevalencePercent, 75);
    assert.equal(codaCell.avgIntelligibilityScore, 60);
    assert.equal(codaCell.severity, "priority");
    assert.deepEqual(codaCell.l1Breakdown, {
      "es-DO": 1,
      "es-PR": 1,
      "es-MX": 1,
      "es-CO": 0,
      other: 0,
    });

    const bvCell = report.cells.find((c) => c.patternKey === "bilabial_labiodental_bv")!;
    assert.equal(bvCell.affectedLearnerCount, 1);
    assert.equal(bvCell.prevalencePercent, 25);
    assert.equal(bvCell.avgIntelligibilityScore, 82);
    assert.equal(bvCell.severity, "moderate");

    assert.equal(report.topPriorityPatterns[0], "coda_weakening");

    // L1 filter in teacher_instructional mode scopes strictly to es-DO
    const doFiltered = buildCohortPhonemicHeatmap({
      organizationId: "org_latam",
      l1Filter: "es-DO",
      privacyMode: "teacher_instructional",
      learnerProfiles: profiles,
      spokenEvidence: spoken,
      now: fixedNow,
    });
    assert.equal(doFiltered.suppressedForPrivacy, false);
    assert.equal(doFiltered.totalLearnersEvaluated, 1);
    assert.equal(doFiltered.l1Distribution["es-DO"], 1);
    assert.equal(doFiltered.l1Distribution["es-MX"], 0);
    const doCoda = doFiltered.cells.find((c) => c.patternKey === "coda_weakening")!;
    assert.equal(doCoda.affectedLearnerCount, 1);
    assert.equal(doCoda.prevalencePercent, 100);
    const doBv = doFiltered.cells.find((c) => c.patternKey === "bilabial_labiodental_bv")!;
    assert.equal(doBv.affectedLearnerCount, 0);
  });

  it("builds truthful 7-skill live profiles with zero fabricated placeholders when empty and accurate scores when live evidence exists", () => {
    const sevenSkills: SevenSkillKey[] = [
      "listening",
      "speaking",
      "reading",
      "writing",
      "vocabulary",
      "grammar",
      "phonetics",
    ];

    // 1. Empty evidence -> hasLiveEvidence: false and all 7 skills === 0
    const emptyProfile = buildLearnerLiveSkillProfile({
      learnerId: "learner_new",
      organizationId: "org_1",
      learnerProfile: null,
      spokenEvidence: [],
      progressRecords: [],
      now: fixedNow,
    });

    assert.equal(emptyProfile.hasLiveEvidence, false);
    assert.equal(emptyProfile.cefrLevel, "unassessed");
    assert.equal(emptyProfile.l1SourceLanguage, "unknown");
    for (const skill of sevenSkills) {
      assert.equal(emptyProfile.skills[skill], 0, `Empty skill ${skill} must be 0`);
    }
    assert.deepEqual(emptyProfile.evidenceCounts, {
      spokenArtifacts: 0,
      completedLessons: 0,
      activeOverrides: 0,
    });
    assert.deepEqual(emptyProfile.observedL1TransferPatterns, []);

    // 2. Real profile + spoken evidence + completed lessons -> truthful scores & patterns
    const profileInput: CohortLearnerProfileInput = {
      learnerId: "learner_active",
      organizationId: "org_1",
      cefrLevel: "B1",
      l1SourceLanguage: "es-DO",
      skillEstimates: {
        listening: 82,
        reading: { score: 88 },
      },
    };
    const spokenInput: CohortSpokenEvidenceInput[] = [
      {
        learnerId: "learner_active",
        organizationId: "org_1",
        score: 76,
        intelligibilityScore: 70,
        detectedPatterns: ["coda_weakening", "dental_fricative_th"],
      },
      {
        learnerId: "learner_active",
        organizationId: "org_1",
        score: 84,
        intelligibilityScore: 78,
        detectedPatterns: ["coda_weakening"],
      },
    ];
    const progressInput: LearnerProgressRecordInput[] = [
      {
        lessonId: "lesson_1",
        completed: true,
        attempts: [
          { score: 9, maxScore: 10, activityType: "grammar_drill" },
          { score: 8, maxScore: 10, activityType: "vocabulary_match" },
          { score: 15, maxScore: 20, activityType: "writing_prompt" },
        ],
      },
      {
        lessonId: "lesson_2",
        completed: true,
        attempts: [{ score: 7, maxScore: 10, activityType: "grammar_check" }],
      },
    ];

    const liveProfile = buildLearnerLiveSkillProfile({
      learnerId: "learner_active",
      organizationId: "org_1",
      learnerProfile: profileInput,
      spokenEvidence: spokenInput,
      progressRecords: progressInput,
      activeOverridesCount: 2,
      now: fixedNow,
    });

    assert.equal(liveProfile.hasLiveEvidence, true);
    assert.equal(liveProfile.cefrLevel, "B1");
    assert.equal(liveProfile.l1SourceLanguage, "es-DO");
    assert.deepEqual(liveProfile.skills, {
      listening: 82,
      speaking: 80, // avg(76, 84)
      reading: 88,
      writing: 75, // 15/20
      vocabulary: 80, // 8/10
      grammar: 80, // avg(90, 70)
      phonetics: 74, // avg(70, 78)
    });
    assert.deepEqual(liveProfile.evidenceCounts, {
      spokenArtifacts: 2,
      completedLessons: 2,
      activeOverrides: 2,
    });
    assert.equal(liveProfile.observedL1TransferPatterns.length, 2);
    assert.equal(liveProfile.observedL1TransferPatterns[0]!.patternKey, "coda_weakening");
    assert.equal(liveProfile.observedL1TransferPatterns[0]!.occurrences, 2);
    assert.equal(liveProfile.observedL1TransferPatterns[0]!.avgIntelligibilityScore, 74);
    assert.equal(liveProfile.observedL1TransferPatterns[1]!.patternKey, "dental_fricative_th");
    assert.equal(liveProfile.observedL1TransferPatterns[1]!.occurrences, 1);
  });

  it("enforces actor membership and cross-tenant learner boundaries in getAuthorizedCohortPhonemicHeatmap and getAuthorizedLearnerSkillProfile", async () => {
    const { db } = createInMemoryFirestore({
      seed: {
        organizations: {
          org_alpha: { name: "Alpha Academy" },
          org_beta: { name: "Beta Academy" },
        },
        "organizations/org_alpha/members": {
          teacher_alpha: { role: "teacher", status: "active" },
          admin_alpha: { role: "admin", status: "active" },
          student_alpha_1: { role: "student", status: "active" },
          student_alpha_2: { role: "student", status: "active" },
          student_alpha_3: { role: "student", status: "active" },
        },
        "organizations/org_beta/members": {
          student_beta_1: { role: "student", status: "active" },
        },
        users: {
          student_alpha_1: { role: "student", organizationId: "org_alpha" },
          student_beta_1: { role: "student", organizationId: "org_beta" },
        },
        courses: {
          course_alpha: { orgId: "org_alpha", title: "A2 Speaking" },
          course_beta: { orgId: "org_beta", title: "B1 Hospitality" },
        },
        "learner-profiles": {
          student_alpha_1: {
            organizationId: "org_alpha",
            cefrLevel: "A2",
            l1Variety: "es-DO",
            skillEstimates: { listening: 78 },
          },
          student_alpha_2: {
            organizationId: "org_alpha",
            cefrLevel: "A2",
            l1Variety: "es-PR",
          },
          student_alpha_3: {
            organizationId: "org_alpha",
            cefrLevel: "B1",
            l1Variety: "es-MX",
          },
          student_beta_1: {
            organizationId: "org_beta",
            cefrLevel: "B1",
            l1Variety: "es-CO",
          },
        },
        "spoken-evidence": {
          sp_1: {
            learnerId: "student_alpha_1",
            organizationId: "org_alpha",
            courseId: "course_alpha",
            intelligibilityScore: 64,
            score: 72,
            detectedPatterns: ["coda_weakening"],
          },
          sp_2: {
            learnerId: "student_alpha_2",
            organizationId: "org_alpha",
            courseId: "course_alpha",
            intelligibilityScore: 68,
            detectedPatterns: ["coda_weakening"],
          },
          sp_3: {
            learnerId: "student_alpha_3",
            organizationId: "org_alpha",
            courseId: "course_alpha",
            intelligibilityScore: 76,
            detectedPatterns: ["s_cluster_epenthesis"],
          },
          sp_beta_leak_attempt: {
            learnerId: "student_beta_1",
            organizationId: "org_beta",
            courseId: "course_beta",
            intelligibilityScore: 50,
            detectedPatterns: ["dental_fricative_th"],
          },
        },
        progress: {
          prog_1: {
            studentId: "student_alpha_1",
            organizationId: "org_alpha",
            courseId: "course_alpha",
            lessonId: "a2-l1",
            completed: true,
            attempts: [{ score: 85, maxScore: 100, activityType: "reading_quiz" }],
          },
        },
        "teacher-interventions": {
          ovr_active: {
            learnerId: "student_alpha_1",
            organizationId: "org_alpha",
            authority: "human_teacher",
            overrideStatus: "active",
            sessionsElapsed: 1,
            expiresAfterSessions: 3,
          },
        },
      },
    });

    // 1. Non-member actor rejected on heatmap
    await assert.rejects(
      () =>
        getAuthorizedCohortPhonemicHeatmap({
          actorId: "outsider_user",
          organizationId: "org_alpha",
          privacyMode: "cohort_aggregate",
          now: fixedNow,
          databaseOverride: db,
        }),
      (err: unknown) =>
        err instanceof CohortAnalyticsAuthorizationError && err.code === "UNAUTHORIZED_ACTOR",
    );

    // 2. Student member rejected on heatmap
    await assert.rejects(
      () =>
        getAuthorizedCohortPhonemicHeatmap({
          actorId: "student_alpha_1",
          organizationId: "org_alpha",
          privacyMode: "teacher_instructional",
          now: fixedNow,
          databaseOverride: db,
        }),
      (err: unknown) =>
        err instanceof CohortAnalyticsAuthorizationError && err.code === "UNAUTHORIZED_ACTOR",
    );

    // 3. Cross-tenant course rejected on heatmap
    await assert.rejects(
      () =>
        getAuthorizedCohortPhonemicHeatmap({
          actorId: "admin_alpha",
          organizationId: "org_alpha",
          courseId: "course_beta",
          privacyMode: "cohort_aggregate",
          now: fixedNow,
          databaseOverride: db,
        }),
      (err: unknown) =>
        err instanceof CohortAnalyticsAuthorizationError && err.code === "COURSE_ORG_MISMATCH",
    );

    // 4. Active org admin succeeds on heatmap without leaking org_beta evidence
    const heatmap = await getAuthorizedCohortPhonemicHeatmap({
      actorId: "admin_alpha",
      organizationId: "org_alpha",
      privacyMode: "cohort_aggregate",
      now: fixedNow,
      databaseOverride: db,
    });
    assert.equal(heatmap.suppressedForPrivacy, false);
    assert.equal(heatmap.totalLearnersEvaluated, 3);
    assert.equal(heatmap.cohortLabel, "Alpha Academy");
    const thCell = heatmap.cells.find((c) => c.patternKey === "dental_fricative_th")!;
    assert.equal(thCell.affectedLearnerCount, 0, "Must not leak org_beta spoken evidence");

    // 5. Non-member actor rejected on learner skill profile
    await assert.rejects(
      () =>
        getAuthorizedLearnerSkillProfile({
          teacherActorId: "outsider_teacher",
          learnerId: "student_alpha_1",
          organizationId: "org_alpha",
          now: fixedNow,
          databaseOverride: db,
        }),
      (err: unknown) =>
        err instanceof CohortAnalyticsAuthorizationError && err.code === "UNAUTHORIZED_ACTOR",
    );

    // 6. Cross-tenant learner rejected on learner skill profile
    await assert.rejects(
      () =>
        getAuthorizedLearnerSkillProfile({
          teacherActorId: "teacher_alpha",
          learnerId: "student_beta_1",
          organizationId: "org_alpha",
          now: fixedNow,
          databaseOverride: db,
        }),
      (err: unknown) =>
        err instanceof CohortAnalyticsAuthorizationError && err.code === "CROSS_TENANT_LEARNER",
    );

    // 7. Active org teacher succeeds on same-org learner skill profile
    const skillProfile = await getAuthorizedLearnerSkillProfile({
      teacherActorId: "teacher_alpha",
      learnerId: "student_alpha_1",
      organizationId: "org_alpha",
      now: fixedNow,
      databaseOverride: db,
    });
    assert.equal(skillProfile.hasLiveEvidence, true);
    assert.equal(skillProfile.cefrLevel, "A2");
    assert.equal(skillProfile.l1SourceLanguage, "es-DO");
    assert.equal(skillProfile.skills.listening, 78);
    assert.equal(skillProfile.skills.reading, 85);
    assert.equal(skillProfile.skills.speaking, 72);
    assert.equal(skillProfile.skills.phonetics, 64);
    assert.deepEqual(skillProfile.evidenceCounts, {
      spokenArtifacts: 1,
      completedLessons: 1,
      activeOverrides: 1,
    });
  });
});
