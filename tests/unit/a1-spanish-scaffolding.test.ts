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
import {
  buildLearnTutorSystemInstruction,
  evaluateRoleplayGoalProgress,
} from "../../packages/backend/src/learn-tutor.server";
import type { AIRoleplayCapability, TeacherInterventionBrief } from "@lurexa/types";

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
      extractA1ModuleNumber({ lessonId: "a1-ask-your-name", moduleOrder: 5 }),
      1,
    );
    assert.equal(
      extractA1ModuleNumber({ lessonId: "a1-countries-identity", moduleOrder: 5 }),
      1,
    );
    assert.equal(
      extractA1ModuleNumber({ lessonId: "a1-student-worker", moduleOrder: 5 }),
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
        [`organizations/org_custom/members/${uid}`]: {
          userId: uid,
          orgId: "org_custom",
          role: "student",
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

  it("blocks arbitrary self-enrollment into non-default organizations without existing membership", async () => {
    const { db, store } = createInMemoryFirestore();
    await assert.rejects(
      () =>
        bypassZeroBeginnerPlacement("learner_attacker", "org_business_victim", "es-DO", {
          databaseOverride: db,
          skipCurriculumProvision: true,
          skipIntelligenceRefresh: true,
        }),
      /Not authorized to enroll into the requested organization/i,
    );
    assert.equal(store.get("organizations/org_business_victim/members/learner_attacker"), undefined);

    await assert.rejects(
      () =>
        bypassZeroBeginnerPlacement("learner_attacker", "bad/org", "es-DO", {
          databaseOverride: db,
          skipCurriculumProvision: true,
          skipIntelligenceRefresh: true,
        }),
      /Invalid organization identifier/i,
    );
  });

  it("respects active billing_entitlements even when users.subscriptionTier is missing, and treats teach_starter as non-paid", async () => {
    const paidEnt = createInMemoryFirestore({
      "billing_entitlements/learner_ent": {
        status: "active",
        planKey: "learn_plus",
      },
    });
    const entResult = await bypassZeroBeginnerPlacement("learner_ent", null, "es-DO", {
      databaseOverride: paidEnt.db,
      skipCurriculumProvision: true,
      skipIntelligenceRefresh: true,
    });
    assert.equal(entResult.trialUsageLimits, undefined);
    assert.equal(paidEnt.store.get("users/learner_ent")?.trialUsageLimits, undefined);

    const starter = createInMemoryFirestore({
      "users/learner_starter": {
        planKey: "teach_starter",
      },
    });
    const starterResult = await bypassZeroBeginnerPlacement("learner_starter", null, "es-DO", {
      databaseOverride: starter.db,
      skipCurriculumProvision: true,
      skipIntelligenceRefresh: true,
    });
    assert.deepEqual(starterResult.trialUsageLimits, { maxAiTurns: 40, maxVoiceMinutes: 15 });
    assert.equal(starter.store.get("users/learner_starter")?.planKey, "teach_starter");
  });
});

function makeCapability(cefr: AIRoleplayCapability["cefr"]): AIRoleplayCapability {
  return {
    id: "cap_scaffold_test",
    schemaVersion: "1",
    kind: "ai_roleplay",
    stage: "CONVERSATION",
    title: "First Greeting",
    instructions: "Greet and share your name.",
    competencyIds: ["EN.A1.SPEAK.INTRODUCE_SELF"],
    estimatedMinutes: 3,
    required: true,
    cefr,
    language: "en-US",
    correctionPolicy: "gentle_recast",
    scenario: {
      role: "Classmate",
      situation: "Meeting before class.",
      learnerGoal: "Say hello and share your name.",
      openingLine: "Hi! What is your name?",
      minimumTurns: 2,
      maximumTurns: 5,
    },
  };
}

describe("Lurexa Mind progressive A1–C2 scaffolding prompt builder", () => {
  it("enforces a1_early (Modules 1–4) with 100% Spanish guidance and Target Language Purity", () => {
    for (const sourceLanguage of ["es-DO", "es-PR", "es-MX", "es-CO"]) {
      const prompt = buildLearnTutorSystemInstruction({
        capability: makeCapability("A1"),
        contextSummary: "CEFR: A1",
        turnIndex: 1,
        moduleNumber: 2,
        sourceLanguage,
      });

      assert.match(prompt, /Scaffolding stage: a1_early\./);
      assert.match(prompt, /Active module: 2\./);
      assert.ok(prompt.includes(`sourceLanguage: ${sourceLanguage}`));
      assert.match(prompt, /100% Spanish/);
      assert.match(prompt, /max 2 short sentences/);
      assert.match(prompt, /no Spanglish/i);
      assert.match(prompt, /100% natural English/);
    }
  });

  it("enforces a1_late (Modules 5–8) starting in simple English first", () => {
    const prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("A1"),
      contextSummary: "CEFR: A1",
      turnIndex: 2,
      moduleNumber: 6,
      sourceLanguage: "es-PR",
    });

    assert.match(prompt, /Scaffolding stage: a1_late\./);
    assert.match(prompt, /Active module: 6\./);
    assert.match(prompt, /simple English first/i);
    assert.match(prompt, /switch to Spanish only when the learner stalls/i);
    assert.match(prompt, /no Spanglish/i);
  });

  it("enforces a2 (85% English) and immersion (B1–C2 100% English)", () => {
    const a2Prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("A2"),
      contextSummary: "CEFR: A2",
      turnIndex: 1,
      sourceLanguage: "es-MX",
    });
    assert.match(a2Prompt, /Scaffolding stage: a2\./);
    assert.match(a2Prompt, /85% English/);
    assert.match(a2Prompt, /concise contrastive transfer clarifications/i);

    const b1Prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("B1"),
      contextSummary: "CEFR: B1",
      turnIndex: 1,
      sourceLanguage: "es-CO",
    });
    assert.match(b1Prompt, /Scaffolding stage: immersion\./);
    assert.match(b1Prompt, /100% English unless explainInL1 is explicitly triggered/);
  });

  it("handles explainInL1: true with concise Spanish guidance + 1 clean English example", () => {
    const prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("B1"),
      contextSummary: "CEFR: B1",
      turnIndex: 2,
      sourceLanguage: "es-DO",
      explainInL1: true,
    });

    assert.match(prompt, /EXPLAIN_IN_L1 ACTIVE/);
    assert.match(prompt, /max 3 lines/);
    assert.match(prompt, /1 clean English example/);
    assert.match(prompt, /zero Spanish words/);
  });

  it("does not force 100% Spanish instructions for explicit non-Spanish L1 learners without explainInL1", () => {
    const prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("A1"),
      contextSummary: "CEFR: A1",
      turnIndex: 1,
      moduleNumber: 1,
      sourceLanguage: "fr-FR",
    });

    assert.match(prompt, /NON-SPANISH L1 CALIBRATION/);
    assert.equal(prompt.includes("Write all task instructions, contrastive grammar tips (max 2 short sentences), and error feedback in 100% Spanish"), false);
  });

  it("keeps AUTHORITATIVE HUMAN TEACHER OVERRIDE strictly at index 0 above scaffolding rules", () => {
    const override: TeacherInterventionBrief = {
      id: "int_1",
      learnerId: "learner_1",
      organizationId: "org_1",
      teacherId: "teacher_1",
      courseId: "english-a1-foundations",
      status: "responded",
      recentLessonId: null,
      evidenceSummary: {
        recentEvidenceTypes: ["spoken_evidence"],
        recentActivityIds: [],
        latestEvidenceAt: "2026-12-30T00:00:00.000Z",
      },
      learningSignals: {
        recommendations: ["Reinforce final /s/"],
        activeTargets: ["coda_weakening"],
      },
      createdAt: "2026-12-30T00:00:00.000Z",
      authority: "human_teacher",
      overrideStatus: "active",
      expiresAfterSessions: 3,
      sessionsElapsed: 0,
      teacherInterventionNote: "Reinforce final /s/ gently.",
      targetPhonemesOrPatterns: ["coda_weakening"],
    };

    const prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("A1"),
      contextSummary: "CEFR: A1",
      turnIndex: 1,
      moduleNumber: 1,
      sourceLanguage: "es-DO",
      activeTeacherOverrides: [override],
    });

    assert.equal(prompt.startsWith("### AUTHORITATIVE HUMAN TEACHER OVERRIDE"), true);
    assert.ok(prompt.indexOf("### AUTHORITATIVE HUMAN TEACHER OVERRIDE") < prompt.indexOf("### PROGRESSIVE L1-TO-L2 SCAFFOLDING LADDER"));
  });

  it("defaults unset sourceLanguage to neutral und instead of forcing Spanish", () => {
    const prompt = buildLearnTutorSystemInstruction({
      capability: makeCapability("A1"),
      contextSummary: "CEFR: A1",
      turnIndex: 1,
      moduleNumber: 1,
      sourceLanguage: null,
    });

    assert.match(prompt, /sourceLanguage: und\./);
    assert.match(prompt, /NON-SPANISH L1 CALIBRATION/);
    assert.equal(prompt.includes("100% Spanish"), false);
  });

  it("excludes explainInL1 support requests from substantive turns and roleplay goal achievement", () => {
    const evaluation = evaluateRoleplayGoalProgress({
      capability: makeCapability("A1"),
      transcript: [
        { sender: "tutor", text: "Hi! What is your name?", timestamp: "t0" },
        { sender: "learner", text: "Explicar en español", timestamp: "t1", isSupportRequest: true },
        { sender: "tutor", text: "Responde con tu nombre.", timestamp: "t2", isSupportRequest: true },
        { sender: "learner", text: "Explicar en español", timestamp: "t3", isSupportRequest: true },
        { sender: "tutor", text: "Ejemplo: My name is Ana.", timestamp: "t4", isSupportRequest: true },
      ],
    });

    assert.equal(evaluation.goalAchieved, false);
    assert.match(evaluation.goalProgressSummary, /0\/2 substantive turns/);
  });
});
