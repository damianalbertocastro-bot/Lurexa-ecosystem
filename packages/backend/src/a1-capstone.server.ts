import type {
  CapstoneAssessmentResult,
  CapstoneDecision,
  CapstoneRequirementResult,
  IntegratedCapstoneDefinition,
} from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import type { AuthenticatedActor } from "./course-platform.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./core/learner-intelligence.server";
import { AIGateway } from "./mind/ai-gateway.server";
import { AIGuardrailsServerService } from "./mind/ai-guardrails.server";
import { A1_CURRICULUM_VERSION } from "./a1-production-curriculum.server";

export const A1_CAPSTONE_ID = "english-a1-my-life-my-english";
export const A1_COURSE_ID = "english-a1-foundations";

export const A1_CAPSTONE: IntegratedCapstoneDefinition = {
  schemaVersion: "1",
  id: A1_CAPSTONE_ID,
  programId: "english-a1",
  levelOrStage: "A1",
  title: "My Life, My English",
  purpose: "learner_level_exit",
  sections: [
    {
      id: "a1-capstone-section-portfolio",
      title: "My A1 portfolio",
      mission: "Revisit and improve selected work from across A1, then explain what you can now do independently.",
      requirementIds: ["a1-capstone-reading-writing", "a1-capstone-reflection"],
      lessonId: "a1-m8-u3-l1-my-life-in-english",
    },
    {
      id: "a1-capstone-section-conversation",
      title: "A1 conversation challenge",
      mission: "Meet, ask and answer questions, make a simple plan, and repair one misunderstanding in a short unscripted interaction.",
      requirementIds: ["a1-capstone-speaking-interaction", "a1-capstone-pronunciation"],
      lessonId: "a1-m8-u3-l2-conversation-challenge",
    },
    {
      id: "a1-capstone-section-integrated",
      title: "My Life, My English",
      mission: "Use A1 English to understand practical information, respond, relay one detail, and complete a real-world communication goal.",
      requirementIds: ["a1-capstone-listening", "a1-capstone-mediation-online", "a1-capstone-transfer"],
      lessonId: "a1-m8-u3-l3-capstone",
    },
  ],
  evidenceRequirements: [
    {
      id: "a1-capstone-listening",
      title: "Understand key details in familiar spoken language",
      competencyIds: ["EN.A1.LISTEN.KEY_DETAILS", "EN.A1.LISTEN.PREDICTABLE_EXCHANGES"],
      modes: ["listening"],
      minimumIndependentArtifacts: 1,
      coachEvidenceAllowed: true,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: false,
      criticalForExit: true,
    },
    {
      id: "a1-capstone-speaking-interaction",
      title: "Speak and sustain a short supported interaction",
      competencyIds: ["EN.A1.SPEAK.INTRODUCE_SELF", "EN.A1.CONV.SHORT_SUPPORTED_CONVERSATION", "EN.A1.CONV.ASK_ANSWER_BASIC_QUESTIONS"],
      modes: ["speaking", "interaction"],
      minimumIndependentArtifacts: 2,
      coachEvidenceAllowed: true,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: true,
      criticalForExit: true,
    },
    {
      id: "a1-capstone-reading-writing",
      title: "Read functional information and write a short meaningful message",
      competencyIds: ["EN.A1.READ.FUNCTIONAL_INFORMATION", "EN.A1.WRITE.BASIC_MESSAGE", "EN.A1.WRITE.PERSONAL_SENTENCES"],
      modes: ["reading", "writing"],
      minimumIndependentArtifacts: 2,
      coachEvidenceAllowed: false,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: false,
      criticalForExit: true,
    },
    {
      id: "a1-capstone-pronunciation",
      title: "Produce core phrases intelligibly",
      competencyIds: ["EN.A1.PHON.INTELLIGIBLE_CORE_PHRASES", "EN.A1.PHON.WORD_STRESS", "EN.A1.PHON.BASIC_INTONATION"],
      modes: ["pronunciation", "speaking"],
      minimumIndependentArtifacts: 1,
      coachEvidenceAllowed: true,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: true,
      criticalForExit: true,
    },
    {
      id: "a1-capstone-mediation-online",
      title: "Relay simple information and complete a short digital exchange",
      competencyIds: ["EN.A1.MED.RELAY_PERSONAL_DETAIL", "EN.A1.ONLINE.SHARE_BASIC_INFORMATION"],
      modes: ["mediation", "online_interaction"],
      minimumIndependentArtifacts: 1,
      coachEvidenceAllowed: true,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: false,
      criticalForExit: false,
    },
    {
      id: "a1-capstone-transfer",
      title: "Transfer A1 language to a new practical scenario",
      competencyIds: ["EN.A1.SPEAK.BASIC_TRANSACTION", "EN.A1.CONV.REQUEST_CLARIFICATION", "EN.A1.STRAT.ASK_REPEAT"],
      modes: ["speaking", "interaction", "mediation"],
      minimumIndependentArtifacts: 1,
      coachEvidenceAllowed: true,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: true,
      criticalForExit: true,
    },
    {
      id: "a1-capstone-reflection",
      title: "Reflect on demonstrated capability and identify the next target",
      competencyIds: ["EN.A1.STRAT.USE_CHUNKS"],
      modes: ["reflection", "writing"],
      minimumIndependentArtifacts: 1,
      coachEvidenceAllowed: false,
      teacherEvidenceAllowed: true,
      humanReviewRecommended: false,
      criticalForExit: false,
    },
  ],
  delayedRetrievalRequired: true,
  firstAttemptPreserved: true,
  supportedEvidenceDistinguished: true,
  decisionPolicy: {
    allowedDecisions: ["READY", "READY_WITH_TARGETS", "MORE_EVIDENCE_NEEDED", "TARGETED_REVALIDATION", "NOT_YET_READY"],
    requireAllCriticalRequirements: true,
    allowTargetedRevalidation: true,
    prohibitCompletionOnlyDecision: true,
  },
};

type EvidenceSnapshot = {
  id: string;
  competencyIds: string[];
  independent: boolean;
  qualified: boolean;
};

function readCompetencyIds(payload: Record<string, unknown>): string[] {
  return Array.isArray(payload.competencyIds)
    ? payload.competencyIds.filter((value): value is string => typeof value === "string")
    : [];
}

function isIndependentEvidence(payload: Record<string, unknown>): boolean {
  if (payload.firstAttempt === false) return false;
  if (payload.scaffolded === true || payload.supported === true || payload.hintUsed === true) return false;
  return true;
}

function isQualifiedEvidence(input: {
  type?: unknown;
  payload: Record<string, unknown>;
  provenance?: { method?: unknown };
}): boolean {
  const { payload } = input;
  if (typeof payload.performanceJudgment === "string") return payload.performanceJudgment === "meets";
  if (payload.validated === true) return true;
  if (payload.correct === true && (input.type === "assessment_result" || input.type === "activity_result")) return true;
  // Raw exposure, raw recordings, free-response submission, roleplay turns,
  // and teacher observations without an explicit positive performance judgment
  // are valuable evidence but do not prove level quality by themselves.
  return false;
}

function decisionFor(results: CapstoneRequirementResult[], rawEvidenceCount: number): CapstoneDecision {
  if (rawEvidenceCount === 0) return "MORE_EVIDENCE_NEEDED";
  const critical = A1_CAPSTONE.evidenceRequirements.filter((requirement) => requirement.criticalForExit);
  const criticalResults = critical.map((requirement) => results.find((result) => result.requirementId === requirement.id));
  const missingCritical = criticalResults.filter((result) => !result?.satisfied);
  if (missingCritical.length >= Math.ceil(critical.length / 2)) return "NOT_YET_READY";
  if (missingCritical.length) return "TARGETED_REVALIDATION";
  const missingOptional = results.filter((result) => !result.satisfied);
  return missingOptional.length ? "READY_WITH_TARGETS" : "READY";
}

export interface A1OralDefenseRubricDimensions {
  communicativeCompleteness: { score: number; maxScore: 25; feedback: string };
  intelligibilityAndClarity: { score: number; maxScore: 25; feedback: string };
  lexicalAndGrammarControl: { score: number; maxScore: 25; feedback: string };
  interactionAndRepair: { score: number; maxScore: 25; feedback: string };
}

export interface A1OralDefenseRubricEvaluation {
  score: number;
  passed: boolean;
  fluency: number;
  intelligibility: number;
  feedback: string;
  dimensions: A1OralDefenseRubricDimensions;
  evaluatorMethod: "mind_rubric" | "deterministic_rubric";
  reviewStatus: "pending_human_review";
  authorityRequired: "human_teacher";
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() || trimmed;
}

function clampRubricScore(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(25, Math.round(value)));
}

/**
 * Disciplined deterministic A1 oral defense rubric used when Mind LLM scoring
 * is unavailable (offline/fallback). Scores are strictly derived from rubric
 * criteria—never hardcoded constants—and always require human teacher review
 * before official A1 exit validation.
 */
export function evaluateA1OralDefenseDeterministicRubric(transcript: string): A1OralDefenseRubricEvaluation {
  const clean = transcript.trim();
  const lower = clean.toLowerCase();
  const words = lower
    .replace(/[^a-z0-9'\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0);
  const wordCount = words.length;
  const uniqueRatio = wordCount > 0 ? new Set(words).size / wordCount : 0;
  const sentenceCount = clean.split(/[.!?]+/).filter((part) => part.trim().length >= 3).length;

  // 1. Communicative completeness (Max 25): intro/origin + routine + clarification
  const hasIntroClause = /\b(my name is|i am|i'm|i live in|i am from|i'm from)\b/.test(lower);
  const hasRoutineClause = /\b(i work|i study|every day|in the morning|in the afternoon|at night|usually|on weekends|speak english)\b/.test(lower);
  const hasRepairOrRequest = /\b(could you|can you|please repeat|say that again|slowly|don't understand|do not understand|help me|thank you)\b/.test(lower);
  const completenessHits = [hasIntroClause, hasRoutineClause, hasRepairOrRequest].filter(Boolean).length;
  const completenessScore = Math.min(25, 4 + completenessHits * 7);

  // 2. Intelligibility & clarity (Max 25): substance, sentence boundaries, lexical variety
  let intelligibilityDim = 4;
  if (wordCount >= 18) intelligibilityDim += 9;
  else if (wordCount >= 10) intelligibilityDim += 6;
  else if (wordCount >= 5) intelligibilityDim += 3;
  if (sentenceCount >= 3) intelligibilityDim += 6;
  else if (sentenceCount >= 2) intelligibilityDim += 4;
  if (uniqueRatio >= 0.7) intelligibilityDim += 6;
  else if (uniqueRatio >= 0.5) intelligibilityDim += 3;
  intelligibilityDim = Math.min(25, intelligibilityDim);

  // 3. Lexical & grammar control (Max 25): basic A1 clause connectors & time expressions
  const hasSubjectVerb = /\b(i|my|we|she|he|they)\s+(am|is|are|live|work|study|like|want|have|go|can|could|need|speak)\b/.test(lower);
  const hasConnectorsOrTime = /\b(and|but|because|then|every day|morning|afternoon|evening|night|today|tomorrow|monday|weekend|at \d+)\b/.test(lower);
  const hasNonSpamVariety = wordCount >= 8 && uniqueRatio >= 0.55;
  let grammarDim = 4;
  if (hasSubjectVerb) grammarDim += 8;
  if (hasConnectorsOrTime) grammarDim += 7;
  if (hasNonSpamVariety) grammarDim += 6;
  grammarDim = Math.min(25, grammarDim);

  // 4. Interaction & conversational repair (Max 25): polite framing & clarification strategy
  const hasPoliteFrame = /\b(please|thank you|thanks|excuse me|nice to meet you|hello|hi|good morning|good afternoon)\b/.test(lower);
  const hasQuestionOrRepair = lower.includes("?") || /\b(repeat|slowly|understand|mean|say that|help)\b/.test(lower);
  let interactionDim = 4;
  if (hasPoliteFrame) interactionDim += 9;
  if (hasQuestionOrRepair) interactionDim += 12;
  interactionDim = Math.min(25, interactionDim);

  const dimensions: A1OralDefenseRubricDimensions = {
    communicativeCompleteness: {
      score: completenessScore,
      maxScore: 25,
      feedback: completenessHits === 3
        ? "Covers introduction, daily routine, and a clarification phrase."
        : "Include all three A1 tasks: introduce yourself, describe a daily routine, and ask a polite clarification question.",
    },
    intelligibilityAndClarity: {
      score: intelligibilityDim,
      maxScore: 25,
      feedback: intelligibilityDim >= 19
        ? "Clear, varied sentence structure appropriate for intelligible A1 communication."
        : "Expand into 3+ clear, distinct short sentences with varied everyday vocabulary.",
    },
    lexicalAndGrammarControl: {
      score: grammarDim,
      maxScore: 25,
      feedback: grammarDim >= 19
        ? "Uses recognizable A1 subject-verb patterns and time/connector cues."
        : "Use simple complete clauses (e.g., 'I live in...', 'Every day I...') with basic connectors.",
    },
    interactionAndRepair: {
      score: interactionDim,
      maxScore: 25,
      feedback: interactionDim >= 19
        ? "Includes polite framing and an active clarification or turn-repair expression."
        : "Add a polite clarification request such as 'Could you repeat that slowly, please?'",
    },
  };

  const score = completenessScore + intelligibilityDim + grammarDim + interactionDim;
  const dimensionsPassed = Object.values(dimensions).filter((item) => item.score >= 15).length;
  const passed = score >= 75 && dimensionsPassed >= 3;

  // Derive fluency & intelligibility percentages directly from rubric dimensions (no hardcoded 88/90).
  const fluency = Math.round(((completenessScore + grammarDim) / 50) * 100);
  const intelligibility = Math.round(((intelligibilityDim + interactionDim) / 50) * 100);

  const feedback = passed
    ? "Provisional A1 rubric passed across communicative completeness, clarity, grammar control, and repair. Your submission is queued for human teacher review to validate official A1 exit readiness."
    : "Provisional rubric review shows areas to strengthen before A1 exit validation. Check each missing task (introduction, daily routine, polite clarification), expand your sentences, and resubmit for teacher review.";

  return {
    score,
    passed,
    fluency,
    intelligibility,
    feedback,
    dimensions,
    evaluatorMethod: "deterministic_rubric",
    reviewStatus: "pending_human_review",
    authorityRequired: "human_teacher",
  };
}

async function evaluateA1OralDefenseWithMind(input: {
  actorId: string;
  organizationId: string;
  transcript: string;
  portfolioNotes?: string;
}): Promise<A1OralDefenseRubricEvaluation> {
  const baseline = evaluateA1OralDefenseDeterministicRubric(input.transcript);
  const guard = AIGuardrailsServerService.validateInput(
    [input.transcript, input.portfolioNotes ? `Portfolio notes: ${input.portfolioNotes}` : ""].filter(Boolean).join("\n"),
    2_000,
  );
  if (!guard.allowed || !guard.sanitizedInput) return baseline;

  const gatewayResult = await AIGateway.execute({
    capabilityId: "mind.assessment_scoring",
    product: "LEARN",
    task: "a1_capstone_oral_defense_rubric",
    systemInstruction: [
      "You are Lurexa Mind's rubric-grounded evaluator for the CEFR A1 oral defense ('My Life, My English').",
      "Evaluate strictly on 4 dimensions (0-25 integer each): communicativeCompleteness, intelligibilityAndClarity, lexicalAndGrammarControl, interactionAndRepair.",
      "Prioritize communicative intelligibility, clarity, and A1 task completion. NEVER optimize for accent erasure or penalize intelligible Dominican Spanish accent features.",
      "Return ONLY valid JSON with keys: communicativeCompleteness, intelligibilityAndClarity, lexicalAndGrammarControl, interactionAndRepair (each { score, feedback }), and feedback (overall concise summary).",
      "Your evaluation is strictly provisional and requires human teacher confirmation.",
    ].join("\n"),
    input: guard.sanitizedInput,
    responseMimeType: "application/json",
    cefr: "A1",
    actorId: input.actorId,
    learnerId: input.actorId,
    organizationId: input.organizationId,
    maxOutputTokens: 600,
  }).catch(() => null);

  if (!gatewayResult || gatewayResult.provider === "deterministic_fallback") {
    return baseline;
  }

  const outputGuard = AIGuardrailsServerService.validateOutput(gatewayResult.text);
  if (outputGuard.flaggedCategories?.includes("SecretLeakageDetected")) return baseline;

  try {
    const parsed = JSON.parse(stripJsonCodeFence(outputGuard.sanitizedOutput)) as {
      communicativeCompleteness?: { score?: unknown; feedback?: unknown };
      intelligibilityAndClarity?: { score?: unknown; feedback?: unknown };
      lexicalAndGrammarControl?: { score?: unknown; feedback?: unknown };
      interactionAndRepair?: { score?: unknown; feedback?: unknown };
      feedback?: unknown;
    };

    const completeness = clampRubricScore(parsed.communicativeCompleteness?.score, baseline.dimensions.communicativeCompleteness.score);
    const intelligibilityDim = clampRubricScore(parsed.intelligibilityAndClarity?.score, baseline.dimensions.intelligibilityAndClarity.score);
    const grammarDim = clampRubricScore(parsed.lexicalAndGrammarControl?.score, baseline.dimensions.lexicalAndGrammarControl.score);
    const interactionDim = clampRubricScore(parsed.interactionAndRepair?.score, baseline.dimensions.interactionAndRepair.score);
    const dimensions: A1OralDefenseRubricDimensions = {
      communicativeCompleteness: {
        score: completeness,
        maxScore: 25,
        feedback: typeof parsed.communicativeCompleteness?.feedback === "string" && parsed.communicativeCompleteness.feedback.trim()
          ? parsed.communicativeCompleteness.feedback.trim()
          : baseline.dimensions.communicativeCompleteness.feedback,
      },
      intelligibilityAndClarity: {
        score: intelligibilityDim,
        maxScore: 25,
        feedback: typeof parsed.intelligibilityAndClarity?.feedback === "string" && parsed.intelligibilityAndClarity.feedback.trim()
          ? parsed.intelligibilityAndClarity.feedback.trim()
          : baseline.dimensions.intelligibilityAndClarity.feedback,
      },
      lexicalAndGrammarControl: {
        score: grammarDim,
        maxScore: 25,
        feedback: typeof parsed.lexicalAndGrammarControl?.feedback === "string" && parsed.lexicalAndGrammarControl.feedback.trim()
          ? parsed.lexicalAndGrammarControl.feedback.trim()
          : baseline.dimensions.lexicalAndGrammarControl.feedback,
      },
      interactionAndRepair: {
        score: interactionDim,
        maxScore: 25,
        feedback: typeof parsed.interactionAndRepair?.feedback === "string" && parsed.interactionAndRepair.feedback.trim()
          ? parsed.interactionAndRepair.feedback.trim()
          : baseline.dimensions.interactionAndRepair.feedback,
      },
    };

    const score = completeness + intelligibilityDim + grammarDim + interactionDim;
    const dimensionsPassed = Object.values(dimensions).filter((item) => item.score >= 15).length;
    const passed = score >= 75 && dimensionsPassed >= 3;
    const fluency = Math.round(((completeness + grammarDim) / 50) * 100);
    const intelligibility = Math.round(((intelligibilityDim + interactionDim) / 50) * 100);

    return {
      score,
      passed,
      fluency,
      intelligibility,
      feedback: typeof parsed.feedback === "string" && parsed.feedback.trim()
        ? parsed.feedback.trim()
        : baseline.feedback,
      dimensions,
      evaluatorMethod: "mind_rubric",
      reviewStatus: "pending_human_review",
      authorityRequired: "human_teacher",
    };
  } catch {
    return baseline;
  }
}

export const A1CapstoneService = {
  async evaluate(actor: AuthenticatedActor): Promise<CapstoneAssessmentResult> {
    const database = getServerFirestore();
    const courseSnapshot = await database.collection("courses").doc(A1_COURSE_ID).get();
    if (!courseSnapshot.exists) throw new Error("A1 course not found.");
    const organizationId = courseSnapshot.data()?.orgId;
    if (typeof organizationId !== "string" || !organizationId) throw new Error("A1 course organization is unavailable.");

    const membership = await database.collection("user-memberships").doc(actor.uid).collection("organizations").doc(organizationId).get();
    if (!membership.exists) throw new Error("You do not have access to this course.");

    const snapshots = await database.collection("learning-evidence")
      .where("learnerId", "==", actor.uid)
      .where("organizationId", "==", organizationId)
      .get();

    const evidence: EvidenceSnapshot[] = snapshots.docs.flatMap((snapshot) => {
      const data = snapshot.data() as {
        source?: { courseId?: unknown };
        type?: unknown;
        payload?: Record<string, unknown>;
        provenance?: { method?: unknown };
      };
      if (data.source?.courseId !== A1_COURSE_ID || !data.payload) return [];
      const competencyIds = readCompetencyIds(data.payload);
      if (!competencyIds.length) return [];
      return [{
        id: snapshot.id,
        competencyIds,
        independent: isIndependentEvidence(data.payload),
        qualified: isQualifiedEvidence({ type: data.type, payload: data.payload, provenance: data.provenance }),
      }];
    });

    const requirementResults: CapstoneRequirementResult[] = A1_CAPSTONE.evidenceRequirements.map((requirement) => {
      const matching = evidence.filter((item) => item.competencyIds.some((id) => requirement.competencyIds.includes(id)));
      const qualifiedIndependent = matching.filter((item) => item.independent && item.qualified);
      const independentEvidenceCount = qualifiedIndependent.length;
      const supportedEvidenceCount = matching.length - independentEvidenceCount;
      const satisfied = independentEvidenceCount >= requirement.minimumIndependentArtifacts;
      return {
        requirementId: requirement.id,
        competencyIds: requirement.competencyIds,
        independentEvidenceCount,
        supportedEvidenceCount,
        satisfied,
        confidence: satisfied ? Math.min(0.9, 0.55 + independentEvidenceCount * 0.1) : Math.min(0.45, independentEvidenceCount * 0.15),
        evidenceIds: matching.map((item) => item.id),
      };
    });

    const decision = decisionFor(requirementResults, evidence.length);
    const targetedCompetencyIds = requirementResults
      .filter((result) => !result.satisfied)
      .flatMap((result) => result.competencyIds)
      .filter((value, index, values) => values.indexOf(value) === index);

    return {
      capstoneId: A1_CAPSTONE_ID,
      learnerId: actor.uid,
      decision,
      evaluatedAt: new Date().toISOString(),
      requirementResults,
      targetedCompetencyIds,
      rationale: decision === "READY"
        ? "The current A1 evidence bundle contains qualified independent evidence for every integrated capstone requirement. This is not a completion-only inference."
        : decision === "READY_WITH_TARGETS"
          ? "Critical A1 exit requirements have qualified independent evidence, with non-critical targets retained for retrieval and continued growth."
          : decision === "TARGETED_REVALIDATION"
            ? "Most A1 exit requirements have qualified evidence, but one or more critical requirements need targeted independent revalidation."
            : decision === "MORE_EVIDENCE_NEEDED"
              ? "There is not yet enough A1 evidence to make a level-exit interpretation. Complete the capstone tasks and return after evidence is captured."
              : "The current evidence bundle contains learning activity, but not enough qualified independent performance evidence to support A1 exit readiness yet.",
      provenance: {
        method: "system_interpreted",
        actorId: actor.uid,
      },
    };
  },

  async submitOralDefense(
    actor: AuthenticatedActor,
    input: {
      oralTranscript: string;
      portfolioNotes?: string;
    }
  ): Promise<{
    evaluation: {
      score: number;
      passed: boolean;
      fluency: number;
      intelligibility: number;
      feedback: string;
      reviewStatus: "pending_human_review";
      authorityRequired: "human_teacher";
      evaluatorMethod: "mind_rubric" | "deterministic_rubric";
      rubricDimensions: A1OralDefenseRubricDimensions;
    };
    capstoneResult: CapstoneAssessmentResult;
  }> {
    const transcript = input.oralTranscript.trim();
    if (transcript.length < 15) {
      throw new Error("Oral defense statement must be at least 15 characters.");
    }

    let organizationId = "lurexa-self-paced";
    try {
      const courseSnapshot = await getServerFirestore().collection("courses").doc(A1_COURSE_ID).get();
      const orgId = courseSnapshot.data()?.orgId;
      if (typeof orgId === "string" && orgId.trim()) {
        organizationId = orgId.trim();
      }
    } catch {
      // Safe fallback to self-paced org identifier when course doc cannot be read
    }

    const evaluation = await evaluateA1OralDefenseWithMind({
      actorId: actor.uid,
      organizationId,
      transcript,
      portfolioNotes: input.portfolioNotes,
    });

    const now = new Date().toISOString();
    const evidenceId = `ev-a1-defense-${actor.uid}-${Date.now()}`;

    const evidenceDoc = {
      id: evidenceId,
      contractVersion: "1" as const,
      learnerId: actor.uid,
      organizationId,
      type: "assessment_result" as const,
      dataClassification: "sensitive" as const,
      observedAt: now,
      source: {
        product: "learn" as const,
        courseId: A1_COURSE_ID,
        lessonId: "a1-m8-u3-l3-capstone",
        activityId: "a1-capstone-oral-defense",
      },
      provenance: {
        actorId: actor.uid,
        method: evaluation.evaluatorMethod === "mind_rubric" ? ("ai_observed" as const) : ("system_observed" as const),
      },
      payload: {
        event: "capstone.oral_defense_submitted",
        capstoneId: A1_CAPSTONE_ID,
        curriculumVersion: A1_CURRICULUM_VERSION,
        provisionalScore: evaluation.score,
        provisionalPassed: evaluation.passed,
        rubricDimensions: evaluation.dimensions,
        evaluatorMethod: evaluation.evaluatorMethod,
        reviewStatus: "pending_human_review",
        humanReviewRequired: true,
        reviewAuthorityRequired: "human_teacher",
        // Mind/rubric output is provisional; only human teacher validation via
        // CapstonePerformanceValidationService can set validated=true / meets.
        validated: false,
        performanceJudgment: "pending_human_review",
        firstAttempt: true,
        scaffolded: false,
        competencyIds: [
          "EN.A1.SPEAK.INTRODUCE_SELF",
          "EN.A1.CONV.SHORT_SUPPORTED_CONVERSATION",
          "EN.A1.PHON.INTELLIGIBLE_CORE_PHRASES",
          "EN.A1.SPEAK.BASIC_TRANSACTION",
          "EN.A1.CONV.REQUEST_CLARIFICATION",
        ],
        defenseSummary: transcript,
        portfolioNotes: input.portfolioNotes || undefined,
      },
    };

    try {
      const repo = new FirestoreLearningEvidenceRepository();
      await repo.append(evidenceDoc);
    } catch (err) {
      console.warn("Capstone evidence append fallback:", err);
    }

    try {
      await refreshLearnerIntelligence({
        learnerId: actor.uid,
        organizationId,
      });
    } catch {
      // Non-blocking
    }

    const capstoneResult = await A1CapstoneService.evaluate(actor);
    return {
      evaluation: {
        score: evaluation.score,
        passed: evaluation.passed,
        fluency: evaluation.fluency,
        intelligibility: evaluation.intelligibility,
        feedback: evaluation.feedback,
        reviewStatus: evaluation.reviewStatus,
        authorityRequired: evaluation.authorityRequired,
        evaluatorMethod: evaluation.evaluatorMethod,
        rubricDimensions: evaluation.dimensions,
      },
      capstoneResult,
    };
  },
};

