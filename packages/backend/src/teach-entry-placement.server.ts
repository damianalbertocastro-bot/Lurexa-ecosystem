import type {
  CefrLevel,
  PlacementSkill,
  TeachCefrLevel,
  TeachEntryPlacementAttempt,
  TeachEntryPlacementMindAdvice,
} from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { getServerFirestore } from "./firebase-admin.server";
import { AIGateway } from "./mind/ai-gateway.server";
import {
  PlacementAssessmentService,
  evaluatePlacementResponses,
  getSanitizedMicroProbeForClient,
  sanitizePlacementItemForClient,
  type ClientPlacementMicroProbeConfig,
  type ClientPlacementProbeItem,
  type PlacementDiagnosticResult,
  type PlacementMicroProbeSubmission,
  type PlacementProbeItem,
} from "./placement-assessment.server";

const B1_OR_HIGHER = new Set<CefrLevel>(["B1", "B2", "C1", "C2"]);
const A1_TO_B1_BANDS = new Set<CefrLevel>(["A1", "A2", "B1"]);
const ENTRY_SKILLS: Array<"listening" | "vocabulary" | "grammar" | "reading"> = [
  "listening",
  "vocabulary",
  "grammar",
  "reading",
];
const TARGET_BANDS: CefrLevel[] = ["A1", "A2", "B1", "B2"];

export interface TeachEntryExamPayload {
  examId: "teach-entry-b1-v1";
  requiredLevel: "B1";
  requiredSkills: Array<"listening" | "vocabulary" | "grammar" | "reading" | "speaking">;
  probes: ClientPlacementProbeItem[];
  microProbe: ClientPlacementMicroProbeConfig;
  previousAttempt: TeachEntryPlacementAttempt | null;
  attemptCount: number;
}

export interface TeachEntryPlacementSubmissionResult {
  passed: boolean;
  canAccessTeach: boolean;
  estimatedLevel: TeachCefrLevel | "PRE_A1";
  isProvisional: boolean;
  confidence: "low" | "medium" | "high";
  overallScorePercent: number;
  skillBreakdown: PlacementDiagnosticResult["skillBreakdown"];
  skillLevels: TeachEntryPlacementAttempt["skillLevels"];
  weakestSkills: string[];
  recommendedCourseId: string;
  recommendedLessonId: string;
  mindAdvice: TeachEntryPlacementMindAdvice;
  evaluatedAt: string;
  canRetake: boolean;
}

function stableHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function selectTeachEntryExamProbes(rotationSeed = "default"): PlacementProbeItem[] {
  const bank = PlacementAssessmentService.getAllProbes();
  const selected: PlacementProbeItem[] = [];
  const usedIds = new Set<string>();
  const offset = stableHash(rotationSeed);

  for (const skill of ENTRY_SKILLS) {
    for (const band of TARGET_BANDS) {
      const pool = bank.filter(
        (item) => item.skill === skill && item.cefr === band && !usedIds.has(item.id),
      );
      if (pool.length > 0) {
        const candidate = pool[offset % pool.length]!;
        selected.push(candidate);
        usedIds.add(candidate.id);
      }
    }
  }

  for (const skill of ENTRY_SKILLS) {
    const pool = bank.filter(
      (item) => item.skill === skill && item.cefr === "C1" && !usedIds.has(item.id),
    );
    if (pool.length > 0) {
      const advanced = pool[offset % pool.length]!;
      selected.push(advanced);
      usedIds.add(advanced.id);
    }
  }

  return selected;
}

function buildDeterministicMindAdvice(input: {
  estimatedLevel: CefrLevel;
  weakestSkills: string[];
  passed: boolean;
  recommendedCourseId?: string;
  recommendedLessonId?: string;
}): TeachEntryPlacementMindAdvice {
  const learnOrigin = (process.env.NEXT_PUBLIC_LUREXA_LEARN_URL || "https://learn.lurexa.org").replace(/\/+$/, "");
  const coachOrigin = (process.env.NEXT_PUBLIC_LUREXA_COACH_URL || "https://coach.lurexa.org").replace(/\/+$/, "");

  if (input.passed) {
    return {
      summary: `Your provisional English level (${input.estimatedLevel}) meets the B1+ requirement across all 5 skills to enter Lurexa Teach. You can now begin educator formation courses.`,
      learnRecommendations: [],
      coachRecommendations: [
        {
          title: "Optional Speaking Fluency Boost in Coach",
          reason: "Continue sharpening classroom clarity and communicative confidence alongside your Teach coursework.",
          targetUrl: `${coachOrigin}/practice?focus=speaking_clarity&level=${encodeURIComponent(input.estimatedLevel)}`,
          focus: "speaking_clarity",
        },
      ],
      retakeGuidance: "You have unlocked Lurexa Teach. Remember this placement is provisional; use the Teach Speaking Diagnostic inside Assessment to calibrate instructional language growth.",
    };
  }

  const weakSet = new Set(input.weakestSkills.map((s) => s.toLowerCase()));
  const learnRecs: TeachEntryPlacementMindAdvice["learnRecommendations"] = [];
  const levelPath =
    input.recommendedCourseId && input.recommendedLessonId
      ? `${learnOrigin}/learn/${encodeURIComponent(input.recommendedCourseId)}/${encodeURIComponent(input.recommendedLessonId)}`
      : `${learnOrigin}/dashboard`;

  if (weakSet.has("listening")) {
    learnRecs.push({
      title: `Listening Bridge (${input.estimatedLevel} → B1)`,
      reason: "Practice identifying main ideas, speaker intent, and classroom details across varied English speaker accents.",
      targetUrl: `${learnOrigin}/dashboard?focus=listening&level=${encodeURIComponent(input.estimatedLevel)}`,
      skill: "listening",
    });
  }
  if (weakSet.has("vocabulary")) {
    learnRecs.push({
      title: `Functional Vocabulary Builder (${input.estimatedLevel} → B1)`,
      reason: "Strengthen high-frequency everyday and classroom vocabulary through contextual usage rather than isolated flashcards.",
      targetUrl: `${learnOrigin}/dashboard?focus=vocabulary&level=${encodeURIComponent(input.estimatedLevel)}`,
      skill: "vocabulary",
    });
  }
  if (weakSet.has("grammar")) {
    learnRecs.push({
      title: `Core Grammar Structures (${input.estimatedLevel} → B1)`,
      reason: "Build accurate control over verb tenses, questions, and connected clauses needed for clear explanations.",
      targetUrl: `${learnOrigin}/dashboard?focus=grammar&level=${encodeURIComponent(input.estimatedLevel)}`,
      skill: "grammar",
    });
  }
  if (weakSet.has("reading") || learnRecs.length === 0) {
    learnRecs.push({
      title: `Guided Reading & Comprehension Lesson (${input.estimatedLevel})`,
      reason: "Start directly at your provisional level in Lurexa Learn to strengthen reading comprehension without repeating content you already know.",
      targetUrl: levelPath,
      skill: "reading",
    });
  }

  const coachRecs: TeachEntryPlacementMindAdvice["coachRecommendations"] = [
    {
      title: "Guided Speaking & Pronunciation Practice in Lurexa Coach",
      reason: weakSet.has("speaking")
        ? "Expand your spoken responses with connected phrases and clear stress so listeners understand you effortlessly (intelligibility first — never accent erasure)."
        : "Keep building spoken confidence with short communicative turns in Coach to stay ready for the speaking section on your retake.",
      targetUrl: `${coachOrigin}/practice?focus=${weakSet.has("speaking") ? "b1_speaking_intelligibility" : "speaking_fluency"}&level=${encodeURIComponent(input.estimatedLevel)}`,
      focus: weakSet.has("speaking") ? "b1_speaking_intelligibility" : "speaking_fluency",
    },
  ];

  return {
    summary: `Your provisional level is ${input.estimatedLevel}. Lurexa Teach requires B1+ readiness across listening, vocabulary, grammar, reading, and speaking. Lurexa Mind recommends targeted Learn lessons and Coach speaking practice before retaking the exam.`,
    learnRecommendations: learnRecs,
    coachRecommendations: coachRecs,
    retakeGuidance: "Focus on your weakest skills below in Lurexa Learn and Lurexa Coach, then return anytime to retake the 5-skill B1+ entry exam.",
  };
}

async function generateMindAdvice(input: {
  actorId: string;
  estimatedLevel: CefrLevel;
  skillLevels: TeachEntryPlacementAttempt["skillLevels"];
  weakestSkills: string[];
  passed: boolean;
  recommendedCourseId?: string;
  recommendedLessonId?: string;
}): Promise<TeachEntryPlacementMindAdvice> {
  const fallback = buildDeterministicMindAdvice(input);
  if (input.passed) return fallback;

  try {
    const aiResult = await AIGateway.execute({
      capabilityId: "mind.recommendation",
      product: "TEACH",
      task: "recommendation",
      systemInstruction:
        "You are Lurexa Mind advising a future teacher whose provisional English placement is below B1 for Lurexa Teach. Return supportive, concise JSON advising targeted study in Lurexa Learn and speaking clarity practice in Lurexa Coach. Never imply accent erasure or claim official certification. Schema: { \"summary\": string, \"retakeGuidance\": string }.",
      input: JSON.stringify({
        estimatedLevel: input.estimatedLevel,
        skillLevels: input.skillLevels,
        weakestSkills: input.weakestSkills,
      }),
      responseMimeType: "application/json",
      cefr: input.estimatedLevel,
      actorId: input.actorId,
      learnerId: input.actorId,
      organizationId: "org-teach",
      maxOutputTokens: 220,
    });

    if (aiResult.provider === "deterministic_fallback") return fallback;
    const cleaned = aiResult.text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
    const parsed = JSON.parse(cleaned) as {
      summary?: unknown;
      retakeGuidance?: unknown;
    };

    const next = structuredClone(fallback);
    const forbiddenPhrase = /(erase your accent|sound like a native|remove your accent|officially certified|verified cefr)/i;
    if (
      typeof parsed.summary === "string" &&
      parsed.summary.trim().length > 20 &&
      !forbiddenPhrase.test(parsed.summary)
    ) {
      next.summary = parsed.summary.trim().slice(0, 500);
    }
    if (
      typeof parsed.retakeGuidance === "string" &&
      parsed.retakeGuidance.trim().length > 12 &&
      !forbiddenPhrase.test(parsed.retakeGuidance)
    ) {
      next.retakeGuidance = parsed.retakeGuidance.trim().slice(0, 320);
    }
    return next;
  } catch {
    return fallback;
  }
}

export function evaluateTeachEntryAttemptPure(input: {
  answers: Record<string, string>;
  microProbe?: PlacementMicroProbeSubmission;
}): {
  diagnostic: PlacementDiagnosticResult;
  passed: boolean;
  speakingCompleted: boolean;
  skillLevels: TeachEntryPlacementAttempt["skillLevels"];
  weakestSkills: string[];
  mindAdvice: TeachEntryPlacementMindAdvice;
} {
  const bankById = new Map(PlacementAssessmentService.getAllProbes().map((item) => [item.id, item]));
  const validAnswers: Record<string, string> = {};
  const answeredBySkill: Record<"listening" | "vocabulary" | "grammar" | "reading", number> = {
    listening: 0,
    vocabulary: 0,
    grammar: 0,
    reading: 0,
  };

  for (const [id, value] of Object.entries(input.answers)) {
    if (typeof value !== "string" || !value.trim()) continue;
    const item = bankById.get(id);
    if (!item) continue;
    validAnswers[id] = value.trim();
    if (item.skill in answeredBySkill) {
      answeredBySkill[item.skill as keyof typeof answeredBySkill] += 1;
    }
  }

  const validAnswerCount = Object.keys(validAnswers).length;
  if (validAnswerCount < 8) {
    throw new Error("Please answer at least 8 questions from the exam across listening, vocabulary, grammar, and reading.");
  }

  for (const skill of ENTRY_SKILLS) {
    if (answeredBySkill[skill] < 2) {
      throw new Error(`Please answer at least 2 ${skill} questions so all 5 skills can be evaluated fairly.`);
    }
  }

  const spokenText = (input.microProbe?.spokenTranscript ?? "").trim();
  const transcriptWords = spokenText.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? [];
  const speakingCompleted = transcriptWords.length >= 5 && spokenText.length >= 15;
  if (!speakingCompleted) {
    throw new Error("A spoken response transcript (at least 5 English words) is required for the speaking section of the Teach B1+ entry exam.");
  }

  const diagnostic = evaluatePlacementResponses({
    answers: validAnswers,
    microProbe: {
      ...input.microProbe,
      spokenTranscript: spokenText,
    },
  });

  // Fair band-calibrated A1–B1 readiness calculation so B1 candidates aren't penalized unfairly by B2/C1 stretch items
  let foundationCorrect = 0;
  let foundationTotal = 0;
  const skillFoundationStats: Record<"listening" | "vocabulary" | "grammar" | "reading", { correct: number; total: number }> = {
    listening: { correct: 0, total: 0 },
    vocabulary: { correct: 0, total: 0 },
    grammar: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
  };

  for (const [id, answer] of Object.entries(validAnswers)) {
    const item = bankById.get(id);
    if (!item || !A1_TO_B1_BANDS.has(item.cefr)) continue;
    foundationTotal += 1;
    const isCorrect = answer === item.correctAnswer;
    if (isCorrect) foundationCorrect += 1;
    if (item.skill in skillFoundationStats) {
      const slot = skillFoundationStats[item.skill as keyof typeof skillFoundationStats];
      slot.total += 1;
      if (isCorrect) slot.correct += 1;
    }
  }

  const foundationRatio = foundationTotal > 0 ? foundationCorrect / foundationTotal : 0;
  const mcqSkillsReady = ENTRY_SKILLS.filter((skill) => {
    const stat = skillFoundationStats[skill];
    return stat.total >= 2 && stat.correct / stat.total >= 0.6;
  }).length;

  const skillLevels: TeachEntryPlacementAttempt["skillLevels"] = {
    listening: diagnostic.skillBreakdown.listening?.level ?? null,
    vocabulary: diagnostic.skillBreakdown.vocabulary?.level ?? null,
    grammar: diagnostic.skillBreakdown.grammar?.level ?? null,
    reading: diagnostic.skillBreakdown.reading?.level ?? null,
    speaking: diagnostic.skillBreakdown.speaking?.level ?? null,
  };

  const speakingLevel = diagnostic.skillBreakdown.speaking?.level ?? null;
  const speakingMeetsB1 = speakingLevel !== null && B1_OR_HIGHER.has(speakingLevel);

  const trackedSkills: Array<["listening" | "vocabulary" | "grammar" | "reading" | "speaking", PlacementSkill]> = [
    ["listening", "listening"],
    ["vocabulary", "vocabulary"],
    ["grammar", "grammar"],
    ["reading", "reading"],
    ["speaking", "speaking"],
  ];

  const weakestSkills = trackedSkills
    .filter(([label, key]) => {
      if (label === "speaking") return !speakingMeetsB1;
      const stat = skillFoundationStats[label];
      const entry = diagnostic.skillBreakdown[key];
      const foundationReady = stat.total >= 2 && stat.correct / stat.total >= 0.6;
      const levelReady = Boolean(entry?.level && B1_OR_HIGHER.has(entry.level));
      return !foundationReady && !levelReady;
    })
    .map(([label]) => label);

  const passed =
    speakingCompleted &&
    speakingMeetsB1 &&
    (B1_OR_HIGHER.has(diagnostic.estimatedLevel) || (foundationTotal >= 8 && foundationRatio >= 0.75 && mcqSkillsReady >= 3));

  const effectiveLevel: CefrLevel =
    passed && !B1_OR_HIGHER.has(diagnostic.estimatedLevel)
      ? "B1"
      : diagnostic.estimatedLevel;

  const mindAdvice = buildDeterministicMindAdvice({
    estimatedLevel: effectiveLevel,
    weakestSkills,
    passed,
    recommendedCourseId: diagnostic.recommendedCourseId,
    recommendedLessonId: diagnostic.recommendedLessonId,
  });

  return {
    diagnostic: {
      ...diagnostic,
      estimatedLevel: effectiveLevel,
    },
    passed,
    speakingCompleted,
    skillLevels,
    weakestSkills,
    mindAdvice,
  };
}

export const TeachEntryPlacementService = {
  async assertEligibleForEntryPlacement(
    actor: AuthenticatedActor,
  ): Promise<{ attemptCount: number; previousAttempt: TeachEntryPlacementAttempt | null }> {
    const { TeachApprovalService } = await import("./teach-approval.server");
    const pathway = await TeachApprovalService.classifyTeachEntryPathway(actor);
    if (pathway !== "teach_only_placement") {
      throw new Error(
        "Forbidden: the B1+ entry placement exam is only for new external Teach-only users. Learn accounts must submit the Educator Access Request Form.",
      );
    }

    const db = getServerFirestore();
    const snap = await db.collection("educatorProfiles").doc(actor.uid).get();
    const data = snap.exists ? (snap.data() as { status?: string; approvedBy?: string; entryPlacement?: TeachEntryPlacementAttempt; entryPlacementHistoryCount?: number }) : {};

    if (data.status === "rejected") {
      throw new Error("Forbidden: your Teach access request was rejected by an administrator and cannot be bypassed via the entry exam.");
    }
    if (data.status === "approved" && data.approvedBy !== "system_auto") {
      throw new Error("Your Lurexa Teach access is already approved.");
    }

    return {
      attemptCount: typeof data.entryPlacementHistoryCount === "number" ? data.entryPlacementHistoryCount : 0,
      previousAttempt: data.entryPlacement ?? null,
    };
  },

  async getTeachEntryExamForClient(actor: AuthenticatedActor): Promise<TeachEntryExamPayload> {
    const { attemptCount, previousAttempt } = await this.assertEligibleForEntryPlacement(actor);
    const rotationSeed = `${actor.uid}:attempt-${attemptCount}`;
    const probes = selectTeachEntryExamProbes(rotationSeed).map((item) =>
      sanitizePlacementItemForClient(item, rotationSeed),
    );

    return {
      examId: "teach-entry-b1-v1",
      requiredLevel: "B1",
      requiredSkills: ["listening", "vocabulary", "grammar", "reading", "speaking"],
      probes,
      microProbe: getSanitizedMicroProbeForClient(rotationSeed),
      previousAttempt,
      attemptCount,
    };
  },

  async submitTeachEntryPlacement(
    actor: AuthenticatedActor,
    input: {
      answers: Record<string, string>;
      microProbe?: PlacementMicroProbeSubmission;
    },
  ): Promise<TeachEntryPlacementSubmissionResult> {
    const { attemptCount } = await this.assertEligibleForEntryPlacement(actor);

    // Validate required 5-skill coverage & speaking completion before touching Firestore
    const preflight = evaluateTeachEntryAttemptPure(input);

    // Record governed assessment evidence into single Core Learner Model with honest Teach provenance
    // and WITHOUT enrolling the external Teach-only user as a Learn student
    const finalized = await PlacementAssessmentService.finalizePlacement({
      actorId: actor.uid,
      email: actor.email,
      goal: "teach_entry_b1_readiness",
      answers: input.answers,
      microProbe: input.microProbe,
      sourceProduct: "teach",
      skipLearnEnrollment: true,
      preserveExistingGoals: true,
    });

    const passed = preflight.passed;
    const estimatedLevel = preflight.diagnostic.estimatedLevel;
    const mindAdvice = await generateMindAdvice({
      actorId: actor.uid,
      estimatedLevel,
      skillLevels: preflight.skillLevels,
      weakestSkills: preflight.weakestSkills,
      passed,
      recommendedCourseId: finalized.recommendedCourseId,
      recommendedLessonId: finalized.recommendedLessonId,
    });

    const evaluatedAt = new Date().toISOString();
    const attempt: TeachEntryPlacementAttempt = {
      evaluatedAt,
      estimatedLevel: estimatedLevel as TeachCefrLevel | "PRE_A1",
      isProvisional: true,
      confidence: finalized.confidence,
      meetsB1Requirement: passed,
      overallScorePercent: finalized.overallScorePercent,
      speakingCompleted: preflight.speakingCompleted,
      skillLevels: preflight.skillLevels,
      weakestSkills: preflight.weakestSkills,
      recommendedCourseId: finalized.recommendedCourseId,
      recommendedLessonId: finalized.recommendedLessonId,
      mindAdvice,
    };

    const db = getServerFirestore();
    const profileRef = db.collection("educatorProfiles").doc(actor.uid);

    await db.runTransaction(async (tx) => {
      const existingSnap = await tx.get(profileRef);
      const existingData = existingSnap.exists ? (existingSnap.data() ?? {}) : {};
      if (existingData.status === "rejected") {
        throw new Error("Forbidden: rejected educator accounts cannot bypass review via placement.");
      }
      if (existingData.status === "approved" && existingData.approvedBy !== "system_auto") {
        return;
      }
      const prevCount =
        typeof existingData.entryPlacementHistoryCount === "number"
          ? existingData.entryPlacementHistoryCount
          : attemptCount;

      tx.set(
        profileRef,
        {
          userId: actor.uid,
          displayName:
            typeof existingData.displayName === "string" && existingData.displayName.trim()
              ? existingData.displayName.trim()
              : actor.email?.split("@")[0] || "Educator",
          email: actor.email ?? existingData.email ?? null,
          entryPathway: "teach_only_placement",
          status: passed ? "approved" : "placement_required",
          ...(passed
            ? {
                approvedBy: "placement_b1_gate",
                approvedAt: evaluatedAt,
              }
            : {}),
          cefrLevel: (estimatedLevel === "PRE_A1" ? "A1" : estimatedLevel) as TeachCefrLevel,
          entryPlacement: attempt,
          entryPlacementHistoryCount: prevCount + 1,
          interests: Array.isArray(existingData.interests) ? existingData.interests : [],
          goals: Array.isArray(existingData.goals) ? existingData.goals : [],
          competencies: Array.isArray(existingData.competencies) ? existingData.competencies : [],
          createdAt: typeof existingData.createdAt === "string" ? existingData.createdAt : evaluatedAt,
          updatedAt: evaluatedAt,
        },
        { merge: true },
      );
    });

    return {
      passed,
      canAccessTeach: passed,
      estimatedLevel: attempt.estimatedLevel,
      isProvisional: true,
      confidence: finalized.confidence,
      overallScorePercent: finalized.overallScorePercent,
      skillBreakdown: finalized.skillBreakdown,
      skillLevels: attempt.skillLevels,
      weakestSkills: attempt.weakestSkills,
      recommendedCourseId: finalized.recommendedCourseId,
      recommendedLessonId: finalized.recommendedLessonId,
      mindAdvice,
      evaluatedAt,
      canRetake: !passed,
    };
  },
};
