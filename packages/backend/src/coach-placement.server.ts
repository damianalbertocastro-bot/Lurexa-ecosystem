import type { CefrLevel } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";
import type { AuthenticatedActor } from "./course-platform.server";
import { A1_PRODUCTION_COURSE_ID, provisionA1ProductionCurriculum } from "./a1-production-curriculum.server";
import { ensureA2ProductionCurriculumInFirestore } from "./a2-production-curriculum.server";
import { ensureB1ProductionCurriculumInFirestore } from "./b1-production-curriculum.server";
import { ensureB2ProductionCurriculumInFirestore } from "./b2-production-curriculum.server";
import { ensureC1ProductionCurriculumInFirestore } from "./c1-production-curriculum.server";
import { ensureC2ProductionCurriculumInFirestore } from "./c2-production-curriculum.server";
import { AIGateway } from "./mind/ai-gateway.server";

export interface SpokenTaskEvaluationInput {
  taskIndex: number;
  targetLevel: CefrLevel;
  prompt: string;
  transcript: string;
  audioBase64?: string;
  audioMimeType?: string;
  durationMs?: number;
}

export interface CoachOralPlacementInput {
  actor: AuthenticatedActor;
  tasks: SpokenTaskEvaluationInput[];
  /** Only persist to Core Firestore when the caller is genuinely authenticated (never for anonymous preview). */
  persistResult?: boolean;
  /** Alias for persistResult; when false (unauthenticated preview), evaluates in-memory without writing to Firestore or Mind. */
  persistEvidence?: boolean;
}

export interface TaskDiagnosticScore {
  taskIndex: number;
  targetLevel: CefrLevel;
  intelligibilityScore: number; // 0 - 100
  passedBenchmark: boolean;
  detectedPatterns: string[];
  feedbackNotes: string;
}

export interface CoachOralPlacementResult {
  estimatedLevel: CefrLevel;
  overallIntelligibilityScore: number;
  confidence: "low" | "medium" | "high";
  isProvisional: boolean;
  persistedToCore: boolean;
  taskScores: TaskDiagnosticScore[];
  detectedTransferPatterns: string[];
  recommendedCourseId: string;
  recommendedStartingFocus: string;
  priorityTargets: string[];
  feedback: string;
  evaluatedAt: string;
}

const ORGANIZATION_ID = "lurexa-self-paced";

async function evaluateTaskSpokenSample(
  actorId: string,
  task: SpokenTaskEvaluationInput,
): Promise<TaskDiagnosticScore> {
  const text = (task.transcript || "").trim().toLowerCase();
  const audioBase64 =
    typeof task.audioBase64 === "string" && task.audioBase64.length > 100
      ? task.audioBase64
      : undefined;

  const targetLevel: CefrLevel =
    task.targetLevel ||
    (task.taskIndex === 0
      ? "A1"
      : task.taskIndex === 1
        ? "A2"
        : task.taskIndex === 2
          ? "B1"
          : task.taskIndex === 3
            ? "B2"
            : "C1");

  if (!text && !audioBase64) {
    return {
      taskIndex: task.taskIndex,
      targetLevel,
      intelligibilityScore: 0,
      passedBenchmark: false,
      detectedPatterns: [],
      feedbackNotes: "No speech was captured for this prompt. Record your spoken answer to receive an evaluation.",
    };
  }

  // Prefer multimodal Mind AIGateway evaluation when real audio or rich speech is present
  try {
    const aiResult = await AIGateway.execute({
      capabilityId: "mind.speech_analysis",
      product: "COACH",
      task: "speech_analysis",
      systemInstruction:
        "You are Lurexa Coach's oral placement evaluator (CEFR A1–C2). Evaluate intelligibility, grammatical range, fluency, and L1-transfer clarity (never accent erasure). Return strict JSON: { \"intelligibilityScore\": 0..100, \"passedBenchmark\": boolean, \"detectedPatterns\": string[], \"feedbackNotes\": string }.",
      input: JSON.stringify({
        targetLevel,
        prompt: task.prompt,
        transcript: text.slice(0, 1500),
        durationMs: task.durationMs ?? null,
      }),
      ...(audioBase64
        ? { audioBase64, audioMimeType: task.audioMimeType ?? "audio/webm" }
        : {}),
      responseMimeType: "application/json",
      cefr: targetLevel === "PRE_A1" ? "A1" : targetLevel,
      actorId,
      learnerId: actorId,
      organizationId: ORGANIZATION_ID,
      maxOutputTokens: 250,
    });

    if (aiResult.provider !== "deterministic_fallback") {
      const cleaned = aiResult.text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
      const parsed = JSON.parse(cleaned) as {
        intelligibilityScore?: unknown;
        passedBenchmark?: unknown;
        detectedPatterns?: unknown;
        feedbackNotes?: unknown;
      };
      if (typeof parsed.intelligibilityScore === "number" && Number.isFinite(parsed.intelligibilityScore)) {
        const score = Math.max(0, Math.min(98, Math.round(parsed.intelligibilityScore)));
        return {
          taskIndex: task.taskIndex,
          targetLevel,
          intelligibilityScore: score,
          passedBenchmark: typeof parsed.passedBenchmark === "boolean" ? parsed.passedBenchmark : score >= 70,
          detectedPatterns: Array.isArray(parsed.detectedPatterns)
            ? parsed.detectedPatterns.filter((p): p is string => typeof p === "string").slice(0, 3)
            : [],
          feedbackNotes:
            typeof parsed.feedbackNotes === "string" && parsed.feedbackNotes.trim()
              ? parsed.feedbackNotes.trim()
              : `Provisional ${targetLevel} spoken clarity recorded.`,
        };
      }
    }
  } catch {
    // Fall back to deterministic lexical rubric when provider is offline
  }

  const words = text.split(/\s+/).filter(Boolean);
  const detectedPatterns: string[] = [];
  if (words.length < 3) {
    return {
      taskIndex: task.taskIndex,
      targetLevel,
      intelligibilityScore: words.length * 12,
      passedBenchmark: false,
      detectedPatterns: [],
      feedbackNotes: "Spoken sample was too short to evaluate reliably. Speak in complete sentences.",
    };
  }

  let score = 45 + Math.min(25, words.length * 2);

  if (task.taskIndex === 0) {
    const hasIntro = /\b(name is|i am|i'm|my name|live in|from)\b/i.test(text);
    const hasRoutine = /\b(usually|every day|work|study|weekdays|morning|afternoon|night|always|often)\b/i.test(text);
    if (/\b(e|es)[-]?(student|special|speak|school|start|spanish|study)\b/i.test(text)) {
      detectedPatterns.push("Initial /s/ cluster epenthesis (e.g., 'eschool')");
      score -= 8;
    }
    if (hasIntro) score += 15;
    if (hasRoutine) score += 10;
    const passed = score >= 65;
    return {
      taskIndex: 0,
      targetLevel: "A1",
      intelligibilityScore: Math.min(96, Math.max(25, Math.round(score))),
      passedBenchmark: passed,
      detectedPatterns,
      feedbackNotes: passed
        ? "Demonstrated clear foundational self-identification and routine framing."
        : "Foundational patterns are emerging. Practice clean initial /s/ clusters and present-simple clarity.",
    };
  }

  if (task.taskIndex === 1) {
    const hasPast = /\b(went|visited|was|were|enjoyed|liked|traveled|travelled|stayed|saw|had|walked|ate|bought|decided)\b/i.test(text);
    if (/\b(yesterday|last|ago)\b/i.test(text) && /\b(visit|go|stay|like|enjoy|walk)\b/i.test(text) && !hasPast) {
      detectedPatterns.push("Uninflected past verb form omission");
      score -= 12;
    }
    if (hasPast) score += 22;
    const passed = score >= 70;
    return {
      taskIndex: 1,
      targetLevel: "A2",
      intelligibilityScore: Math.min(96, Math.max(25, Math.round(score))),
      passedBenchmark: passed,
      detectedPatterns,
      feedbackNotes: passed
        ? "Controlled regular and irregular past-tense narration."
        : "Narrative ideas are understandable. Strengthen audible '-ed' endings (/t/, /d/, /ɪd/) and irregular past forms.",
    };
  }

  if (task.taskIndex === 2) {
    const hasOpinion = /\b(in my opinion|i believe|i think|in my view|because|furthermore|for example|on the other hand|however)\b/i.test(text);
    const hasSubordination = /\b(because|although|while|if|when|which|that|so that)\b/i.test(text);
    if (hasOpinion) score += 15;
    if (hasSubordination) score += 12;
    const passed = score >= 72;
    return {
      taskIndex: 2,
      targetLevel: "B1",
      intelligibilityScore: Math.min(96, Math.max(25, Math.round(score))),
      passedBenchmark: passed,
      detectedPatterns,
      feedbackNotes: passed
        ? "Sustained connected opinion justification with discourse markers."
        : "Expressive communication. Expand connected clauses and diplomatic connectors.",
    };
  }

  if (task.taskIndex === 3) {
    const hasB2Markers = /\b(provided that|notwithstanding|whereas|however|arguably|tends to|concession|trade-off|projected|having)\b/i.test(text);
    if (hasB2Markers) score += 18;
    if (words.length >= 20) score += 10;
    const passed = score >= 76;
    return {
      taskIndex: 3,
      targetLevel: "B2",
      intelligibilityScore: Math.min(97, Math.max(25, Math.round(score))),
      passedBenchmark: passed,
      detectedPatterns,
      feedbackNotes: passed
        ? "Strong B2 executive framing, hedging, and persuasive nuance."
        : "Clear argumentation; incorporate mixed conditionals, concessions, and calibrated hedging for B2/C1 precision.",
    };
  }

  const hasC1C2Markers = /\b(were we to|should|had we|not only|insofar as|be that as it may|epistemic|stewardship|subtext|register|nuance|consequently|paradigm)\b/i.test(text);
  if (hasC1C2Markers) score += 20;
  if (words.length >= 25) score += 12;
  const passed = score >= 82;
  return {
    taskIndex: task.taskIndex,
    targetLevel: task.targetLevel === "C2" ? "C2" : "C1",
    intelligibilityScore: Math.min(98, Math.max(25, Math.round(score))),
    passedBenchmark: passed,
    detectedPatterns,
    feedbackNotes: passed
      ? "Commanding C1/C2 register agility, syntactic variety, and global intelligibility."
      : "High fluency; refine inverted/periodic syntax, subtle register modulation, and prosodic pausing for C1/C2 mastery.",
  };
}

export class CoachPlacementService {
  /**
   * Evaluates oral placement tasks across CEFR A1–C2.
   * Only persists to Core Firestore when `persistResult === true` (authenticated user).
   */
  public static async evaluateOralPlacement(input: CoachOralPlacementInput): Promise<CoachOralPlacementResult> {
    const { actor, tasks } = input;
    const shouldPersist =
      (input.persistEvidence ?? input.persistResult) === true && actor.uid !== "preview-placement-learner";
    const now = new Date().toISOString();

    const validResponses = tasks.filter(
      (t) => (t.transcript ?? "").trim().length >= 3 || (t.audioBase64 ?? "").length > 100,
    );
    if (validResponses.length === 0) {
      throw new Error("Please record at least one spoken response before finishing placement.");
    }

    const taskScores: TaskDiagnosticScore[] = await Promise.all(
      tasks.map((task) => evaluateTaskSpokenSample(actor.uid, task)),
    );

    const totalIntelligibility = taskScores.reduce((acc, curr) => acc + curr.intelligibilityScore, 0);
    const overallIntelligibilityScore =
      taskScores.length > 0 ? Math.round(totalIntelligibility / taskScores.length) : 0;

    const allTransferPatterns = Array.from(new Set(taskScores.flatMap((t) => t.detectedPatterns)));

    const passedA1 = taskScores.find((t) => t.taskIndex === 0)?.passedBenchmark ?? false;
    const passedA2 = taskScores.find((t) => t.taskIndex === 1)?.passedBenchmark ?? false;
    const passedB1 = taskScores.find((t) => t.taskIndex === 2)?.passedBenchmark ?? false;
    const passedB2 = taskScores.find((t) => t.taskIndex === 3)?.passedBenchmark ?? false;
    const passedC1 = taskScores.find((t) => t.taskIndex === 4)?.passedBenchmark ?? false;

    let estimatedLevel: CefrLevel = "A1";
    let recommendedCourseId = A1_PRODUCTION_COURSE_ID;
    let recommendedStartingFocus = "A1 Foundations — Spoken Introductions & Present Tense Clarity";
    let priorityTargets = [
      "Initial /s/ cluster stability (without /e/ epenthesis)",
      "Basic sentence structure and polite everyday phrasing",
    ];
    let feedback =
      "You have solid communicative willingness! Start at A1 Foundations to build crisp pronunciation habits and everyday speaking confidence.";

    if (passedA1 && passedA2 && passedB1 && passedB2 && passedC1 && overallIntelligibilityScore >= 90) {
      estimatedLevel = "C2";
      recommendedCourseId = "english-c2-mastery";
      recommendedStartingFocus = "C2 Mastery — Adaptive Register Control, Subtext & Rhetorical Precision";
      priorityTargets = [
        "Micro-intonational understatement and deadpan cadence",
        "Cross-dialect global English agility honoring authentic bilingual voice",
      ];
      feedback =
        "Commanding C2 oral precision! You demonstrated adaptive register mastery, complex syntax, and crystal-clear global intelligibility.";
    } else if (passedA1 && passedA2 && passedB1 && passedB2 && (passedC1 || overallIntelligibilityScore >= 85)) {
      estimatedLevel = "C1";
      recommendedCourseId = "english-c1-advanced-fluency";
      recommendedStartingFocus = "C1 Advanced Fluency — Epistemic Nuance, Diplomacy & Register Shifting";
      priorityTargets = [
        "Multisyllabic academic stress and periodic clause momentum",
        "Inverted conditionals and scholarly/executive hedging",
      ];
      feedback =
        "Advanced C1 oral fluency! You sustain nuanced argumentation and shift register smoothly across formal and interactive contexts.";
    } else if (passedA1 && passedA2 && passedB1 && (passedB2 || overallIntelligibilityScore >= 80)) {
      estimatedLevel = "B2";
      recommendedCourseId = "english-b2-fluency-communication";
      recommendedStartingFocus = "B2 Executive Fluency — Negotiation, Hedging & Contrastive Stress";
      priorityTargets = [
        "Contrastive stress and diplomatic conditional framing",
        "Extended spontaneous fluency across global English accents",
      ];
      feedback =
        "Strong B2 oral fluency! You demonstrated solid control of connected narration, structured persuasion, and natural cadence.";
    } else if (passedA1 && passedA2 && (passedB1 || overallIntelligibilityScore >= 72)) {
      estimatedLevel = "B1";
      recommendedCourseId = "english-b1-independent-speaker";
      recommendedStartingFocus = "B1 Independent Speaker — Opinion Justification & Conversational Repair";
      priorityTargets = [
        "Opinion discourse markers ('In my view', 'However')",
        "Connected speech rhythm and clarifying misunderstandings",
      ];
      feedback =
        "Independent B1 speaking ability! You handle everyday exchanges and past narratives comfortably. Next focus: spontaneous repair and discourse flow.";
    } else if (passedA1 && (passedA2 || overallIntelligibilityScore >= 60)) {
      estimatedLevel = "A2";
      recommendedCourseId = "english-a2-everyday-conversations";
      recommendedStartingFocus = "A2 Everyday Conversations — Past Narratives & -ed Endings";
      priorityTargets = [
        "Regular past tense -ed realization (/t/, /d/, /ɪd/)",
        "Chronological storytelling and workplace updates",
      ];
      feedback =
        "Solid A2 communicative foundation! Focus on consistent past-tense endings and smooth connected phrases.";
    }

    const confidence: "low" | "medium" | "high" =
      validResponses.length >= 4 ? "high" : validResponses.length >= 2 ? "medium" : "low";

    let persistedToCore = false;

    if (shouldPersist) {
      try {
        const db = getServerFirestore();
        const evidenceRepository = new FirestoreLearningEvidenceRepository();
        const placementEvidenceId = `evidence-coach-placement-${actor.uid}-${Date.now()}`;

        try {
          if (estimatedLevel === "A1") {
            await provisionA1ProductionCurriculum();
          } else if (estimatedLevel === "A2") {
            await ensureA2ProductionCurriculumInFirestore();
          } else if (estimatedLevel === "B1") {
            await ensureB1ProductionCurriculumInFirestore();
          } else if (estimatedLevel === "B2") {
            await ensureB2ProductionCurriculumInFirestore();
          } else if (estimatedLevel === "C1") {
            await ensureC1ProductionCurriculumInFirestore();
          } else if (estimatedLevel === "C2") {
            await ensureC2ProductionCurriculumInFirestore();
          }
        } catch (provisionErr) {
          console.warn("Curriculum provisioning warning during coach placement:", provisionErr);
        }

        const organizationReference = db.collection("organizations").doc(ORGANIZATION_ID);
        const membershipReference = organizationReference.collection("members").doc(actor.uid);
        const userMembershipReference = db
          .collection("user-memberships")
          .doc(actor.uid)
          .collection("organizations")
          .doc(ORGANIZATION_ID);

        await Promise.all([
          organizationReference.set(
            {
              id: ORGANIZATION_ID,
              name: "Lurexa Self-Paced Learning",
              slug: "lurexa-self-paced",
              ownerId: "lurexa-system",
              plan: "platform",
              updatedAt: now,
            },
            { merge: true },
          ),
          membershipReference.set(
            {
              userId: actor.uid,
              orgId: ORGANIZATION_ID,
              role: "student",
              joinedAt: now,
              source: "coach-oral-placement",
            },
            { merge: true },
          ),
          userMembershipReference.set(
            {
              userId: actor.uid,
              orgId: ORGANIZATION_ID,
              role: "student",
              joinedAt: now,
              source: "coach-oral-placement",
            },
            { merge: true },
          ),
          db.collection("learners").doc(actor.uid).set(
            {
              learnerId: actor.uid,
              email: actor.email,
              proficiency: {
                cefr: estimatedLevel,
                confidence,
                provisional: true,
                intelligibilityScore: overallIntelligibilityScore,
                updatedAt: now,
              },
              placement: {
                estimatedLevel,
                confidence,
                provisional: true,
                overallScorePercent: overallIntelligibilityScore,
                priorityReinforcements: priorityTargets,
                recommendedCourseId,
                completedAt: now,
                type: "coach_oral_diagnostic",
              },
              oralPlacement: {
                estimatedLevel,
                overallIntelligibilityScore,
                confidence,
                taskScores,
                detectedTransferPatterns: allTransferPatterns,
                evaluatedAt: now,
              },
              updatedAt: now,
            },
            { merge: true },
          ),
          db.collection("learner-profiles").doc(actor.uid).set(
            {
              learnerId: actor.uid,
              email: actor.email,
              goals: ["speaking_fluency", "pronunciation_clarity"],
              proficiency: {
                cefr: estimatedLevel,
                confidence,
                provisional: true,
                intelligibilityScore: overallIntelligibilityScore,
                updatedAt: now,
              },
              activeTargets: {
                pronunciation: priorityTargets,
                fluency: [recommendedStartingFocus],
              },
              updatedAt: now,
            },
            { merge: true },
          ),
          evidenceRepository.append({
            contractVersion: "1",
            id: placementEvidenceId,
            learnerId: actor.uid,
            organizationId: ORGANIZATION_ID,
            source: {
              product: "coach",
              courseId: recommendedCourseId,
              activityId: "coach-oral-diagnostic-placement",
            },
            type: "assessment_result",
            observedAt: now,
            dataClassification: "sensitive",
            payload: {
              provisional: true,
              estimatedLevel,
              overallIntelligibilityScore,
              confidence,
              taskScores,
              detectedTransferPatterns: allTransferPatterns,
              scope: "oral_diagnostic_speaking_test",
            },
            provenance: {
              method: "system_observed",
              actorId: actor.uid,
              confidence: confidence === "high" ? 0.85 : 0.7,
            },
          }),
        ]);

        persistedToCore = true;

        try {
          await refreshLearnerIntelligence({
            learnerId: actor.uid,
            organizationId: ORGANIZATION_ID,
            requestedDomains: ["proficiency", "pronunciation", "fluency", "recommendation"],
          });
        } catch (mindError) {
          console.warn("Learner intelligence refresh after coach placement warning:", mindError);
        }
      } catch (persistError) {
        console.warn("Placement persistence warning:", persistError);
      }
    }

    return {
      estimatedLevel,
      overallIntelligibilityScore,
      confidence,
      isProvisional: true,
      persistedToCore,
      taskScores,
      detectedTransferPatterns: allTransferPatterns,
      recommendedCourseId,
      recommendedStartingFocus,
      priorityTargets,
      feedback,
      evaluatedAt: now,
    };
  }
}
