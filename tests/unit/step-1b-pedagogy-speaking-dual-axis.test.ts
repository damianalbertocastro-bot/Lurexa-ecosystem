import "../../packages/backend/node_modules/fake-indexeddb/auto/index.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  AIRoleplayCapability,
  EducatorProfile,
  MindSuggestionCalibrationRecord,
  T1CapstoneSubmission,
  TeachCredentialAward,
} from "../../packages/types/src";
import {
  buildGraduatedRoleplayHint,
  buildLearnTutorAudioSystemInstruction,
  evaluateRoleplayGoalProgress,
} from "../../packages/backend/src/learn-tutor.server";
import { evidenceCompletesCapability } from "../../packages/backend/src/required-learning-capabilities.server";
import { evaluateA1OralDefenseDeterministicRubric } from "../../packages/backend/src/a1-capstone.server";
import { TeachT1Service } from "../../packages/backend/src/teach-t1.service";
import { recordHumanTeacherT1Verdict } from "../../packages/backend/src/teach-t1-review.server";
import {
  extractRecentHomeworkMistakesFromEvidence,
  getCefrWeakSkillThreshold,
  synthesizeThinkingBubblesFromEvidence,
} from "../../packages/backend/src/mind-thinking-bubbles.server";
import { A1_CURRICULUM_VERSION, buildA1ProductionCurriculum } from "../../packages/backend/src/a1-production-curriculum.server";
import { A2_CURRICULUM_VERSION, buildA2ProductionCurriculum } from "../../packages/backend/src/a2-production-curriculum.server";
import { B1_CURRICULUM_VERSION, buildB1ProductionCurriculum } from "../../packages/backend/src/b1-production-curriculum.server";
import { B2_CURRICULUM_VERSION, buildB2ProductionCurriculum } from "../../packages/backend/src/b2-production-curriculum.server";
import { C1_CURRICULUM_VERSION, buildC1ProductionCurriculum } from "../../packages/backend/src/c1-production-curriculum.server";
import { C2_CURRICULUM_VERSION, buildC2ProductionCurriculum } from "../../packages/backend/src/c2-production-curriculum.server";
import {
  SPECIALIZED_TRACK_BUNDLE_VERSION,
  buildAllSpecializedTrackBundles,
} from "../../packages/backend/src/specialized-tracks-runtime.server";
import { TEACH_MVP_CREDENTIALS } from "../../packages/backend/src/teach-catalog";
import { evaluateDualAxisTeachReadiness } from "../../packages/backend/src/teach-credential";
import { evaluateGuidedRosterEligibilityFromProfile } from "../../packages/backend/src/educator-access.server";

function makeRoleplayCapability(): AIRoleplayCapability {
  return {
    schemaVersion: "1",
    id: "rp-step-1b",
    kind: "ai_roleplay",
    stage: "CONVERSATION",
    title: "Scheduling a Support Call",
    instructions: "Confirm the issue and propose a callback window.",
    competencyIds: ["EN.A2.CONV.PLAN_CALL"],
    estimatedMinutes: 4,
    required: true,
    cefr: "A1",
    language: "English",
    correctionPolicy: "post_turn_salient",
    scenario: {
      role: "friendly colleague",
      situation: "Confirm a meeting time and polite clarification.",
      learnerGoal: "Share your name, propose a schedule time, and confirm politely.",
      openingLine: "Hi! When are you free to talk?",
      minimumTurns: 2,
      maximumTurns: 3,
      goalCriteria: [
        "Share your availability schedule",
        "Confirm the callback appointment",
        "Ask a polite clarification question",
      ],
      scaffoldingChips: ["Are you free tomorrow at ten?"],
    },
  };
}

describe("Step 1B — AI Tutor Goal Integrity, Audio Guardrails & Graduated Hints", () => {
  it("blocks auto-completion at maximumTurns when goalAchieved is false", () => {
    const capability = makeRoleplayCapability();
    const transcript = [
      { sender: "tutor" as const, text: "Hi! When are you free?", timestamp: "t0" },
      { sender: "learner" as const, text: "Hello there friend", timestamp: "t1" },
      { sender: "learner" as const, text: "Yes okay thanks", timestamp: "t2" },
      { sender: "learner" as const, text: "Maybe later today", timestamp: "t3" },
      { sender: "learner" as const, text: "Good talking friend", timestamp: "t4" },
    ];

    const result = evaluateRoleplayGoalProgress({ capability, transcript });
    assert.equal(result.goalAchieved, false, "Reaching/exceeding maximumTurns without meeting criteria must NOT auto-complete");
  });

  it("enforces goalAchieved === true in evidenceCompletesCapability when boolean is present", () => {
    const capability = makeRoleplayCapability();
    assert.equal(
      evidenceCompletesCapability(capability, {
        payload: { event: "ai_roleplay.turn", completedMinimumTurns: true, goalAchieved: false },
      }),
      false,
    );
    assert.equal(
      evidenceCompletesCapability(capability, {
        payload: { event: "ai_roleplay.turn", completedMinimumTurns: true, goalAchieved: true },
      }),
      true,
    );
    // Legacy evidence lacking goalAchieved still uses completedMinimumTurns fallback
    assert.equal(
      evidenceCompletesCapability(capability, {
        payload: { event: "ai_roleplay.turn", completedMinimumTurns: true },
      }),
      true,
    );
  });

  it("preserves phaseInstruction, goalCriteria, A1 cap, and anti-accent-erasure guardrails on audio turns", () => {
    const capability = makeRoleplayCapability();
    const prompt = buildLearnTutorAudioSystemInstruction({
      capability,
      contextSummary: "CEFR: A1",
      turnIndex: 1,
    });
    assert.match(prompt, /ESTABLISH:/);
    assert.match(prompt, /Goal completion criteria:/);
    assert.match(prompt, /at most two short tutor sentences/i);
    assert.match(prompt, /NEVER optimize for accent erasure/i);
    assert.match(prompt, /audioFeedback/);
  });

  it("escalates graduated hints cleanly across levels 1, 2, and 3", () => {
    const capability = makeRoleplayCapability();
    const h1 = buildGraduatedRoleplayHint({ capability, transcript: [], requestedLevel: 1 });
    const h2 = buildGraduatedRoleplayHint({ capability, transcript: [], requestedLevel: 2 });
    const h3 = buildGraduatedRoleplayHint({ capability, transcript: [], requestedLevel: 3 });

    assert.equal(h1.level, 1);
    assert.equal(h1.remainingLevels, 2);
    assert.equal(h1.exampleStarter, undefined);

    assert.equal(h2.level, 2);
    assert.equal(h2.remainingLevels, 1);

    assert.equal(h3.level, 3);
    assert.equal(h3.remainingLevels, 0);
    assert.equal(h3.exampleStarter, "Are you free tomorrow at ten?");
  });
});

describe("Step 1B — A1 & T1 Capstone Rubrics & Human Teacher Authority", () => {
  it("scores A1 oral defenses via rubric dimensions without hardcoded 88/90 and requires human_teacher review", () => {
    const weak = evaluateA1OralDefenseDeterministicRubric("hello my name is ana okay okay okay");
    assert.equal(weak.passed, false);
    assert.equal(weak.reviewStatus, "pending_human_review");
    assert.equal(weak.authorityRequired, "human_teacher");
    assert.notEqual(weak.fluency, 70);
    assert.notEqual(weak.intelligibility, 72);

    const strong = evaluateA1OralDefenseDeterministicRubric(
      "Hello! My name is Mateo and I live in Santo Domingo. Every day I work in the morning and study English at night because it helps my career. Could you please repeat that question slowly? Thank you!",
    );
    assert.equal(strong.passed, true);
    assert.ok(strong.score >= 75);
    assert.equal(strong.reviewStatus, "pending_human_review");
    assert.equal(strong.authorityRequired, "human_teacher");
    assert.equal(strong.evaluatorMethod, "deterministic_rubric");
    assert.equal(
      strong.score,
      strong.dimensions.communicativeCompleteness.score
        + strong.dimensions.intelligibilityAndClarity.score
        + strong.dimensions.lexicalAndGrammarControl.score
        + strong.dimensions.interactionAndRepair.score,
    );
  });

  it("rejects >50-char filler in TeachT1Service and passes coherent Dominican-L1 lesson plans as mind_provisional", () => {
    const filler: T1CapstoneSubmission = {
      id: "t1-filler",
      educatorId: "edu-1",
      moduleCode: "T1_COHERENT_LESSON",
      title: "Lesson",
      targetCefr: "A1",
      lessonPlanArtifact: [
        { stage: "assessment_closure", allocatedMinutes: 10, teacherActions: "blah blah blah", studentActions: "stuff stuff", formativeCheckStrategy: "none" },
        { stage: "warmup", allocatedMinutes: 10, teacherActions: "blah blah blah", studentActions: "stuff stuff", formativeCheckStrategy: "none" },
        { stage: "guided_practice", allocatedMinutes: 10, teacherActions: "blah blah blah", studentActions: "stuff stuff", formativeCheckStrategy: "none" },
        { stage: "independent_practice", allocatedMinutes: 10, teacherActions: "blah blah blah", studentActions: "stuff stuff", formativeCheckStrategy: "none" },
      ],
      reflectiveRationale: {
        whyThisObjective: "lorem ipsum lorem ipsum lorem ipsum lorem ipsum lorem ipsum lorem ipsum",
        howL1TransferIsAddressed: "words words words words words words words words words words words words",
        differentiationStrategy: "same thing for everyone",
      },
      status: "submitted",
      createdAt: "2026-12-28T00:00:00.000Z",
      updatedAt: "2026-12-28T00:00:00.000Z",
    };

    const fillerRubric = TeachT1Service.evaluateT1Submission(filler);
    assert.equal(fillerRubric.passed, false);
    assert.ok(fillerRubric.totalScore < 80, `Expected filler < 80, got ${fillerRubric.totalScore}`);
    assert.equal(fillerRubric.reviewStatus, "pending_human_review");
    assert.equal(fillerRubric.authority, "mind_provisional");

    const humanVerdict = recordHumanTeacherT1Verdict({
      provisionalRubric: fillerRubric,
      reviewerActorId: "mentor-1",
      approved: false,
      reviewerNote: "Add observable Bloom verbs, stage order, and Dominican Spanish L1 recasts.",
    });
    assert.equal(humanVerdict.authority, "human_teacher");
    assert.equal(humanVerdict.rubric.reviewStatus, "human_verified");
    assert.equal(humanVerdict.rubric.evaluatorType, "master_trainer");
    assert.equal(humanVerdict.rubric.passed, false);
  });
});

describe("Step 1B — Thinking Bubbles Evidence, CEFR Thresholds & Calibration Loop", () => {
  it("extracts failed Core learning-evidence records into recentHomeworkMistakes", () => {
    const mistakes = extractRecentHomeworkMistakesFromEvidence(
      [
        {
          id: "ev-pass",
          organizationId: "org-1",
          type: "activity_result",
          observedAt: "2026-12-28T10:00:00Z",
          source: { activityId: "a1-ok" },
          payload: { correct: true, competencyIds: ["EN.A1.LISTEN.KEY_DETAILS"] },
        },
        {
          id: "ev-miss",
          organizationId: "org-1",
          type: "assessment_result",
          observedAt: "2026-12-28T11:00:00Z",
          source: { activityId: "a1-listen-quiz" },
          payload: { passed: false, firstAttempt: true, competencyIds: ["EN.A1.LISTEN.PREDICTABLE_EXCHANGES"] },
        },
        {
          id: "ev-other-org",
          organizationId: "org-other",
          type: "activity_result",
          observedAt: "2026-12-28T12:00:00Z",
          source: { activityId: "secret" },
          payload: { correct: false, competencyIds: ["EN.A1.GRAMMAR.BE"] },
        },
      ],
      "org-1",
    );

    assert.equal(mistakes.length, 1);
    assert.equal(mistakes[0]?.id, "ev-miss");
    assert.equal(mistakes[0]?.skill, "listening");
  });

  it("applies CEFR-aware weak-skill thresholds instead of flat 75%", () => {
    assert.equal(getCefrWeakSkillThreshold("A1"), 65);
    assert.equal(getCefrWeakSkillThreshold("B2"), 80);

    const a1Bubbles = synthesizeThinkingBubblesFromEvidence({
      learnerId: "l1",
      organizationId: "org-1",
      learnerProfile: { cefrLevel: "A1", weakSkills: [{ skill: "grammar", score: 68 }] },
    });
    assert.equal(
      a1Bubbles.some((b) => b.sourceType === "homework" && b.targetSkill === "grammar"),
      false,
      "A1 learner at 68% should NOT trigger weak-skill scaffolding (threshold 65%)",
    );

    const b2Bubbles = synthesizeThinkingBubblesFromEvidence({
      learnerId: "l2",
      organizationId: "org-1",
      learnerProfile: { cefrLevel: "B2", weakSkills: [{ skill: "grammar", score: 78 }] },
    });
    assert.equal(
      b2Bubbles.some((b) => b.sourceType === "homework" && b.targetSkill === "grammar"),
      true,
      "B2 learner at 78% SHOULD trigger weak-skill scaffolding (threshold 80%)",
    );
  });

  it("suppresses repeatedly dismissed patterns and boosts accepted patterns via calibrationHistory", () => {
    const calibrationHistory: MindSuggestionCalibrationRecord[] = [
      {
        id: "c1",
        suggestionId: "s1",
        learnerId: "l1",
        organizationId: "org-1",
        teacherActorId: "t1",
        action: "dismiss",
        wasEdited: false,
        l1TransferPattern: "s_cluster_epenthesis",
        createdAt: "2026-12-28T01:00:00Z",
      },
      {
        id: "c2",
        suggestionId: "s2",
        learnerId: "l1",
        organizationId: "org-1",
        teacherActorId: "t1",
        action: "dismiss",
        wasEdited: false,
        l1TransferPattern: "s_cluster_epenthesis",
        createdAt: "2026-12-28T02:00:00Z",
      },
      {
        id: "c3",
        suggestionId: "s3",
        learnerId: "l1",
        organizationId: "org-1",
        teacherActorId: "t1",
        action: "accept",
        wasEdited: false,
        targetSkill: "speaking",
        createdAt: "2026-12-28T03:00:00Z",
      },
    ];

    const bubbles = synthesizeThinkingBubblesFromEvidence({
      learnerId: "l1",
      organizationId: "org-1",
      learnerProfile: {
        cefrLevel: "A2",
        identifiedDominicanTransfers: ["s_cluster_epenthesis"],
      },
      calibrationHistory,
    });

    assert.equal(
      bubbles.some((b) => b.l1TransferPattern === "s_cluster_epenthesis"),
      false,
      "Pattern dismissed twice must be suppressed",
    );
    const retrieval = bubbles.find((b) => b.sourceType === "pre_class_brief");
    assert.ok(retrieval);
    assert.equal(retrieval.confidence, "medium", "Accepted speaking pattern boosts pre_class_brief low -> medium");
  });
});

describe("Step 1B — Speaking Gate, curriculumVersion & IndexedDB Retry Queue", () => {
  it("stamps curriculumVersion and enforces required unscripted speaking/roleplay across A1-C2 and all 6 Career Tracks", () => {
    const levelBundles = [
      { expectedVersion: A1_CURRICULUM_VERSION, bundle: buildA1ProductionCurriculum() },
      { expectedVersion: A2_CURRICULUM_VERSION, bundle: buildA2ProductionCurriculum() },
      { expectedVersion: B1_CURRICULUM_VERSION, bundle: buildB1ProductionCurriculum() },
      { expectedVersion: B2_CURRICULUM_VERSION, bundle: buildB2ProductionCurriculum() },
      { expectedVersion: C1_CURRICULUM_VERSION, bundle: buildC1ProductionCurriculum() },
      { expectedVersion: C2_CURRICULUM_VERSION, bundle: buildC2ProductionCurriculum() },
    ];

    for (const { expectedVersion, bundle } of levelBundles) {
      assert.equal(bundle.course.curriculumVersion, expectedVersion);
      for (const mod of bundle.modules) {
        const modLessons = bundle.lessons.filter((lesson) => lesson.moduleId === mod.id);
        let requiredSpeakingInModule = 0;
        for (const lesson of modLessons) {
          assert.equal(lesson.curriculumVersion, expectedVersion);
          const extensionIds = new Set(lesson.extensionBlockIds ?? []);
          for (const block of lesson.contentBlocks) {
            const cap = block.data.capability as { kind?: string; required?: boolean } | undefined;
            if (
              cap
              && cap.required === true
              && (cap.kind === "recorded_speaking" || cap.kind === "ai_roleplay")
              && !extensionIds.has(block.id)
            ) {
              requiredSpeakingInModule += 1;
            }
          }
        }
        assert.ok(
          requiredSpeakingInModule >= 1,
          `Module ${mod.id} must have >=1 required speaking/roleplay block outside extensionBlockIds`,
        );
      }
    }

    const trackBundles = buildAllSpecializedTrackBundles();
    assert.equal(trackBundles.length, 6);
    for (const trackBundle of trackBundles) {
      assert.equal(trackBundle.course.curriculumVersion, SPECIALIZED_TRACK_BUNDLE_VERSION);
      for (const lesson of trackBundle.lessons) {
        assert.equal(lesson.curriculumVersion, SPECIALIZED_TRACK_BUNDLE_VERSION);
        const extensionIds = new Set(lesson.extensionBlockIds ?? []);
        assert.equal(lesson.contentBlocks.length, 7);
        const requiredSpeaking = lesson.contentBlocks.filter((block) => {
          const cap = block.data.capability as { kind?: string; required?: boolean } | undefined;
          return (
            cap
            && cap.required === true
            && (cap.kind === "recorded_speaking" || cap.kind === "ai_roleplay")
            && !extensionIds.has(block.id)
          );
        });
        assert.equal(requiredSpeaking.length, 2, `Track lesson ${lesson.id} must require both roleplay and recorded speaking`);
      }
    }
  });

  it("queues offline and mic-unavailable speaking retries with masteryGranted: false and never auto-clears awaiting_recording", async () => {
    const { localDb } = await import("../../packages/backend/src/offline-db");
    const { OfflineSyncService } = await import("../../packages/backend/src/offline-sync.service");
    await localDb.deferredSpeakingQueue.clear();

    const micId = await OfflineSyncService.enqueueDeferredSpeakingRetry({
      learnerId: "learner-q1",
      courseId: "english-a2-everyday-conversations",
      lessonId: "a2-m1-lesson-3",
      activityId: "a2-m1-lesson-3-speaking-cap",
      competencyIds: ["EN.A2.SPEAK.TEST"],
      reason: "mic_unavailable",
      prompt: "Describe your routine.",
    });

    const micItems = await OfflineSyncService.listDeferredSpeakingRetries({
      courseId: "english-a2-everyday-conversations",
      lessonId: "a2-m1-lesson-3",
    });
    assert.equal(micItems.length, 1);
    assert.equal(micItems[0]?.id, micId);
    assert.equal(micItems[0]?.status, "awaiting_recording");
    assert.equal(micItems[0]?.masteryGranted, false);

    // Offline sync attempt with no audioBlob must never delete awaiting_recording items
    await OfflineSyncService.processPendingSyncQueue();
    const stillWaiting = await OfflineSyncService.listDeferredSpeakingRetries({ learnerId: "learner-q1" });
    assert.equal(stillWaiting.length, 1);
    assert.equal(stillWaiting[0]?.masteryGranted, false);

    // Resolving after real evaluation removes it cleanly
    await OfflineSyncService.resolveDeferredSpeakingRetry(micId);
    const afterResolve = await OfflineSyncService.listDeferredSpeakingRetries({ learnerId: "learner-q1" });
    assert.equal(afterResolve.length, 0);
  });
});

describe("Step 1B — Dual-Axis Teach Scoping (B1+ T1-T2 vs B2+ English & Guided Roster)", () => {
  it("grants B1 educators T1-T2 pedagogy micro-credential eligibility while blocking English cert and Guided rosters until B2+", () => {
    const b1Profile: EducatorProfile = {
      userId: "edu-b1",
      displayName: "B1 Educator",
      email: "b1@example.test",
      status: "approved",
      verifiedCefrLevel: "B1",
      verifiedCompetencies: [],
      createdAt: "2026-12-28T00:00:00.000Z",
      updatedAt: "2026-12-28T00:00:00.000Z",
    };
    const b2Profile: EducatorProfile = {
      ...b1Profile,
      userId: "edu-b2",
      verifiedCefrLevel: "B2",
    };
    const awards: TeachCredentialAward[] = [
      {
        id: "a1",
        credentialId: "t1-the-first-coherent-lesson",
        userId: "edu-b1",
        awardedAt: "2026-12-28T00:00:00.000Z",
        awardedBy: "sys",
        evidenceIds: ["ev-1"],
      },
      {
        id: "a2",
        credentialId: "t2-pronunciation-clearer-instruction",
        userId: "edu-b1",
        awardedAt: "2026-12-28T00:00:00.000Z",
        awardedBy: "sys",
        evidenceIds: ["ev-2"],
      },
    ];

    const b1Readiness = evaluateDualAxisTeachReadiness(b1Profile, awards, TEACH_MVP_CREDENTIALS);
    assert.equal(b1Readiness.pedagogyMicroCredentials.eligibleForT1T2, true);
    assert.deepEqual(b1Readiness.pedagogyMicroCredentials.earnedCredentialIds, [
      "t1-the-first-coherent-lesson",
      "t2-pronunciation-clearer-instruction",
    ]);
    assert.equal(b1Readiness.englishTeachingAndGuidedRoster.eligibleForEnglishTeachingCertification, false);
    assert.equal(b1Readiness.englishTeachingAndGuidedRoster.eligibleForGuidedRoster, false);

    const b2Readiness = evaluateDualAxisTeachReadiness(b2Profile, [], TEACH_MVP_CREDENTIALS);
    assert.equal(b2Readiness.pedagogyMicroCredentials.eligibleForT1T2, true);
    assert.equal(b2Readiness.englishTeachingAndGuidedRoster.eligibleForEnglishTeachingCertification, true);
    assert.equal(b2Readiness.englishTeachingAndGuidedRoster.eligibleForGuidedRoster, true);

    const b1Roster = evaluateGuidedRosterEligibilityFromProfile({ userId: "edu-b1", verifiedCefrLevel: "B1" });
    assert.equal(b1Roster.eligibleForT1T2PedagogyMicroCredentials, true);
    assert.equal(b1Roster.eligibleForGuidedRoster, false);
    assert.equal(b1Roster.reason, "cefr_below_b2_for_guided_roster");

    const b2Roster = evaluateGuidedRosterEligibilityFromProfile({ userId: "edu-b2", verifiedCefrLevel: "B2" });
    assert.equal(b2Roster.eligibleForGuidedRoster, true);
    assert.equal(b2Roster.reason, "eligible");

    const suspendedRoster = evaluateGuidedRosterEligibilityFromProfile({
      userId: "edu-b2",
      verifiedCefrLevel: "B2",
      suspended: true,
    });
    assert.equal(suspendedRoster.eligibleForGuidedRoster, false);
    assert.equal(suspendedRoster.eligibleForT1T2PedagogyMicroCredentials, false);
    assert.equal(suspendedRoster.reason, "suspended_educator");
  });
});
