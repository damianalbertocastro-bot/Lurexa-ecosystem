import type { T1CapstoneSubmission, T1EvaluationRubric } from "@lurexa/types";
import { AIGateway } from "./mind/ai-gateway.server";
import { AIGuardrailsServerService } from "./mind/ai-guardrails.server";
import { TeachT1Service } from "./teach-t1.service";

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() || trimmed;
}

function clampDimension(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(25, Math.round(value)));
}

/**
 * Server-side Mind rubric evaluator for T1 capstone submissions.
 * Always marks results as provisional pending human mentor/master-trainer verification.
 */
export async function evaluateT1SubmissionWithMind(input: {
  actorId: string;
  organizationId: string;
  submission: T1CapstoneSubmission;
}): Promise<T1EvaluationRubric> {
  const baseline = TeachT1Service.evaluateT1Submission(input.submission);

  const summaryPayload = JSON.stringify({
    title: input.submission.title,
    targetCefr: input.submission.targetCefr,
    stages: input.submission.lessonPlanArtifact.map((stage) => ({
      stage: stage.stage,
      allocatedMinutes: stage.allocatedMinutes,
      teacherActions: stage.teacherActions,
      studentActions: stage.studentActions,
      formativeCheckStrategy: stage.formativeCheckStrategy,
    })),
    reflectiveRationale: input.submission.reflectiveRationale,
  });

  const guard = AIGuardrailsServerService.validateInput(summaryPayload, 6_000);
  if (!guard.allowed || !guard.sanitizedInput) return baseline;

  const gatewayResult = await AIGateway.execute({
    capabilityId: "mind.assessment_scoring",
    product: "TEACH",
    task: "teach_t1_capstone_rubric",
    systemInstruction: [
      "You are Lurexa Mind's rubric-grounded evaluator for T1 educator lesson-plan capstones.",
      "Score strictly across 4 dimensions (0-25 integers each): coherenceAndStructure, objectiveMeasurability, studentCenteredPacing, formativeFeedbackScaffolding.",
      "Prioritize intelligibility-first pedagogy and accurate Dominican Spanish L1 transfer scaffolding; never optimize for accent erasure.",
      "Return ONLY valid JSON with keys: coherenceAndStructure, objectiveMeasurability, studentCenteredPacing, formativeFeedbackScaffolding (each { score, feedback }), and recommendationsForT2 (string[]).",
      "Do not issue or imply final certification authority; a human mentor validates final T1 credentials.",
    ].join("\n"),
    input: guard.sanitizedInput,
    responseMimeType: "application/json",
    actorId: input.actorId,
    learnerId: input.actorId,
    organizationId: input.organizationId,
    maxOutputTokens: 700,
  }).catch(() => null);

  if (!gatewayResult || gatewayResult.provider === "deterministic_fallback") {
    return baseline;
  }

  const outputGuard = AIGuardrailsServerService.validateOutput(gatewayResult.text);
  if (outputGuard.flaggedCategories?.includes("SecretLeakageDetected")) {
    return baseline;
  }

  try {
    const parsed = JSON.parse(stripJsonCodeFence(outputGuard.sanitizedOutput)) as {
      coherenceAndStructure?: { score?: unknown; feedback?: unknown };
      objectiveMeasurability?: { score?: unknown; feedback?: unknown };
      studentCenteredPacing?: { score?: unknown; feedback?: unknown };
      formativeFeedbackScaffolding?: { score?: unknown; feedback?: unknown };
      recommendationsForT2?: unknown;
    };

    const coherence = clampDimension(parsed.coherenceAndStructure?.score, baseline.dimensionScores.coherenceAndStructure.score);
    const objective = clampDimension(parsed.objectiveMeasurability?.score, baseline.dimensionScores.objectiveMeasurability.score);
    const pacing = clampDimension(parsed.studentCenteredPacing?.score, baseline.dimensionScores.studentCenteredPacing.score);
    const scaffolding = clampDimension(parsed.formativeFeedbackScaffolding?.score, baseline.dimensionScores.formativeFeedbackScaffolding.score);
    const totalScore = coherence + objective + pacing + scaffolding;
    const passed = totalScore >= 80 && coherence >= 16 && scaffolding >= 16;

    const recommendations = Array.isArray(parsed.recommendationsForT2)
      ? parsed.recommendationsForT2.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 4)
      : baseline.recommendationsForT2;

    return {
      rubricId: "T1_RUBRIC_V1",
      rubricVersion: "t1-rubric-v2",
      reviewStatus: "pending_human_review",
      authority: "mind_provisional",
      dimensionScores: {
        coherenceAndStructure: {
          score: coherence,
          maxScore: 25,
          feedback:
            typeof parsed.coherenceAndStructure?.feedback === "string" && parsed.coherenceAndStructure.feedback.trim()
              ? parsed.coherenceAndStructure.feedback.trim()
              : baseline.dimensionScores.coherenceAndStructure.feedback,
        },
        objectiveMeasurability: {
          score: objective,
          maxScore: 25,
          feedback:
            typeof parsed.objectiveMeasurability?.feedback === "string" && parsed.objectiveMeasurability.feedback.trim()
              ? parsed.objectiveMeasurability.feedback.trim()
              : baseline.dimensionScores.objectiveMeasurability.feedback,
        },
        studentCenteredPacing: {
          score: pacing,
          maxScore: 25,
          feedback:
            typeof parsed.studentCenteredPacing?.feedback === "string" && parsed.studentCenteredPacing.feedback.trim()
              ? parsed.studentCenteredPacing.feedback.trim()
              : baseline.dimensionScores.studentCenteredPacing.feedback,
        },
        formativeFeedbackScaffolding: {
          score: scaffolding,
          maxScore: 25,
          feedback:
            typeof parsed.formativeFeedbackScaffolding?.feedback === "string" && parsed.formativeFeedbackScaffolding.feedback.trim()
              ? parsed.formativeFeedbackScaffolding.feedback.trim()
              : baseline.dimensionScores.formativeFeedbackScaffolding.feedback,
        },
      },
      totalScore,
      passed,
      recommendationsForT2: recommendations.length > 0 ? recommendations : baseline.recommendationsForT2,
      evaluatedAt: new Date().toISOString(),
      evaluatorType: "mind_automated",
    };
  } catch {
    return baseline;
  }
}

/**
 * Produces an authoritative human-teacher / master-trainer T1 verdict aligned with
 * TeachReviewServerService.reviewEvidence so Mind scores never self-certify.
 */
export function recordHumanTeacherT1Verdict(input: {
  provisionalRubric: T1EvaluationRubric;
  reviewerActorId: string;
  approved: boolean;
  reviewerNote: string;
  reviewedAt?: string;
}): {
  authority: "human_teacher";
  reviewerActorId: string;
  reviewerNote: string;
  rubric: T1EvaluationRubric;
} {
  if (!input.reviewerNote.trim()) {
    throw new Error("A reviewer note is required for human T1 capstone verification.");
  }
  return {
    authority: "human_teacher",
    reviewerActorId: input.reviewerActorId,
    reviewerNote: input.reviewerNote.trim(),
    rubric: {
      ...input.provisionalRubric,
      rubricVersion: "t1-rubric-v2",
      reviewStatus: "human_verified",
      authority: "human_teacher",
      passed: input.approved,
      evaluatorType: "master_trainer",
      evaluatedAt: input.reviewedAt ?? new Date().toISOString(),
    },
  };
}
