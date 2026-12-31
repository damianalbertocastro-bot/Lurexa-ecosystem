import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractA1ModuleNumber,
  isSpanishL1,
  resolveDefaultLearnerUiLocale,
  resolveScaffoldingStage,
} from "@lurexa/types";
import {
  bypassZeroBeginnerPlacement,
  type PlacementBypassFirestoreCollectionRef,
  type PlacementBypassFirestoreDocRef,
  type PlacementBypassFirestoreLike,
} from "../../packages/backend/src/placement-assessment.server";

function createInMemoryFirestore(seed: Record<string, Record<string, unknown>> = {}): {
  db: PlacementBypassFirestoreLike;
  store: Map<string, Record<string, unknown>>;
} {
  const store = new Map<string, Record<string, unknown>>();
  for (const [key, value] of Object.entries(seed)) {
    store.set(key, structuredClone(value));
  }

  function makeDoc(docPath: string): PlacementBypassFirestoreDocRef {
    return {
      async get() {
        const existing = store.get(docPath);
        return {
          exists: existing !== undefined,
          data: () => (existing ? structuredClone(existing) : undefined),
        };
      },
      async set(data: Record<string, unknown>, options?: { merge?: boolean }) {
        if (options?.merge) {
          const prev = store.get(docPath) ?? {};
          store.set(docPath, { ...structuredClone(prev), ...structuredClone(data) });
        } else {
          store.set(docPath, structuredClone(data));
        }
      },
      collection(name: string): PlacementBypassFirestoreCollectionRef {
        return makeCollection(`${docPath}/${name}`);
      },
    };
  }

  function makeCollection(colPath: string): PlacementBypassFirestoreCollectionRef {
    return {
      doc(id: string): PlacementBypassFirestoreDocRef {
        return makeDoc(`${colPath}/${id}`);
      },
    };
  }

  return {
    store,
    db: {
      collection(name: string): PlacementBypassFirestoreCollectionRef {
        return makeCollection(name);
      },
    },
  };
}

describe("A1 Spanish scaffolding helpers", () => {
  it("detects supported Spanish L1 locales", () => {
    for (const code of ["es", "es-DO", "es-PR", "es-MX", "es-CO", "ES_DO"]) {
      assert.equal(isSpanishL1(code), true, `Expected ${code} to match Spanish L1`);
    }
    for (const code of ["en", "en-US", "fr", "pt-BR", "", null, undefined]) {
      assert.equal(isSpanishL1(code), false, `Expected ${String(code)} not to match Spanish L1`);
    }
  });

  it("extracts A1 module numbers safely including Module 1 sub-modules", () => {
    assert.equal(
      extractA1ModuleNumber({ moduleId: "english-a1-real-introductions", moduleOrder: 5 }),
      1,
    );
    assert.equal(
      extractA1ModuleNumber({ lessonId: "a1-introduce-yourself", moduleOrder: 5 }),
      1,
    );
    assert.equal(
      extractA1ModuleNumber({ moduleId: "english-a1-m5-daily-life" }),
      5,
    );
    assert.equal(
      extractA1ModuleNumber({ lessonId: "a1-m7-u2-l2-cant-make-it" }),
      7,
    );
    assert.equal(
      extractA1ModuleNumber({ moduleId: "A1.M3" }),
      3,
    );
    assert.equal(
      extractA1ModuleNumber({ moduleNumber: 8, lessonId: "custom-lesson" }),
      8,
    );
  });

  it("maps CEFR and A1 module progress to scaffolding stages", () => {
    assert.equal(resolveScaffoldingStage("PRE_A1", 1), "a1_early");
    assert.equal(resolveScaffoldingStage("A1", null), "a1_early");
    assert.equal(resolveScaffoldingStage("A1", 1), "a1_early");
    assert.equal(resolveScaffoldingStage("A1", 4), "a1_early");
    assert.equal(resolveScaffoldingStage("A1", 5), "a1_late");
    assert.equal(resolveScaffoldingStage("A1", 8), "a1_late");
    assert.equal(resolveScaffoldingStage("A2", 1), "a2");
    assert.equal(resolveScaffoldingStage("B1", 1), "immersion");
    assert.equal(resolveScaffoldingStage("C2", null), "immersion");
  });

  it("resolves default UI locale and respects manual override", () => {
    assert.equal(
      resolveDefaultLearnerUiLocale({ cefrLevel: "A1", sourceLanguage: "es-DO" }),
      "es",
    );
    assert.equal(
      resolveDefaultLearnerUiLocale({ cefrLevel: "A1", sourceLanguage: "es-MX", uiLocale: "en", uiLocaleOverride: true }),
      "en",
    );
    assert.equal(
      resolveDefaultLearnerUiLocale({ cefrLevel: "A2", sourceLanguage: "es-PR" }),
      "en",
    );
    assert.equal(
      resolveDefaultLearnerUiLocale({ cefrLevel: "A2", sourceLanguage: "es-CO", uiLocale: "es", uiLocaleOverride: true }),
      "es",
    );
    assert.equal(
      resolveDefaultLearnerUiLocale({ cefrLevel: "A1", sourceLanguage: "fr-FR" }),
      "en",
    );
  });
});

describe("Core bypassZeroBeginnerPlacement", () => {
  it("writes A1 zero-beginner defaults and Basic trial guardrails for free users", async () => {
    const { db, store } = createInMemoryFirestore();
    const result = await bypassZeroBeginnerPlacement("learner_free_1", null, "es-DO", {
      email: "free@example.com",
      goal: "daily_life",
      databaseOverride: db,
      skipCurriculumProvision: true,
      skipIntelligenceRefresh: true,
    });

    assert.equal(result.assessedLevel, "A1");
    assert.equal(result.placementMode, "zero_beginner_bypass");
    assert.equal(result.uiLocale, "es");
    assert.equal(result.uiLocaleOverride, false);
    assert.equal(result.subscriptionTier, "basic");
    assert.deepEqual(result.unlockedModules, ["A1.M1", "A1.M2", "A1.M3"]);
    assert.deepEqual(result.trialUsageLimits, { maxAiTurns: 40, maxVoiceMinutes: 15 });
    assert.equal(result.recommendedCourseId, "english-a1-foundations");
    assert.equal(result.recommendedLessonId, "a1-introduce-yourself");

    const userDoc = store.get("users/learner_free_1");
    assert.equal(userDoc?.assessedLevel, "A1");
    assert.equal(userDoc?.placementMode, "zero_beginner_bypass");
    assert.equal(userDoc?.uiLocale, "es");
    assert.equal(userDoc?.subscriptionTier, "basic");
    assert.deepEqual(userDoc?.unlockedModules, ["A1.M1", "A1.M2", "A1.M3"]);
    assert.deepEqual(userDoc?.trialUsageLimits, { maxAiTurns: 40, maxVoiceMinutes: 15 });

    const profileDoc = store.get("learner-profiles/learner_free_1");
    assert.equal((profileDoc?.placement as { placementMode?: string })?.placementMode, "zero_beginner_bypass");
    assert.equal((profileDoc?.preferences as { uiLocale?: string })?.uiLocale, "es");

    const evidenceKeys = [...store.keys()].filter((k) => k.startsWith("learning-evidence/"));
    assert.equal(evidenceKeys.length, 1);
    const ev = store.get(evidenceKeys[0]!) as { provenance?: { method?: string } };
    assert.equal(ev?.provenance?.method, "learner_reported");
  });

  it("never downgrades or overwrites paid subscriptionTier, planKey, or unlocks", async () => {
    for (const paidSeed of [
      { subscriptionTier: "plus", planKey: "learn_plus", unlockedModules: ["A1.M1", "B1.M2"], trialUsageLimits: { maxAiTurns: 300, maxVoiceMinutes: 60 } },
      { subscriptionTier: "ultra", planKey: "ultra", unlockedModules: ["A2.M4"], trialUsageLimits: { maxAiTurns: 1000, maxVoiceMinutes: 180 } },
      { subscriptionTier: "business", planKey: "business", unlockedModules: ["C1.M1"] },
    ]) {
      const uid = `learner_paid_${paidSeed.subscriptionTier}`;
      const { db, store } = createInMemoryFirestore({
        [`users/${uid}`]: {
          ...paidSeed,
          paddleCustomerId: "ctm_keep_me",
        },
      });

      const result = await bypassZeroBeginnerPlacement(uid, "org_custom", "es-CO", {
        databaseOverride: db,
        skipCurriculumProvision: true,
        skipIntelligenceRefresh: true,
      });

      assert.equal(result.subscriptionTier, paidSeed.subscriptionTier);
      assert.equal(result.placementMode, "zero_beginner_bypass");
      assert.equal(result.uiLocale, "es");
      for (const mod of [...paidSeed.unlockedModules, "A1.M1", "A1.M2", "A1.M3"]) {
        assert.equal(result.unlockedModules.includes(mod), true);
      }

      const saved = store.get(`users/${uid}`);
      assert.equal(saved?.subscriptionTier, paidSeed.subscriptionTier);
      assert.equal(saved?.planKey, paidSeed.planKey);
      assert.equal(saved?.paddleCustomerId, "ctm_keep_me");
      if (paidSeed.trialUsageLimits) {
        assert.deepEqual(saved?.trialUsageLimits, paidSeed.trialUsageLimits);
      }
      assert.equal(store.get(`organizations/org_custom/members/${uid}`)?.role, "student");
    }
  });
});
