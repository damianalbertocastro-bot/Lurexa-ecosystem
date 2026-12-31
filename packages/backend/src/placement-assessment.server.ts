import type {
  CefrLevel,
  DiagnosticTransferHighlight,
  PlacementSkill,
  ZeroBeginnerBypassResult,
} from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import {
  refreshLearnerIntelligence,
  type RefreshRequestedDomain,
} from "./core/learner-intelligence.server";
import { SubscriptionService } from "./subscription.service";
import { A1_PRODUCTION_COURSE_ID, provisionA1ProductionCurriculum } from "./a1-production-curriculum.server";
import { ensureA2ProductionCurriculumInFirestore } from "./a2-production-curriculum.server";
import { ensureB1ProductionCurriculumInFirestore } from "./b1-production-curriculum.server";
import { ensureB2ProductionCurriculumInFirestore } from "./b2-production-curriculum.server";
import { ensureC1ProductionCurriculumInFirestore } from "./c1-production-curriculum.server";
import { ensureC2ProductionCurriculumInFirestore } from "./c2-production-curriculum.server";

export type { PlacementSkill };

export interface PlacementProbeItem {
  id: string;
  cefr: CefrLevel;
  skill: PlacementSkill;
  title: string;
  prompt: string;
  contextText?: string;
  audioPrompt?: string; // Text to be spoken or played
  options: string[];
  correctAnswer: string;
  explanation: string;
  focusArea: string;
}

/**
 * Browser-safe projection of a placement probe item.
 * `correctAnswer` and `explanation` are strictly stripped server-side.
 */
export type ClientPlacementProbeItem = Omit<PlacementProbeItem, "correctAnswer" | "explanation">;

export interface PlacementMicroProbeSubmission {
  spokenTranscript?: string;
  spokenDurationSeconds?: number;
  writtenResponse?: string;
  listeningCheckAnswer?: string;
}

export interface ClientPlacementMicroProbeConfig {
  id: string;
  speakingPrompt: string;
  speakingTargetSeconds: number;
  writingPrompt: string;
  listeningAudioPrompt: string;
  listeningQuestion: string;
  listeningOptions: string[];
}

export interface PlacementSkillResult {
  score: number | null;
  maxScore: number;
  percent: number | null;
  level: CefrLevel | null;
  untested: boolean;
  provisional: boolean;
  evidenceSource: "probe_items" | "micro_probe_spoken" | "micro_probe_written" | "untested";
}

export interface PlacementItemScoreResult {
  itemId: string;
  skill: PlacementSkill;
  cefr: CefrLevel;
  correct: boolean;
  explanation: string;
  focusArea: string;
}

export interface SkillItemEvidence {
  cefr: CefrLevel;
  correct: boolean;
}

export interface PlacementDiagnosticResult {
  estimatedLevel: CefrLevel;
  confidence: "low" | "medium" | "high";
  isProvisional: boolean;
  recommendedCourseId: string;
  recommendedLessonId: string;
  recommendedStartingPoint: string;
  overallScorePercent: number;
  skillBreakdown: Record<PlacementSkill, PlacementSkillResult>;
  untestedSkills: PlacementSkill[];
  microProbeCompleted: {
    speaking: boolean;
    writing: boolean;
    listening: boolean;
  };
  priorityReinforcements: string[];
  transferHighlights: DiagnosticTransferHighlight[];
  rationale: string;
}

const ORGANIZATION_ID = "lurexa-self-paced";

/**
 * Canonical Core intelligence domains covering every placement diagnostic dimension
 * (including listening, reading, writing, grammar, vocabulary, pronunciation/phonetics,
 * fluency/speaking, proficiency, goal, curriculum, and recommendation).
 */
const PLACEMENT_INTELLIGENCE_DOMAINS: RefreshRequestedDomain[] = [
  "proficiency",
  "goal",
  "curriculum",
  "listening",
  "reading",
  "writing",
  "grammar",
  "vocabulary",
  "pronunciation",
  "fluency",
  "recommendation",
];

interface ServerPlacementMicroProbeSpec extends ClientPlacementMicroProbeConfig {
  listeningCorrectAnswer: string;
  listeningExplanation: string;
  listeningFocusArea: string;
}

const SERVER_MICRO_PROBE_SPEC: ServerPlacementMicroProbeSpec = {
  id: "micro-probe-v1",
  speakingPrompt:
    "In 20–30 seconds, introduce yourself in English: share your name, what you study or do, and one goal you want to achieve with English.",
  speakingTargetSeconds: 30,
  writingPrompt:
    "Write 2–4 sentences describing a typical day or a personal/professional goal you are working toward this year.",
  listeningAudioPrompt:
    "Hi, I'm Sofia from Santo Domingo. I'm taking an evening English course because I want to collaborate more smoothly with international clients next quarter.",
  listeningQuestion: "Why is Sofia taking an evening English course?",
  listeningOptions: [
    "To collaborate more smoothly with international clients",
    "To prepare for a weekend vacation",
    "Because her morning class was canceled",
    "To apply for a culinary certificate",
  ],
  listeningCorrectAnswer: "To collaborate more smoothly with international clients",
  listeningExplanation:
    "Sofia states she is taking the evening English course to collaborate more smoothly with international clients next quarter.",
  listeningFocusArea: "Listening for explicit speaker motivation in short spoken context",
};

const DISCOURSE_MARKERS = new Set([
  "because",
  "although",
  "though",
  "however",
  "while",
  "whereas",
  "since",
  "therefore",
  "moreover",
  "furthermore",
  "despite",
  "unless",
  "whether",
  "whenever",
  "which",
  "that",
  "when",
  "if",
  "so",
  "but",
  "and",
]);

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createSeededRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic Fisher-Yates shuffle seeded by a string key (e.g. `${learnerId}:${itemId}`).
 * Never mutates the source options array.
 */
export function deterministicShuffleOptions(options: readonly string[], seed: string): string[] {
  const shuffled = [...options];
  const nextRandom = createSeededRng(seed);
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom() * (i + 1));
    const temp = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = temp;
  }
  return shuffled;
}

/**
 * Strips `correctAnswer` and `explanation` before returning a placement item to the client
 * and deterministically shuffles `options` per `(shuffleSeed, item.id)` so the correct
 * answer is never predictably placed at `options[0]`.
 */
export function sanitizePlacementItemForClient(
  item: PlacementProbeItem,
  shuffleSeed: string
): ClientPlacementProbeItem {
  const seedKey = `${shuffleSeed}:${item.id}`;
  return {
    id: item.id,
    cefr: item.cefr,
    skill: item.skill,
    title: item.title,
    prompt: item.prompt,
    ...(item.contextText !== undefined ? { contextText: item.contextText } : {}),
    ...(item.audioPrompt !== undefined ? { audioPrompt: item.audioPrompt } : {}),
    options: deterministicShuffleOptions(item.options, seedKey),
    focusArea: item.focusArea,
  };
}

/**
 * Returns the optional 30-second speaking/writing/listening micro-probe config
 * with answer keys stripped and listening options deterministically shuffled.
 */
export function getSanitizedMicroProbeForClient(shuffleSeed: string): ClientPlacementMicroProbeConfig {
  return {
    id: SERVER_MICRO_PROBE_SPEC.id,
    speakingPrompt: SERVER_MICRO_PROBE_SPEC.speakingPrompt,
    speakingTargetSeconds: SERVER_MICRO_PROBE_SPEC.speakingTargetSeconds,
    writingPrompt: SERVER_MICRO_PROBE_SPEC.writingPrompt,
    listeningAudioPrompt: SERVER_MICRO_PROBE_SPEC.listeningAudioPrompt,
    listeningQuestion: SERVER_MICRO_PROBE_SPEC.listeningQuestion,
    listeningOptions: deterministicShuffleOptions(
      SERVER_MICRO_PROBE_SPEC.listeningOptions,
      `${shuffleSeed}:${SERVER_MICRO_PROBE_SPEC.id}:listening`
    ),
  };
}

/**
 * Psychometrically valid CEFR skill estimator without an artificial B2 cap.
 * Returns `null` when a skill has zero direct evidence (untested), and reaches
 * C1 / C2 when higher-band items are demonstrated with strong accuracy.
 */
export function calculateSkillLevel(items: readonly SkillItemEvidence[]): CefrLevel | null {
  if (items.length === 0) return null;

  const total = items.length;
  const correct = items.filter((item) => item.correct).length;
  const overallRatio = correct / total;

  const bandStats = new Map<CefrLevel, { correct: number; total: number }>();
  for (const item of items) {
    const current = bandStats.get(item.cefr) ?? { correct: 0, total: 0 };
    current.total += 1;
    if (item.correct) current.correct += 1;
    bandStats.set(item.cefr, current);
  }

  const c2 = bandStats.get("C2");
  const c1 = bandStats.get("C1");
  const b2 = bandStats.get("B2");
  const b1 = bandStats.get("B1");
  const a2 = bandStats.get("A2");

  const bandAccuracy = (band: { correct: number; total: number } | undefined): number =>
    band && band.total > 0 ? band.correct / band.total : 0;

  if (c2 && bandAccuracy(c2) >= 0.75 && (!c1 || bandAccuracy(c1) >= 0.5) && overallRatio >= 0.85) {
    return "C2";
  }
  if (
    (c1 && bandAccuracy(c1) >= 0.5 && overallRatio >= 0.78) ||
    (c2 && bandAccuracy(c2) >= 0.5 && overallRatio >= 0.78)
  ) {
    return "C1";
  }
  if (
    (b2 && bandAccuracy(b2) >= 0.6 && overallRatio >= 0.7) ||
    (c1 && overallRatio >= 0.65)
  ) {
    return "B2";
  }
  if (
    (b1 && bandAccuracy(b1) >= 0.6 && overallRatio >= 0.55) ||
    (b2 && overallRatio >= 0.5)
  ) {
    return "B1";
  }
  if (
    (a2 && bandAccuracy(a2) >= 0.5 && overallRatio >= 0.5) ||
    overallRatio >= 0.65
  ) {
    return "A2";
  }
  return "A1";
}

function evaluateMicroProbeProduction(
  rawText: string | undefined,
  mode: "speaking" | "writing"
): { score: number; maxScore: number; percent: number; level: CefrLevel; wordCount: number } | null {
  if (typeof rawText !== "string") return null;
  const trimmed = rawText.trim();
  const minChars = mode === "speaking" ? 15 : 20;
  const minWords = mode === "speaking" ? 4 : 5;
  if (trimmed.length < minChars) return null;

  const words = trimmed.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? [];
  if (words.length < minWords) return null;

  const normalizedWords = words.map((word) => word.toLowerCase());
  const uniqueWords = new Set(normalizedWords);
  const lexicalDiversity = uniqueWords.size / words.length;
  const avgWordLength = normalizedWords.reduce((sum, word) => sum + word.length, 0) / words.length;
  const sentenceSegments = trimmed
    .split(/[.!?]+/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  const sentenceCount = Math.max(1, sentenceSegments.length);
  const discourseHits = normalizedWords.filter((word) => DISCOURSE_MARKERS.has(word)).length;
  const advancedWordHits = normalizedWords.filter((word) => word.length >= 7).length;

  // Transparent 0-10 provisional diagnostic rubric for a short 30s production probe
  let score = 2; // Baseline for meaningful intelligible English response
  if (words.length >= 12) score += 1;
  if (words.length >= 24) score += 1;
  if (words.length >= 40) score += 1;
  if (lexicalDiversity >= 0.65 && avgWordLength >= 4.2) score += 1;
  if (advancedWordHits >= 3) score += 1;
  if (sentenceCount >= 2 || discourseHits >= 2) score += 1;
  if (sentenceCount >= 3 && discourseHits >= 2) score += 1;
  if (words.length >= 35 && advancedWordHits >= 5 && discourseHits >= 3) score += 1;

  const boundedScore = Math.max(1, Math.min(10, score));
  const percent = Math.round((boundedScore / 10) * 100);

  // Conservative provisional CEFR estimate (capped at C1 for a 30s self-intro probe)
  let level: CefrLevel = "A1";
  if (boundedScore >= 9 && words.length >= 35) {
    level = "C1";
  } else if (boundedScore >= 7 && words.length >= 24) {
    level = "B2";
  } else if (boundedScore >= 5 && words.length >= 15) {
    level = "B1";
  } else if (boundedScore >= 3 && words.length >= 8) {
    level = "A2";
  }

  return {
    score: boundedScore,
    maxScore: 10,
    percent,
    level,
    wordCount: words.length,
  };
}

function makeUntestedSkillResult(): PlacementSkillResult {
  return {
    score: null,
    maxScore: 0,
    percent: null,
    level: null,
    untested: true,
    provisional: true,
    evidenceSource: "untested",
  };
}

// Comprehensive multi-skill item bank across CEFR A1 - C2 (60 items total)
export const PLACEMENT_ITEM_BANK: PlacementProbeItem[] = [
  // ==========================================
  // A1 FOUNDATIONS (10 Items)
  // ==========================================
  {
    id: "a1-gram-01",
    cefr: "A1",
    skill: "grammar",
    title: "Present Simple: Be",
    prompt: "Hello, my name ___ Carlos and I ___ from Santo Domingo.",
    options: ["is / am", "are / is", "am / are", "is / are"],
    correctAnswer: "is / am",
    explanation: "Use 'is' with third-person singular (my name) and 'am' with first-person singular (I).",
    focusArea: "Subject-verb agreement (be)",
  },
  {
    id: "a1-gram-02",
    cefr: "A1",
    skill: "grammar",
    title: "Possessive Determiners",
    prompt: "Maria is a doctor. ___ office is in Santiago.",
    options: ["Her", "His", "Their", "Your"],
    correctAnswer: "Her",
    explanation: "Use 'Her' for third-person singular female possessor.",
    focusArea: "Possessive adjectives",
  },
  {
    id: "a1-voc-01",
    cefr: "A1",
    skill: "vocabulary",
    title: "Everyday Introductions",
    prompt: "When you meet someone for the first time, what is the most polite response to 'Hi, I'm Sarah'?",
    options: ["Nice to meet you.", "I am fine, thank you.", "See you yesterday.", "Good appetite."],
    correctAnswer: "Nice to meet you.",
    explanation: "'Nice to meet you' is standard when introduced to someone for the first time.",
    focusArea: "Social formulaic greetings",
  },
  {
    id: "a1-voc-02",
    cefr: "A1",
    skill: "vocabulary",
    title: "Daily Routine Collocations",
    prompt: "Every morning, I ___ up at 6:30 AM and ___ a cup of coffee.",
    options: ["wake / drink", "wake / make", "stand / eat", "look / take"],
    correctAnswer: "wake / drink",
    explanation: "'Wake up' and 'drink coffee' are standard everyday routine collocations.",
    focusArea: "Daily life verbs",
  },
  {
    id: "a1-voc-03",
    cefr: "A1",
    skill: "vocabulary",
    title: "Family & Relationships",
    prompt: "My father's sister is my ___.",
    options: ["aunt", "niece", "cousin", "daughter"],
    correctAnswer: "aunt",
    explanation: "Your father's or mother's sister is your aunt.",
    focusArea: "Family member vocabulary",
  },
  {
    id: "a1-list-01",
    cefr: "A1",
    skill: "listening",
    title: "First Meeting Dialogue",
    audioPrompt: "Excuse me, where is the English classroom? It's on the second floor, next to room 204.",
    prompt: "Where is the English classroom located?",
    options: ["On the second floor", "In room 204", "On the first floor", "Outside the building"],
    correctAnswer: "On the second floor",
    explanation: "The speaker says 'It's on the second floor, next to room 204.'",
    focusArea: "Listening for simple factual location",
  },
  {
    id: "a1-list-02",
    cefr: "A1",
    skill: "listening",
    title: "Cafe Order & Price",
    audioPrompt: "That will be three dollars and fifty cents for the regular coffee, please.",
    prompt: "How much does the coffee cost?",
    options: ["$3.50", "$3.15", "$5.30", "$3.05"],
    correctAnswer: "$3.50",
    explanation: "The barista explicitly says 'three dollars and fifty cents' ($3.50).",
    focusArea: "Listening for numbers and monetary amounts",
  },
  {
    id: "a1-read-01",
    cefr: "A1",
    skill: "reading",
    title: "Store Opening Notice",
    contextText: "Welcome to Bella Vista Cafe! Open Monday to Saturday: 7:00 AM – 8:00 PM. Closed on Sundays.",
    prompt: "When can you visit Bella Vista Cafe?",
    options: ["On Friday afternoon", "On Sunday morning", "Every day at midnight", "Only on weekends"],
    correctAnswer: "On Friday afternoon",
    explanation: "The cafe is open Monday through Saturday between 7 AM and 8 PM.",
    focusArea: "Reading basic operational notices",
  },
  {
    id: "a1-phon-01",
    cefr: "A1",
    skill: "phonetics",
    title: "Initial S-Cluster Intelligibility",
    prompt: "Which word begins with a clean /s/ sound without adding an extra 'eh' sound before it?",
    options: ["student", "estudent", "eschool", "estudy"],
    correctAnswer: "student",
    explanation: "In standard English, /s/ clusters begin directly with the voiceless sibilant without an epenthetic vowel.",
    focusArea: "Dominican Spanish initial /s/ cluster transfer",
  },
  {
    id: "a1-phon-02",
    cefr: "A1",
    skill: "phonetics",
    title: "Short vs Long Vowels (/ɪ/ vs /iː/)",
    prompt: "Which pair of words contains two distinctly different vowel sounds in English?",
    options: ["ship / sheep", "seat / seat", "bean / been (same)", "meet / meat"],
    correctAnswer: "ship / sheep",
    explanation: "'Ship' has the short lax vowel /ɪ/ while 'sheep' has the long tense vowel /iː/.",
    focusArea: "Vowel duration and lax/tense contrast",
  },

  // ==========================================
  // A2 ELEMENTARY & EVERYDAY (12 Items)
  // ==========================================
  {
    id: "a2-gram-01",
    cefr: "A2",
    skill: "grammar",
    title: "Past Simple vs Present",
    prompt: "Yesterday, we ___ to the market and ___ fresh fruit.",
    options: ["went / bought", "go / buy", "went / buyed", "goes / bought"],
    correctAnswer: "went / bought",
    explanation: "'Go' has the irregular past form 'went' and 'buy' has the irregular past form 'bought'.",
    focusArea: "Irregular past simple forms",
  },
  {
    id: "a2-gram-02",
    cefr: "A2",
    skill: "grammar",
    title: "Comparatives & Superlatives",
    prompt: "This public transit line is ___ and ___ than driving during rush hour.",
    options: ["faster / cheaper", "more fast / more cheap", "fastest / cheapest", "more faster / cheaper"],
    correctAnswer: "faster / cheaper",
    explanation: "Short one-syllable adjectives form comparatives with '-er' (faster, cheaper).",
    focusArea: "Comparative adjective morphology",
  },
  {
    id: "a2-gram-03",
    cefr: "A2",
    skill: "grammar",
    title: "Quantifiers: Much vs Many",
    prompt: "We don't have ___ time, but there are ___ questions left.",
    options: ["much / many", "many / much", "a lot / much", "many / many"],
    correctAnswer: "much / many",
    explanation: "Use 'much' with uncountable nouns (time) and 'many' with countable plural nouns (questions).",
    focusArea: "Countable vs uncountable quantifiers",
  },
  {
    id: "a2-voc-01",
    cefr: "A2",
    skill: "vocabulary",
    title: "Airport & Travel Navigation",
    prompt: "Before you board the airplane, you must show your passport and ___.",
    options: ["boarding pass", "credit receipt", "luggage claim", "driver's license"],
    correctAnswer: "boarding pass",
    explanation: "A 'boarding pass' is the official airline document required to board.",
    focusArea: "Airport navigation vocabulary",
  },
  {
    id: "a2-voc-02",
    cefr: "A2",
    skill: "vocabulary",
    title: "Customer & Retail Interactions",
    prompt: "Customer: 'Excuse me, do you have this shirt in a larger ___?'",
    options: ["size", "number", "measurement", "price"],
    correctAnswer: "size",
    explanation: "In clothing retail, garment sizing is referred to as 'size' (Small, Medium, Large).",
    focusArea: "Shopping & clothing retail transactions",
  },
  {
    id: "a2-voc-03",
    cefr: "A2",
    skill: "vocabulary",
    title: "Health & Physical Symptoms",
    prompt: "I have a terrible headache and a high fever, so I need to make an ___ with the doctor.",
    options: ["appointment", "interview", "invitation", "agreement"],
    correctAnswer: "appointment",
    explanation: "You schedule a professional medical 'appointment' with a doctor or dentist.",
    focusArea: "Health and medical appointments",
  },
  {
    id: "a2-read-01",
    cefr: "A2",
    skill: "reading",
    title: "Public Transit Detour",
    contextText: "Bus Notice: Due to road work on Avenida Central, buses on Route 4 will stop on Calle Luna until Friday evening.",
    prompt: "Where should passengers take Route 4 this week?",
    options: ["On Calle Luna", "On Avenida Central", "At the central station", "Only on Friday"],
    correctAnswer: "On Calle Luna",
    explanation: "The notice states buses will temporarily stop on Calle Luna until Friday.",
    focusArea: "Extracting explicit information from public signs",
  },
  {
    id: "a2-read-02",
    cefr: "A2",
    skill: "reading",
    title: "Restaurant Menu Allergies",
    contextText: "Menu Note: All our bakery items may contain traces of peanuts and dairy. Gluten-free options are prepared in a dedicated separate oven upon request.",
    prompt: "How can a customer get a gluten-free pastry safely?",
    options: [
      "By requesting it so it is baked in the separate oven",
      "All items on the menu are automatically gluten-free",
      "By visiting only on weekends",
      "Gluten-free food is not available"
    ],
    correctAnswer: "By requesting it so it is baked in the separate oven",
    explanation: "The menu specifies gluten-free options are prepared in a dedicated separate oven upon request.",
    focusArea: "Scanning menus for dietary constraints",
  },
  {
    id: "a2-list-01",
    cefr: "A2",
    skill: "listening",
    title: "Schedule Adjustment",
    audioPrompt: "Hi Maria, our team meeting was moved from two o'clock to three thirty this afternoon.",
    prompt: "What time will the meeting begin?",
    options: ["3:30 PM", "2:00 PM", "2:30 PM", "3:00 PM"],
    correctAnswer: "3:30 PM",
    explanation: "The meeting was rescheduled from 2:00 to 3:30.",
    focusArea: "Listening for time and schedule updates",
  },
  {
    id: "a2-list-02",
    cefr: "A2",
    skill: "listening",
    title: "Transit Directions",
    audioPrompt: "To reach the medical center, take the blue metro line toward Downtown, get off at Station 5, and take Exit B.",
    prompt: "Which station exit should you take for the medical center?",
    options: ["Exit B at Station 5", "Exit A at Station 4", "The Central Terminal", "Exit 5 at Downtown Station"],
    correctAnswer: "Exit B at Station 5",
    explanation: "The speaker states 'get off at Station 5, and take Exit B.'",
    focusArea: "Following multi-step directional instructions",
  },
  {
    id: "a2-phon-01",
    cefr: "A2",
    skill: "phonetics",
    title: "Past Tense -ed Pronunciation",
    prompt: "In which of these words is the '-ed' ending pronounced as a separate extra syllable /ɪd/?",
    options: ["decided", "walked", "played", "worked"],
    correctAnswer: "decided",
    explanation: "Verbs ending in /t/ or /d/ add the full extra syllable /ɪd/ (e.g. de-ci-ded).",
    focusArea: "Regular past tense -ed allomorphs",
  },
  {
    id: "a2-phon-02",
    cefr: "A2",
    skill: "phonetics",
    title: "Word Stress in Compound Nouns",
    prompt: "Where is the primary stress placed in the compound word 'AIRPORT'?",
    options: ["On the first syllable: AIR-port", "On the second syllable: air-PORT", "Even stress on both syllables", "Stress on the final consonant"],
    correctAnswer: "On the first syllable: AIR-port",
    explanation: "In English compound nouns, primary tonic stress predominantly falls on the first element (AIR-port, POST office).",
    focusArea: "Compound noun stress patterns",
  },

  // ==========================================
  // B1 INTERMEDIATE & WORKPLACE (12 Items)
  // ==========================================
  {
    id: "b1-gram-01",
    cefr: "B1",
    skill: "grammar",
    title: "Present Perfect vs Past Simple",
    prompt: "I ___ in this city for five years, and I still love living here.",
    options: ["have lived", "lived", "am living", "was living"],
    correctAnswer: "have lived",
    explanation: "Present perfect is used for an action starting in the past that continues to the present.",
    focusArea: "Duration with present perfect",
  },
  {
    id: "b1-gram-02",
    cefr: "B1",
    skill: "grammar",
    title: "Modals of Obligation",
    prompt: "According to company security policies, all employees ___ wear their digital badges inside the server facility.",
    options: ["must", "might", "could", "would"],
    correctAnswer: "must",
    explanation: "'Must' indicates a strict regulatory requirement or mandatory obligation.",
    focusArea: "Modals of necessity and workplace rules",
  },
  {
    id: "b1-gram-03",
    cefr: "B1",
    skill: "grammar",
    title: "Second Conditional (Hypothetical)",
    prompt: "If I ___ more free time, I ___ learn how to play the guitar.",
    options: ["had / would", "have / will", "had / will", "would have / did"],
    correctAnswer: "had / would",
    explanation: "Second conditional uses 'if + past simple' with 'would + base verb' for present hypothetical situations.",
    focusArea: "Hypothetical conditionals",
  },
  {
    id: "b1-voc-01",
    cefr: "B1",
    skill: "vocabulary",
    title: "Collocations in Professional Context",
    prompt: "We need to ___ a decision before the end of the fiscal quarter.",
    options: ["make", "do", "take", "create"],
    correctAnswer: "make",
    explanation: "In English, the standard natural collocation is to 'make a decision'.",
    focusArea: "Make vs Do collocations",
  },
  {
    id: "b1-voc-02",
    cefr: "B1",
    skill: "vocabulary",
    title: "Workplace Phrasal Verbs",
    prompt: "Because the project manager was ill, we had to ___ the afternoon client presentation until next Tuesday.",
    options: ["call off", "put off", "take off", "look up"],
    correctAnswer: "put off",
    explanation: "'Put off' means to postpone or reschedule to a later time.",
    focusArea: "Workplace phrasal verbs (postpone)",
  },
  {
    id: "b1-voc-03",
    cefr: "B1",
    skill: "vocabulary",
    title: "False Cognates: Embarrassed vs Pregnant",
    prompt: "When I spilled coffee during the job interview, I felt extremely ___.",
    options: ["embarrassed", "pregnant", "disgusted", "compromised"],
    correctAnswer: "embarrassed",
    explanation: "'Embarrassed' means feeling awkward or ashamed. (Spanish 'embarazada' is a famous false friend meaning pregnant).",
    focusArea: "Dominican Spanish false cognate differentiation",
  },
  {
    id: "b1-read-01",
    cefr: "B1",
    skill: "reading",
    title: "Workplace Email & Milestones",
    contextText: "Although the initial client feedback was hesitant regarding our proposal timeline, our updated delivery milestones have reassured their executive team.",
    prompt: "What was the client's final reaction after seeing the updated milestones?",
    options: ["They felt reassured.", "They canceled the proposal.", "They remained hesitant.", "They requested more time."],
    correctAnswer: "They felt reassured.",
    explanation: "'reassured their executive team' indicates they gained confidence with the updated milestones.",
    focusArea: "Understanding contrasting clauses (although) and sentiment",
  },
  {
    id: "b1-read-02",
    cefr: "B1",
    skill: "reading",
    title: "Software User Instructions",
    contextText: "Before initiating the data migration, administrators must ensure all active user sessions are terminated. Otherwise, unsaved changes in open draft documents will be permanently overwritten.",
    prompt: "What is the primary risk if user sessions are not closed before migration?",
    options: [
      "Unsaved draft edits will be lost permanently",
      "The server hardware will overheat",
      "Admin passwords will expire immediately",
      "Data will automatically sync to external drives"
    ],
    correctAnswer: "Unsaved draft edits will be lost permanently",
    explanation: "The text explains 'unsaved changes in open draft documents will be permanently overwritten.'",
    focusArea: "Interpreting procedural conditional warnings",
  },
  {
    id: "b1-list-01",
    cefr: "B1",
    skill: "listening",
    title: "Customer Support Resolution",
    audioPrompt: "Thank you for holding. I see that your shipment was held temporarily at the Miami logistics center for customs verification, but it cleared inspection this morning and is scheduled for delivery on Tuesday.",
    prompt: "Why was the package delayed?",
    options: [
      "Customs inspection in Miami",
      "The customer provided an incorrect address",
      "Bad weather canceled the flight",
      "The item was returned to sender"
    ],
    correctAnswer: "Customs inspection in Miami",
    explanation: "The agent explains the shipment was held for 'customs verification' in Miami.",
    focusArea: "Listening for causality in customer support calls",
  },
  {
    id: "b1-list-02",
    cefr: "B1",
    skill: "listening",
    title: "Project Delegation Sync",
    audioPrompt: "Elena, could you double-check the final financial estimates on slide 8 before the eleven o'clock client sync? We need to ensure the exchange rate calculations reflect current market rates.",
    prompt: "What action does Elena need to complete before 11:00 AM?",
    options: [
      "Verify the financial calculations on slide 8",
      "Cancel the eleven o'clock meeting",
      "Send an invoice to the client",
      "Write a new slide presentation"
    ],
    correctAnswer: "Verify the financial calculations on slide 8",
    explanation: "The speaker specifically asks Elena to double-check the financial estimates on slide 8 before 11 AM.",
    focusArea: "Extracting actionable work delegation items",
  },
  {
    id: "b1-phon-01",
    cefr: "B1",
    skill: "phonetics",
    title: "Connected Speech & Linking",
    prompt: "When a speaker says 'pick it up', how are the words naturally linked in fluent speech?",
    options: ["pi-ki-tup", "pick... it... up", "peek-ee-toop", "pick-eat-up"],
    correctAnswer: "pi-ki-tup",
    explanation: "Consonant-to-vowel linking connects the final consonant of one word to the initial vowel of the next.",
    focusArea: "Consonant-to-vowel linking in connected speech",
  },
  {
    id: "b1-phon-02",
    cefr: "B1",
    skill: "phonetics",
    title: "Final Consonant Articulation (Coda Weakening)",
    prompt: "Which pronunciation ensures maximum clarity for a call center agent saying the word 'FIRST'?",
    options: [
      "Pronouncing both the /s/ and final /t/ cleanly (/fɜːrst/)",
      "Dropping the final /t/ completely ('fers')",
      "Adding a vowel at the end ('first-eh')",
      "Replacing the /t/ with a glottal stop"
    ],
    correctAnswer: "Pronouncing both the /s/ and final /t/ cleanly (/fɜːrst/)",
    explanation: "Articulating final consonant clusters cleanly prevents misinterpretation in professional phone communication.",
    focusArea: "Dominican coda weakening remediation in professional English",
  },

  // ==========================================
  // B2 UPPER-INTERMEDIATE & PROFESSIONAL (12 Items)
  // ==========================================
  {
    id: "b2-gram-01",
    cefr: "B2",
    skill: "grammar",
    title: "Mixed Conditionals & Regret",
    prompt: "If I ___ harder at university, I ___ working in a different industry today.",
    options: ["had worked / would be", "worked / will be", "would work / am", "had worked / had been"],
    correctAnswer: "had worked / would be",
    explanation: "A mixed conditional pairs past condition (past perfect) with present result (would + base verb).",
    focusArea: "Mixed conditionals (past condition, present outcome)",
  },
  {
    id: "b2-gram-02",
    cefr: "B2",
    skill: "grammar",
    title: "Passive Voice in Business Reports",
    prompt: "The new quarterly fiscal budget ___ by the board of directors before next Monday.",
    options: ["will have been approved", "will approve", "has being approved", "is approving"],
    correctAnswer: "will have been approved",
    explanation: "Future perfect passive ('will have been + past participle') expresses an action completed prior to a specific future point.",
    focusArea: "Complex passive voice & future perfect",
  },
  {
    id: "b2-gram-03",
    cefr: "B2",
    skill: "grammar",
    title: "Defining vs Non-Defining Relative Clauses",
    prompt: "Our regional headquarters, ___ was renovated last spring, now houses over three hundred software engineers.",
    options: ["which", "that", "where", "what"],
    correctAnswer: "which",
    explanation: "Non-defining relative clauses (separated by commas) providing supplementary information require 'which' for things, not 'that'.",
    focusArea: "Relative clause punctuation and pronoun selection",
  },
  {
    id: "b2-voc-01",
    cefr: "B2",
    skill: "vocabulary",
    title: "Business & Negotiation Idioms",
    prompt: "Before signing the partnership agreement, let's schedule a quick call so we are both on the same ___.",
    options: ["page", "boat", "track", "line"],
    correctAnswer: "page",
    explanation: "'To be on the same page' is a common professional idiom meaning to have a shared mutual understanding.",
    focusArea: "Professional collaboration idioms",
  },
  {
    id: "b2-voc-02",
    cefr: "B2",
    skill: "vocabulary",
    title: "Technical Feasibility & Project Risk",
    prompt: "After evaluating the infrastructure limitations, the engineering team concluded that the proposed cloud migration was not financially ___.",
    options: ["viable", "pliable", "docile", "tactful"],
    correctAnswer: "viable",
    explanation: "'Viable' means feasible, capable of working successfully and cost-effectively.",
    focusArea: "Analytical and business evaluation vocabulary",
  },
  {
    id: "b2-voc-03",
    cefr: "B2",
    skill: "vocabulary",
    title: "Advanced Phrasal Collocations",
    prompt: "The senior architect ___ a creative workaround to circumvent the third-party API latency issues.",
    options: ["came up with", "stood out for", "put up with", "ran out on"],
    correctAnswer: "came up with",
    explanation: "'Come up with' means to produce, devise, or invent an idea or solution.",
    focusArea: "Multi-word professional verbal expressions",
  },
  {
    id: "b2-read-01",
    cefr: "B2",
    skill: "reading",
    title: "Economic Analysis of Remote Work",
    contextText: "The rapid adoption of remote work infrastructure has not merely altered daily commuting patterns; it has fundamentally reorganized urban commercial real estate demand and talent retention strategies.",
    prompt: "According to the author, remote work has:",
    options: [
      "Had broad impacts beyond transportation, affecting real estate and talent.",
      "Only reduced traffic congestion in metropolitan centers.",
      "Lowered employee productivity across most commercial sectors.",
      "Made real estate investment in cities unnecessary.",
    ],
    correctAnswer: "Had broad impacts beyond transportation, affecting real estate and talent.",
    explanation: "'Not merely altered... but fundamentally reorganized...' expresses a multi-dimensional impact.",
    focusArea: "Synthesizing complex argumentation and discourse markers",
  },
  {
    id: "b2-read-02",
    cefr: "B2",
    skill: "reading",
    title: "Service Level Agreement (SLA) Clause",
    contextText: "Service credits shall constitute the customer's sole and exclusive financial remedy for any documented failure to meet the 99.9% monthly uptime threshold, provided that notice of such outage is submitted in writing within thirty days.",
    prompt: "What can a customer claim if the service uptime falls below 99.9%?",
    options: [
      "Service credits, provided they file written notice within 30 days",
      "Immediate full cash reimbursement regardless of notice",
      "Automatic renewal of the annual enterprise contract",
      "Compensation for secondary operational losses"
    ],
    correctAnswer: "Service credits, provided they file written notice within 30 days",
    explanation: "The clause restricts the remedy exclusively to service credits conditional on written notice within 30 days.",
    focusArea: "Interpreting contractual and legal English nuances",
  },
  {
    id: "b2-list-01",
    cefr: "B2",
    skill: "listening",
    title: "Agile Architecture Retrospective",
    audioPrompt: "While the frontend dashboard redesign was delivered on schedule, our primary deployment bottleneck stemmed from the legacy database schema refactoring, which required unexpected migration scripts.",
    prompt: "What caused the main deployment delay?",
    options: [
      "Legacy database schema refactoring",
      "Delays in the frontend UI redesign",
      "Network server hardware outages",
      "Lack of client design approval"
    ],
    correctAnswer: "Legacy database schema refactoring",
    explanation: "The speaker clarifies that the bottleneck 'stemmed from the legacy database schema refactoring'.",
    focusArea: "Identifying primary root causes in technical discourse",
  },
  {
    id: "b2-list-02",
    cefr: "B2",
    skill: "listening",
    title: "Executive Strategic Direction",
    audioPrompt: "Rather than competing directly on price in saturated domestic markets, our strategic focus for Q4 centers on expanding high-margin enterprise consulting services across the Caribbean basin.",
    prompt: "What is the organization's core strategy for the fourth quarter?",
    options: [
      "Focusing on high-margin enterprise services in the Caribbean",
      "Lowering prices aggressively across all domestic retail products",
      "Halting all international service expansion",
      "Acquiring local retail competitors"
    ],
    correctAnswer: "Focusing on high-margin enterprise services in the Caribbean",
    explanation: "The executive states the focus is expanding 'high-margin enterprise consulting services across the Caribbean basin'.",
    focusArea: "Synthesizing executive strategic intent",
  },
  {
    id: "b2-phon-01",
    cefr: "B2",
    skill: "phonetics",
    title: "Dental Fricative Distinction (/θ/ vs /t/ & /s/)",
    prompt: "In which sentence is the word 'THINK' pronounced correctly with the voiceless interdental fricative /θ/ rather than /t/ or /s/?",
    options: [
      "Tongue positioned lightly between the upper and lower teeth with unvoiced airflow (/θɪŋk/)",
      "Tongue making hard stop contact against the alveolar ridge ('tink')",
      "Teeth closed with sharp sibilant friction ('sink')",
      "Glottal friction at the back of the throat"
    ],
    correctAnswer: "Tongue positioned lightly between the upper and lower teeth with unvoiced airflow (/θɪŋk/)",
    explanation: "The English /θ/ is an interdental fricative produced by placing the tongue tip between the front teeth with steady air friction.",
    focusArea: "Interdental fricative articulation vs dental stop substitution",
  },
  {
    id: "b2-phon-02",
    cefr: "B2",
    skill: "phonetics",
    title: "Sentence Nuclear Intonation for Implication",
    prompt: "If a speaker says 'I didn't say SHE took the laptop' with heavy pitch accent on 'SHE', what is the implied meaning?",
    options: [
      "Someone else may have taken the laptop, not her.",
      "The laptop was definitely not stolen by anyone.",
      "The speaker never said anything about a laptop.",
      "The speaker took the laptop personally."
    ],
    correctAnswer: "Someone else may have taken the laptop, not her.",
    explanation: "Nuclear pitch accent on 'SHE' conveys contrastive focus, implying suspicion falls on another individual.",
    focusArea: "Pragmatic intonation and contrastive focus",
  },

  // ==========================================
  // C1 ADVANCED & FLUENCY (8 Items)
  // ==========================================
  {
    id: "c1-gram-01",
    cefr: "C1",
    skill: "grammar",
    title: "Inversion for Rhetorical Emphasis",
    prompt: "Rarely ___ such unanimous consensus among diverse stakeholders during policy negotiations.",
    options: ["have we witnessed", "we have witnessed", "we witnessed", "had witnessed we"],
    correctAnswer: "have we witnessed",
    explanation: "Negative and restrictive adverbs (rarely, seldom, scarcely) trigger subject-auxiliary inversion when placed at the beginning of a clause.",
    focusArea: "Negative inversion and sophisticated rhetorical style",
  },
  {
    id: "c1-gram-02",
    cefr: "C1",
    skill: "grammar",
    title: "Formal Mandative Subjunctive",
    prompt: "It is imperative that every team member ___ informed of compliance revisions prior to the regulatory audit.",
    options: ["be", "is", "was", "will be"],
    correctAnswer: "be",
    explanation: "Expressions of urgency or formal necessity (it is imperative that...) govern the mandative subjunctive bare base form 'be'.",
    focusArea: "Mandative subjunctive in formal registers",
  },
  {
    id: "c1-voc-01",
    cefr: "C1",
    skill: "vocabulary",
    title: "Nuanced Register & Figurative Precision",
    prompt: "The CEO decided to ___ the contentious regulatory dispute during the press conference rather than addressing it head-on.",
    options: ["skirt around", "run across", "make up", "break down"],
    correctAnswer: "skirt around",
    explanation: "'To skirt around an issue' means to deliberately avoid discussing or dealing with it directly.",
    focusArea: "Nuanced phrasal verbs and figurative register",
  },
  {
    id: "c1-voc-02",
    cefr: "C1",
    skill: "vocabulary",
    title: "Academic & Analytical Lexicon",
    prompt: "The author argues that algorithmic bias is not an isolated malfunction, but an ___ feature of datasets reflecting historical inequities.",
    options: ["inherent", "ephemeral", "incidental", "arbitrary"],
    correctAnswer: "inherent",
    explanation: "'Inherent' denotes an essential, permanent, and inseparable characteristic.",
    focusArea: "Advanced academic vocabulary",
  },
  {
    id: "c1-read-01",
    cefr: "C1",
    skill: "reading",
    title: "Epistemological Analysis of AI Cognition",
    contextText: "To conflate statistical pattern completion in large language models with genuine semantic comprehension is to commit a categorical error. While the former relies upon high-dimensional probabilistic distribution across linguistic tokens, the latter demands intentional grounding within phenomenological experience and communicative agency.",
    prompt: "The excerpt posits that the key distinction between LLMs and true comprehension is:",
    options: [
      "Statistical token modeling lacks grounded intentionality and conscious agency",
      "LLMs compute probabilistic vectors too slowly for real dialogue",
      "Human cognition operates entirely through statistical distributions",
      "Language models will never generate grammatically coherent syntax"
    ],
    correctAnswer: "Statistical token modeling lacks grounded intentionality and conscious agency",
    explanation: "The author explicitly differentiates statistical token distribution from intentional grounding in experience.",
    focusArea: "Critical analysis of abstract philosophical and scientific texts",
  },
  {
    id: "c1-list-01",
    cefr: "C1",
    skill: "listening",
    title: "Sociolinguistic Lecture Excerpt",
    audioPrompt: "In Caribbean contact linguistics, the phenomenon of syllable-coda reduction cannot be dismissed as random phonological erosion; rather, it reflects regularized historical substrate influences interacting with syllable-timed rhythmic constraints.",
    prompt: "According to the lecturer, Caribbean syllable-coda reduction:",
    options: [
      "Is governed by historical substrate influences and rhythmic constraints",
      "Is purely random and lacks systematic linguistic patterns",
      "Only occurs in modern technological vocabulary",
      "Prevents speakers from acquiring any secondary languages"
    ],
    correctAnswer: "Is governed by historical substrate influences and rhythmic constraints",
    explanation: "The speaker explains it reflects regularized historical substrate influences and syllable-timed constraints.",
    focusArea: "Comprehending dense academic discourse and theoretical claims",
  },
  {
    id: "c1-phon-01",
    cefr: "C1",
    skill: "phonetics",
    title: "Rhythm & Isochrony Control",
    prompt: "Standard English is a 'stress-timed' language (intervals between stressed syllables are relatively equal). How should unstressed function words (to, for, at) be delivered for natural English rhythm?",
    options: [
      "Reduced with weak vowel forms (schwa /ə/) and shorter duration",
      "Pronounced with full Spanish vowel clarity and equal length",
      "Over-emphasized with louder volume than nouns and verbs",
      "Completely silenced without pronunciation"
    ],
    correctAnswer: "Reduced with weak vowel forms (schwa /ə/) and shorter duration",
    explanation: "In stress-timed English, unstressed grammatical function words naturally reduce to schwa /ə/ to preserve rhythmic isochrony.",
    focusArea: "Stress-timing, reduction, and schwa centralization",
  },
  {
    id: "c1-phon-02",
    cefr: "C1",
    skill: "phonetics",
    title: "Diplomatic Intonation & Tentativeness",
    prompt: "Which intonation contour conveys polite, non-confrontational nuance when offering counter-proposals during executive negotiations?",
    options: [
      "Fall-rise intonation curve indicating openness to dialogue",
      "Abrupt steep falling tone indicating finality",
      "Monotone flat pitch throughout the statement",
      "Staccato loud bursts on every syllable"
    ],
    correctAnswer: "Fall-rise intonation curve indicating openness to dialogue",
    explanation: "A fall-rise intonation contour indicates tentativeness, politeness, and collaborative openness in high-stakes negotiations.",
    focusArea: "Pragmatic intonation in diplomatic registers",
  },

  // ==========================================
  // C2 NATIVE-LIKE MASTERY (6 Items)
  // ==========================================
  {
    id: "c2-gram-01",
    cefr: "C2",
    skill: "grammar",
    title: "Complex Ellipsis & Nominalization",
    prompt: "Had it not been for the interim committee's timely intervention, the resolution ___ into endless procedural gridlock.",
    options: [
      "would inevitably have degenerated",
      "had inevitably degenerated",
      "will inevitably degenerate",
      "would degenerate inevitably have"
    ],
    correctAnswer: "would inevitably have degenerated",
    explanation: "Third conditional inversion ('Had it not been...') with past hypothetical consequence takes 'would + adverb + have + past participle'.",
    focusArea: "Inverted conditional structures with complex auxiliary positioning",
  },
  {
    id: "c2-voc-01",
    cefr: "C2",
    skill: "vocabulary",
    title: "High-Register Rhetorical Precision",
    prompt: "The spokesperson attempted to ___ the legislative intent behind the subsidy package, rendering the statutory text almost incomprehensible to the press.",
    options: ["obfuscate", "delineate", "recapitulate", "vindicate"],
    correctAnswer: "obfuscate",
    explanation: "'To obfuscate' means to render obscure, unclear, or intentionally difficult to understand.",
    focusArea: "Sovereign rhetorical vocabulary",
  },
  {
    id: "c2-voc-02",
    cefr: "C2",
    skill: "vocabulary",
    title: "Idiomatic Mastery & Cultural Allusions",
    prompt: "Despite the initial enthusiasm for the startup merger, differing corporate cultures proved to be the ultimate ___ heel of the venture.",
    options: ["Achilles'", "Promethean", "Pandora's", "Sisyphus'"],
    correctAnswer: "Achilles'",
    explanation: "An 'Achilles' heel' is an established cultural idiom denoting a vulnerable point or fatal flaw in an otherwise strong entity.",
    focusArea: "Classical allusions and idiomatic mastery",
  },
  {
    id: "c2-read-01",
    cefr: "C2",
    skill: "reading",
    title: "Jurisprudential & Constitutional Analysis",
    contextText: "The doctrine of proportionality in constitutional adjudication functions not as a mechanical algorithmic calculus, but as an interpretive prism through which judicial discretion balances state prerogative against fundamental liberties. In doing so, it eschews categorical absolutes in favor of contextualized normative calibration.",
    prompt: "The passage asserts that the doctrine of proportionality:",
    options: [
      "Employs contextual normative judgment rather than rigid formulaic absolutes",
      "Strictly enforces immutable state authority over private rights",
      "Relies entirely on mathematical and computational metrics",
      "Eliminates judicial interpretation from constitutional disputes"
    ],
    correctAnswer: "Employs contextual normative judgment rather than rigid formulaic absolutes",
    explanation: "The author characterizes proportionality as 'contextualized normative calibration' that 'eschews categorical absolutes'.",
    focusArea: "Deconstructing dense jurisprudential texts",
  },
  {
    id: "c2-list-01",
    cefr: "C2",
    skill: "listening",
    title: "Multilateral Diplomatic Briefing",
    audioPrompt: "While several delegates expressed reservations regarding the non-binding carbon offset mechanisms, the overarching plenary consensus favored an iterative ratification framework over immediate statutory mandates.",
    prompt: "What procedural approach was ultimately preferred by the plenary delegation?",
    options: [
      "An iterative ratification framework",
      "Immediate binding statutory mandates",
      "Complete dissolution of the offset agreement",
      "Unconditional economic sanctions"
    ],
    correctAnswer: "An iterative ratification framework",
    explanation: "The speaker confirms the plenary consensus favored an 'iterative ratification framework'.",
    focusArea: "Interpreting nuanced multilateral diplomatic discourse",
  },
  {
    id: "c2-phon-01",
    cefr: "C2",
    skill: "phonetics",
    title: "Sovereign Phonological Agility & Style Shifting",
    prompt: "A C2 speaker demonstrates 'sovereign phonological control' when they can:",
    options: [
      "Effortlessly adjust register, speech rate, and intonational nuance across formal, colloquial, and international settings without sacrificing intelligibility",
      "Imitate only one regional accent while erasing their native cultural identity",
      "Speak continuously at maximum speed without pausing for breath",
      "Avoid all contractions and connected speech in casual dialogue"
    ],
    correctAnswer: "Effortlessly adjust register, speech rate, and intonational nuance across formal, colloquial, and international settings without sacrificing intelligibility",
    explanation: "Lurexa pedagogical standards define C2 mastery as flexible, context-sensitive communicative agility, not accent erasure.",
    focusArea: "Contextual stylistic and phonological mastery",
  },
];

/**
 * Pure server-side placement scorer. Evaluates submitted responses strictly
 * against `PLACEMENT_ITEM_BANK` and the optional micro-probe rubric.
 * Never fabricates scores for untested skills and supports full A1-C2 range.
 */
export function evaluatePlacementResponses(input: {
  answers: Record<string, string>;
  microProbe?: PlacementMicroProbeSubmission;
}): PlacementDiagnosticResult {
  const answeredItems = PLACEMENT_ITEM_BANK.filter(
    (item) => typeof input.answers[item.id] === "string" && input.answers[item.id]!.trim().length > 0
  );

  let correctTotal = 0;
  let totalScoredItems = 0;

  const skillEvidence: Record<PlacementSkill, SkillItemEvidence[]> = {
    listening: [],
    speaking: [],
    reading: [],
    writing: [],
    vocabulary: [],
    grammar: [],
    phonetics: [],
  };

  const failedFocusAreas: string[] = [];
  const bandTotals: Record<CefrLevel, { correct: number; total: number }> = {
    PRE_A1: { correct: 0, total: 0 },
    A1: { correct: 0, total: 0 },
    A2: { correct: 0, total: 0 },
    B1: { correct: 0, total: 0 },
    B2: { correct: 0, total: 0 },
    C1: { correct: 0, total: 0 },
    C2: { correct: 0, total: 0 },
  };

  for (const item of answeredItems) {
    const submitted = input.answers[item.id]?.trim().toLowerCase() ?? "";
    const isCorrect = submitted === item.correctAnswer.toLowerCase();
    totalScoredItems += 1;
    bandTotals[item.cefr].total += 1;
    skillEvidence[item.skill].push({ cefr: item.cefr, correct: isCorrect });
    if (isCorrect) {
      correctTotal += 1;
      bandTotals[item.cefr].correct += 1;
    } else {
      failedFocusAreas.push(item.focusArea);
    }
  }

  // Optional 30-second listening micro-check (evaluated strictly server-side)
  let listeningMicroProbeCompleted = false;
  const listeningMicroAnswer = input.microProbe?.listeningCheckAnswer?.trim();
  if (listeningMicroAnswer) {
    listeningMicroProbeCompleted = true;
    const isCorrect =
      listeningMicroAnswer.toLowerCase() === SERVER_MICRO_PROBE_SPEC.listeningCorrectAnswer.toLowerCase();
    totalScoredItems += 1;
    bandTotals.B1.total += 1;
    skillEvidence.listening.push({ cefr: "B1", correct: isCorrect });
    if (isCorrect) {
      correctTotal += 1;
      bandTotals.B1.correct += 1;
    } else {
      failedFocusAreas.push(SERVER_MICRO_PROBE_SPEC.listeningFocusArea);
    }
  }

  // Optional 30-second speaking & writing micro-probes (NEVER fabricated when omitted)
  const speakingEval = evaluateMicroProbeProduction(input.microProbe?.spokenTranscript, "speaking");
  const writingEval = evaluateMicroProbeProduction(input.microProbe?.writtenResponse, "writing");

  const overallScorePercent =
    totalScoredItems > 0 ? Math.round((correctTotal / totalScoredItems) * 100) : 0;

  const buildBankSkillResult = (skill: PlacementSkill): PlacementSkillResult => {
    const entries = skillEvidence[skill];
    if (entries.length === 0) {
      return makeUntestedSkillResult();
    }
    const correct = entries.filter((entry) => entry.correct).length;
    const maxScore = entries.length;
    const percent = Math.round((correct / maxScore) * 100);
    return {
      score: correct,
      maxScore,
      percent,
      level: calculateSkillLevel(entries),
      untested: false,
      provisional: maxScore < 2,
      evidenceSource: "probe_items",
    };
  };

  const skillBreakdown: Record<PlacementSkill, PlacementSkillResult> = {
    listening: buildBankSkillResult("listening"),
    speaking: speakingEval
      ? {
          score: speakingEval.score,
          maxScore: speakingEval.maxScore,
          percent: speakingEval.percent,
          level: speakingEval.level,
          untested: false,
          provisional: true,
          evidenceSource: "micro_probe_spoken",
        }
      : makeUntestedSkillResult(),
    grammar: buildBankSkillResult("grammar"),
    vocabulary: buildBankSkillResult("vocabulary"),
    reading: buildBankSkillResult("reading"),
    writing: writingEval
      ? {
          score: writingEval.score,
          maxScore: writingEval.maxScore,
          percent: writingEval.percent,
          level: writingEval.level,
          untested: false,
          provisional: true,
          evidenceSource: "micro_probe_written",
        }
      : makeUntestedSkillResult(),
    phonetics: buildBankSkillResult("phonetics"),
  };

  const untestedSkills = (Object.entries(skillBreakdown) as [PlacementSkill, PlacementSkillResult][])
    .filter(([, value]) => value.untested)
    .map(([skill]) => skill);

  // Overall CEFR determination across A1 - C2 based on band-aware evidence
  const c2Ratio = bandTotals.C2.total > 0 ? bandTotals.C2.correct / bandTotals.C2.total : 0;
  const c1Total = bandTotals.C1.total + bandTotals.C2.total;
  const c1Correct = bandTotals.C1.correct + bandTotals.C2.correct;
  const c1PlusRatio = c1Total > 0 ? c1Correct / c1Total : 0;
  const b2Total = bandTotals.B2.total + bandTotals.C1.total + bandTotals.C2.total;
  const b2Correct = bandTotals.B2.correct + bandTotals.C1.correct + bandTotals.C2.correct;
  const b2PlusRatio = b2Total > 0 ? b2Correct / b2Total : 0;

  let estimatedLevel: CefrLevel = "A1";
  let recommendedCourseId = A1_PRODUCTION_COURSE_ID;
  let recommendedLessonId = "a1-introduce-yourself";
  let recommendedStartingPoint = "English A1 Foundations — Lesson 1 (Meet & Greet)";
  let rationale =
    "Recommended entry at A1 Foundations to build communicative confidence and clean pronunciation habits.";

  if (bandTotals.C2.total > 0 && c2Ratio >= 0.75 && overallScorePercent >= 92) {
    estimatedLevel = "C2";
    recommendedCourseId = "english-c2-mastery";
    recommendedLessonId = "c2-m1-lesson-1";
    recommendedStartingPoint = "English C2 Native-Like Mastery — Module 1";
    rationale =
      "Exceptional mastery of pragmatic nuance, diplomatic ambiguity, and high-register precision. Recommended entry at sovereign C2 level.";
  } else if (c1Total > 0 && c1PlusRatio >= 0.5 && overallScorePercent >= 82) {
    estimatedLevel = "C1";
    recommendedCourseId = "english-c1-advanced-fluency";
    recommendedLessonId = "c1-m1-lesson-1";
    recommendedStartingPoint = "English C1 Advanced & Academic Fluency — Module 1";
    rationale =
      "High command across discourse, nuance, and structural control. Recommended placement in advanced C1 modules.";
  } else if (b2Total > 0 && b2PlusRatio >= 0.6 && overallScorePercent >= 74) {
    estimatedLevel = "B2";
    recommendedCourseId = "english-b2-fluency-communication";
    recommendedLessonId = "b2-m1-lesson-1";
    recommendedStartingPoint = "English B2 Fluency & Professional Communication — Module 1";
    rationale =
      "Strong mastery of complex syntax and connected speech. Recommended placement in upper-intermediate fluency practice.";
  } else if ((bandTotals.B1.total > 0 || b2Total > 0) && overallScorePercent >= 62) {
    estimatedLevel = "B1";
    recommendedCourseId = "english-b1-independent-speaker";
    recommendedLessonId = "b1-m1-lesson-1";
    recommendedStartingPoint = "English B1 Intermediate Track — Module 1";
    rationale =
      "Solid foundational grammar and listening comprehension. Ready for independent communication and varied registers.";
  } else if (overallScorePercent >= 50 && totalScoredItems > 0) {
    estimatedLevel = "A2";
    recommendedCourseId = "english-a2-everyday-conversations";
    recommendedLessonId = "a2-m1-lesson-1";
    recommendedStartingPoint = "English A2 Everyday Conversations — Module 1";
    rationale =
      "Demonstrated control of basic greetings and simple past forms. Ready for everyday conversational scenarios.";
  }

  const priorityReinforcements = Array.from(new Set(failedFocusAreas)).slice(0, 4);
  if (priorityReinforcements.length === 0) {
    priorityReinforcements.push("Spoken fluency refinement", "Connected speech & rhythm");
  }

  // Identify Dominican Spanish Transfer Highlights strictly from server-evaluated responses
  const transferHighlights: DiagnosticTransferHighlight[] = [];
  if (
    answeredItems.some(
      (i) => i.id === "a1-phon-01" && input.answers[i.id]?.trim().toLowerCase() !== i.correctAnswer.toLowerCase()
    )
  ) {
    transferHighlights.push({
      category: "s_cluster_epenthesis",
      detectedPattern: "Initial /s/ consonant cluster epenthesis (e.g., 'estudent')",
      expectedPattern: "Direct voiceless sibilant onset /stjuːdənt/",
      confidenceScore: 0.88,
      pedagogicalNote:
        "Dominican Spanish speakers often add a prosthetic vowel before initial s-clusters. Targeted phonetics practice builds direct onset control.",
      suggestedFocusModule: "DO-ENG-PRO-002",
    });
  }
  if (
    answeredItems.some(
      (i) => i.id === "b1-phon-02" && input.answers[i.id]?.trim().toLowerCase() !== i.correctAnswer.toLowerCase()
    )
  ) {
    transferHighlights.push({
      category: "coda_weakening",
      detectedPattern: "Syllable-final consonant coda weakening (e.g., dropping /t/, /s/, /d/)",
      expectedPattern: "Clean release of final consonant clusters (e.g. /fɜːrst/)",
      confidenceScore: 0.86,
      pedagogicalNote:
        "Dominican Spanish features widespread coda debuccalization. Targeted acoustic articulatory drills in Coach reinforce clean terminal consonants.",
      suggestedFocusModule: "DO-ENG-PRO-004",
    });
  }
  if (
    answeredItems.some(
      (i) => i.id === "b2-phon-01" && input.answers[i.id]?.trim().toLowerCase() !== i.correctAnswer.toLowerCase()
    )
  ) {
    transferHighlights.push({
      category: "interdental_stopping",
      detectedPattern: "Interdental /θ/ and /ð/ replaced by dental stops /t/ or /d/",
      expectedPattern: "Light interdental frication (/θɪŋk/ vs 'tink')",
      confidenceScore: 0.84,
      pedagogicalNote:
        "Dominican Spanish lacks phonemic /θ/. Explicit interdental placement exercises ensure intelligibility in professional communications.",
      suggestedFocusModule: "DO-ENG-PRO-008",
    });
  }
  if (
    answeredItems.some(
      (i) => i.id === "a2-gram-01" && input.answers[i.id]?.trim().toLowerCase() !== i.correctAnswer.toLowerCase()
    )
  ) {
    transferHighlights.push({
      category: "third_person_inflection",
      detectedPattern: "Irregular past tense simplification",
      expectedPattern: "Irregular past forms (went, bought)",
      confidenceScore: 0.82,
      pedagogicalNote:
        "Dominican Spanish learners benefit from deliberate retrieval practice with irregular past morphology in conversational narratives.",
      suggestedFocusModule: "DO-ENG-PRO-006",
    });
  }

  const confidence: "low" | "medium" | "high" =
    totalScoredItems >= 10 ? "high" : totalScoredItems >= 5 ? "medium" : "low";
  const isProvisional = confidence !== "high" || untestedSkills.length > 0;

  return {
    estimatedLevel,
    confidence,
    isProvisional,
    recommendedCourseId,
    recommendedLessonId,
    recommendedStartingPoint,
    overallScorePercent,
    skillBreakdown,
    untestedSkills,
    microProbeCompleted: {
      speaking: speakingEval !== null,
      writing: writingEval !== null,
      listening: listeningMicroProbeCompleted,
    },
    priorityReinforcements,
    transferHighlights,
    rationale,
  };
}

export class PlacementAssessmentService {
  /**
   * Returns initial screening probe set representing balanced A1-A2 baseline competencies.
   * Server-only; callers returning items to clients MUST run `sanitizePlacementItemForClient`.
   */
  static getInitialProbes(): PlacementProbeItem[] {
    return PLACEMENT_ITEM_BANK.filter((item) => item.cefr === "A1" || item.cefr === "A2");
  }

  /**
   * Returns client-sanitized initial probes with shuffled options and no answer keys.
   */
  static getInitialProbesForClient(shuffleSeed: string): ClientPlacementProbeItem[] {
    return this.getInitialProbes().map((item) => sanitizePlacementItemForClient(item, shuffleSeed));
  }

  /**
   * Returns complete comprehensive item bank for exhaustive server-side calibration.
   */
  static getAllProbes(): PlacementProbeItem[] {
    return [...PLACEMENT_ITEM_BANK];
  }

  /**
   * Returns client-sanitized comprehensive item bank with shuffled options and no answer keys.
   */
  static getAllProbesForClient(shuffleSeed: string): ClientPlacementProbeItem[] {
    return this.getAllProbes().map((item) => sanitizePlacementItemForClient(item, shuffleSeed));
  }

  /**
   * Evaluates a single placement item strictly server-side against `PLACEMENT_ITEM_BANK`.
   */
  static scorePlacementItem(itemId: string, submittedAnswer: string): PlacementItemScoreResult | null {
    const item = PLACEMENT_ITEM_BANK.find((candidate) => candidate.id === itemId);
    if (!item) return null;
    const correct = submittedAnswer.trim().toLowerCase() === item.correctAnswer.toLowerCase();
    return {
      itemId: item.id,
      skill: item.skill,
      cefr: item.cefr,
      correct,
      explanation: item.explanation,
      focusArea: item.focusArea,
    };
  }

  /**
   * Evaluates answers server-side and determines the next adaptive probe items or completion.
   */
  static getAdaptiveNextProbes(currentAnswers: Record<string, string>): {
    completed: boolean;
    nextItems: PlacementProbeItem[];
    currentPerformanceLevel: CefrLevel;
  } {
    const answeredItems = PLACEMENT_ITEM_BANK.filter(
      (item) => typeof currentAnswers[item.id] === "string" && currentAnswers[item.id]!.trim().length > 0
    );
    if (answeredItems.length === 0) {
      return {
        completed: false,
        nextItems: this.getInitialProbes(),
        currentPerformanceLevel: "A1",
      };
    }

    const correctCount = answeredItems.filter(
      (item) => currentAnswers[item.id]?.trim().toLowerCase() === item.correctAnswer.toLowerCase()
    ).length;
    const accuracy = correctCount / answeredItems.length;

    const hasAItems = answeredItems.some((item) => item.cefr === "A1" || item.cefr === "A2");
    const hasBItems = answeredItems.some((item) => item.cefr === "B1" || item.cefr === "B2");
    const hasCItems = answeredItems.some((item) => item.cefr === "C1" || item.cefr === "C2");

    // If learner performed well on A1/A2 (>= 70%) and hasn't seen B1/B2, serve B1/B2 probe set
    if (hasAItems && !hasBItems && accuracy >= 0.7) {
      const bItems = PLACEMENT_ITEM_BANK.filter((item) => item.cefr === "B1" || item.cefr === "B2");
      return {
        completed: false,
        nextItems: bItems,
        currentPerformanceLevel: "B1",
      };
    }

    // If learner performed well on B1/B2 (>= 75%) and hasn't seen C1/C2, serve C1/C2 probe set
    if (hasBItems && !hasCItems && accuracy >= 0.75) {
      const cItems = PLACEMENT_ITEM_BANK.filter((item) => item.cefr === "C1" || item.cefr === "C2");
      return {
        completed: false,
        nextItems: cItems,
        currentPerformanceLevel: "C1",
      };
    }

    // Sufficient diagnostic evidence collected
    const currentPerformanceLevel: CefrLevel =
      hasCItems && accuracy >= 0.92
        ? "C2"
        : hasCItems && accuracy >= 0.82
        ? "C1"
        : accuracy >= 0.78 && hasBItems
        ? "B2"
        : accuracy >= 0.65
        ? hasBItems
          ? "B1"
          : "A2"
        : "A1";

    return {
      completed: true,
      nextItems: [],
      currentPerformanceLevel,
    };
  }

  /**
   * Client-safe wrapper for `getAdaptiveNextProbes`: strips answer keys/explanations
   * and deterministically shuffles options per `(shuffleSeed, item.id)`.
   */
  static getAdaptiveNextProbesForClient(
    currentAnswers: Record<string, string>,
    shuffleSeed: string
  ): {
    completed: boolean;
    nextItems: ClientPlacementProbeItem[];
    currentPerformanceLevel: CefrLevel;
    microProbe?: ClientPlacementMicroProbeConfig;
  } {
    const result = this.getAdaptiveNextProbes(currentAnswers);
    return {
      completed: result.completed,
      nextItems: result.nextItems.map((item) => sanitizePlacementItemForClient(item, shuffleSeed)),
      currentPerformanceLevel: result.currentPerformanceLevel,
      ...(result.completed ? { microProbe: getSanitizedMicroProbeForClient(shuffleSeed) } : {}),
    };
  }

  /**
   * Finalizes placement assessment strictly server-side, calculates multi-skill breakdown,
   * consolidates persistence into canonical Core learner records (`learner-profiles/{uid}`),
   * appends governed `assessment_result` learning evidence, and refreshes Learner Mind state.
   */
  static async finalizePlacement(input: {
    actorId: string;
    email: string | null;
    goal?: string;
    dialect?: string;
    answers: Record<string, string>;
    microProbe?: PlacementMicroProbeSubmission;
    sourceProduct?: "learn" | "teach";
    skipLearnEnrollment?: boolean;
    preserveExistingGoals?: boolean;
  }): Promise<PlacementDiagnosticResult> {
    const sourceProduct = input.sourceProduct ?? "learn";
    const evidenceOrgId = sourceProduct === "teach" ? "org-teach" : ORGANIZATION_ID;
    const diagnostic = evaluatePlacementResponses({
      answers: input.answers,
      microProbe: input.microProbe,
    });

    const {
      estimatedLevel,
      confidence,
      isProvisional,
      recommendedCourseId,
      recommendedLessonId,
      recommendedStartingPoint,
      overallScorePercent,
      skillBreakdown,
      untestedSkills,
      microProbeCompleted,
      priorityReinforcements,
      transferHighlights,
    } = diagnostic;

    // Provision target curriculum if needed (skip for external Teach-only placement checks)
    if (!input.skipLearnEnrollment) {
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
        console.warn("Curriculum provisioning warning during placement:", provisionErr);
      }
    }

    const db = getServerFirestore();
    const now = new Date().toISOString();
    const evidenceRepository = new FirestoreLearningEvidenceRepository();
    const placementEvidenceId = `placement-${input.actorId}-${Date.now()}`;
    const goalEvidenceId = `placement-goal-${input.actorId}-${Date.now()}`;

    const totalAnswered = Object.values(skillBreakdown).reduce(
      (sum, entry) => sum + (entry.evidenceSource === "probe_items" ? entry.maxScore : 0),
      0
    );

    const organizationReference = db.collection("organizations").doc(ORGANIZATION_ID);
    const membershipReference = organizationReference.collection("members").doc(input.actorId);
    const userMembershipReference = db
      .collection("user-memberships")
      .doc(input.actorId)
      .collection("organizations")
      .doc(ORGANIZATION_ID);

    // Single canonical Core placement schema shared across canonical record and read-compatibility mirror
    const canonicalPlacementRecord = {
      completed: true,
      estimatedLevel,
      confidence,
      isProvisional,
      overallScorePercent,
      skillBreakdown,
      untestedSkills,
      microProbeCompleted,
      priorityReinforcements,
      transferHighlights,
      recommendedCourseId,
      recommendedLessonId,
      recommendedStartingPoint,
      completedAt: now,
    };

    const canonicalOnboardingRecord = {
      path: sourceProduct === "teach" ? "teach-entry-placement" : "adaptive-placement",
      completedAt: now,
      recommendation: `${estimatedLevel} Diagnostic Placement`,
      recommendedCourseId,
      confidence,
    };

    const canonicalProficiencyRecord = {
      cefr: estimatedLevel,
      confidence,
      isProvisional,
      overallScorePercent,
      updatedAt: now,
    };

    const canonicalProfileUpdate = {
      learnerId: input.actorId,
      email: input.email,
      ...(input.goal && !input.preserveExistingGoals ? { goals: [input.goal], primaryGoal: input.goal } : {}),
      ...(input.dialect ? { nativeDialect: input.dialect } : {}),
      placement: canonicalPlacementRecord,
      onboarding: canonicalOnboardingRecord,
      proficiency: canonicalProficiencyRecord,
      updatedAt: now,
    };

    const persistenceTasks: Promise<unknown>[] = [
      // Authoritative Core learner profile record
      db.collection("learner-profiles").doc(input.actorId).set(canonicalProfileUpdate, { merge: true }),
      // Identical read-compatibility projection for legacy dashboard readers (`course-platform.server.ts`)
      db.collection("learners").doc(input.actorId).set(
        {
          learnerId: input.actorId,
          email: input.email,
          placement: canonicalPlacementRecord,
          onboarding: canonicalOnboardingRecord,
          proficiency: canonicalProficiencyRecord,
          updatedAt: now,
        },
        { merge: true }
      ),
      evidenceRepository.append({
        contractVersion: "1",
        id: placementEvidenceId,
        learnerId: input.actorId,
        organizationId: evidenceOrgId,
        source: {
          product: sourceProduct,
          courseId: recommendedCourseId,
          lessonId: recommendedLessonId,
          activityId: sourceProduct === "teach" ? "teach-entry-b1-v1" : "adaptive-placement-test",
        },
        type: "assessment_result",
        observedAt: now,
        dataClassification: "sensitive",
        payload: {
          estimatedLevel,
          overallScorePercent,
          confidence,
          isProvisional,
          skillBreakdown,
          untestedSkills,
          microProbeCompleted,
          priorityReinforcements,
          transferHighlights,
          itemsAnsweredCount: totalAnswered,
          scope: sourceProduct === "teach" ? "teach_entry_b1_readiness" : "adaptive_cefr_diagnostic",
        },
        provenance: {
          method: "system_observed",
          actorId: input.actorId,
          confidence: confidence === "high" ? 0.9 : confidence === "medium" ? 0.7 : 0.45,
        },
      }),
    ];

    if (!input.skipLearnEnrollment) {
      persistenceTasks.push(
        organizationReference.set(
          {
            id: ORGANIZATION_ID,
            name: "Lurexa Self-Paced Learning",
            slug: "lurexa-self-paced",
            ownerId: "lurexa-system",
            plan: "platform",
            updatedAt: now,
          },
          { merge: true }
        ),
        membershipReference.set(
          {
            userId: input.actorId,
            orgId: ORGANIZATION_ID,
            role: "student",
            joinedAt: now,
            source: "adaptive-placement",
          },
          { merge: true }
        ),
        userMembershipReference.set(
          {
            userId: input.actorId,
            orgId: ORGANIZATION_ID,
            role: "student",
            joinedAt: now,
            source: "adaptive-placement",
          },
          { merge: true }
        ),
      );
    }

    if (input.goal && !input.preserveExistingGoals) {
      persistenceTasks.push(
        evidenceRepository.append({
          contractVersion: "1",
          id: goalEvidenceId,
          learnerId: input.actorId,
          organizationId: evidenceOrgId,
          source: {
            product: sourceProduct,
            courseId: recommendedCourseId,
            lessonId: recommendedLessonId,
            activityId: sourceProduct === "teach" ? "teach-entry-b1-v1" : "adaptive-placement-test",
          },
          type: "goal_update",
          observedAt: now,
          dataClassification: "sensitive",
          payload: {
            goal: input.goal,
            ...(input.dialect ? { nativeDialect: input.dialect } : {}),
            startingPath: sourceProduct === "teach" ? "teach-entry-placement" : "adaptive-placement",
          },
          provenance: {
            method: "learner_reported",
            actorId: input.actorId,
            confidence: 1,
          },
        })
      );
    }

    await Promise.all(persistenceTasks);

    // Refresh Learner Model Mind intelligence across canonical multi-skill domains
    try {
      await refreshLearnerIntelligence({
        learnerId: input.actorId,
        organizationId: evidenceOrgId,
        requestedDomains: PLACEMENT_INTELLIGENCE_DOMAINS,
      });
    } catch (mindError) {
      console.warn("Learner intelligence refresh after placement encountered a minor warning.", mindError);
    }

    return diagnostic;
  }

  /**
   * Core-owned zero-beginner placement bypass for Spanish-L1 learners (`es-DO`, `es-PR`, `es-MX`, `es-CO`).
   * Writes A1 provisional placement state, `uiLocale: "es"`, and Basic trial unlocks (`A1.M1`–`A1.M3`)
   * without ever downgrading or overwriting paid subscription entitlements.
   */
  static async bypassZeroBeginnerPlacement(
    input: ZeroBeginnerBypassInput
  ): Promise<ZeroBeginnerBypassResult> {
    const uid = input.uid.trim();
    if (!uid) {
      throw new Error("A valid learner uid is required for zero-beginner placement bypass.");
    }

    const targetOrgId = input.organizationId?.trim() || ORGANIZATION_ID;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetOrgId)) {
      throw new Error("Invalid organization identifier.");
    }
    const normalizedSourceLanguage = input.sourceLanguage?.trim() || "es-DO";
    const now = new Date().toISOString();
    const recommendedCourseId = A1_PRODUCTION_COURSE_ID;
    const recommendedLessonId = "a1-introduce-yourself";
    const defaultTrialModules = ["A1.M1", "A1.M2", "A1.M3"] as const;
    const defaultBasicLimits = {
      maxAiTurns: 40,
      maxVoiceMinutes: 15,
    };

    if (!input.skipCurriculumProvision) {
      try {
        await provisionA1ProductionCurriculum();
      } catch (provisionErr) {
        console.warn("Curriculum provisioning warning during zero-beginner bypass:", provisionErr);
      }
    }

    const db: PlacementBypassFirestoreLike =
      input.databaseOverride ?? (getServerFirestore() as unknown as PlacementBypassFirestoreLike);

    const userRef = db.collection("users").doc(uid);
    const entitlementRef = db.collection("billing_entitlements").doc(uid);
    const membershipRef = db.collection("organizations").doc(targetOrgId).collection("members").doc(uid);
    const userMembershipRef = db
      .collection("user-memberships")
      .doc(uid)
      .collection("organizations")
      .doc(targetOrgId);

    const [existingUserSnap, existingEntitlementSnap, existingMembershipSnap] = await Promise.all([
      userRef.get(),
      entitlementRef.get(),
      membershipRef.get(),
    ]);

    if (targetOrgId !== ORGANIZATION_ID && !existingMembershipSnap.exists) {
      throw new Error("Not authorized to enroll into the requested organization via placement bypass.");
    }

    const existingUser = existingUserSnap.exists ? existingUserSnap.data() ?? {} : {};
    const existingEntitlement = existingEntitlementSnap.exists ? existingEntitlementSnap.data() ?? {} : {};
    const existingTierRaw =
      typeof existingUser.subscriptionTier === "string" && existingUser.subscriptionTier.trim().length > 0
        ? existingUser.subscriptionTier.trim()
        : null;
    const existingPlanKeyRaw =
      typeof existingUser.planKey === "string" && existingUser.planKey.trim().length > 0
        ? existingUser.planKey.trim()
        : null;
    const existingTierLower = existingTierRaw?.toLowerCase() ?? "";
    const existingPlanKeyLower = existingPlanKeyRaw?.toLowerCase() ?? "";
    const nonPaidPlanKeys = new Set<string>(["basic", "free", "teach_starter"]);

    const entitlementStatus =
      typeof existingEntitlement.status === "string" ? existingEntitlement.status.toLowerCase() : "";
    const entitlementPlanKey =
      typeof existingEntitlement.planKey === "string" ? existingEntitlement.planKey.toLowerCase() : "";
    const hasActivePaidEntitlementDoc =
      (entitlementStatus === "active" || entitlementStatus === "trialing")
      && Boolean(entitlementPlanKey && !nonPaidPlanKeys.has(entitlementPlanKey));

    const isPaidTier = Boolean(
      (existingTierRaw && (SubscriptionService.hasTierAccess(existingTierRaw, "plus") || existingTierLower === "business"))
      || (existingPlanKeyRaw && !nonPaidPlanKeys.has(existingPlanKeyLower))
      || hasActivePaidEntitlementDoc
    );

    const resolvedSubscriptionTier = existingTierRaw ?? "basic";
    const existingUnlocked = Array.isArray(existingUser.unlockedModules)
      ? existingUser.unlockedModules.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
      : [];
    const mergedUnlockedModules = Array.from(new Set([...existingUnlocked, ...defaultTrialModules]));

    const rawExistingLimits =
      typeof existingUser.trialUsageLimits === "object"
      && existingUser.trialUsageLimits !== null
      && !Array.isArray(existingUser.trialUsageLimits)
        ? (existingUser.trialUsageLimits as { maxAiTurns?: unknown; maxVoiceMinutes?: unknown })
        : null;
    const preservedPaidLimits =
      rawExistingLimits
      && typeof rawExistingLimits.maxAiTurns === "number"
      && typeof rawExistingLimits.maxVoiceMinutes === "number"
        ? {
            maxAiTurns: rawExistingLimits.maxAiTurns,
            maxVoiceMinutes: rawExistingLimits.maxVoiceMinutes,
          }
        : undefined;

    const resolvedTrialUsageLimits = isPaidTier ? preservedPaidLimits : defaultBasicLimits;

    const userUpdatePayload: Record<string, unknown> = {
      ...(input.email ? { email: input.email } : {}),
      assessedLevel: "A1",
      placementMode: "zero_beginner_bypass",
      uiLocale: "es",
      uiLocaleOverride: false,
      preferredLocale: "es",
      nativeLanguage: normalizedSourceLanguage,
      subscriptionTier: resolvedSubscriptionTier,
      unlockedModules: mergedUnlockedModules,
      ...(resolvedTrialUsageLimits ? { trialUsageLimits: resolvedTrialUsageLimits } : {}),
      updatedAt: now,
    };

    const canonicalPlacementRecord = {
      completed: true,
      estimatedLevel: "A1" as CefrLevel,
      placementMode: "zero_beginner_bypass" as const,
      confidence: "low" as const,
      isProvisional: true,
      overallScorePercent: 0,
      recommendedCourseId,
      recommendedLessonId,
      recommendedStartingPoint: "A1 Module 1: First Greetings & Introductions",
      completedAt: now,
    };

    const canonicalOnboardingRecord = {
      path: "zero-beginner-bypass",
      completedAt: now,
      recommendation: "A1 Zero-Beginner Start (Spanish UI Chrome)",
      recommendedCourseId,
      confidence: "low" as const,
    };

    const canonicalProficiencyRecord = {
      cefr: "A1" as CefrLevel,
      confidence: "low" as const,
      isProvisional: true,
      overallScorePercent: 0,
      updatedAt: now,
    };

    const canonicalPreferencesRecord = {
      uiLocale: "es" as const,
      uiLocaleOverride: false,
    };

    const evidenceId = `placement-bypass-${uid}-${Date.now()}`;
    const evidencePayload = {
      contractVersion: "1" as const,
      id: evidenceId,
      learnerId: uid,
      organizationId: targetOrgId,
      source: {
        product: "learn" as const,
        courseId: recommendedCourseId,
        lessonId: recommendedLessonId,
        activityId: "zero-beginner-bypass",
      },
      type: "assessment_result" as const,
      observedAt: now,
      dataClassification: "sensitive" as const,
      payload: {
        estimatedLevel: "A1",
        placementMode: "zero_beginner_bypass",
        sourceLanguage: normalizedSourceLanguage,
        overallScorePercent: 0,
        confidence: "low",
        isProvisional: true,
        scope: "zero_beginner_a1_bypass",
      },
      provenance: {
        method: "learner_reported" as const,
        actorId: uid,
        confidence: 0.45,
      },
    };

    const persistenceTasks: Promise<unknown>[] = [
      userRef.set(userUpdatePayload, { merge: true }),
      db.collection("learner-profiles").doc(uid).set(
        {
          learnerId: uid,
          ...(input.email ? { email: input.email } : {}),
          ...(input.goal ? { goals: [input.goal], primaryGoal: input.goal } : {}),
          nativeLanguage: normalizedSourceLanguage,
          nativeDialect: normalizedSourceLanguage,
          uiLocale: "es",
          uiLocaleOverride: false,
          preferredLocale: "es",
          preferences: canonicalPreferencesRecord,
          placement: canonicalPlacementRecord,
          onboarding: canonicalOnboardingRecord,
          proficiency: canonicalProficiencyRecord,
          updatedAt: now,
        },
        { merge: true }
      ),
      db.collection("learners").doc(uid).set(
        {
          learnerId: uid,
          ...(input.email ? { email: input.email } : {}),
          uiLocale: "es",
          uiLocaleOverride: false,
          placement: canonicalPlacementRecord,
          onboarding: canonicalOnboardingRecord,
          proficiency: canonicalProficiencyRecord,
          updatedAt: now,
        },
        { merge: true }
      ),
      input.databaseOverride
        ? db.collection("learning-evidence").doc(evidenceId).set(evidencePayload, { merge: true })
        : new FirestoreLearningEvidenceRepository().append(evidencePayload),
    ];

    if (targetOrgId === ORGANIZATION_ID) {
      persistenceTasks.push(
        db.collection("organizations").doc(ORGANIZATION_ID).set(
          {
            id: ORGANIZATION_ID,
            name: "Lurexa Self-Paced Learning",
            slug: "lurexa-self-paced",
            ownerId: "lurexa-system",
            plan: "platform",
            updatedAt: now,
          },
          { merge: true }
        )
      );
    }

    if (!existingMembershipSnap.exists) {
      persistenceTasks.push(
        membershipRef.set(
          {
            userId: uid,
            orgId: targetOrgId,
            role: "student",
            joinedAt: now,
            source: "zero-beginner-bypass",
          },
          { merge: true }
        ),
        userMembershipRef.set(
          {
            userId: uid,
            orgId: targetOrgId,
            role: "student",
            joinedAt: now,
            source: "zero-beginner-bypass",
          },
          { merge: true }
        )
      );
    }

    await Promise.all(persistenceTasks);

    if (!input.skipIntelligenceRefresh) {
      try {
        await refreshLearnerIntelligence({
          learnerId: uid,
          organizationId: targetOrgId,
          requestedDomains: PLACEMENT_INTELLIGENCE_DOMAINS,
        });
      } catch (mindError) {
        console.warn("Learner intelligence refresh after zero-beginner bypass encountered a minor warning.", mindError);
      }
    }

    return {
      learnerId: uid,
      organizationId: targetOrgId,
      assessedLevel: "A1",
      placementMode: "zero_beginner_bypass",
      uiLocale: "es",
      uiLocaleOverride: false,
      sourceLanguage: normalizedSourceLanguage,
      subscriptionTier: resolvedSubscriptionTier,
      unlockedModules: mergedUnlockedModules,
      ...(resolvedTrialUsageLimits ? { trialUsageLimits: resolvedTrialUsageLimits } : {}),
      recommendedCourseId,
      recommendedLessonId,
      completedAt: now,
    };
  }
}

export interface PlacementBypassFirestoreSnapshot {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface PlacementBypassFirestoreDocRef {
  get(): Promise<PlacementBypassFirestoreSnapshot>;
  set(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<unknown>;
  collection(name: string): PlacementBypassFirestoreCollectionRef;
}

export interface PlacementBypassFirestoreCollectionRef {
  doc(id: string): PlacementBypassFirestoreDocRef;
}

export interface PlacementBypassFirestoreLike {
  collection(name: string): PlacementBypassFirestoreCollectionRef;
}

export interface ZeroBeginnerBypassInput {
  uid: string;
  email?: string | null;
  organizationId?: string | null;
  sourceLanguage?: string | null;
  goal?: string;
  databaseOverride?: PlacementBypassFirestoreLike;
  skipCurriculumProvision?: boolean;
  skipIntelligenceRefresh?: boolean;
}

export async function bypassZeroBeginnerPlacement(
  uid: string,
  organizationId?: string | null,
  sourceLanguage?: string | null,
  options?: Omit<ZeroBeginnerBypassInput, "uid" | "organizationId" | "sourceLanguage">
): Promise<ZeroBeginnerBypassResult> {
  return PlacementAssessmentService.bypassZeroBeginnerPlacement({
    uid,
    organizationId,
    sourceLanguage,
    ...options,
  });
}
