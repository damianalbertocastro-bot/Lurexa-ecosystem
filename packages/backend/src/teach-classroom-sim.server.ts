import type {
  ClassroomSimulationRubric,
  ClassroomSimulationTurn,
  TeachCefrLevel,
  TeachEvidenceSubmission,
} from "@lurexa/types";
import { AIGateway } from "./mind/ai-gateway.server";
import { BusinessUsageService } from "./business-usage.server";
import { QuotaEnforcementServerService } from "./core/quota-enforcement.server";
import { SpeechGateway } from "./speech-gateway.server";
import { getServerFirestore } from "./firebase-admin.server";
import { getProfileByL1Code } from "./curriculum/multi-l1-profiles";

export interface ClassroomSimInput {
  userId: string;
  organizationId?: string;
  courseId?: string;
  moduleId?: string;
  scenarioId: string;
  learnerPersona: string;
  learnerL1: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  targetCefr: TeachCefrLevel;
  teacherGoal: string;
  history: Array<{ sender: "teacher" | "student"; speakerName: string; text: string }>;
  teacherMessage: string;
  lessonPlanSummary?: string;
  submitAsEvidence?: boolean;
  competencyIds?: string[];
  evidenceTitle?: string;
}

export interface ClassroomSimOutput {
  studentTurn: ClassroomSimulationTurn;
  rubric: ClassroomSimulationRubric;
  submittedEvidence?: TeachEvidenceSubmission;
}

function computeDeterministicRubric(
  history: Array<{ sender: "teacher" | "student"; text: string }>,
  teacherMessage: string,
  learnerL1: string
): ClassroomSimulationRubric {
  const teacherWords =
    history
      .filter((t) => t.sender === "teacher")
      .reduce((acc, t) => acc + t.text.split(/\s+/).filter(Boolean).length, 0) +
    teacherMessage.split(/\s+/).filter(Boolean).length;
  const studentWords = Math.max(
    18,
    history
      .filter((t) => t.sender === "student")
      .reduce((acc, t) => acc + t.text.split(/\s+/).filter(Boolean).length, 0) + 22
  );
  const totalWords = Math.max(1, teacherWords + studentWords);
  const rawTtt = Math.round((teacherWords / totalWords) * 100);
  const tttRatioPercent = Math.min(85, Math.max(15, rawTtt));
  const sttRatioPercent = 100 - tttRatioPercent;

  const lower = teacherMessage.toLowerCase();
  const hasQuestion = teacherMessage.includes("?");
  const avoidsBadCheck = !/do you understand\??/i.test(lower);
  const icqCcqScore = Math.min(100, (hasQuestion ? 78 : 55) + (avoidsBadCheck ? 16 : -10));

  const hasWarmRecast =
    /\b(great|nice|good|clear|well done|try|listen|notice|say|repeat|now you)\b/i.test(lower);
  const recastQualityScore = hasWarmRecast ? 86 : 64;

  const hasL1Cue =
    /\b(\/s\/|\/t\/|\/d\/|\/v\/|\/b\/|final|ending|cluster|vowel|stress|rhythm|works|study|very|leave|live|recast|coda)\b/i.test(
      lower
    );
  const l1AwarenessScore = hasL1Cue ? 88 : 66;

  const avoidsAccentErasure = !/\b(sound native|erase your accent|bad accent|wrong accent|stop sounding)\b/i.test(lower);
  const intelligibilityFirstScore = avoidsAccentErasure ? 92 : 45;

  const pacingBonus = tttRatioPercent <= 40 ? 90 : tttRatioPercent <= 55 ? 76 : 60;
  const overallScore = Math.round(
    (icqCcqScore + recastQualityScore + l1AwarenessScore + intelligibilityFirstScore + pacingBonus) / 5
  );

  const strengths: string[] = [];
  const nextMoves: string[] = [];

  if (tttRatioPercent <= 40) strengths.push(`Strong learner-centered pacing (estimated TTT ${tttRatioPercent}% / STT ${sttRatioPercent}%).`);
  else nextMoves.push(`Tighten teacher turns to keep Teacher Talk Time ≤ 35% (currently ~${tttRatioPercent}%).`);

  if (hasQuestion && avoidsBadCheck) strengths.push("Used focused eliciting/checking questions instead of 'Do you understand?'.");
  else nextMoves.push("End your turn with a concrete ICQ or CCQ so the learner speaks next.");

  if (hasL1Cue) strengths.push(`Explicitly targeted ${learnerL1} phonological or grammatical transfer cleanly.`);
  else nextMoves.push(`Add one short tactile or contrastive cue tailored to ${learnerL1} transfer.`);

  if (!avoidsAccentErasure) {
    nextMoves.push("Avoid native-accent framing — center communicative intelligibility and learner confidence.");
  } else {
    strengths.push("Maintained a confidence-safe, intelligibility-first instructional tone.");
  }

  return {
    tttRatioPercent,
    sttRatioPercent,
    icqCcqScore,
    recastQualityScore,
    l1AwarenessScore,
    intelligibilityFirstScore,
    overallScore,
    strengths,
    nextMoves,
    evaluationSource: "deterministic_fallback",
  };
}

export const TeachClassroomSimService = {
  async runTurn(input: ClassroomSimInput): Promise<ClassroomSimOutput> {
    const teacherMessage = input.teacherMessage.trim();
    if (teacherMessage.length < 10) {
      throw new Error("Please write a realistic teacher response (at least 10 characters) to continue the simulation.");
    }

    const resolvedOrgId =
      input.organizationId && input.organizationId !== "org-teach"
        ? input.organizationId
        : undefined;

    const businessApplied = await BusinessUsageService.consumeIfBusiness({
      learnerId: input.userId,
      organizationId: resolvedOrgId,
      aiTurns: 1,
      product: "TEACH",
    });

    if (!businessApplied) {
      const quota = await QuotaEnforcementServerService.assertAndConsumeQuota({
        actorId: input.userId,
        product: "TEACH",
        organizationId: resolvedOrgId,
        usageType: "ai_turns",
        unitsToConsume: 1,
      });
      if (!quota.allowed) {
        throw new Error(
          quota.quotaExceeded
            ? `Monthly Teach Classroom Simulator turn limit reached (${quota.currentUsage}/${quota.limit} on ${quota.planKey ?? "teach_starter"} plan). Upgrade to Lurexa Teach Pro for 1,000 turns/month.`
            : quota.message
              || "Monthly Teach Classroom Simulator turn limit reached. Upgrade to Lurexa Teach Pro for 1,000 turns/month.",
        );
      }
    }

    const l1Profile = getProfileByL1Code(input.learnerL1);
    const baselineRubric = computeDeterministicRubric(input.history, teacherMessage, input.learnerL1);
    let rubric: ClassroomSimulationRubric = baselineRubric;
    let studentReplyText =
      "Thank you, teacher! Let me try that again more clearly: He works in Santo Domingo, and I study English every day. Did I pronounce the endings better?";

    const transcriptLines = [
      ...input.history.map((h) => `${h.speakerName} (${h.sender}): ${h.text}`),
      `Teacher: ${teacherMessage}`,
    ].join("\n");

    const prompt = [
      "You are Lurexa Mind's Bidirectional AI Classroom Simulator for Lurexa Teach.",
      `Simulated Learner Persona: ${input.learnerPersona}`,
      `Learner L1 Profile: ${l1Profile?.l1Name ?? input.learnerL1} (${l1Profile?.region ?? "Latin America"})`,
      `Target Student CEFR: ${input.targetCefr}`,
      `Teacher Instructional Goal: ${input.teacherGoal}`,
      input.lessonPlanSummary ? `Lesson Plan Blueprint:\n${input.lessonPlanSummary}` : "",
      `Classroom Transcript:\n${transcriptLines}`,
      "",
      "Tasks:",
      "1. Reply IN CHARACTER as the simulated learner reacting realistically to the teacher's explanation, ICQ/CCQ, or pronunciation recast (1-3 sentences, authentic CEFR level).",
      "2. Evaluate the teacher's move against Lurexa Teach standards: TTT/STT ratio, ICQ/CCQ clarity, recast quality, multi-L1 awareness, and intelligibility-first (NO accent erasure).",
      "",
      'Return ONLY valid JSON: {"studentReply":"string","icqCcqScore":0-100,"recastQualityScore":0-100,"l1AwarenessScore":0-100,"intelligibilityFirstScore":0-100,"strengths":["..."],"nextMoves":["..."]}',
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const aiRes = await AIGateway.execute({
        capabilityId: "teach.classroom_simulator",
        product: "TEACH",
        task: "teach_classroom_simulation",
        actorId: input.userId,
        learnerId: input.userId,
        organizationId: resolvedOrgId ?? "individual",
        quotaAlreadyConsumed: true,
        cefr: input.targetCefr,
        systemInstruction:
          "You are Lurexa Mind's Bidirectional AI Classroom Simulator for Lurexa Teach. Reply in character as the simulated learner and return a strict JSON pedagogical rubric.",
        input: prompt,
        responseMimeType: "application/json",
      });

      const parsed = JSON.parse(aiRes.text.trim()) as {
        studentReply?: string;
        icqCcqScore?: number;
        recastQualityScore?: number;
        l1AwarenessScore?: number;
        intelligibilityFirstScore?: number;
        strengths?: string[];
        nextMoves?: string[];
      };

      if (parsed.studentReply?.trim()) {
        studentReplyText = parsed.studentReply.trim();
      }
      const icq = Math.min(100, Math.max(0, Math.round(parsed.icqCcqScore ?? baselineRubric.icqCcqScore)));
      const recast = Math.min(100, Math.max(0, Math.round(parsed.recastQualityScore ?? baselineRubric.recastQualityScore)));
      const l1 = Math.min(100, Math.max(0, Math.round(parsed.l1AwarenessScore ?? baselineRubric.l1AwarenessScore)));
      const intel = Math.min(100, Math.max(0, Math.round(parsed.intelligibilityFirstScore ?? baselineRubric.intelligibilityFirstScore)));
      const pacingBonus = baselineRubric.tttRatioPercent <= 40 ? 90 : baselineRubric.tttRatioPercent <= 55 ? 76 : 60;

      rubric = {
        ...baselineRubric,
        icqCcqScore: icq,
        recastQualityScore: recast,
        l1AwarenessScore: l1,
        intelligibilityFirstScore: intel,
        overallScore: Math.round((icq + recast + l1 + intel + pacingBonus) / 5),
        strengths: parsed.strengths?.length ? parsed.strengths.slice(0, 3) : baselineRubric.strengths,
        nextMoves: parsed.nextMoves?.length ? parsed.nextMoves.slice(0, 3) : baselineRubric.nextMoves,
        evaluationSource: "mind_ai",
      };
    } catch {
      // Deterministic rubric and realistic student fallback already populated
    }

    // Optional SpeechGateway neural audio for the simulated learner reply
    let audioBase64: string | undefined;
    let audioContentType: string | undefined;
    try {
      const tts = await SpeechGateway.synthesize({
        product: "TEACH",
        capabilityId: "teach.classroom_sim_audio",
        actorId: input.userId,
        learnerId: input.userId,
        organizationId: resolvedOrgId ?? "individual",
        text: studentReplyText,
        locale: "en-US",
        speakingRate: input.targetCefr === "A1" ? 0.88 : input.targetCefr === "A2" ? 0.94 : 1.0,
      });
      audioBase64 = Buffer.from(tts.bytes).toString("base64");
      audioContentType = tts.contentType;
    } catch {
      // Audio playback gracefully optional when TTS credentials are absent
    }

    const now = new Date().toISOString();
    const studentTurn: ClassroomSimulationTurn = {
      sender: "student",
      speakerName: input.learnerPersona.split("(")[0]?.trim() || "Simulated Learner",
      text: studentReplyText,
      timestamp: now,
      ...(audioBase64 ? { audioBase64, audioContentType } : {}),
    };

    let submittedEvidence: TeachEvidenceSubmission | undefined;
    if (input.submitAsEvidence) {
      const db = getServerFirestore();
      const docRef = db.collection("teachEvidence").doc();
      const evidencePayload: TeachEvidenceSubmission = {
        id: docRef.id,
        userId: input.userId,
        title: input.evidenceTitle?.trim() || `Classroom Simulation: ${input.scenarioId}`,
        description: [
          `Scenario: ${input.scenarioId} (${input.learnerPersona}, ${input.learnerL1}, CEFR ${input.targetCefr})`,
          input.lessonPlanSummary ? `Lesson Plan Blueprint:\n${input.lessonPlanSummary}` : "",
          `Teacher Intervention:\n${teacherMessage}`,
          `Simulated Rubric Summary (${rubric.evaluationSource}): Overall ${rubric.overallScore}% · TTT ${rubric.tttRatioPercent}% / STT ${rubric.sttRatioPercent}% · ICQ/CCQ ${rubric.icqCcqScore}% · Recast ${rubric.recastQualityScore}% · L1 Awareness ${rubric.l1AwarenessScore}%`,
          "Note: Submitted for human mentor verification — automated simulation scores do not self-certify credentials.",
        ]
          .filter(Boolean)
          .join("\n\n"),
        type: "teaching-simulation",
        competencyIds:
          input.competencyIds && input.competencyIds.length > 0
            ? input.competencyIds
            : ["lesson-planning", "speaking-instruction"],
        ...(input.courseId ? { courseId: input.courseId } : {}),
        ...(input.moduleId ? { moduleId: input.moduleId } : {}),
        status: "submitted",
        createdAt: now,
        updatedAt: now,
      };
      await docRef.set(evidencePayload);
      submittedEvidence = evidencePayload;
    }

    return {
      studentTurn,
      rubric,
      ...(submittedEvidence ? { submittedEvidence } : {}),
    };
  },
};
