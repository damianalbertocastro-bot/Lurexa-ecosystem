import type {
  CanDoMilestone,
  ChallengeCheckpointResult,
  ChallengeCheckpointSpec,
  LessonCefrLevel,
} from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";
import { shuffleOptionsDeterministically } from "./curriculum/curriculum-utils";

interface InternalCheckpointQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  competencyId: string;
  skill: "listening" | "speaking" | "reading" | "writing" | "vocabulary" | "grammar" | "phonetics" | "mediation";
  audioPromptText?: string;
}

interface InternalCheckpointSpec {
  id: string;
  courseId: string;
  moduleId?: string;
  cefrLevel: LessonCefrLevel;
  title: string;
  description: string;
  passingPercent: number;
  competencyIds: string[];
  recommendedNextCourseId: string;
  recommendedNextLessonId: string;
  questions: InternalCheckpointQuestion[];
}

const CHALLENGE_CHECKPOINTS: InternalCheckpointSpec[] = [
  {
    id: "challenge-a1-to-a2",
    courseId: "english-a1-foundations",
    cefrLevel: "A1",
    title: "A1 Challenge Checkpoint (Test Out to A2)",
    description:
      "Already comfortable with greetings, numbers, routines, and basic everyday requests? Pass this 5-item challenge to mark core A1 competencies DEMONSTRATED and jump into A2.",
    passingPercent: 80,
    competencyIds: [
      "EN.A1.SPEAK.INTRODUCE_SELF",
      "EN.A1.GRAMMAR.PRESENT_SIMPLE",
      "EN.A1.SPEAK.BASIC_TRANSACTION",
      "EN.A1.PHON.HIGH_VALUE_CONTRASTS",
      "EN.A1.MED.RELAY_PERSONAL_DETAIL",
    ],
    recommendedNextCourseId: "english-a2-everyday-conversations",
    recommendedNextLessonId: "a2-m1-lesson-1",
    questions: [
      {
        id: "chk-a1-1",
        prompt: "Choose the natural English response when someone asks your age:",
        options: ["I am twenty-four years old.", "I have twenty-four years.", "I got twenty-four years old."],
        correctAnswer: "I am twenty-four years old.",
        competencyId: "EN.A1.SPEAK.INTRODUCE_SELF",
        skill: "grammar",
      },
      {
        id: "chk-a1-2",
        prompt: "Complete the third-person daily routine accurately: 'My sister ___ at a clinic and ___ at five.'",
        options: ["works / finishes", "work / finish", "is work / finish"],
        correctAnswer: "works / finishes",
        competencyId: "EN.A1.GRAMMAR.PRESENT_SIMPLE",
        skill: "grammar",
      },
      {
        id: "chk-a1-3",
        prompt: "You want to order a coffee politely and check the price. Which option is most natural?",
        options: [
          "I'd like a small coffee, please. How much is it?",
          "Give me coffee. How many cost?",
          "I want coffee now. What number price?",
        ],
        correctAnswer: "I'd like a small coffee, please. How much is it?",
        competencyId: "EN.A1.SPEAK.BASIC_TRANSACTION",
        skill: "speaking",
      },
      {
        id: "chk-a1-4",
        prompt: "Listen to the word /spiːk/ ('speak'). Which pronunciation keeps the initial s-cluster clear?",
        options: [
          "Start directly with /s/: 'speak' (no extra 'e' sound before /s/)",
          "Add an extra vowel at the front: 'espeak'",
          "Drop the /s/ completely: 'peak'",
        ],
        correctAnswer: "Start directly with /s/: 'speak' (no extra 'e' sound before /s/)",
        competencyId: "EN.A1.PHON.HIGH_VALUE_CONTRASTS",
        skill: "phonetics",
        audioPromptText: "I speak Spanish and English.",
      },
      {
        id: "chk-a1-5",
        prompt: "Mediation: Your cousin says 'La cita es el viernes a las 4:30.' How do you relay this clearly in English?",
        options: [
          "The appointment is on Friday at four thirty.",
          "The citation has Friday in four thirty.",
          "Friday is making appointment four thirty.",
        ],
        correctAnswer: "The appointment is on Friday at four thirty.",
        competencyId: "EN.A1.MED.RELAY_PERSONAL_DETAIL",
        skill: "mediation",
      },
    ],
  },
  {
    id: "challenge-a2-to-b1",
    courseId: "english-a2-everyday-conversations",
    cefrLevel: "A2",
    title: "A2 Challenge Checkpoint (Test Out to B1)",
    description:
      "Already comfortable with past storytelling, transit directions, workplace updates, and everyday problem solving? Pass this 5-item challenge to mark core A2 competencies DEMONSTRATED and start B1.",
    passingPercent: 80,
    competencyIds: [
      "EN.A2.GRAMMAR.FREQUENCY_ADVERBS",
      "EN.A2.SPEAK.GIVE_DIRECTIONS",
      "EN.A2.SPEAK.RETAIL_TRANSACTIONS",
      "EN.A2.MED.RELAY_WORKPLACE_BRIEF",
      "EN.A2.ONLINE.M6_EXCHANGE",
    ],
    recommendedNextCourseId: "english-b1-independent-speaker",
    recommendedNextLessonId: "b1-m1-lesson-1",
    questions: [
      {
        id: "chk-a2-1",
        prompt: "Choose the sentence with accurate English frequency-adverb placement:",
        options: [
          "She rarely misses a morning meeting and is always prepared.",
          "Rarely she misses a meeting and always is prepared.",
          "She misses rarely a meeting and is prepared always.",
        ],
        correctAnswer: "She rarely misses a morning meeting and is always prepared.",
        competencyId: "EN.A2.GRAMMAR.FREQUENCY_ADVERBS",
        skill: "grammar",
      },
      {
        id: "chk-a2-2",
        prompt: "Which direction uses prepositions of movement accurately?",
        options: [
          "Walk through the terminal, go past the pharmacy, and turn left at Gate 4.",
          "Walk for the terminal, pass into the pharmacy, and turn left in Gate 4.",
          "Go across inside the terminal and turn left between Gate 4.",
        ],
        correctAnswer: "Walk through the terminal, go past the pharmacy, and turn left at Gate 4.",
        competencyId: "EN.A2.SPEAK.GIVE_DIRECTIONS",
        skill: "vocabulary",
      },
      {
        id: "chk-a2-3",
        prompt: "Spot the natural past-tense repair for 'I didn't went because it rain':",
        options: [
          "I didn't go because it rained.",
          "I didn't went because it was rained.",
          "I not went because it rained.",
        ],
        correctAnswer: "I didn't go because it rained.",
        competencyId: "EN.A2.SPEAK.RETAIL_TRANSACTIONS",
        skill: "grammar",
      },
      {
        id: "chk-a2-4",
        prompt: "Mediation: Accounting writes 'El reporte vence el jueves a las 5 PM.' Best workplace relay in English?",
        options: [
          "Quick heads-up: the monthly report is due Thursday at 5 PM.",
          "The report wins on Thursday at 5 PM.",
          "Thursday at 5 PM is winning our monthly report.",
        ],
        correctAnswer: "Quick heads-up: the monthly report is due Thursday at 5 PM.",
        competencyId: "EN.A2.MED.RELAY_WORKPLACE_BRIEF",
        skill: "mediation",
      },
      {
        id: "chk-a2-5",
        prompt: "Avoid Spanish false cognates in a workplace email update:",
        options: [
          "I currently work in support and have a meeting with my supervisor at 2 PM.",
          "I actually work in support and have a reunion with my boss at 2 PM.",
          "I work actually in support and assist a reunion at 2 PM.",
        ],
        correctAnswer: "I currently work in support and have a meeting with my supervisor at 2 PM.",
        competencyId: "EN.A2.ONLINE.M6_EXCHANGE",
        skill: "writing",
      },
    ],
  },
  {
    id: "challenge-b1-to-b2",
    courseId: "english-b1-independent-speaker",
    cefrLevel: "B1",
    title: "B1 Challenge Checkpoint (Test Out to B2)",
    description:
      "Ready for upper-intermediate executive fluency? Pass this 5-item B1 challenge covering connected narration, diplomatic repair, conditionals, and mediation to mark B1 competencies DEMONSTRATED and advance to B2.",
    passingPercent: 80,
    competencyIds: [
      "EN.B1.GRAMMAR.PAST_CONTINUOUS_SIMPLE",
      "EN.B1.SPEAK.CLARIFY_PARAPHRASE",
      "EN.B1.GRAMMAR.SECOND_CONDITIONAL",
      "EN.B1.MED.SUMMARIZE_EVIDENCE",
      "EN.B1.PLURI.MEDIATE_INTERCULTURAL_NORM",
    ],
    recommendedNextCourseId: "english-b2-fluency-communication",
    recommendedNextLessonId: "b2-m1-lesson-1",
    questions: [
      {
        id: "chk-b1-1",
        prompt: "Choose the sentence that accurately contrasts ongoing background and an interrupting event:",
        options: [
          "While we were presenting the roadmap, the server suddenly went offline.",
          "During we presented the roadmap, the server was going offline.",
          "While we presented the roadmap, the server was suddenly go offline.",
        ],
        correctAnswer: "While we were presenting the roadmap, the server suddenly went offline.",
        competencyId: "EN.B1.GRAMMAR.PAST_CONTINUOUS_SIMPLE",
        skill: "grammar",
      },
      {
        id: "chk-b1-2",
        prompt: "Which response diplomatically repairs a workplace misunderstanding?",
        options: [
          "If I understand you correctly, there was a mix-up—let's divide the slides fairly.",
          "You are totally wrong. Explain me why you didn't finish nothing.",
          "It no can be my fault because I am agree with myself.",
        ],
        correctAnswer: "If I understand you correctly, there was a mix-up—let's divide the slides fairly.",
        competencyId: "EN.B1.SPEAK.CLARIFY_PARAPHRASE",
        skill: "speaking",
      },
      {
        id: "chk-b1-3",
        prompt: "Select the accurate second conditional for negotiating a hypothetical scope trade-off:",
        options: [
          "If we added three days for QA, we would avoid rework after launch.",
          "If we would add three days for QA, we will avoid rework.",
          "If we add three days for QA, we would avoided rework.",
        ],
        correctAnswer: "If we added three days for QA, we would avoid rework after launch.",
        competencyId: "EN.B1.GRAMMAR.SECOND_CONDITIONAL",
        skill: "grammar",
      },
      {
        id: "chk-b1-4",
        prompt: "Media Literacy & Mediation: A post cites a 15-person poll claiming '90% hate remote work.' Best B1 mediation?",
        options: [
          "The sample size is too small to generalize; let's verify a broader industry study before citing it.",
          "According with the post, everybody hates remote work so we should share it immediately.",
          "We shouldn't verify nothing because viral posts are always credible.",
        ],
        correctAnswer: "The sample size is too small to generalize; let's verify a broader industry study before citing it.",
        competencyId: "EN.B1.MED.SUMMARIZE_EVIDENCE",
        skill: "mediation",
      },
      {
        id: "chk-b1-5",
        prompt: "Pluricultural nuance: Which phrasing avoids the Spanish false friend 'costumbre'?",
        options: [
          "Offering coffee to visitors is a warm local custom in the Dominican Republic.",
          "Offering coffee to visitors is a warm local costume in the Dominican Republic.",
          "Giving coffee to visitors is a very costume habit in my country.",
        ],
        correctAnswer: "Offering coffee to visitors is a warm local custom in the Dominican Republic.",
        competencyId: "EN.B1.PLURI.MEDIATE_INTERCULTURAL_NORM",
        skill: "vocabulary",
      },
    ],
  },
];

const CAN_DO_CATALOG: Array<Omit<CanDoMilestone, "status" | "evidenceCount">> = [
  {
    id: "cando-a1-reception",
    cefrLevel: "A1",
    category: "reception",
    statement: "I can understand familiar everyday phrases, personal details, prices, and simple directions when spoken clearly.",
    competencyIds: ["EN.A1.LISTEN.KEY_DETAILS", "EN.A1.LISTEN.PERSONAL_INFORMATION", "EN.A1.READ.FUNCTIONAL_INFORMATION"],
  },
  {
    id: "cando-a1-interaction",
    cefrLevel: "A1",
    category: "interaction",
    statement: "I can introduce myself, order food, ask simple questions, and request repetition politely.",
    competencyIds: ["EN.A1.SPEAK.INTRODUCE_SELF", "EN.A1.SPEAK.BASIC_TRANSACTION", "EN.A1.CONV.REQUEST_CLARIFICATION"],
  },
  {
    id: "cando-a1-mediation",
    cefrLevel: "A1",
    category: "mediation",
    statement: "I can relay basic personal details, times, and short notices between Spanish and English.",
    competencyIds: ["EN.A1.MED.RELAY_PERSONAL_DETAIL", "EN.A1.MED.SHOW_OR_POINT_KEY_INFORMATION"],
  },
  {
    id: "cando-a2-production",
    cefrLevel: "A2",
    category: "production",
    statement: "I can describe daily routines, past trips, workplace tasks, and future travel plans in connected everyday sentences.",
    competencyIds: ["EN.A2.SPEAK.DESCRIBE_ROUTINE", "EN.A2.SPEAK.GIVE_DIRECTIONS", "EN.A2.FLUENCY.TIMED_BURST"],
  },
  {
    id: "cando-a2-online",
    cefrLevel: "A2",
    category: "online_interaction",
    statement: "I can handle practical chat threads, hotel/store emails, and brief workplace status updates online.",
    competencyIds: ["EN.A2.ONLINE.M1_EXCHANGE", "EN.A2.ONLINE.M3_EXCHANGE", "EN.A2.ONLINE.M6_EXCHANGE", "EN.A2.ONLINE.M7_EXCHANGE"],
  },
  {
    id: "cando-a2-mediation",
    cefrLevel: "A2",
    category: "mediation",
    statement: "I can relay transit announcements, store policies, medical instructions, and team deadlines across Spanish and English.",
    competencyIds: [
      "EN.A2.MED.RELAY_ROUTINE_DETAILS",
      "EN.A2.MED.RELAY_TRANSIT_ANNOUNCEMENT",
      "EN.A2.MED.RELAY_MEDICAL_INSTRUCTIONS",
      "EN.A2.MED.RELAY_WORKPLACE_BRIEF",
    ],
  },
  {
    id: "cando-b1-interaction",
    cefrLevel: "B1",
    category: "interaction",
    statement: "I can sustain unscripted discussions, clarify misunderstandings diplomatically, and negotiate realistic compromises.",
    competencyIds: [
      "EN.B1.SPEAK.NARRATE_EXPERIENCES",
      "EN.B1.SPEAK.CLARIFY_PARAPHRASE",
      "EN.B1.INTERACT.M2_ROLEPLAY",
      "EN.B1.INTERACT.M3_ROLEPLAY",
    ],
  },
  {
    id: "cando-b1-mediation",
    cefrLevel: "B1",
    category: "mediation",
    statement: "I can synthesize Spanish or English source briefs, verify claims, and adapt key takeaways for a different audience.",
    competencyIds: [
      "EN.B1.MED.SYNTHESIZE_NARRATIVE",
      "EN.B1.MED.MEDIATE_CONFLICT_FEEDBACK",
      "EN.B1.MED.RELAY_NEGOTIATION_TERMS",
      "EN.B1.MED.SUMMARIZE_EVIDENCE",
      "EN.B1.MED.CAPSTONE_SYNTHESIS",
    ],
  },
  {
    id: "cando-b1-pluricultural",
    cefrLevel: "B1",
    category: "pluricultural",
    statement: "I can compare Caribbean/Latin American and international norms respectfully while maintaining my own voice.",
    competencyIds: ["EN.B1.PLURI.MEDIATE_INTERCULTURAL_NORM", "EN.B1.PLURI.M5_SYNTHESIS", "EN.B1.ONLINE.M5_THREAD"],
  },
];

export const ChallengeCheckpointService = {
  listCheckpoints(cefrLevel?: LessonCefrLevel): ChallengeCheckpointSpec[] {
    const filtered = cefrLevel
      ? CHALLENGE_CHECKPOINTS.filter((item) => item.cefrLevel === cefrLevel)
      : CHALLENGE_CHECKPOINTS;

    return filtered.map((checkpoint) => ({
      id: checkpoint.id,
      courseId: checkpoint.courseId,
      ...(checkpoint.moduleId ? { moduleId: checkpoint.moduleId } : {}),
      cefrLevel: checkpoint.cefrLevel,
      title: checkpoint.title,
      description: checkpoint.description,
      passingPercent: checkpoint.passingPercent,
      competencyIds: checkpoint.competencyIds,
      questions: checkpoint.questions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        options: shuffleOptionsDeterministically(question.options, `${checkpoint.id}:${question.id}`),
        competencyId: question.competencyId,
        skill: question.skill,
        ...(question.audioPromptText ? { audioPromptText: question.audioPromptText } : {}),
      })),
    }));
  },

  async evaluateCheckpoint(input: {
    actor: AuthenticatedActor;
    organizationId: string;
    checkpointId: string;
    answers: Record<string, string>;
  }): Promise<ChallengeCheckpointResult> {
    const checkpoint = CHALLENGE_CHECKPOINTS.find((item) => item.id === input.checkpointId);
    if (!checkpoint) {
      throw new Error("Challenge checkpoint not found.");
    }

    let correctCount = 0;
    const demonstratedCompetencyIds: string[] = [];

    for (const question of checkpoint.questions) {
      const submitted = (input.answers[question.id] ?? "").trim();
      const matched = submitted.toLowerCase() === question.correctAnswer.trim().toLowerCase();
      if (matched) {
        correctCount += 1;
        demonstratedCompetencyIds.push(question.competencyId);
      }
    }

    const scorePercent = checkpoint.questions.length === 0
      ? 0
      : Math.round((correctCount / checkpoint.questions.length) * 100);
    const passed = scorePercent >= checkpoint.passingPercent;
    const evaluatedAt = new Date().toISOString();

    const evidenceRepo = new FirestoreLearningEvidenceRepository();
    await evidenceRepo.append({
      contractVersion: "1",
      id: `challenge_${checkpoint.id}_${input.actor.uid}_${Date.now()}`,
      learnerId: input.actor.uid,
      organizationId: input.organizationId,
      source: {
        product: "learn",
        courseId: checkpoint.courseId,
        activityId: checkpoint.id,
      },
      type: "assessment_result",
      observedAt: evaluatedAt,
      dataClassification: "standard",
      payload: {
        kind: "challenge_checkpoint",
        checkpointId: checkpoint.id,
        cefrLevel: checkpoint.cefrLevel,
        scorePercent,
        passed,
        correct: passed,
        firstAttempt: true,
        competencyState: passed ? "DEMONSTRATED" : "PRACTICED",
        competencyIds: passed ? checkpoint.competencyIds : demonstratedCompetencyIds,
      },
      provenance: {
        method: "system_observed",
        actorId: input.actor.uid,
        confidence: passed ? 0.85 : 0.6,
      },
    });

    try {
      await refreshLearnerIntelligence({
        learnerId: input.actor.uid,
        organizationId: input.organizationId,
      });
    } catch (error) {
      console.warn("Deferred learner intelligence refresh after challenge checkpoint:", error);
    }

    return {
      checkpointId: checkpoint.id,
      courseId: checkpoint.courseId,
      cefrLevel: checkpoint.cefrLevel,
      scorePercent,
      passed,
      demonstratedCompetencyIds: passed ? checkpoint.competencyIds : demonstratedCompetencyIds,
      recommendedNextCourseId: passed ? checkpoint.recommendedNextCourseId : checkpoint.courseId,
      recommendedNextLessonId: passed
        ? checkpoint.recommendedNextLessonId
        : checkpoint.cefrLevel === "A1"
          ? "a1-introduce-yourself"
          : `${checkpoint.cefrLevel.toLowerCase()}-m1-lesson-1`,
      summary: passed
        ? `Challenge passed (${scorePercent}%)! Core ${checkpoint.cefrLevel} competencies are now marked DEMONSTRATED — you are ready to continue at the next level.`
        : `You scored ${scorePercent}% (passing target: ${checkpoint.passingPercent}%). We recorded your strengths and recommend targeted ${checkpoint.cefrLevel} practice before retrying.`,
      evaluatedAt,
    };
  },

  async getCanDoPortfolio(actor: AuthenticatedActor): Promise<CanDoMilestone[]> {
    const evidenceRepo = new FirestoreLearningEvidenceRepository();
    const recentEvidence = (await evidenceRepo.listByLearner(actor.uid)).slice(0, 200);

    const competencyHits = new Map<string, { total: number; passed: number }>();
    for (const item of recentEvidence) {
      const payload = item.payload as Record<string, unknown> | undefined;
      const ids = Array.isArray(payload?.competencyIds)
        ? payload.competencyIds.filter((entry): entry is string => typeof entry === "string")
        : [];
      const isPositive = payload?.correct === true || payload?.passed === true || payload?.submitted === true;
      for (const cid of ids) {
        const current = competencyHits.get(cid) ?? { total: 0, passed: 0 };
        current.total += 1;
        if (isPositive) current.passed += 1;
        competencyHits.set(cid, current);
      }
    }

    return CAN_DO_CATALOG.map((milestone) => {
      let evidenceCount = 0;
      let passedCount = 0;
      for (const cid of milestone.competencyIds) {
        const stats = competencyHits.get(cid);
        if (stats) {
          evidenceCount += stats.total;
          passedCount += stats.passed;
        }
      }

      const status: CanDoMilestone["status"] =
        passedCount >= 3
          ? "MASTERED"
          : passedCount >= 1
            ? "DEMONSTRATED"
            : evidenceCount >= 1
              ? "IN_PROGRESS"
              : "NOT_SEEN";

      return {
        ...milestone,
        status,
        evidenceCount,
      };
    });
  },
};
