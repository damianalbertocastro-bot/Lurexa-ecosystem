import type {
  TeachCefrLevel,
  TeachCourse,
  TeachSpokenTaskInput,
  TeachTaskEvaluationScore,
  TeachOralPlacementResult,
} from "@lurexa/types";
import { type AuthenticatedActor } from "./course-platform.server";
import { getServerFirestore } from "./firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";
import { TEACH_MVP_COURSES } from "./teach-catalog";
import { AIGateway } from "./mind/ai-gateway.server";

export type {
  TeachSpokenTaskInput,
  TeachTaskEvaluationScore,
  TeachOralPlacementResult,
};

export const TEACH_DIAGNOSTIC_TASKS = [
  {
    level: "B1" as TeachCefrLevel,
    title: "Task 1: Classroom Instructions & Staging",
    capability: "instructional_language",
    prompt:
      "Explain the instructions for a 5-minute pair-work speaking activity to your students aloud. Include the goal, student roles, and time limit clearly.",
    expectedKeywords: ["pair", "partner", "minutes", "talk", "ask", "answer", "role", "first", "then", "start"],
  },
  {
    level: "B2" as TeachCefrLevel,
    title: "Task 2: Formative Feedback & Error Recasting",
    capability: "formative_recasting",
    prompt:
      "A student says: 'Yesterday I go to the beach and I see many people.' How do you provide a supportive, constructive oral recast without discouraging their participation?",
    expectedKeywords: [
      "went",
      "saw",
      "beach",
      "yesterday",
      "past",
      "recast",
      "notice",
      "great",
      "repeat",
      "sounds",
    ],
  },
  {
    level: "C1" as TeachCefrLevel,
    title: "Task 3: Intelligibility & L1 Transfer Pedagogy",
    capability: "pronunciation_pedagogy",
    prompt:
      "Discuss why prioritizing communicative intelligibility over accent erasure is essential for language learners, particularly Spanish-speaking learners across the Caribbean and Latin America.",
    expectedKeywords: [
      "intelligibility",
      "accent",
      "communication",
      "identity",
      "confidence",
      "transfer",
      "phonology",
      "perspective",
      "furthermore",
      "pedagogical",
    ],
  },
  {
    level: "B2" as TeachCefrLevel,
    title: "Task 4: AI & Digital Lesson Scaffolding",
    capability: "ai_digital_literacy",
    prompt:
      "Explain how you evaluate and adapt an AI-generated reading dialogue before giving it to your students to ensure appropriate cognitive and vocabulary load.",
    expectedKeywords: [
      "evaluate",
      "adapt",
      "vocabulary",
      "level",
      "scaffold",
      "accuracy",
      "prompt",
      "students",
      "comprehension",
      "check",
    ],
  },
  {
    level: "C1" as TeachCefrLevel,
    title: "Task 5: Interactive Task Design & Student Talk Time",
    capability: "task_design",
    prompt:
      "Describe how you design a communicative task that maximizes meaningful student-to-student interaction while minimizing unnecessary teacher talk time.",
    expectedKeywords: [
      "interaction",
      "student",
      "talk",
      "time",
      "meaningful",
      "scaffold",
      "pairs",
      "groups",
      "feedback",
      "objective",
    ],
  },
];

async function scoreTeachTaskWithMindOrFallback(input: {
  actorId: string;
  taskIndex: number;
  task: TeachSpokenTaskInput;
}): Promise<{
  intelligibilityScore: number;
  passedBenchmark: boolean;
  strengths: string[];
  feedbackNotes: string;
}> {
  const benchmark = TEACH_DIAGNOSTIC_TASKS[input.taskIndex] ?? TEACH_DIAGNOSTIC_TASKS[0]!;
  const transcript = (input.task.transcript ?? "").trim();
  const audioBase64 = typeof input.task.audioBase64 === "string" && input.task.audioBase64.length > 100
    ? input.task.audioBase64
    : undefined;

  if (!transcript && !audioBase64) {
    return {
      intelligibilityScore: 0,
      passedBenchmark: false,
      strengths: [],
      feedbackNotes: "No spoken audio or transcript was captured for this task. Please record your spoken response and retry.",
    };
  }

  // Attempt multimodal Gemini / Mind AI evaluation when audio or rich transcript is present
  try {
    const aiResult = await AIGateway.execute({
      capabilityId: "mind.speech_analysis",
      product: "TEACH",
      task: "speech_analysis",
      systemInstruction:
        "You are Lurexa Mind evaluating a PROVISIONAL educator spoken diagnostic task. Prioritize communicative intelligibility, instructional clarity, supportive recasting, and pedagogical depth—NEVER accent erasure. Return strict JSON: { \"intelligibilityScore\": 0..100, \"strengths\": string[], \"feedbackNotes\": string }.",
      input: JSON.stringify({
        taskTitle: benchmark.title,
        targetCefr: benchmark.level,
        prompt: benchmark.prompt,
        transcript: transcript.slice(0, 1500),
      }),
      ...(audioBase64 ? { audioBase64, audioMimeType: "audio/webm" } : {}),
      responseMimeType: "application/json",
      cefr: benchmark.level,
      actorId: input.actorId,
      learnerId: input.actorId,
      organizationId: "lurexa-self-paced",
      maxOutputTokens: 250,
    });

    if (aiResult.provider !== "deterministic_fallback") {
      const cleaned = aiResult.text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
      const parsed = JSON.parse(cleaned) as {
        intelligibilityScore?: unknown;
        strengths?: unknown;
        feedbackNotes?: unknown;
      };
      if (typeof parsed.intelligibilityScore === "number" && Number.isFinite(parsed.intelligibilityScore)) {
        const clamped = Math.max(0, Math.min(98, Math.round(parsed.intelligibilityScore)));
        const strengths = Array.isArray(parsed.strengths)
          ? parsed.strengths.filter((s): s is string => typeof s === "string").slice(0, 3)
          : [];
        return {
          intelligibilityScore: clamped,
          passedBenchmark: clamped >= 70,
          strengths,
          feedbackNotes:
            typeof parsed.feedbackNotes === "string" && parsed.feedbackNotes.trim()
              ? parsed.feedbackNotes.trim()
              : clamped >= 70
                ? `Demonstrated provisional ${benchmark.level} instructional discourse clarity.`
                : `Emerging ${benchmark.level} pedagogical discourse control. Focus on concise staging and clear feedback framing.`,
        };
      }
    }
  } catch {
    // Fall through to honest deterministic lexical evaluation when AI provider is offline
  }

  const lower = transcript.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);
  if (words.length < 4) {
    return {
      intelligibilityScore: Math.min(35, words.length * 8),
      passedBenchmark: false,
      strengths: [],
      feedbackNotes: "Response was too brief to evaluate instructional discourse. Aim for 2–4 clear sentences.",
    };
  }

  let matchedKeywords = 0;
  for (const kw of benchmark.expectedKeywords) {
    if (lower.includes(kw.toLowerCase())) {
      matchedKeywords += 1;
    }
  }

  const matchRatio = matchedKeywords / Math.max(4, benchmark.expectedKeywords.length);
  const fluencyLengthBonus = Math.min(28, Math.round(words.length * 1.1));
  const rawScore = Math.round(matchRatio * 55 + fluencyLengthBonus + 8);
  const intelligibilityScore = Math.max(25, Math.min(94, rawScore));
  const passedBenchmark = intelligibilityScore >= 70;

  const strengths: string[] = [];
  if (input.taskIndex === 0 && (lower.includes("first") || lower.includes("then") || lower.includes("minute"))) {
    strengths.push("Clear instructional staging & boundary setting");
  } else if (input.taskIndex === 1 && (lower.includes("went") || lower.includes("saw"))) {
    strengths.push("Accurate constructive recasting & supportive correction");
  } else if (input.taskIndex === 2 && (lower.includes("intelligibility") || lower.includes("confidence") || lower.includes("identity"))) {
    strengths.push("Principled communicative pedagogy & identity awareness");
  } else if (input.taskIndex === 3 && (lower.includes("evaluate") || lower.includes("scaffold") || lower.includes("level"))) {
    strengths.push("Critical AI literacy & pedagogical curation");
  } else if (input.taskIndex === 4 && (lower.includes("interaction") || lower.includes("student") || lower.includes("talk"))) {
    strengths.push("High-engagement communicative task structuring");
  }

  return {
    intelligibilityScore,
    passedBenchmark,
    strengths,
    feedbackNotes: passedBenchmark
      ? `Demonstrated provisional ${benchmark.level} instructional discourse control.`
      : `Emerging ${benchmark.level} pedagogical language control. Focus on discourse markers and precise feedback framing.`,
  };
}

export const TeachPlacementService = {
  /**
   * Evaluates an educator's spoken diagnostic strictly as a PROVISIONAL self-placement estimate.
   * Per Lurexa Core trust boundaries & EAQUALS EPG separation of language vs. pedagogy:
   * - NEVER writes `verifiedCefrLevel`, `verifiedCompetencies`, or `status: "approved"`.
   * - NEVER mints credentials (human/verified review via TeachReviewServerService issues canonical LTX-... codes).
   * - NEVER writes duplicate shadow `teach-profiles` or bypasses Learner Model contracts.
   */
  async evaluateSpokenDiagnostic(input: {
    actor: AuthenticatedActor;
    tasks: TeachSpokenTaskInput[];
  }): Promise<TeachOralPlacementResult> {
    if (!Array.isArray(input.tasks) || input.tasks.length === 0) {
      throw new Error("At least one spoken diagnostic response is required.");
    }

    const nonEmptyCount = input.tasks.filter(
      (t) => (t.transcript ?? "").trim().length >= 5 || (t.audioBase64 ?? "").length > 100,
    ).length;
    if (nonEmptyCount === 0) {
      throw new Error("Please record or provide a real spoken response before submitting the diagnostic.");
    }

    const evaluatedAt = new Date().toISOString();
    const evaluatedTasks = await Promise.all(
      input.tasks.map(async (task, idx) => {
        const benchmark = TEACH_DIAGNOSTIC_TASKS[idx] ?? TEACH_DIAGNOSTIC_TASKS[0]!;
        const scored = await scoreTeachTaskWithMindOrFallback({
          actorId: input.actor.uid,
          taskIndex: idx,
          task,
        });
        return {
          taskIndex: idx,
          targetLevel: benchmark.level,
          intelligibilityScore: scored.intelligibilityScore,
          passedBenchmark: scored.passedBenchmark,
          pedagogicalStrengths: scored.strengths,
          feedbackNotes: scored.feedbackNotes,
        } satisfies TeachTaskEvaluationScore;
      }),
    );

    const totalScore = evaluatedTasks.reduce((acc, item) => acc + item.intelligibilityScore, 0);
    const overallIntelligibilityScore = Math.round(totalScore / Math.max(1, evaluatedTasks.length));
    const allStrengths = evaluatedTasks.flatMap((t) => t.pedagogicalStrengths);

    const passedCount = evaluatedTasks.filter((t) => t.passedBenchmark).length;
    let estimatedLevel: TeachCefrLevel = "B1";
    if (passedCount === 5 && overallIntelligibilityScore >= 90) {
      estimatedLevel = "C2";
    } else if (passedCount >= 4 && overallIntelligibilityScore >= 82) {
      estimatedLevel = "C1";
    } else if (passedCount >= 2 && overallIntelligibilityScore >= 72) {
      estimatedLevel = "B2";
    } else if (passedCount >= 1 || overallIntelligibilityScore >= 58) {
      estimatedLevel = "B1";
    } else {
      estimatedLevel = "A2";
    }

    const confidence: "low" | "medium" | "high" =
      nonEmptyCount >= 4 ? "medium" : "low";

    let feedback = "";
    let recommendedGrowthFocus = "";

    if (estimatedLevel === "C1" || estimatedLevel === "C2") {
      feedback =
        "Provisional estimate: strong instructional fluency and nuanced pedagogical rationale. Request an official Teach assessor review to verify your CEFR level for T4–T5 credentials.";
      recommendedGrowthFocus = "T4–T5 Pathway · CEFR Adaptation, Contrastive Phonology & Pedagogical Leadership";
    } else if (estimatedLevel === "B2") {
      feedback =
        "Provisional estimate: solid professional English control with clear instructional framing and constructive recasting. Ready for interactive micro-teaching and assessment design.";
      recommendedGrowthFocus = "T2–T3 Pathway · Pronunciation Pedagogy, Interactive Delivery & Assessment";
    } else {
      feedback =
        "Provisional estimate: foundational instructional English. Start with T1 coherent lesson staging and Lurexa Coach Educator Mode to build classroom speaking clarity.";
      recommendedGrowthFocus = "T1 Foundation · The First Coherent Lesson & Classroom English";
    }

    const assignedCourseIds: string[] = [];
    if (estimatedLevel === "C1" || estimatedLevel === "C2") {
      assignedCourseIds.push(
        "english-educators-b2-c1",
        "contrastive-phonology-multi-l1-pedagogy",
        "ai-literacy-language-teachers",
      );
    } else if (estimatedLevel === "B2") {
      assignedCourseIds.push(
        "t1-the-first-coherent-lesson",
        "pronunciation-clearer-instruction",
        "assessment-supports-learning",
      );
    } else {
      assignedCourseIds.push(
        "t1-the-first-coherent-lesson",
        "teaching-speaking-confidence",
        "pronunciation-clearer-instruction",
      );
    }

    const assignedCourses: TeachCourse[] = TEACH_MVP_COURSES.filter((c) =>
      assignedCourseIds.includes(c.id),
    );

    const db = getServerFirestore();
    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    const evidenceId = `teach-diagnostic-${input.actor.uid}-${Date.now()}`;

    await Promise.all([
      // Store strictly PROVISIONAL placement estimate — NEVER overwrite verifiedCefrLevel, verifiedCompetencies, or status
      db.collection("educatorProfiles").doc(input.actor.uid).set(
        {
          userId: input.actor.uid,
          cefrLevel: estimatedLevel,
          diagnosticPlacement: {
            estimatedLevel,
            overallIntelligibilityScore,
            confidence,
            isProvisional: true,
            assignedCourseIds,
            evaluatedAt,
          },
          updatedAt: evaluatedAt,
        },
        { merge: true },
      ),
      evidenceRepository.append({
        contractVersion: "1",
        id: evidenceId,
        learnerId: input.actor.uid,
        organizationId: "lurexa-self-paced",
        source: {
          product: "teach",
          activityId: "teach-spoken-diagnostic",
        },
        type: "assessment_result",
        observedAt: evaluatedAt,
        dataClassification: "sensitive",
        payload: {
          event: "teach_diagnostic.provisional_evaluated",
          provisional: true,
          estimatedLevel,
          overallIntelligibilityScore,
          confidence,
          taskScores: evaluatedTasks,
          assignedCourseIds,
          pedagogicalStrengths: allStrengths,
        },
        provenance: {
          method: "system_observed",
          actorId: input.actor.uid,
          confidence: confidence === "medium" ? 0.7 : 0.5,
        },
      }),
      ...assignedCourseIds.map(async (courseId) => {
        const enrollmentId = `${input.actor.uid}_${courseId}`;
        const enrollmentRef = db.collection("teachEnrollments").doc(enrollmentId);
        const existingSnap = await enrollmentRef.get();
        if (existingSnap.exists) {
          const existingData = existingSnap.data() ?? {};
          return enrollmentRef.set(
            {
              id: enrollmentId,
              assignedViaPlacement: true,
              ...(!Array.isArray(existingData.completedModuleIds) ? { completedModuleIds: [] } : {}),
              ...(existingData.status === "enrolled" ? { status: "active" } : {}),
              updatedAt: evaluatedAt,
            },
            { merge: true },
          );
        }
        return enrollmentRef.set({
          id: enrollmentId,
          userId: input.actor.uid,
          courseId,
          status: "active",
          completedModuleIds: [],
          progressPercent: 0,
          enrolledAt: evaluatedAt,
          assignedViaPlacement: true,
          updatedAt: evaluatedAt,
        });
      }),
    ]);

    try {
      await refreshLearnerIntelligence({
        learnerId: input.actor.uid,
        organizationId: "lurexa-self-paced",
        requestedDomains: ["proficiency", "goal"],
      });
    } catch (mindErr) {
      console.warn("Mind refresh after teach diagnostic:", mindErr);
    }

    return {
      estimatedLevel,
      overallIntelligibilityScore,
      confidence,
      taskScores: evaluatedTasks,
      pedagogicalStrengths: Array.from(new Set(allStrengths)),
      recommendedGrowthFocus,
      awardedCredentialsCount: 0,
      assignedCourses,
      assignedCourseIds,
      feedback,
      evaluatedAt,
    };
  },
};
