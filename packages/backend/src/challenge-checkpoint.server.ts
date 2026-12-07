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
  {
    id: "challenge-b2-to-c1",
    courseId: "english-b2-fluency-communication",
    cefrLevel: "B2",
    title: "B2 Challenge Checkpoint (Test Out to C1)",
    description:
      "Ready for C1 scholarly & strategic fluency? Pass this 5-item B2 challenge covering mixed conditionals, negative inversion, mandative subjunctive, epistemic hedging, and executive mediation to mark core B2 competencies DEMONSTRATED and advance to C1.",
    passingPercent: 80,
    competencyIds: [
      "EN.B2.GRAMMAR.MIXED_CONDITIONALS",
      "EN.B2.GRAMMAR.DISCOURSE_MARKERS",
      "EN.B2.GRAMMAR.SUBJUNCTIVE_FORMAL",
      "EN.B2.GRAMMAR.HEDGING_PROBABILITY",
      "EN.B2.MED.M1_SYNTHESIS",
    ],
    recommendedNextCourseId: "english-c1-advanced-fluency",
    recommendedNextLessonId: "c1-m1-lesson-1",
    questions: [
      {
        id: "chk-b2-1",
        prompt: "Choose the accurate mixed conditional connecting a past decision to present commercial leverage:",
        options: [
          "If we hadn't diversified suppliers last year, we wouldn't be in this strong position today.",
          "If we wouldn't diversify suppliers last year, we hadn't been in a strong position today.",
          "If we didn't diversified suppliers last year, we wouldn't have been strong today.",
        ],
        correctAnswer: "If we hadn't diversified suppliers last year, we wouldn't be in this strong position today.",
        competencyId: "EN.B2.GRAMMAR.MIXED_CONDITIONALS",
        skill: "grammar",
      },
      {
        id: "chk-b2-2",
        prompt: "Select the sentence using formal negative inversion accurately for rhetorical emphasis:",
        options: [
          "Not only does this charter cut onboarding time, but it also raises retention.",
          "Not only this charter cuts onboarding time, but also raises retention.",
          "Under no circumstances we can share unencrypted telemetry with vendors.",
        ],
        correctAnswer: "Not only does this charter cut onboarding time, but it also raises retention.",
        competencyId: "EN.B2.GRAMMAR.DISCOURSE_MARKERS",
        skill: "grammar",
      },
      {
        id: "chk-b2-3",
        prompt: "Which crisis directive applies the English mandative subjunctive accurately?",
        options: [
          "The oversight board recommends that every API token be rotated immediately.",
          "The oversight board recommends that every API token is rotated immediately.",
          "The oversight board recommends that she signs the emergency protocol right away.",
        ],
        correctAnswer: "The oversight board recommends that every API token be rotated immediately.",
        competencyId: "EN.B2.GRAMMAR.SUBJUNCTIVE_FORMAL",
        skill: "writing",
      },
      {
        id: "chk-b2-4",
        prompt: "Choose the calibrated scientific critique that avoids overstating correlation as causation:",
        options: [
          "The cohort data arguably indicates a strong correlation, though confounding variables warrant further trials.",
          "The small poll proves 100% beyond any doubt that the app causes permanent memory miracles.",
          "Because two charts moved together, we can categorically declare causation immediately.",
        ],
        correctAnswer: "The cohort data arguably indicates a strong correlation, though confounding variables warrant further trials.",
        competencyId: "EN.B2.GRAMMAR.HEDGING_PROBABILITY",
        skill: "reading",
      },
      {
        id: "chk-b2-5",
        prompt: "Executive Mediation: A partner writes in Spanish 'Podemos ofrecer 12% de descuento si firman por 24 meses, pero el SLA de 4 horas no es negociable.' Best English relay?",
        options: [
          "They are prepared to grant a 12% discount on a 24-month commitment, provided that we accept their non-negotiable 4-hour SLA.",
          "They will give 12% free without conditions and let us change the 4-hour SLA anytime.",
          "They refused all discounts because 24 months is impossible for their SLA.",
        ],
        correctAnswer: "They are prepared to grant a 12% discount on a 24-month commitment, provided that we accept their non-negotiable 4-hour SLA.",
        competencyId: "EN.B2.MED.M1_SYNTHESIS",
        skill: "mediation",
      },
    ],
  },
  {
    id: "challenge-c1-to-c2",
    courseId: "english-c1-advanced-fluency",
    cefrLevel: "C1",
    title: "C1 Challenge Checkpoint (Test Out to C2)",
    description:
      "Ready for C2 adaptive register & rhetorical mastery? Pass this 5-item C1 challenge covering inverted conditionals, dangling-participle control, epistemic nominalization, stylistic fronting, and policy mediation to mark core C1 competencies DEMONSTRATED and advance to C2.",
    passingPercent: 80,
    competencyIds: [
      "EN.C1.GRAMMAR.INVERTED_CONDITIONALS",
      "EN.C1.GRAMMAR.ADVANCED_PARTICIPIAL_CLAUSES",
      "EN.C1.GRAMMAR.COMPLEX_NOMINALIZATION",
      "EN.C1.PRAG.REGISTER_MODULATION",
      "EN.C1.MED.M5_SYNTHESIS",
    ],
    recommendedNextCourseId: "english-c2-mastery",
    recommendedNextLessonId: "c2-m1-lesson-1",
    questions: [
      {
        id: "chk-c1-1",
        prompt: "Select the formal treaty clause that uses an inverted conditional accurately:",
        options: [
          "Should either signatory contest the maritime boundary, binding arbitration shall commence within thirty days.",
          "Should either signatory contests the maritime boundary, arbitration commencing within thirty days.",
          "Were either signatory will contest the boundary, arbitration had commenced.",
        ],
        correctAnswer: "Should either signatory contest the maritime boundary, binding arbitration shall commence within thirty days.",
        competencyId: "EN.C1.GRAMMAR.INVERTED_CONDITIONALS",
        skill: "grammar",
      },
      {
        id: "chk-c1-2",
        prompt: "Identify the policy sentence that eliminates a dangling participial clause:",
        options: [
          "Having audited municipal grid losses, the oversight committee proposed phased modernization bonds.",
          "Having audited municipal grid losses, phased modernization bonds were proposed immediately.",
          "Failing to account for inflation, the fiscal deficit was rejected by voters.",
        ],
        correctAnswer: "Having audited municipal grid losses, the oversight committee proposed phased modernization bonds.",
        competencyId: "EN.C1.GRAMMAR.ADVANCED_PARTICIPIAL_CLAUSES",
        skill: "writing",
      },
      {
        id: "chk-c1-3",
        prompt: "Which sentence demonstrates precise C1 parallel structure in executive stewardship?",
        options: [
          "We build enduring enterprise value not by cutting research discipline, but by scaling durable product moats.",
          "We build enduring enterprise value not by cutting research discipline, but to scale product moats.",
          "We build value neither cutting research nor we scale product moats.",
        ],
        correctAnswer: "We build enduring enterprise value not by cutting research discipline, but by scaling durable product moats.",
        competencyId: "EN.C1.GRAMMAR.COMPLEX_NOMINALIZATION",
        skill: "grammar",
      },
      {
        id: "chk-c1-4",
        prompt: "Register Modulation: Which response reframes a vague board euphemism ('modest realignment') into transparent leadership communication?",
        options: [
          "To characterize this restructuring as minor would be to underestimate its real impact; let me walk through the exact timeline and support plan.",
          "It's basically a super chill realignment so nobody needs details right now.",
          "Per our statutory nominalization, realignment necessitates zero emotional commentary.",
        ],
        correctAnswer: "To characterize this restructuring as minor would be to underestimate its real impact; let me walk through the exact timeline and support plan.",
        competencyId: "EN.C1.PRAG.REGISTER_MODULATION",
        skill: "speaking",
      },
      {
        id: "chk-c1-5",
        prompt: "Policy Mediation: Synthesize the Spanish briefing 'El comité propone subsidios escalonados condicionados a auditorías trimestrales para evitar sobrecostos fiscales' for an international economics panel:",
        options: [
          "The committee recommends tiered subsidies contingent upon quarterly audits in order to prevent fiscal overruns.",
          "The committee cancelled all subsidies permanently because audits were too expensive.",
          "The committee says subsidies should be given freely every quarter without auditing.",
        ],
        correctAnswer: "The committee recommends tiered subsidies contingent upon quarterly audits in order to prevent fiscal overruns.",
        competencyId: "EN.C1.MED.M5_SYNTHESIS",
        skill: "mediation",
      },
    ],
  },
  {
    id: "challenge-c2-mastery",
    courseId: "english-c2-mastery",
    cefrLevel: "C2",
    title: "C2 Mastery Verification Checkpoint",
    description:
      "Validate adaptive C2 command across diplomatic subtext, correlative inversions, classical rhetorical symmetry, sociolect awareness without accent erasure, and multilateral mediation.",
    passingPercent: 80,
    competencyIds: [
      "EN.C2.PRAG.SUBTEXT_INSINUATION",
      "EN.C2.GRAMMAR.HYPER_COMPLEX_SYNTAX",
      "EN.C2.GRAMMAR.CHIASMIC_STRUCTURES",
      "EN.C2.SOCIO.IDIOLECT_CODE_SWITCHING",
      "EN.C2.MED.M2_SYNTHESIS",
    ],
    recommendedNextCourseId: "english-c2-mastery",
    recommendedNextLessonId: "c2-m8-lesson-3",
    questions: [
      {
        id: "chk-c2-1",
        prompt: "Subtext & Litotes: Which diplomatic rejoinder signals firm reservation without triggering an overt rupture?",
        options: [
          "Courteous though the draft communiqué remains, our delegation is not unmindful of the omitted verification annex.",
          "This draft is terrible and we are walking out of the summit permanently.",
          "We enthusiastically endorse every omitted clause without requesting clarification.",
        ],
        correctAnswer: "Courteous though the draft communiqué remains, our delegation is not unmindful of the omitted verification annex.",
        competencyId: "EN.C2.PRAG.SUBTEXT_INSINUATION",
        skill: "speaking",
      },
      {
        id: "chk-c2-2",
        prompt: "Choose the sentence that pairs correlative negative inversion with exact syntactic accuracy:",
        options: [
          "No sooner had the positivist model claimed finality than empirical edge cases exposed its aporias.",
          "No sooner had the positivist model claimed finality when empirical edge cases exposed its aporias.",
          "Scarcely the positivist model had claimed finality than anomalies appeared.",
        ],
        correctAnswer: "No sooner had the positivist model claimed finality than empirical edge cases exposed its aporias.",
        competencyId: "EN.C2.GRAMMAR.HYPER_COMPLEX_SYNTAX",
        skill: "grammar",
      },
      {
        id: "chk-c2-3",
        prompt: "Identify the sentence deploying symmetrical antimetabole / chiasmus effectively:",
        options: [
          "Let us never negotiate out of fear, yet let us never fear to negotiate.",
          "Let us negotiate every day because negotiating makes agreements happen.",
          "We should talk calmly and sign papers quickly when negotiations begin.",
        ],
        correctAnswer: "Let us never negotiate out of fear, yet let us never fear to negotiate.",
        competencyId: "EN.C2.GRAMMAR.CHIASMIC_STRUCTURES",
        skill: "writing",
      },
      {
        id: "chk-c2-4",
        prompt: "Sociolinguistic Mastery: Which statement aligns with Lurexa's C2 communicative standard?",
        options: [
          "True C2 mastery combines effortless intelligibility and deliberate register control across global Englishes—never accent erasure.",
          "C2 speakers must eliminate every trace of regional identity and memorize a single antiquated accent.",
          "C2 speakers should avoid adapting register across audiences so their tone stays identical everywhere.",
        ],
        correctAnswer: "True C2 mastery combines effortless intelligibility and deliberate register control across global Englishes—never accent erasure.",
        competencyId: "EN.C2.SOCIO.IDIOLECT_CODE_SWITCHING",
        skill: "phonetics",
      },
      {
        id: "chk-c2-5",
        prompt: "Multilateral Mediation: Relay the Spanish plenary position 'Ambas partes aceptan reducir aranceles por fases solo si las auditorías aduaneras independientes operan en paralelo' in binding C2 treaty prose:",
        options: [
          "Be it resolved that phased tariff reductions proceed in strict lockstep with independent customs verification audits.",
          "Both sides agreed to remove every tariff tomorrow and talk about customs audits next decade.",
          "Neither delegation accepted customs audits or phased tariff reductions under any terms.",
        ],
        correctAnswer: "Be it resolved that phased tariff reductions proceed in strict lockstep with independent customs verification audits.",
        competencyId: "EN.C2.MED.M2_SYNTHESIS",
        skill: "mediation",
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
  {
    id: "cando-b2-interaction",
    cefrLevel: "B2",
    category: "interaction",
    statement: "I can lead commercial negotiations, counter opposing arguments with rhetorical precision, and respond calmly in executive briefings.",
    competencyIds: [
      "EN.B2.SPEAK.STRATEGIC_NEGOTIATION",
      "EN.B2.SPEAK.NUANCED_DEBATE",
      "EN.B2.SPEAK.CRISIS_COMMUNICATION",
      "EN.B2.INTERACT.M1_ROLEPLAY",
      "EN.B2.INTERACT.M5_ROLEPLAY",
    ],
  },
  {
    id: "cando-b2-online",
    cefrLevel: "B2",
    category: "online_interaction",
    statement: "I can draft executive summaries, incident status bulletins, and cross-border team charters across async digital channels.",
    competencyIds: [
      "EN.B2.ONLINE.M1_THREAD",
      "EN.B2.ONLINE.M3_THREAD",
      "EN.B2.ONLINE.M4_THREAD",
      "EN.B2.ONLINE.M5_THREAD",
    ],
  },
  {
    id: "cando-b2-mediation",
    cefrLevel: "B2",
    category: "mediation",
    statement: "I can mediate financial metrics, scientific critiques, and bilingual contractual caveats across Spanish and English executive audiences.",
    competencyIds: [
      "EN.B2.MED.M1_SYNTHESIS",
      "EN.B2.MED.M3_SYNTHESIS",
      "EN.B2.MED.M7_SYNTHESIS",
      "EN.B2.PLURI.M4_SYNTHESIS",
    ],
  },
  {
    id: "cando-c1-production",
    cefrLevel: "C1",
    category: "production",
    statement: "I can construct rigorous scholarly theses, legislative policy testimonies, and boardroom keynotes with complex syntax and calibrated hedging.",
    competencyIds: [
      "EN.C1.ACAD.RESEARCH_SYNTHESIS",
      "EN.C1.SPEAK.POLICY_FORMULATION",
      "EN.C1.SPEAK.EXECUTIVE_LEADERSHIP",
      "EN.C1.FLUENCY.TIMED_SPRINT",
    ],
  },
  {
    id: "cando-c1-interaction",
    cefrLevel: "C1",
    category: "interaction",
    statement: "I can modulate register effortlessly, negotiate treaty language with inverted conditionals, and field hostile panel questioning with poise.",
    competencyIds: [
      "EN.C1.SPEAK.STRATEGIC_DIPLOMACY",
      "EN.C1.PRAG.REGISTER_MODULATION",
      "EN.C1.INTERACT.M2_ROLEPLAY",
      "EN.C1.INTERACT.M6_ROLEPLAY",
    ],
  },
  {
    id: "cando-c1-mediation",
    cefrLevel: "C1",
    category: "mediation",
    statement: "I can synthesize competing theoretical frameworks, bioethical debates, and macroeconomic briefs across languages for specialist panels.",
    competencyIds: [
      "EN.C1.MED.M1_SYNTHESIS",
      "EN.C1.MED.M3_SYNTHESIS",
      "EN.C1.MED.M5_SYNTHESIS",
      "EN.C1.PLURI.M4_SYNTHESIS",
    ],
  },
  {
    id: "cando-c2-interaction",
    cefrLevel: "C2",
    category: "interaction",
    statement: "I can decode and deploy subtle diplomatic understatement, deadpan wit, and spontaneous repartee without losing clarity or composure.",
    competencyIds: [
      "EN.C2.PRAG.SUBTEXT_INSINUATION",
      "EN.C2.SPEAK.WIT_REPARTEE",
      "EN.C2.INTERACT.M1_ROLEPLAY",
      "EN.C2.INTERACT.M7_ROLEPLAY",
    ],
  },
  {
    id: "cando-c2-mediation",
    cefrLevel: "C2",
    category: "mediation",
    statement: "I can arbitrate multilateral impasses, craft binding accord language, and mediate dense philosophical or foresight texts across languages.",
    competencyIds: [
      "EN.C2.MED.M2_SYNTHESIS",
      "EN.C2.MED.M3_SYNTHESIS",
      "EN.C2.MED.M6_SYNTHESIS",
      "EN.C2.ONLINE.M2_THREAD",
    ],
  },
  {
    id: "cando-c2-pluricultural",
    cefrLevel: "C2",
    category: "pluricultural",
    statement: "I can navigate global English sociolects and classical rhetoric with adaptive register mastery while honoring my authentic multilingual identity.",
    competencyIds: [
      "EN.C2.SOCIO.IDIOLECT_CODE_SWITCHING",
      "EN.C2.SPEAK.AESTHETIC_ORATORY",
      "EN.C2.PLURI.M4_SYNTHESIS",
      "EN.C2.CAPSTONE.SOVEREIGN_MASTERY",
    ],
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
