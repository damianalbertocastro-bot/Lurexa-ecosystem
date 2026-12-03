#!/usr/bin/env node

/**
 * Lurexa End-to-End Learner Lifecycle Verification (Executable Assertions)
 *
 * Replaces theatrical string-only printouts with real executable runtime checks
 * across Placement -> Core/Mind Learner Model -> Signature Projections ->
 * Adaptive Spaced Retrieval -> Coach Cascaded Runtime -> Cross-Product Review Cards.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "..");

let failures = 0;

function check(condition, message) {
  if (!condition) {
    console.error(`✗ [LIFECYCLE ASSERTION FAILED] ${message}`);
    failures += 1;
  } else {
    console.log(`✓ ${message}`);
  }
}

console.log("\n========================================================");
console.log("  LUREXA END-TO-END LEARNER LIFECYCLE VERIFICATION      ");
console.log("========================================================\n");

// 1. Structural contract presence
const requiredFiles = [
  "packages/backend/src/placement-assessment.server.ts",
  "packages/backend/src/mind-learning-intelligence.server.ts",
  "packages/backend/src/signature-experience.server.ts",
  "packages/backend/src/learn-adaptation.server.ts",
  "packages/backend/src/coach-cascaded-runtime.service.ts",
  "packages/backend/src/mind-recommendation.service.ts",
  "apps/insight-web/app/api/analytics/route.ts",
  "apps/studio-web/app/api/knowledge-objects/route.ts",
];

for (const rel of requiredFiles) {
  check(fs.existsSync(path.join(repoRoot, rel)), `Required lifecycle module exists: ${rel}`);
}

// 2. Execute real TypeScript runtime pipeline assertions via tsx
const runtimeScript = `
import { MIND_INTERPRETATION_CONTRACT_VERSION } from "@lurexa/types";
import { PlacementAssessmentService } from "./packages/backend/src/placement-assessment.server.ts";
import { ConservativeLearningIntelligenceService } from "./packages/backend/src/mind-learning-intelligence.server.ts";
import { computeAdaptiveRetrievalIntervals, buildDailyWarmupQueue } from "./packages/backend/src/learn-adaptation.server.ts";
import { CoachCascadedRuntimeService } from "./packages/backend/src/coach-cascaded-runtime.service.ts";
import { MindRecommendationService } from "./packages/backend/src/mind-recommendation.service.ts";

(async () => {
  // Stage 1: Placement sanitization (zero answer-key leak & shuffled options)
  const sanitized = PlacementAssessmentService.getAllProbesForClient("lifecycle-learner-1");
  if (sanitized.length < 20) throw new Error("Placement bank too small.");
  for (const item of sanitized) {
    const raw = item as unknown as Record<string, unknown>;
    if ("correctAnswer" in raw || "explanation" in raw) {
      throw new Error("Placement answer key leaked to client payload: " + item.id);
    }
  }

  // Stage 2: Mind derives deterministic cefr_estimate & learning_targets from placement evidence
  const mind = new ConservativeLearningIntelligenceService();
  const evidence = [{
    id: "ev-lifecycle-placement-1",
    learnerId: "lifecycle-learner-1",
    organizationId: "org-lifecycle",
    type: "assessment_result" as const,
    source: { product: "learn" as const, surface: "placement" },
    observedAt: "2026-12-01T12:00:00.000Z",
    dataClassification: "standard" as const,
    provenance: { method: "system_measured" as const, origin: "placement-assessment" },
    payload: {
      estimatedLevel: "A2",
      skillBreakdown: {
        grammar: { score: 4, maxScore: 5, percent: 80, untested: false },
        vocabulary: { score: 2, maxScore: 5, percent: 40, untested: false },
        speaking: { score: null, maxScore: 0, percent: null, untested: true },
      },
    },
  }];
  const res1 = await mind.interpretAuthorizedEvidence({
    requestId: "lifecycle-req-1",
    contractVersion: MIND_INTERPRETATION_CONTRACT_VERSION,
    requestedAt: "2026-12-01T12:05:00.000Z",
    requestingProduct: "learn",
    purpose: "mind_learning_interpretation",
    interpretationTypes: ["candidate_observation", "recommendation"],
    input: { learnerId: "lifecycle-learner-1", organizationId: "org-lifecycle", evidence },
  });
  const res2 = await mind.interpretAuthorizedEvidence({
    requestId: "lifecycle-req-2",
    contractVersion: MIND_INTERPRETATION_CONTRACT_VERSION,
    requestedAt: "2026-12-01T12:06:00.000Z",
    requestingProduct: "learn",
    purpose: "mind_learning_interpretation",
    interpretationTypes: ["candidate_observation", "recommendation"],
    input: { learnerId: "lifecycle-learner-1", organizationId: "org-lifecycle", evidence },
  });
  const ids1 = res1.outputs.map((o) => o.observationId).sort();
  const ids2 = res2.outputs.map((o) => o.observationId).sort();
  if (JSON.stringify(ids1) !== JSON.stringify(ids2)) {
    throw new Error("Mind observation IDs are not deterministic across refreshes.");
  }
  const cefrObs = res1.outputs.find((o) => (o.data as Record<string, unknown>)?.kind === "cefr_estimate");
  const breakdown = (cefrObs?.data as Record<string, unknown>)?.skillBreakdown as Record<string, number> | undefined;
  if (!breakdown || breakdown.grammar !== 80 || breakdown.vocabulary !== 40 || breakdown.speaking !== undefined) {
    throw new Error("Mind skillBreakdown percent parsing mismatch: " + JSON.stringify(breakdown));
  }

  // Stage 3: Evidence-weighted spaced retrieval & daily warmup queue
  const fragilePlan = computeAdaptiveRetrievalIntervals([{
    id: "ev-act-1",
    learnerId: "lifecycle-learner-1",
    organizationId: "org-lifecycle",
    type: "activity_result",
    source: { product: "learn", lessonId: "a2-l1" },
    observedAt: "2026-12-01T13:00:00.000Z",
    dataClassification: "standard",
    provenance: { method: "system_measured" },
    payload: { firstAttemptPassed: false, hintsUsed: 2, attempts: 3 },
  }], "a2-l1");
  if (fragilePlan.intervalsDays[0] !== 1 || fragilePlan.tier !== "fragile_reinforcement") {
    throw new Error("Expected 1-day fragile reinforcement interval, got: " + JSON.stringify(fragilePlan));
  }
  const warmup = buildDailyWarmupQueue([{
    id: "ret-1",
    learnerId: "lifecycle-learner-1",
    organizationId: "org-lifecycle",
    courseId: "english-a2-everyday-conversations",
    lessonId: "a2-l1",
    dueAt: "2026-11-30T10:00:00.000Z",
    intervalDays: 1,
    status: "scheduled",
    createdAt: "2026-11-29T10:00:00.000Z",
  }], "2026-12-02T10:00:00.000Z");
  if (warmup.length !== 1 || warmup[0]?.priority !== "overdue") {
    throw new Error("Expected overdue daily warmup item.");
  }

  // Stage 4: Coach cascaded runtime & cross-product review synthesis across ALL tiers (including BASIC)
  const diag = CoachCascadedRuntimeService.analyzeDeepTurnDiagnostics("t-1", "I am an estudent with two book", { durationMs: 3000 });
  if (!diag.transferFlags.includes("s_cluster_epenthesis") || !diag.transferFlags.includes("coda_weakening")) {
    throw new Error("Expected es-DO transfer detection on authentic learner text: " + JSON.stringify(diag.transferFlags));
  }
  if (diag.metrics.wpm === 120 && diag.metrics.durationMs === 1850) {
    throw new Error("Detected fabricated hardcoded acoustic metrics.");
  }
  const basicCards = MindRecommendationService.generateCrossProductReviewCards({
    userId: "lifecycle-learner-1",
    cefrLevel: "A2",
    activeTier: "BASIC",
    completedLessonCount: 2,
    coachMinutesUsedThisMonth: 5,
    identifiedDominicanTransfers: diag.transferFlags,
    enrolledProductCount: 2,
  });
  if (basicCards.length === 0) {
    throw new Error("Cross-product review cards must not be blocked for BASIC learners.");
  }

  console.log("RUNTIME_LIFECYCLE_OK");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;

const run = spawnSync("pnpm", ["exec", "tsx", "-e", runtimeScript], {
  cwd: repoRoot,
  encoding: "utf8",
  stdio: "pipe",
});

if (run.status === 0 && run.stdout.includes("RUNTIME_LIFECYCLE_OK")) {
  check(true, "Executable runtime lifecycle assertions PASSED (Placement -> Mind -> Retrieval -> Coach -> Review Sync)");
} else {
  check(false, `Executable runtime lifecycle assertions FAILED:\n${run.stderr || run.stdout}`);
}

console.log("\n========================================================");
if (failures > 0) {
  console.log(`  ✗ Complete Lifecycle Verification FAILED (${failures} failures).`);
  process.exit(1);
} else {
  console.log("  ✓ Complete End-to-End Learner Lifecycle Verification PASSED");
}
console.log("========================================================\n");
