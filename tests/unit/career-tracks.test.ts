import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CAREER_TRACK_COACH_PACKS,
  CAREER_TRACK_ROADMAP_PREVIEWS,
  CoachCatalogService,
  MindRecommendationService,
  SPECIALIZED_INDUSTRY_TRACKS,
  compareCefrRank,
  getTrackBySlug,
  getTrackReadinessQuizForClient,
  getTracksForCefrLevel,
  gradeTrackReadinessQuiz,
  resolveSpecializedTrack,
} from "../../packages/backend/src";
import {
  buildAllSpecializedTrackBundles,
  buildSpecializedTrackCourseBundle,
  isSpecializedTrackCourseId,
} from "../../packages/backend/src/specialized-tracks-runtime.server";
import {
  evaluateCoachCareerPackAccess,
  evaluateSpecializedTrackAccess,
} from "../../packages/backend/src/specialized-tracks-access.server";

const PLACEHOLDER_REGEX = /\[(?:Company|verb\+ing|Tech A|Tech B|Role|Name|Product)\]/i;
const ACCENT_ERASURE_REGEX = /\b(?:native[- ]like accent|eliminate (?:your )?accent|sound like a native|erase (?:your )?accent|drop your accent)\b/i;

describe("Career & Industry Tracks catalog, slugs, and pedagogy integrity", () => {
  it("publishes 6 live Career Tracks (36 modules) after Wave 2 graduation", () => {
    assert.equal(SPECIALIZED_INDUSTRY_TRACKS.length, 6);
    for (const track of SPECIALIZED_INDUSTRY_TRACKS) {
      assert.equal(track.modules.length, 6, `${track.id} must have 6 deeply authored modules`);
      assert.equal(track.readinessCheck.length, 4, `${track.id} must have 4 readiness test-out questions`);
    }
    assert.equal(CAREER_TRACK_ROADMAP_PREVIEWS.length, 0);
  });

  it("resolves canonical region-neutral slugs, course IDs, and all legacy DR/Wave-2 slug aliases with zero 404s", () => {
    const cases: Array<[string, string]> = [
      ["career-bpo-cx-support", "track-bpo-call-center"],
      ["bpo-call-center-english-do", "track-bpo-call-center"],
      ["bpo-call-center-english", "track-bpo-call-center"],
      ["dominican-bpo-call-center-english", "track-bpo-call-center"],
      ["career-hospitality-tourism", "track-tourism-hospitality"],
      ["tourism-hospitality-english-do", "track-tourism-hospitality"],
      ["tourism-hospitality-english", "track-tourism-hospitality"],
      ["career-software-nearshore-tech", "track-software-engineering"],
      ["software-engineering-english", "track-software-engineering"],
      ["english-for-software-engineering", "track-software-engineering"],
      ["career-remote-ops-b2b-sales", "track-remote-ops-b2b-sales"],
      ["remote-ops-b2b-sales", "track-remote-ops-b2b-sales"],
      ["career-healthcare-medical-tourism", "track-healthcare-medical-tourism"],
      ["healthcare-medical-tourism", "track-healthcare-medical-tourism"],
      ["roadmap-healthcare-medical-tourism", "track-healthcare-medical-tourism"],
      ["career-logistics-supply-chain", "track-logistics-supply-chain"],
      ["logistics-supply-chain", "track-logistics-supply-chain"],
      ["roadmap-logistics-supply-chain", "track-logistics-supply-chain"],
    ];

    for (const [input, expectedId] of cases) {
      const byResolver = resolveSpecializedTrack(input);
      const bySlug = getTrackBySlug(input);
      assert.equal(byResolver?.id, expectedId, `resolveSpecializedTrack(${input}) must resolve to ${expectedId}`);
      assert.equal(bySlug?.id, expectedId, `getTrackBySlug(${input}) must resolve to ${expectedId}`);
      assert.equal(isSpecializedTrackCourseId(input), true);
    }

    assert.equal(resolveSpecializedTrack("unknown-track-slug"), undefined);
    assert.equal(isSpecializedTrackCourseId("english-a1-foundations"), false);
  });

  it("compares CEFR prerequisites by rank (not string equality)", () => {
    assert.equal(compareCefrRank("A1", "A2") < 0, true);
    assert.equal(compareCefrRank("B1", "A2") > 0, true);
    assert.equal(compareCefrRank("C1", "B1") > 0, true);

    assert.equal(getTracksForCefrLevel("A1").length, 0);
    assert.equal(getTracksForCefrLevel("A2").length, 3);
    assert.equal(getTracksForCefrLevel("B1").length, 6);
    assert.equal(getTracksForCefrLevel("B2").length, 6);
    assert.equal(getTracksForCefrLevel("C2").length, 6);
  });

  it("contains zero bracketed placeholder templates and zero accent-erasure language across all 36 authored modules", () => {
    for (const track of SPECIALIZED_INDUSTRY_TRACKS) {
      for (const mod of track.modules) {
        assert.ok(mod.vocabularyItems.length >= 4, `${mod.id} must have >= 4 authored vocabularyItems`);
        assert.ok(mod.dialogueTurns.length >= 4, `${mod.id} must have >= 4 authored dialogueTurns`);
        assert.ok(mod.minimalPair.wordA && mod.minimalPair.wordB && mod.minimalPair.ipaA && mod.minimalPair.ipaB);
        assert.ok(mod.workplaceReading.options.includes(mod.workplaceReading.correctAnswer));
        assert.ok(mod.rolePlayScenarios[0]?.openingLine && mod.rolePlayScenarios[0]?.twistPrompt);

        const serialized = JSON.stringify(mod);
        assert.equal(
          PLACEHOLDER_REGEX.test(serialized),
          false,
          `Found unfilled bracket placeholder in ${mod.id}`,
        );
        assert.equal(
          ACCENT_ERASURE_REGEX.test(serialized),
          false,
          `Found accent-erasure wording in ${mod.id}`,
        );
      }
    }
  });
});

describe("Career Track Runtime Lesson Builder, Mind recommendations, and Coach Packs", () => {
  it("builds 36 playable 7-block lessons with clean competency IDs (no spaces or ampersands)", () => {
    const bundles = buildAllSpecializedTrackBundles("es-DO");
    assert.equal(bundles.length, 6);

    for (const bundle of bundles) {
      assert.equal(bundle.lessons.length, 6);
      assert.equal(bundle.course.id, bundle.track.id);
      for (const lesson of bundle.lessons) {
        assert.equal(lesson.contentBlocks.length, 7, `${lesson.id} must contain 7 pedagogical blocks`);
        for (const cid of lesson.competencyIds ?? []) {
          assert.equal(/\s|&/.test(cid), false, `Invalid competency ID '${cid}' in ${lesson.id}`);
        }
        for (const block of lesson.contentBlocks) {
          const cap = block.data.capability as { competencyIds?: string[] } | undefined;
          const act = block.data.activity as { competencyIds?: string[] } | undefined;
          for (const cid of [...(cap?.competencyIds ?? []), ...(act?.competencyIds ?? [])]) {
            assert.equal(/\s|&/.test(cid), false, `Invalid block competency ID '${cid}' in ${lesson.id}/${block.id}`);
          }
        }
      }
    }

    const legacyBundle = buildSpecializedTrackCourseBundle("bpo-call-center-english-do", "es-MX");
    assert.equal(legacyBundle?.course.id, "track-bpo-call-center");
    const healthcareBundle = buildSpecializedTrackCourseBundle("career-healthcare-medical-tourism", "es-CO");
    assert.equal(healthcareBundle?.course.id, "track-healthcare-medical-tourism");
    const logisticsBundle = buildSpecializedTrackCourseBundle("career-logistics-supply-chain", "es-DO");
    assert.equal(logisticsBundle?.course.id, "track-logistics-supply-chain");
  });

  it("derives 36 Career Track Coach speaking packs resolvable via CoachCatalogService.getPackById", () => {
    assert.equal(CAREER_TRACK_COACH_PACKS.length, 36);
    for (const track of SPECIALIZED_INDUSTRY_TRACKS) {
      const packsForTrack = CoachCatalogService.getCareerTrackPacks(track.slug);
      assert.equal(packsForTrack.length, 6, `${track.slug} must have 6 Coach speaking packs`);
      for (const mod of track.modules) {
        const pack = CoachCatalogService.getPackById(`coach-track-${mod.id}`);
        assert.ok(pack, `Expected Coach pack coach-track-${mod.id}`);
        assert.equal(pack.trackId, track.id);
        assert.equal(pack.trackSlug, track.slug);
        assert.ok(pack.openingLine.length > 10);
        assert.ok(Boolean(pack.twistPrompt && pack.twistPrompt.length > 10));
      }
    }
  });

  it("MindRecommendationService only recommends canonical Career Track slugs that resolve cleanly", () => {
    const rec = MindRecommendationService.generatePlacementEcosystemPlan({
      cefrLevel: "B1",
      overallScorePercent: 78,
      identifiedDominicanTransfers: ["coda_weakening"],
      priorityReinforcements: ["speaking"],
    });
    assert.equal(rec.recommendedCareerTracks.length, 6);
    for (const item of rec.recommendedCareerTracks) {
      const resolved = getTrackBySlug(item.slug);
      assert.ok(resolved, `Mind recommended unresolvable slug: ${item.slug}`);
      assert.equal(resolved.slug, item.slug, "Mind must recommend canonical slug");
      assert.equal(item.status, "unlocked");
    }
  });
});

describe("Core Career Track Access Policy & Career Readiness Test-Out Grading", () => {
  const bpoTrack = resolveSpecializedTrack("career-bpo-cx-support")!;
  const softwareTrack = resolveSpecializedTrack("career-software-nearshore-tech")!;

  it("enforces CEFR prerequisite before subscription tier and allows Career Readiness Test-Out bypass", () => {
    const lockedByCefr = evaluateSpecializedTrackAccess({
      track: bpoTrack,
      cefrLevel: "A1",
      effectiveTier: "ULTRA",
      hasBusinessLearnAccess: false,
      selectedPlusTrackId: bpoTrack.id,
      passedReadinessTrackIds: [],
    });
    assert.equal(lockedByCefr.isUnlocked, false);
    assert.equal(lockedByCefr.status, "locked_level");
    assert.equal(lockedByCefr.canTakeReadinessTest, true);

    const unlockedViaReadiness = evaluateSpecializedTrackAccess({
      track: bpoTrack,
      cefrLevel: "A1",
      effectiveTier: "ULTRA",
      hasBusinessLearnAccess: false,
      selectedPlusTrackId: bpoTrack.id,
      passedReadinessTrackIds: [bpoTrack.id],
    });
    assert.equal(unlockedViaReadiness.isUnlocked, true);
    assert.equal(unlockedViaReadiness.status, "unlocked");
    assert.equal(unlockedViaReadiness.unlockedViaReadinessTest, true);
  });

  it("enforces Owner Decision A1: BASIC and PLUS/LEARN_PLUS locked; ULTRA, GUIDED, SCHOOL_STUDENT_UPGRADE, and Business unlock all 6 tracks", () => {
    const basicEval = evaluateSpecializedTrackAccess({
      track: bpoTrack,
      cefrLevel: "B1",
      effectiveTier: "BASIC",
      hasBusinessLearnAccess: false,
      selectedPlusTrackId: bpoTrack.id,
      passedReadinessTrackIds: [],
    });
    assert.equal(basicEval.isUnlocked, false);
    assert.equal(basicEval.status, "locked_tier");
    assert.equal(basicEval.canSelectAsPlusTrack, false);

    const plusLegacyEval = evaluateSpecializedTrackAccess({
      track: bpoTrack,
      cefrLevel: "B1",
      effectiveTier: "PLUS",
      subscribedProduct: "LEARN",
      hasBusinessLearnAccess: false,
      selectedPlusTrackId: bpoTrack.id,
      passedReadinessTrackIds: [],
    });
    assert.equal(plusLegacyEval.isUnlocked, false);
    assert.equal(plusLegacyEval.status, "locked_tier");
    assert.equal(plusLegacyEval.canSelectAsPlusTrack, false);

    const learnPlusEval = evaluateSpecializedTrackAccess({
      track: softwareTrack,
      cefrLevel: "B1",
      effectiveTier: "PLUS",
      subscribedProduct: "LEARN",
      planKey: "learn_plus",
      hasBusinessLearnAccess: false,
      selectedPlusTrackId: softwareTrack.id,
      passedReadinessTrackIds: [],
    });
    assert.equal(learnPlusEval.isUnlocked, false);
    assert.equal(learnPlusEval.status, "locked_tier");
    assert.equal(learnPlusEval.canSelectAsPlusTrack, false);

    const fullAccessProfiles = [
      {
        label: "ULTRA",
        effectiveTier: "ULTRA" as const,
        planKey: "ultra",
        hasBusinessLearnAccess: false,
      },
      {
        label: "GUIDED (guided_pod)",
        effectiveTier: "ULTRA" as const,
        planKey: "guided_pod",
        hasBusinessLearnAccess: false,
      },
      {
        label: "SCHOOL_STUDENT_UPGRADE",
        effectiveTier: "PLUS" as const,
        planKey: "school_student_upgrade",
        hasBusinessLearnAccess: false,
      },
      {
        label: "Business Learn contract",
        effectiveTier: "BASIC" as const,
        planKey: "basic",
        hasBusinessLearnAccess: true,
      },
    ];

    for (const profile of fullAccessProfiles) {
      for (const track of SPECIALIZED_INDUSTRY_TRACKS) {
        const evaluation = evaluateSpecializedTrackAccess({
          track,
          cefrLevel: "B2",
          effectiveTier: profile.effectiveTier,
          planKey: profile.planKey,
          hasBusinessLearnAccess: profile.hasBusinessLearnAccess,
          passedReadinessTrackIds: [],
        });
        assert.equal(
          evaluation.isUnlocked,
          true,
          `${profile.label} must unlock ${track.id}`,
        );
        assert.equal(evaluation.status, "unlocked");
      }
    }
  });

  it("evaluates evaluateCoachCareerPackAccess per Owner Decision A1 (Coach Plus BPO+Hospitality, Ultra/Guided/School/Business all 6, Basic/Learn Plus locked)", () => {
    const coachPlusIncluded = ["track-bpo-call-center", "track-tourism-hospitality"] as const;
    const coachPlusLocked = [
      "track-software-engineering",
      "track-remote-ops-b2b-sales",
      "track-healthcare-medical-tourism",
      "track-logistics-supply-chain",
    ] as const;

    for (const trackId of coachPlusIncluded) {
      const byPlanKey = evaluateCoachCareerPackAccess({
        trackId,
        effectiveTier: "PLUS",
        subscribedProduct: "COACH",
        planKey: "coach_plus",
      });
      assert.equal(byPlanKey.isUnlocked, true, `coach_plus must unlock ${trackId}`);

      const byProductScope = evaluateCoachCareerPackAccess({
        trackId,
        effectiveTier: "PLUS",
        subscribedProduct: "COACH",
      });
      assert.equal(byProductScope.isUnlocked, true, `PLUS+COACH must unlock ${trackId}`);
    }

    for (const trackId of coachPlusLocked) {
      const byPlanKey = evaluateCoachCareerPackAccess({
        trackId,
        effectiveTier: "PLUS",
        subscribedProduct: "COACH",
        planKey: "coach_plus",
      });
      assert.equal(byPlanKey.isUnlocked, false, `coach_plus must lock ${trackId}`);
      assert.equal(byPlanKey.upgradePlanKey, "ultra");
    }

    const fullCoachProfiles = [
      { label: "ULTRA", effectiveTier: "ULTRA", planKey: "ultra", hasBusinessCoachAccess: false },
      { label: "GUIDED", effectiveTier: "ULTRA", planKey: "guided_pod", hasBusinessCoachAccess: false },
      {
        label: "SCHOOL_STUDENT_UPGRADE",
        effectiveTier: "PLUS",
        planKey: "school_student_upgrade",
        hasBusinessCoachAccess: false,
      },
      { label: "Business (COACH)", effectiveTier: "BASIC", planKey: "basic", hasBusinessCoachAccess: true },
    ];

    for (const profile of fullCoachProfiles) {
      for (const track of SPECIALIZED_INDUSTRY_TRACKS) {
        const res = evaluateCoachCareerPackAccess({
          trackId: track.id,
          effectiveTier: profile.effectiveTier,
          planKey: profile.planKey,
          hasBusinessCoachAccess: profile.hasBusinessCoachAccess,
        });
        assert.equal(res.isUnlocked, true, `${profile.label} must unlock Coach pack for ${track.id}`);
      }
    }

    for (const track of SPECIALIZED_INDUSTRY_TRACKS) {
      const basicRes = evaluateCoachCareerPackAccess({
        trackId: track.id,
        effectiveTier: "BASIC",
        planKey: "basic",
      });
      assert.equal(basicRes.isUnlocked, false, `BASIC must lock Coach pack for ${track.id}`);

      const learnPlusByKey = evaluateCoachCareerPackAccess({
        trackId: track.id,
        effectiveTier: "PLUS",
        subscribedProduct: "LEARN",
        planKey: "learn_plus",
      });
      assert.equal(learnPlusByKey.isUnlocked, false, `LEARN_PLUS (planKey) must lock Coach pack for ${track.id}`);

      const learnPlusByProduct = evaluateCoachCareerPackAccess({
        trackId: track.id,
        effectiveTier: "PLUS",
        subscribedProduct: "LEARN",
      });
      assert.equal(learnPlusByProduct.isUnlocked, false, `LEARN_PLUS (subscribedProduct) must lock Coach pack for ${track.id}`);
    }
  });

  it("sanitizes readiness quiz for clients and grades >= 75% as pass", () => {
    const clientQuiz = getTrackReadinessQuizForClient(softwareTrack);
    assert.equal(clientQuiz.length, 4);
    for (const q of clientQuiz) {
      assert.equal("correctAnswer" in q, false, "Client readiness quiz must never expose correctAnswer");
    }

    const passingAnswers: Record<string, string> = {};
    for (let i = 0; i < softwareTrack.readinessCheck.length; i++) {
      const q = softwareTrack.readinessCheck[i]!;
      passingAnswers[q.id] = i < 3 ? q.correctAnswer : q.options.find((o) => o !== q.correctAnswer)!;
    }
    const passResult = gradeTrackReadinessQuiz(softwareTrack, passingAnswers);
    assert.equal(passResult.passed, true);
    assert.equal(passResult.scorePercent, 75);
    assert.equal(passResult.correctCount, 3);

    const failingAnswers: Record<string, string> = {};
    for (let i = 0; i < softwareTrack.readinessCheck.length; i++) {
      const q = softwareTrack.readinessCheck[i]!;
      failingAnswers[q.id] = i < 2 ? q.correctAnswer : q.options.find((o) => o !== q.correctAnswer)!;
    }
    const failResult = gradeTrackReadinessQuiz(softwareTrack, failingAnswers);
    assert.equal(failResult.passed, false);
    assert.equal(failResult.scorePercent, 50);
  });
});
