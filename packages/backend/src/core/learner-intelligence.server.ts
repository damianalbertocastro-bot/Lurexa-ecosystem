import type {
  LearnerDomain,
  LearningEvidence,
  MindInterpretationType,
} from "@lurexa/types";
import { FirestoreLearnerInsightRepository, FirestoreLearningEvidenceRepository } from "../learner-firestore.server";
import { MindLearningIntelligenceService } from "../mind/learning-intelligence.server";

export type RefreshRequestedDomain = LearnerDomain | "listening" | "reading" | "writing";

const CANDIDATE_OBSERVATION_DOMAINS = new Set<RefreshRequestedDomain>([
  "proficiency",
  "goal",
  "pronunciation",
  "fluency",
  "vocabulary",
  "grammar",
  "listening",
  "reading",
  "writing",
]);

const RECOMMENDATION_DOMAINS = new Set<RefreshRequestedDomain>([
  "recommendation",
  "curriculum",
  "proficiency",
  "pronunciation",
  "fluency",
  "vocabulary",
  "grammar",
  "listening",
  "reading",
  "writing",
]);

const ADAPTATION_GUIDANCE_DOMAINS = new Set<RefreshRequestedDomain>([
  "curriculum",
  "pronunciation",
  "fluency",
  "vocabulary",
  "grammar",
  "listening",
  "reading",
  "writing",
]);

const FEEDBACK_PLAN_DOMAINS = new Set<RefreshRequestedDomain>([
  "pronunciation",
  "fluency",
]);

const CANDIDATE_OBSERVATION_EVIDENCE_TYPES = new Set<string>([
  "assessment_result",
  "activity_result",
  "quiz_attempt",
  "lesson_attempt",
  "pronunciation_observation",
  "fluency_observation",
  "speaking_attempt",
  "listening_attempt",
  "reading_attempt",
  "writing_attempt",
  "vocabulary_attempt",
  "language_error",
  "correction_outcome",
  "goal_update",
]);

const RECOMMENDATION_EVIDENCE_TYPES = new Set<string>([
  "assessment_result",
  "activity_result",
  "quiz_attempt",
  "lesson_attempt",
  "pronunciation_observation",
  "fluency_observation",
  "speaking_attempt",
  "listening_attempt",
  "reading_attempt",
  "writing_attempt",
  "vocabulary_attempt",
  "curriculum_progress",
  "language_error",
  "correction_outcome",
]);

const ADAPTATION_EVIDENCE_TYPES = new Set<string>([
  "assessment_result",
  "activity_result",
  "quiz_attempt",
  "lesson_attempt",
  "pronunciation_observation",
  "fluency_observation",
  "speaking_attempt",
  "listening_attempt",
  "reading_attempt",
  "writing_attempt",
  "vocabulary_attempt",
  "language_error",
  "correction_outcome",
]);

const SPOKEN_EVIDENCE_TYPES = new Set<string>([
  "pronunciation_observation",
  "fluency_observation",
  "speaking_attempt",
]);

/**
 * Maps explicitly requested learner domains and available evidence types to the
 * Mind v1 interpretation types that produce Core-approvable derived observations
 * (cefr_estimate, learning_targets, skill_mastery/recurring_pattern, goals,
 * recommendation, adaptation_guidance, and feedback_plan).
 */
export function resolveInterpretationTypes(
  evidence: LearningEvidence[],
  requestedDomains?: RefreshRequestedDomain[],
): MindInterpretationType[] {
  const requested = new Set<MindInterpretationType>();
  const domains = requestedDomains ?? [];

  for (const domain of domains) {
    if (CANDIDATE_OBSERVATION_DOMAINS.has(domain)) {
      requested.add("candidate_observation");
    }
    if (RECOMMENDATION_DOMAINS.has(domain)) {
      requested.add("recommendation");
    }
    if (ADAPTATION_GUIDANCE_DOMAINS.has(domain)) {
      requested.add("adaptation_guidance");
    }
    if (FEEDBACK_PLAN_DOMAINS.has(domain)) {
      requested.add("feedback_plan");
    }
  }

  for (const item of evidence) {
    const evidenceType = String(item.type);
    if (CANDIDATE_OBSERVATION_EVIDENCE_TYPES.has(evidenceType)) {
      requested.add("candidate_observation");
    }
    if (RECOMMENDATION_EVIDENCE_TYPES.has(evidenceType)) {
      requested.add("recommendation");
    }
    if (ADAPTATION_EVIDENCE_TYPES.has(evidenceType)) {
      requested.add("adaptation_guidance");
    }
    if (SPOKEN_EVIDENCE_TYPES.has(evidenceType)) {
      requested.add("feedback_plan");
    }
  }

  if (requested.size === 0) {
    requested.add("recommendation");
  }

  return [...requested];
}

/**
 * Core-owned orchestration for evidence -> Mind -> approved derived state.
 *
 * Core selects the authorized tenant-bounded evidence projection. Mind receives
 * only that projection and returns candidates. Core then validates every
 * candidate's evidence basis before any derived state becomes active.
 */
export async function refreshLearnerIntelligence(input: {
  learnerId: string;
  organizationId?: string;
  requestedDomains?: RefreshRequestedDomain[];
}): Promise<number> {
  const evidenceRepository = new FirestoreLearningEvidenceRepository();
  const insightRepository = new FirestoreLearnerInsightRepository();
  const mind = new MindLearningIntelligenceService();
  const fetchedEvidence = await evidenceRepository.listByLearner(input.learnerId, input.organizationId);

  // An omitted organization is an explicitly global projection. Never mix
  // institution-scoped evidence across tenants into that projection.
  const evidence = input.organizationId
    ? fetchedEvidence.filter((entry) => entry.organizationId === input.organizationId)
    : fetchedEvidence.filter((entry) => !entry.organizationId);

  if (!evidence.length) return 0;

  const interpretationTypes = resolveInterpretationTypes(evidence, input.requestedDomains);
  const result = await mind.interpretAuthorizedEvidence({
    contractVersion: "1",
    requestId: `mind_refresh_${input.learnerId}_${input.organizationId ?? "global"}`.replace(/[^a-zA-Z0-9._-]/g, "_"),
    purpose: "mind_learning_interpretation",
    interpretationTypes,
    input: {
      learnerId: input.learnerId,
      ...(input.organizationId ? { organizationId: input.organizationId } : {}),
      evidence,
    },
    modelPolicyVersion: "mind-policy-v1",
  });

  const authorizedEvidenceIds = evidence.map((entry) => entry.id);
  const approved = await Promise.all(result.outputs.map((candidate) => insightRepository.approveAndPersist({
    candidate,
    authorizedEvidenceIds,
    policyId: "core-derived-observation-v1",
  })));

  return approved.length;
}
