import type {
  CandidateDerivedObservation,
  LearnerPattern,
  LearnerRecommendationAction,
  LearningEvidence,
  MindInterpretationRequestV1,
  MindInterpretationResultV1,
  SpokenLearnerEvidencePayload,
} from "@lurexa/types";
import {
  DERIVED_OBSERVATION_CONTRACT_VERSION,
  MIND_INTERPRETATION_CONTRACT_VERSION,
} from "@lurexa/types";
import { computeCompetencyLifecycleStates } from "./mind-learning-intelligence.server";

export interface MindAdaptationConfig {
  modelPolicyVersion: string;
  ruleVersion: string;
  enableL1TransferInference: boolean;
  minIntelligibilityThreshold: number; // e.g. 0.70
}

const DEFAULT_MIND_CONFIG: MindAdaptationConfig = {
  modelPolicyVersion: "mind-prod-2026.08",
  ruleVersion: "lurexa-pedagogical-blueprint-v1",
  enableL1TransferInference: true,
  minIntelligibilityThreshold: 0.70,
};

function generateDeterministicId(
  learnerId: string,
  organizationId: string | undefined,
  observationType: string,
  targetKey: string,
): string {
  const parts = [observationType, learnerId, organizationId ?? "global", targetKey]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("_")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  return `obs_${parts}`;
}

function uniqueIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    const trimmed = id.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function extractTransferPatterns(evidence: LearningEvidence[]): Map<string, string[]> {
  const detectedPatterns = new Map<string, string[]>();

  const recordPattern = (pattern: string, evidenceId: string): void => {
    const normalized = pattern.trim();
    if (!normalized) return;
    const list = detectedPatterns.get(normalized) ?? [];
    if (!list.includes(evidenceId)) list.push(evidenceId);
    detectedPatterns.set(normalized, list);
  };

  for (const item of evidence) {
    const payload = asRecord(item.payload);
    if (!payload) continue;

    for (const key of ["l1TransferPatternsDetected", "detectedTransferPatterns"] as const) {
      const value = payload[key];
      if (Array.isArray(value)) {
        for (const entry of value) {
          if (typeof entry === "string") recordPattern(entry, item.id);
        }
      }
    }

    if (Array.isArray(payload.transferHighlights)) {
      for (const highlight of payload.transferHighlights) {
        if (typeof highlight === "string") {
          recordPattern(highlight, item.id);
        } else {
          const obj = asRecord(highlight);
          if (obj && typeof obj.category === "string") {
            recordPattern(obj.category, item.id);
          } else if (obj && typeof obj.detectedPattern === "string") {
            recordPattern(obj.detectedPattern, item.id);
          }
        }
      }
    }
  }

  return detectedPatterns;
}

export class MindService {
  constructor(private readonly config: MindAdaptationConfig = DEFAULT_MIND_CONFIG) {}

  /**
   * Main entrypoint for authorized Core-governed evidence interpretation.
   */
  async interpret(request: MindInterpretationRequestV1): Promise<MindInterpretationResultV1> {
    if (request.contractVersion !== MIND_INTERPRETATION_CONTRACT_VERSION) {
      throw new Error(`Unsupported Mind interpretation contract version: ${request.contractVersion}`);
    }

    if (request.purpose !== "mind_learning_interpretation") {
      throw new Error("Mind interpretation requires an authorized Core purpose.");
    }

    const { learnerId, organizationId, evidence } = request.input;

    // Security & boundary checks
    for (const item of evidence) {
      if (item.learnerId !== learnerId) {
        throw new Error("Authorized Mind evidence must match the requested learner ID.");
      }
      if (organizationId && item.organizationId && item.organizationId !== organizationId) {
        throw new Error("Evidence crosses organization tenant boundaries.");
      }
      if (!organizationId && item.organizationId) {
        throw new Error("Organization-scoped evidence requires an explicit organization boundary.");
      }
    }

    const outputs: CandidateDerivedObservation[] = [];
    const requestedTypes = new Set(request.interpretationTypes);

    if (requestedTypes.has("recommendation")) {
      const recommendations = this.generateAdaptiveRecommendations(learnerId, organizationId, evidence);
      outputs.push(...recommendations);
    }

    if (requestedTypes.has("candidate_observation")) {
      const observations = this.generateLinguisticObservations(learnerId, organizationId, evidence);
      outputs.push(...observations);
    }

    if (requestedTypes.has("adaptation_guidance")) {
      const guidance = this.generateAdaptationGuidance(learnerId, organizationId, evidence);
      outputs.push(...guidance);
    }

    if (requestedTypes.has("feedback_plan")) {
      const feedbackPlans = this.generateFeedbackPlans(learnerId, organizationId, evidence);
      outputs.push(...feedbackPlans);
    }

    return {
      contractVersion: MIND_INTERPRETATION_CONTRACT_VERSION,
      interpretationId: request.requestId,
      learnerId,
      generatedAt: new Date().toISOString(),
      purpose: request.purpose,
      outputs,
      limitations: outputs.length > 0
        ? ["Interpretations are adaptive guidance based on authorized historical evidence and require continuous validation."]
        : ["Insufficient evidence available to formulate reliable pedagogical interpretations."],
      modelPolicyVersion: request.modelPolicyVersion || this.config.modelPolicyVersion,
    };
  }

  /**
   * Generate pedagogical next-step recommendations from spoken learning evidence.
   */
  private generateAdaptiveRecommendations(
    learnerId: string,
    organizationId: string | undefined,
    evidence: LearningEvidence[],
  ): CandidateDerivedObservation[] {
    const observations: CandidateDerivedObservation[] = [];
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const spokenEvidences = evidence.filter(
      (e) => e.type === "pronunciation_observation" || e.type === "fluency_observation",
    );

    if (spokenEvidences.length >= 2) {
      const lowIntelligibilitySamples = spokenEvidences.filter((e) => {
        const payload = e.payload as SpokenLearnerEvidencePayload;
        return typeof payload?.intelligibilityScore === "number"
          && payload.intelligibilityScore < this.config.minIntelligibilityThreshold;
      });

      if (lowIntelligibilitySamples.length >= 2) {
        const evidenceIds = uniqueIds(lowIntelligibilitySamples.map((e) => e.id));
        const firstPayload = lowIntelligibilitySamples[0]?.payload as SpokenLearnerEvidencePayload | undefined;
        const primaryTarget = firstPayload?.targetCompetencyIds?.[0]
          ?? firstPayload?.activityId
          ?? "intelligibility";
        const observationId = generateDeterministicId(
          learnerId,
          organizationId,
          "spoken_recommendation",
          primaryTarget,
        );

        const action: LearnerRecommendationAction = {
          outcome: "targeted_practice",
          label: "Targeted Pronunciation & Intelligibility Practice",
          reason: "Multiple spoken practice turns indicate recurring pronunciation friction. Targeted acoustic practice recommended before moving forward.",
          ...(firstPayload?.activityId ? { activityId: firstPayload.activityId } : {}),
          competencyIds: firstPayload?.targetCompetencyIds ?? [],
        };

        observations.push({
          contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
          observationId,
          learnerId,
          ...(organizationId ? { organizationId } : {}),
          type: "recommendation",
          status: "candidate",
          domain: "pronunciation",
          summary: "Targeted pronunciation and intelligibility reinforcement recommended.",
          confidence: 0.84,
          basedOnEvidenceIds: evidenceIds,
          data: {
            kind: "recommendation",
            actions: [action.label],
            recommendations: [action],
            interpretationVersion: this.config.ruleVersion,
          },
          generatedAt: now,
          effectiveAt: now,
          expiresAt,
          generatedBy: {
            capability: "lurexa-mind-adaptation-engine",
            modelPolicyVersion: this.config.modelPolicyVersion,
            ruleVersion: this.config.ruleVersion,
          },
          limitations: ["Recommendation optimizes for communicative intelligibility rather than accent erasure."],
          scope: {
            purposes: ["coach_session_adaptation", "learn_adaptive_practice"],
            products: ["coach", "learn"],
          },
          reviewStatus: "automated_approved",
          provenance: { method: "hybrid" },
        });
      }
    }

    return observations;
  }

  /**
   * Identifies recurring Dominican Spanish -> English linguistic transfer patterns.
   */
  private generateLinguisticObservations(
    learnerId: string,
    organizationId: string | undefined,
    evidence: LearningEvidence[],
  ): CandidateDerivedObservation[] {
    if (!this.config.enableL1TransferInference) return [];

    const observations: CandidateDerivedObservation[] = [];
    const now = new Date().toISOString();
    const detectedPatterns = extractTransferPatterns(evidence);

    for (const [patternKey, evidenceIds] of detectedPatterns.entries()) {
      const hasPlacementDiagnostic = evidenceIds.some((id) => {
        const entry = evidence.find((e) => e.id === id);
        return entry?.type === "assessment_result";
      });
      // Require recurrence (>= 2 observations) or an explicit calibrated diagnostic highlight
      if (evidenceIds.length < 2 && !hasPlacementDiagnostic) continue;

      const observationId = generateDeterministicId(
        learnerId,
        organizationId,
        "l1_transfer",
        patternKey,
      );
      const confidence = Math.min(0.92, hasPlacementDiagnostic ? 0.78 : 0.70 + evidenceIds.length * 0.05);
      const pattern: LearnerPattern = {
        id: patternKey,
        domain: "pronunciation",
        summary: `Observed Dominican Spanish L1 phonetic transfer pattern: ${patternKey}.`,
        confidence,
        updatedAt: now,
      };

      observations.push({
        contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
        observationId,
        learnerId,
        ...(organizationId ? { organizationId } : {}),
        type: "candidate_observation",
        status: "candidate",
        domain: "pronunciation",
        summary: pattern.summary,
        confidence,
        basedOnEvidenceIds: uniqueIds(evidenceIds),
        data: {
          kind: "recurring_pattern",
          pattern,
        },
        generatedAt: now,
        effectiveAt: now,
        generatedBy: {
          capability: "lurexa-mind-linguistic-transfer-engine",
          modelPolicyVersion: this.config.modelPolicyVersion,
          ruleVersion: this.config.ruleVersion,
        },
        limitations: [
          "Pattern reflects natural L1 transfer. Practice must support communicative clarity without penalizing accent variety.",
        ],
        scope: {
          purposes: ["coach_session_adaptation", "learn_adaptive_practice"],
          products: ["coach", "learn"],
        },
        reviewStatus: "automated_approved",
        provenance: { method: "hybrid" },
      });
    }

    return observations;
  }

  /**
   * Generates evidence-driven pedagogical adaptation guidance grounded in actual
   * observed retry/hint patterns, competency mastery lifecycle states, and
   * recurring es-DO L1 pronunciation targets.
   */
  private generateAdaptationGuidance(
    learnerId: string,
    organizationId: string | undefined,
    evidence: LearningEvidence[],
  ): CandidateDerivedObservation[] {
    if (evidence.length === 0) return [];

    const observations: CandidateDerivedObservation[] = [];
    const now = new Date().toISOString();

    const competencyStates = computeCompetencyLifecycleStates(evidence);
    const detectedPatterns = extractTransferPatterns(evidence);

    // 1. Inspect retry/hint usage & first-attempt struggle across observed attempts
    const highSupportEvidenceIds: string[] = [];
    const retryEvidenceIds: string[] = [];
    let totalScored = 0;
    let totalHints = 0;
    let firstAttemptTotal = 0;
    let firstAttemptFailures = 0;

    for (const item of evidence) {
      const payload = asRecord(item.payload);
      if (!payload) continue;

      const hintsUsed =
        typeof payload.hintsUsed === "number"
          ? payload.hintsUsed
          : typeof payload.scaffoldsUsed === "number"
            ? payload.scaffoldsUsed
            : 0;
      const attemptNumber =
        typeof payload.attemptNumber === "number"
          ? payload.attemptNumber
          : typeof payload.attempts === "number"
            ? payload.attempts
            : 1;
      const correct =
        typeof payload.correct === "boolean"
          ? payload.correct
          : typeof payload.passed === "boolean"
            ? payload.passed
            : typeof payload.firstAttemptCorrect === "boolean"
              ? payload.firstAttemptCorrect
              : null;

      if (hintsUsed > 0) {
        totalHints += hintsUsed;
        highSupportEvidenceIds.push(item.id);
      }
      if (attemptNumber > 1 || payload.firstAttempt === false) {
        retryEvidenceIds.push(item.id);
      }
      if (correct !== null) {
        totalScored += 1;
        const isFirst =
          payload.firstAttempt === true
          || payload.firstAttemptCorrect !== undefined
          || (payload.firstAttempt !== false && attemptNumber === 1);
        if (isFirst) {
          firstAttemptTotal += 1;
          if (!correct || payload.firstAttemptCorrect === false) {
            firstAttemptFailures += 1;
            highSupportEvidenceIds.push(item.id);
          }
        }
      }
    }

    const firstAttemptFailureRate = firstAttemptTotal > 0 ? firstAttemptFailures / firstAttemptTotal : 0;
    const retryRate = totalScored > 0 ? retryEvidenceIds.length / totalScored : 0;
    const needsStrongerScaffolding =
      totalHints >= 2
      || (firstAttemptTotal >= 2 && firstAttemptFailureRate >= 0.45)
      || (totalScored >= 2 && retryRate >= 0.4);

    if (needsStrongerScaffolding) {
      const basisIds = uniqueIds([...highSupportEvidenceIds, ...retryEvidenceIds]);
      if (basisIds.length > 0) {
        observations.push({
          contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
          observationId: generateDeterministicId(
            learnerId,
            organizationId,
            "adaptation_guidance",
            "zpd_high_scaffold",
          ),
          learnerId,
          ...(organizationId ? { organizationId } : {}),
          type: "adaptation_guidance",
          status: "candidate",
          domain: "curriculum",
          summary: `ZPD scaffolding: Observed elevated retry/hint reliance (${totalHints} hints, ${Math.round(firstAttemptFailureRate * 100)}% first-attempt friction). Provide step-by-step es-DO -> en-US contrast cues and verify unassisted recall before advancing.`,
          confidence: 0.86,
          basedOnEvidenceIds: basisIds,
          generatedAt: now,
          effectiveAt: now,
          generatedBy: {
            capability: "lurexa-mind-scaffolding-engine",
            modelPolicyVersion: this.config.modelPolicyVersion,
            ruleVersion: this.config.ruleVersion,
          },
          limitations: ["Scaffolding should taper automatically once unassisted first-attempt accuracy recovers."],
          scope: {
            purposes: ["learn_adaptive_practice", "coach_session_adaptation"],
            products: ["learn", "coach"],
          },
          reviewStatus: "automated_approved",
          provenance: { method: "deterministic_rule" },
        });
      }
    }

    // 2. Recurring pronunciation / low-intelligibility targets -> Targeted intelligibility cue
    const lowIntelligibilityIds = evidence
      .filter((item) => {
        const payload = asRecord(item.payload);
        return typeof payload?.intelligibilityScore === "number"
          && payload.intelligibilityScore < this.config.minIntelligibilityThreshold;
      })
      .map((item) => item.id);
    const recurringPatternEntries = [...detectedPatterns.entries()].filter(([, ids]) => ids.length >= 1);

    if (lowIntelligibilityIds.length > 0 || recurringPatternEntries.length > 0) {
      const patternNames = recurringPatternEntries.map(([name]) => name).slice(0, 3);
      const patternBasisIds = uniqueIds([
        ...lowIntelligibilityIds,
        ...recurringPatternEntries.flatMap(([, ids]) => ids),
      ]);

      if (patternBasisIds.length > 0) {
        const focusLabel = patternNames.length > 0
          ? patternNames.join(", ")
          : "spoken clarity targets";
        observations.push({
          contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
          observationId: generateDeterministicId(
            learnerId,
            organizationId,
            "adaptation_guidance",
            "pronunciation_intelligibility_cue",
          ),
          learnerId,
          ...(organizationId ? { organizationId } : {}),
          type: "adaptation_guidance",
          status: "candidate",
          domain: "pronunciation",
          summary: `Intelligibility cue: Target ${focusLabel} with contrastive acoustic modeling and immediate contextual retry, optimizing for listener comprehension rather than accent erasure.`,
          confidence: Math.min(0.9, 0.72 + patternBasisIds.length * 0.04),
          basedOnEvidenceIds: patternBasisIds,
          generatedAt: now,
          effectiveAt: now,
          generatedBy: {
            capability: "lurexa-mind-scaffolding-engine",
            modelPolicyVersion: this.config.modelPolicyVersion,
            ruleVersion: this.config.ruleVersion,
          },
          limitations: ["Intelligibility cues focus only on patterns that affect communicative clarity."],
          scope: {
            purposes: ["learn_adaptive_practice", "coach_session_adaptation"],
            products: ["learn", "coach"],
          },
          reviewStatus: "automated_approved",
          provenance: { method: "deterministic_rule" },
        });
      }
    }

    // 3. Mastered / retained competencies -> Fade scaffolds & raise transfer challenge
    const masteredCompetencies = competencyStates.filter(
      (comp) => comp.state === "MASTERED" || comp.state === "RETAINED",
    );
    if (masteredCompetencies.length > 0) {
      const masteredBasisIds = uniqueIds(masteredCompetencies.flatMap((comp) => comp.evidenceIds));
      const labels = masteredCompetencies.slice(0, 3).map((comp) => comp.competencyId).join(", ");
      if (masteredBasisIds.length > 0) {
        observations.push({
          contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
          observationId: generateDeterministicId(
            learnerId,
            organizationId,
            "adaptation_guidance",
            "fade_scaffolds_transfer",
          ),
          learnerId,
          ...(organizationId ? { organizationId } : {}),
          type: "adaptation_guidance",
          status: "candidate",
          domain: "curriculum",
          summary: `Fade scaffolds: Reliable unassisted mastery observed on ${labels}. Remove hints, elevate to open-ended Create & Apply transfer tasks, and verify retention with delayed recall.`,
          confidence: 0.88,
          basedOnEvidenceIds: masteredBasisIds,
          generatedAt: now,
          effectiveAt: now,
          generatedBy: {
            capability: "lurexa-mind-scaffolding-engine",
            modelPolicyVersion: this.config.modelPolicyVersion,
            ruleVersion: this.config.ruleVersion,
          },
          limitations: ["Reintroduce light scaffolding if delayed retrieval reveals regression."],
          scope: {
            purposes: ["learn_adaptive_practice", "coach_session_adaptation"],
            products: ["learn", "coach"],
          },
          reviewStatus: "automated_approved",
          provenance: { method: "deterministic_rule" },
        });
      }
    }

    // 4. Calibrated baseline guidance when evidence exists (e.g., fresh placement) and no specialized rule fired
    if (observations.length === 0) {
      const recentIds = uniqueIds(evidence.slice(-5).map((item) => item.id));
      const latestPlacement = evidence
        .filter((item) => item.type === "assessment_result")
        .sort((first, second) => second.observedAt.localeCompare(first.observedAt))[0];
      const placementPayload = latestPlacement ? asRecord(latestPlacement.payload) : null;
      const level =
        typeof placementPayload?.estimatedLevel === "string"
          ? placementPayload.estimatedLevel
          : typeof placementPayload?.assessedCefrLevel === "string"
            ? placementPayload.assessedCefrLevel
            : null;

      if (recentIds.length > 0) {
        observations.push({
          contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
          observationId: generateDeterministicId(
            learnerId,
            organizationId,
            "adaptation_guidance",
            "calibrated_baseline",
          ),
          learnerId,
          ...(organizationId ? { organizationId } : {}),
          type: "adaptation_guidance",
          status: "candidate",
          domain: "curriculum",
          summary: level
            ? `Calibrated progression: Begin with moderate guided scaffolding calibrated to ${level} diagnostic evidence and capture unassisted first-attempt checks.`
            : `Calibrated progression: Maintain balanced guided practice across ${recentIds.length} observed learning events while collecting first-attempt accuracy evidence.`,
          confidence: 0.74,
          basedOnEvidenceIds: recentIds,
          generatedAt: now,
          effectiveAt: now,
          generatedBy: {
            capability: "lurexa-mind-scaffolding-engine",
            modelPolicyVersion: this.config.modelPolicyVersion,
            ruleVersion: this.config.ruleVersion,
          },
          limitations: ["Baseline guidance adapts as additional first-attempt and spoken evidence accumulates."],
          scope: {
            purposes: ["learn_adaptive_practice", "coach_session_adaptation"],
            products: ["learn", "coach"],
          },
          reviewStatus: "automated_approved",
          provenance: { method: "deterministic_rule" },
        });
      }
    }

    return observations;
  }

  /**
   * Generates evidence-grounded structured feedback plans for interactive spoken sessions.
   */
  private generateFeedbackPlans(
    learnerId: string,
    organizationId: string | undefined,
    evidence: LearningEvidence[],
  ): CandidateDerivedObservation[] {
    const spokenEvidence = evidence.filter(
      (item) => item.type === "pronunciation_observation" || item.type === "fluency_observation",
    );
    const basisSource = spokenEvidence.length > 0 ? spokenEvidence.slice(-5) : evidence.slice(-3);
    const evidenceIds = uniqueIds(basisSource.map((item) => item.id));
    if (evidenceIds.length === 0) return [];

    const now = new Date().toISOString();
    const detectedPatterns = [...extractTransferPatterns(basisSource).keys()].slice(0, 2);
    const targetKey = detectedPatterns.length > 0 ? detectedPatterns.join("_") : "spoken_fluency_core";
    const observationId = generateDeterministicId(
      learnerId,
      organizationId,
      "feedback_plan",
      targetKey,
    );

    const summary = detectedPatterns.length > 0
      ? `Feedback sequence for ${detectedPatterns.join(" & ")}: 1. Affirm communicative meaning -> 2. Contrastive acoustic cue -> 3. Contextual retry.`
      : "Feedback sequence: 1. Affirm communicative meaning -> 2. Highlight one high-impact clarity cue -> 3. Immediate retry in context.";

    return [
      {
        contractVersion: DERIVED_OBSERVATION_CONTRACT_VERSION,
        observationId,
        learnerId,
        ...(organizationId ? { organizationId } : {}),
        type: "feedback_plan",
        status: "candidate",
        domain: "fluency",
        summary,
        confidence: spokenEvidence.length >= 2 ? 0.88 : 0.76,
        basedOnEvidenceIds: evidenceIds,
        generatedAt: now,
        effectiveAt: now,
        generatedBy: {
          capability: "lurexa-mind-pedagogy-engine",
          modelPolicyVersion: this.config.modelPolicyVersion,
          ruleVersion: this.config.ruleVersion,
        },
        limitations: ["Focus corrective interventions on high communicative impact errors only."],
        scope: {
          purposes: ["coach_session_adaptation", "learn_adaptive_practice"],
          products: ["coach", "learn"],
        },
        reviewStatus: "automated_approved",
        provenance: { method: "deterministic_rule" },
      },
    ];
  }
}
