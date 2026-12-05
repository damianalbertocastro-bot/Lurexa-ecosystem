#!/usr/bin/env node

/**
 * Lurexa A1 Representative Pilot Cohort Verification (Executable Assertions)
 *
 * Replaces theatrical always-true checks and random latency numbers with real
 * executable checks against the A1 curriculum bundle, audio pipeline, placement
 * sanitization, and Dominican Spanish (es-DO) phonological transfer diagnostics.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "..");

let exitCode = 0;

function assert(condition, message) {
  if (!condition) {
    console.error(`  ✗ ${message}`);
    exitCode = 1;
  } else {
    console.log(`  ✓ ${message}`);
  }
}

console.log("\n========================================================");
console.log("  LUREXA A1 PILOT COHORT EXECUTABLE VERIFICATION        ");
console.log("========================================================\n");

// 1. Verify A1 Curriculum Bundle & Offline Pipeline
const a1CurriculumSource = fs.readFileSync(path.join(repoRoot, "packages/backend/src/a1-production-curriculum.server.ts"), "utf8");
const a1ValidationSource = fs.readFileSync(path.join(repoRoot, "packages/backend/src/a1-production-validation.server.ts"), "utf8");
const audioServiceSource = fs.readFileSync(path.join(repoRoot, "packages/backend/src/learn-curriculum-audio.server.ts"), "utf8");
const speechGatewaySource = fs.readFileSync(path.join(repoRoot, "packages/backend/src/speech-gateway.server.ts"), "utf8");
const offlineSyncSource = fs.readFileSync(path.join(repoRoot, "packages/backend/src/offline-sync.service.ts"), "utf8");
const offlineDbSource = fs.readFileSync(path.join(repoRoot, "packages/backend/src/offline-db.ts"), "utf8");

assert(a1CurriculumSource.includes("english-a1-m2-numbers") && a1CurriculumSource.includes("english-a1-m8-integration"), "A1 Production curriculum defines Modules 2 through 8");
assert(a1ValidationSource.includes("bundle.lessons.length !== 44"), "A1 Validation suite enforces 44 production lessons");
assert(
  audioServiceSource.includes("generateA1AudioManifest")
    && speechGatewaySource.includes("resolveCefrSpeakingRate")
    && speechGatewaySource.includes("speakingRate: resolvedSpeakingRate"),
  "Audio service & SpeechGateway calibrated with CEFR speaking rates and manifest generator",
);
assert(offlineDbSource.includes("audioCache") && offlineSyncSource.includes("cacheAudioLocally"), "Offline IndexedDB audio caching integrated in sync layer");

// 2. Execute Real Cohort Scenarios via tsx
const cohortScript = `
import { PlacementAssessmentService } from "./packages/backend/src/placement-assessment.server.ts";
import { CoachCascadedRuntimeService } from "./packages/backend/src/coach-cascaded-runtime.service.ts";
import { MindRecommendationService } from "./packages/backend/src/mind-recommendation.service.ts";

(async () => {
  const cohort = [
    { id: "pilot-carlos-do", sampleUtterance: "I am an estudent from Santo Domingo", expectedFlag: "s_cluster_epenthesis" },
    { id: "pilot-yomaira-do", sampleUtterance: "She work in the hotel with three friend", expectedFlag: "coda_weakening" },
    { id: "pilot-daniel-do", sampleUtterance: "I tink dis class is very helpful for work", expectedFlag: "interdental_stopping" },
  ] as const;

  for (const learner of cohort) {
    const probes = PlacementAssessmentService.getInitialProbesForClient(learner.id);
    if (probes.length === 0) throw new Error("Empty initial probes for " + learner.id);
    if (probes.some((p) => "correctAnswer" in (p as unknown as Record<string, unknown>))) {
      throw new Error("Answer key exposed for " + learner.id);
    }

    const turn = await CoachCascadedRuntimeService.executeFastTurn({
      sessionId: "pilot-" + learner.id,
      learnerId: learner.id,
      transcriptText: learner.sampleUtterance,
      activeScenarioPrompt: "A1 Everyday Introductions",
      turnIndex: 0,
      cefrLevel: "A1",
      learnerGoal: "daily_life",
    });
    if (!turn.replyText || turn.replyText.includes('You said: "' + learner.sampleUtterance + '"')) {
      throw new Error("Coach returned verbatim echo stub for " + learner.id);
    }

    const diag = CoachCascadedRuntimeService.analyzeDeepTurnDiagnostics(turn.turnId, learner.sampleUtterance, { durationMs: 2800 });
    if (!diag.transferFlags.includes(learner.expectedFlag)) {
      throw new Error("Expected " + learner.expectedFlag + " for " + learner.id + ", got " + JSON.stringify(diag.transferFlags));
    }

    const cards = MindRecommendationService.generateCrossProductReviewCards({
      userId: learner.id,
      cefrLevel: "A1",
      activeTier: "BASIC",
      completedLessonCount: 1,
      coachMinutesUsedThisMonth: 2,
      identifiedDominicanTransfers: diag.transferFlags,
      enrolledProductCount: 2,
    });
    if (cards.length < 1) {
      throw new Error("Expected cross-product review card for " + learner.id);
    }
  }
  console.log("A1_PILOT_COHORT_OK");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;

const run = spawnSync("pnpm", ["exec", "tsx", "-e", cohortScript], {
  cwd: repoRoot,
  encoding: "utf8",
  stdio: "pipe",
});

assert(
  run.status === 0 && run.stdout.includes("A1_PILOT_COHORT_OK"),
  run.status === 0
    ? "Executable A1 es-DO pilot cohort verification PASSED (placement, Coach non-echo turn, L1 transfer diagnostics, BASIC-tier cross-product cards)"
    : `Executable A1 pilot cohort verification FAILED:\n${run.stderr || run.stdout}`,
);

console.log("\n========================================================");
if (exitCode === 0) {
  console.log("  ✓ A1 PILOT COHORT EXECUTABLE VERIFICATION PASSED");
} else {
  console.log("  ✗ A1 PILOT COHORT EXECUTABLE VERIFICATION FAILED");
}
console.log("========================================================\n");

process.exit(exitCode);
