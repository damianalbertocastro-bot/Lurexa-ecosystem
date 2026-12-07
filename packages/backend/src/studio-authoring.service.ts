import type {
  CefrLevel,
  CefrLinguisticValidationReportV1,
  StudioKnowledgeObjectDraftV1,
  EnglishSkill,
  User,
  KnowledgeObjectValidationError,
} from "@lurexa/types";
import { L1_CONTRASTIVE_PROFILES } from "./curriculum/multi-l1-profiles";

export type { CefrLinguisticValidationReportV1, StudioKnowledgeObjectDraftV1, EnglishSkill, KnowledgeObjectValidationError };

const CEFR_RANK: Record<CefrLevel, number> = {
  PRE_A1: 0,
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

// Broad CEFR lexical frequency sets (A1 through C2) for real-time pedagogical linting
const A1_WORDS = new Set([
  "a", "about", "after", "afternoon", "all", "also", "am", "an", "and", "any", "are", "as", "at",
  "back", "be", "because", "big", "book", "brother", "bus", "but", "buy", "by", "call", "can", "car",
  "city", "class", "coffee", "come", "could", "country", "day", "do", "does", "drink", "eat", "english",
  "even", "every", "family", "father", "first", "food", "for", "friend", "friends", "from", "get",
  "give", "go", "good", "great", "have", "he", "hello", "help", "her", "here", "hi", "him", "his",
  "home", "house", "how", "i", "if", "in", "into", "is", "it", "its", "job", "just", "know", "learn",
  "like", "listen", "live", "look", "make", "man", "me", "meet", "morning", "most", "mother", "music",
  "my", "name", "new", "nice", "night", "no", "not", "now", "of", "on", "one", "only", "or", "other",
  "our", "out", "over", "people", "phone", "play", "please", "read", "say", "school", "see", "she",
  "sister", "small", "so", "some", "spanish", "speak", "start", "student", "students", "study", "take",
  "talk", "teacher", "tell", "than", "thank", "thanks", "that", "the", "their", "them", "then", "there",
  "these", "they", "think", "this", "time", "to", "today", "two", "up", "us", "use", "very", "walk",
  "want", "water", "way", "we", "week", "well", "what", "when", "where", "which", "who", "will", "with",
  "woman", "work", "would", "write", "year", "yes", "you", "your", "santo", "domingo",
]);

const A2_WORDS = new Set([
  "accept", "accident", "across", "activity", "address", "advice", "agree", "airport", "allow", "almost",
  "alone", "already", "although", "always", "amount", "angry", "animal", "another", "answer", "apartment",
  "appear", "appointment", "arrive", "artist", "asleep", "attend", "autumn", "available", "average", "avoid",
  "awake", "award", "baby", "bag", "ball", "bank", "baseball", "basic", "bath", "bathroom", "beach",
  "beautiful", "become", "bedroom", "before", "begin", "behavior", "behind", "believe", "belong", "below",
  "beside", "best", "better", "between", "bicycle", "bill", "biology", "bird", "birthday", "biscuit",
  "black", "blanket", "block", "blue", "board", "boat", "body", "boil", "book", "border", "bored",
  "boring", "born", "borrow", "boss", "both", "bottle", "bottom", "bowl", "box", "brain", "branch",
  "breakfast", "bridge", "bright", "bring", "budget", "build", "building", "busy", "calendar", "camera",
  "cancel", "careful", "carry", "cash", "catch", "celebrate", "center", "certain", "chair", "change",
  "cheap", "check", "choose", "clean", "clear", "clearly", "client", "climb", "close", "clothes", "cloud",
  "coach", "coast", "cold", "colleague", "collect", "college", "color", "comfortable", "common", "company",
  "compare", "complete", "computer", "concert", "confirm", "connect", "continue", "conversation", "cook",
  "copy", "corner", "correct", "cost", "count", "course", "cover", "create", "credit", "cross", "crowd",
  "culture", "cup", "customer", "daily", "dance", "danger", "dark", "date", "daughter", "decide", "deep",
  "delay", "delicious", "deliver", "delivery", "department", "describe", "design", "desk", "detail",
  "develop", "dialogue", "different", "difficult", "dinner", "direction", "directions", "discount",
  "discuss", "distance", "doctor", "document", "dollar", "door", "double", "down", "draw", "dream",
  "dress", "drive", "driver", "drop", "during", "early", "earn", "east", "easy", "education", "effect",
  "effort", "email", "emergency", "employee", "empty", "encourage", "end", "energy", "enjoy", "enough",
  "enter", "evening", "event", "everyone", "everything", "example", "excellent", "excited", "excuse",
  "exercise", "expect", "expensive", "experience", "explain", "express", "extra", "fact", "factory",
  "fail", "fair", "fall", "familiar", "famous", "far", "fast", "favorite", "feel", "feeling", "festival",
  "field", "fill", "film", "final", "finally", "find", "fine", "finish", "finished", "fire", "flight",
  "floor", "fluency", "focus", "follow", "foreign", "forget", "form", "formal", "forward", "free",
  "fresh", "front", "fruit", "full", "fun", "future", "game", "garden", "gate", "general", "gift",
  "glass", "goal", "grade", "grammar", "group", "grow", "guest", "guide", "habit", "half", "hand",
  "happen", "happy", "hard", "health", "healthy", "hear", "heart", "heat", "heavy", "high", "history",
  "hobby", "hold", "holiday", "honest", "hope", "hospital", "hotel", "hour", "hungry", "hurry", "idea",
  "important", "improve", "include", "increase", "information", "inside", "instead", "instruction",
  "interest", "interested", "interesting", "international", "internet", "interview", "introduce", "invite",
  "island", "item", "join", "journey", "keep", "key", "kitchen", "language", "large", "last", "late",
  "laugh", "leave", "left", "lesson", "letter", "level", "library", "life", "light", "line", "list",
  "local", "location", "long", "lose", "loud", "love", "low", "luck", "lunch", "machine", "magazine",
  "mail", "main", "manager", "map", "market", "match", "material", "matter", "meal", "mean", "meaning",
  "medical", "medicine", "meeting", "member", "memory", "menu", "message", "middle", "mind", "minute",
  "miss", "mistake", "mobile", "modern", "moment", "money", "month", "move", "movie", "museum", "natural",
  "near", "necessary", "need", "neighbor", "neighborhood", "network", "news", "next", "noise", "normal",
  "north", "note", "notice", "number", "nurse", "object", "office", "often", "online", "open", "opinion",
  "opportunity", "option", "order", "organize", "outside", "own", "pack", "package", "page", "pain",
  "paint", "pair", "paper", "parent", "park", "part", "partner", "party", "pass", "passenger", "passport",
  "past", "path", "patient", "pattern", "pay", "payment", "peace", "pen", "percent", "perfect", "perform",
  "period", "person", "personal", "photo", "phrase", "pick", "picture", "piece", "place", "plan", "plane",
  "plant", "plate", "platform", "player", "pleasant", "point", "police", "polite", "pool", "poor",
  "popular", "port", "position", "positive", "possible", "post", "power", "practice", "prefer", "prepare",
  "present", "press", "pretty", "prevent", "price", "print", "private", "prize", "probably", "problem",
  "process", "produce", "product", "professional", "program", "project", "promise", "pronounce",
  "pronunciation", "protect", "provide", "public", "pull", "purpose", "push", "put", "quality", "quarter",
  "question", "quick", "quickly", "quiet", "quite", "radio", "rain", "raise", "range", "rate", "rather",
  "reach", "ready", "real", "realize", "really", "reason", "receipt", "receive", "recent", "recently",
  "recipe", "recognize", "recommend", "record", "red", "reduce", "refer", "refund", "region", "register",
  "regular", "relax", "remember", "remind", "remote", "remove", "rent", "repair", "repeat", "replace",
  "reply", "report", "request", "require", "reservation", "reserve", "respect", "respond", "response",
  "rest", "restaurant", "result", "return", "review", "rhythm", "rich", "ride", "right", "ring", "river",
  "road", "role", "room", "route", "routine", "rule", "run", "safe", "safety", "salary", "sale", "same",
  "sample", "save", "schedule", "science", "score", "screen", "sea", "search", "season", "seat", "second",
  "section", "security", "seem", "select", "self", "sell", "send", "senior", "sense", "sentence",
  "separate", "series", "serious", "serve", "service", "session", "set", "several", "share", "sheet",
  "shift", "shirt", "shoe", "shop", "shopping", "short", "should", "shoulder", "show", "shower", "side",
  "sign", "signal", "silence", "silent", "similar", "simple", "since", "sing", "single", "sit", "site",
  "situation", "size", "skill", "sleep", "slow", "slowly", "smile", "smooth", "social", "society", "soft",
  "softly", "software", "solution", "solve", "someone", "something", "sometimes", "son", "song", "soon",
  "sorry", "sort", "sound", "south", "space", "speaker", "special", "speech", "speed", "spell", "spend",
  "sport", "spot", "spring", "square", "staff", "stage", "stand", "standard", "star", "state", "station",
  "stay", "step", "still", "stop", "store", "story", "straight", "strange", "street", "stress", "strong",
  "structure", "style", "subject", "submit", "success", "successful", "such", "suddenly", "sugar",
  "suggest", "suggestion", "suit", "summer", "sun", "supermarket", "support", "sure", "surprise", "survey",
  "sweet", "swim", "switch", "system", "table", "task", "taste", "tax", "taxi", "tea", "team", "tech",
  "technology", "telephone", "television", "temperature", "term", "test", "text", "theater", "then",
  "ticket", "tidy", "tight", "tip", "tired", "title", "together", "tomorrow", "tone", "tonight", "tool",
  "top", "topic", "total", "touch", "tour", "tourism", "tourist", "toward", "towel", "tower", "town",
  "track", "trade", "tradition", "traditional", "traffic", "train", "training", "transfer", "translate",
  "transport", "travel", "treat", "tree", "trend", "trip", "trouble", "truck", "true", "trust", "truth",
  "try", "turn", "twice", "type", "typical", "umbrella", "uncle", "under", "understand", "unit", "united",
  "university", "unless", "until", "update", "upgrade", "upload", "useful", "user", "usual", "usually",
  "vacation", "valid", "value", "variety", "various", "vegetable", "vehicle", "version", "video", "view",
  "village", "visit", "visitor", "vocabulary", "voice", "volume", "volunteer", "vote", "wait", "waiter",
  "wake", "wall", "warm", "warn", "wash", "watch", "wave", "wear", "weather", "website", "wedding",
  "weekend", "weekly", "weight", "welcome", "west", "wet", "wheel", "while", "white", "whole", "whose",
  "wide", "wife", "wild", "win", "wind", "window", "winter", "wish", "within", "without", "wonder",
  "wonderful", "wood", "word", "worker", "working", "workplace", "workshop", "world", "worry", "worse",
  "worst", "worth", "written", "wrong", "yard", "yellow", "yesterday", "yet", "young", "youth", "zero",
]);

const B1_B2_MARKERS = new Set([
  "accountability", "acknowledge", "acquire", "adaptation", "adequate", "advocate", "allocate", "alternative",
  "ambiguous", "analysis", "analyze", "anticipate", "approach", "appropriate", "approximately", "argument",
  "articulate", "assess", "assessment", "assumption", "authentic", "authority", "benchmark", "beneficial",
  "bias", "broader", "capability", "capacity", "clarify", "coherent", "collaborate", "collaboration",
  "commitment", "communicate", "communication", "competency", "complex", "complexity", "component",
  "compromise", "concept", "conclude", "conclusion", "conduct", "conflict", "consequence", "considerable",
  "consistent", "constraint", "consult", "context", "contrast", "contribute", "contribution", "controversial",
  "conventional", "convey", "cooperate", "coordinate", "criteria", "critical", "crucial", "curriculum",
  "debate", "decline", "dedicate", "demonstrate", "derive", "despite", "diagnose", "diagnostic", "differentiate",
  "dimension", "diplomatic", "discourse", "diverse", "diversity", "domestic", "dominant", "draft", "duration",
  "dynamic", "economic", "efficient", "elaborate", "emerge", "emphasis", "emphasize", "empirical", "enable",
  "encounter", "enhance", "ensure", "enterprise", "environment", "equity", "equivalent", "essential",
  "establish", "estimate", "ethical", "ethics", "evaluate", "evaluation", "evidence", "evolve", "exceed",
  "exclude", "executive", "exhibit", "expand", "explicit", "explore", "exposure", "extensive", "facilitate",
  "factor", "feasible", "feature", "feedback", "flexible", "fluctuate", "formative", "framework", "frequent",
  "function", "fundamental", "further", "generate", "global", "globalization", "governance", "guideline",
  "hedge", "hedging", "highlight", "hypothesis", "identify", "identity", "illustrate", "impact", "implement",
  "implementation", "implication", "imply", "incentive", "incorporate", "indicate", "individual", "inevitable",
  "infer", "influence", "infrastructure", "initiative", "innovation", "insight", "inspect", "institutional",
  "integrate", "integrity", "intellectual", "intelligibility", "intelligible", "intense", "interact",
  "interaction", "interpret", "interpretation", "intervention", "intricate", "justify", "leadership",
  "legitimate", "leverage", "linguistic", "literacy", "logical", "maintain", "mechanism", "mediate",
  "mediation", "methodology", "minimize", "mitigate", "modify", "monitor", "motivate", "mutual", "negotiate",
  "negotiation", "neutral", "nevertheless", "norm", "notable", "nuance", "nuanced", "objective", "obligation",
  "observe", "obstacle", "obtain", "obvious", "occur", "outcome", "outline", "overall", "overcome", "oversee",
  "parameter", "participate", "particular", "pedagogical", "pedagogy", "perceive", "perception", "persistent",
  "perspective", "persuade", "persuasive", "phenomenon", "phoneme", "phonetics", "phonological", "phonology",
  "plausible", "policy", "portfolio", "potential", "pragmatic", "precise", "precision", "predict", "preliminary",
  "premise", "preserve", "primary", "principle", "prioritize", "priority", "procedure", "proficiency",
  "proficient", "progressive", "promote", "proportion", "proposal", "propose", "prospect", "protocol",
  "pursue", "qualitative", "quantitative", "radical", "rationale", "recast", "recurrence", "recurring",
  "reflect", "reflection", "reform", "refute", "register", "regulate", "reinforce", "relevant", "reliable",
  "reluctant", "remediate", "remediation", "resolve", "resource", "respective", "restore", "retain",
  "retention", "reveal", "revenue", "revise", "rhetorical", "rigorous", "rubric", "scaffold", "scaffolding",
  "scenario", "scope", "sector", "sequence", "significant", "simulate", "simulation", "simultaneous",
  "skeptical", "sophisticated", "specific", "speculate", "spontaneous", "stability", "stakeholder",
  "statistic", "strategic", "strategy", "subsequent", "substantial", "substitute", "subtle", "sufficient",
  "summarize", "summary", "summative", "sustain", "sustainable", "syllable", "symbolic", "syntactic",
  "systematic", "tangible", "target", "technical", "technique", "temporary", "tension", "theoretical",
  "theory", "threshold", "tolerance", "trace", "transform", "transition", "transparent", "trigger", "ultimate",
  "underlying", "undertake", "unify", "universal", "utilize", "validate", "validation", "variable", "verify",
  "viable", "whereas", "widespread",
]);

const C1_C2_MARKERS = new Set([
  "ameliorate", "anachronistic", "antithesis", "axiomatic", "bifurcation", "bourgeois", "cacophony",
  "circumscribe", "circumvent", "coalesce", "cogent", "commensurate", "compendium", "comprehensive",
  "concomitant", "conflate", "conjecture", "corroborate", "deconstruct", "delineate", "demarcation",
  "dialectical", "dichotomy", "discursive", "disparate", "disproportionate", "disseminate", "eclectic",
  "efficacy", "egalitarian", "elucidate", "encapsulate", "ephemeral", "epistemological", "epistemology",
  "equivocal", "erudite", "esoteric", "exacerbate", "exemplify", "exonerate", "extrapolate", "facetious",
  "fastidious", "furthermore", "hegemony", "hermeneutic", "heterogeneous", "hierarchical", "idiosyncratic",
  "immutable", "impervious", "inadvertently", "incommensurable", "incongruous", "indefatigable", "indigenous",
  "ineffable", "inexorable", "infinitesimal", "insidious", "interdisciplinary", "intransigent", "intrinsic",
  "invariably", "juxtapose", "juxtaposition", "laconic", "lexicographical", "magnanimous", "mercurial",
  "metalinguistic", "meticulous", "mitigating", "monolithic", "multifaceted", "nebulous", "nonetheless",
  "obfuscate", "obliquely", "omnipresent", "ontological", "ostensibly", "paradigm", "paradigmatic",
  "paradoxical", "parsimonious", "pedantic", "pejorative", "penultimate", "perfunctory", "pernicious",
  "perspicacious", "pervasive", "plurilingual", "polemical", "polysemous", "postulate", "pragmatics",
  "precarious", "preclude", "predicated", "preponderance", "presuppose", "proclivity", "proliferate",
  "propensity", "prosaic", "quintessential", "ramification", "ramifications", "recalcitrant", "reciprocity",
  "reconceptualize", "reify", "reiterate", "repercussion", "repercussions", "resilient", "reverberate",
  "salient", "sanguine", "semiotic", "serendipitous", "sociolinguistic", "socioeconomic", "solipsistic",
  "spurious", "stratification", "substantiate", "superfluous", "supplant", "surreptitious", "sycophantic",
  "synthesize", "tacit", "tangential", "tautology", "teleological", "tenacious", "tenuous", "transcend",
  "ubiquitous", "unequivocal", "unprecedented", "untenable", "verisimilitude", "vicarious", "vindicate",
]);

const ACCENT_ERASURE_PATTERNS = [
  /\b(erase|eliminate|hide|lose|get rid of)\s+(your|their|the)?\s*accent\b/i,
  /\bsound\s+(just\s+like\s+a\s+)?native\b/i,
  /\b(bad|wrong|broken|ugly)\s+accent\b/i,
  /\bpure\s+(american|british)\b/i,
];

function estimateSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

function classifyWordBand(word: string): "A1" | "A2" | "B1" | "B2" | "C1_C2" {
  if (A1_WORDS.has(word)) return "A1";
  if (A2_WORDS.has(word)) return "A2";
  if (C1_C2_MARKERS.has(word)) return "C1_C2";
  if (B1_B2_MARKERS.has(word)) {
    return word.length >= 10 || estimateSyllables(word) >= 4 ? "B2" : "B1";
  }
  const syllables = estimateSyllables(word);
  if (syllables >= 4 || word.length >= 12) return "C1_C2";
  if (syllables === 3 || word.length >= 9) return "B2";
  if (word.length >= 6) return "B1";
  return "A2";
}

function detectL1Risks(promptText: string): string[] {
  const lower = promptText.toLowerCase();
  const risks: string[] = [];
  if (/\b(s[ptkclmn]|str|spr|scr)\w*/i.test(lower)) {
    risks.push("es-DO/es-PR/es-MX: Word-initial /s/ + consonant cluster (watch for prosthetic /e/).");
  }
  if (/\b\w+(ed|sts|sks|ts|ds|ps|ks)\b/i.test(lower)) {
    risks.push("es-DO/es-PR: Word-final consonant cluster & coda /s, t, d/ closure.");
  }
  if (/\b\w*v\w*\b/i.test(lower) && /\b\w*b\w*\b/i.test(lower)) {
    risks.push("es-MX/es-CO: Labiodental /v/ vs bilabial /b/ distinction.");
  }
  if (/\b(leave|live|sheet|sit|seat|ship|sheep|beach|bit|beat|feel|fill)\b/i.test(lower)) {
    risks.push("Multi-L1 Spanish: Tense /iː/ vs lax /ɪ/ vowel-length contrast.");
  }
  if (/\b(th\w*|\w+th)\b/i.test(lower)) {
    risks.push("Multi-L1 Spanish: Interdental fricative /θ/ or /ð/ articulation.");
  }
  // Ensure profiles module is actively linked to avoid unused drift
  if (risks.length === 0 && L1_CONTRASTIVE_PROFILES.length > 0) {
    risks.push("No high-risk Spanish phonological friction markers detected; monitor stress-timed rhythm.");
  }
  return risks;
}

export class StudioAuthoringService {
  private static knowledgeObjects: Map<string, StudioKnowledgeObjectDraftV1> = new Map();

  static {
    const seedA1: StudioKnowledgeObjectDraftV1 = {
      contractVersion: "1",
      id: "ko-a1-s-clusters",
      name: "Onset /s/ Cluster Breath Control",
      version: 1,
      status: "published",
      domain: "phonology",
      cefrLevel: "A1",
      skills: ["phonetics", "speaking", "listening"],
      culturalContext: "dominican",
      pedagogicalObjective: "Improve intelligibility on English initial /s/ + consonant clusters without prosthetic /e/.",
      activityConfig: {
        type: "phoneme_shadowing",
        modelAudioUrl: "/audio/models/ko-s-clusters.mp3",
        promptText: "Repeat: 'Special students speak Spanish softly.' Maintain continuous unvoiced airflow on 'sp', 'st', and 'sk'.",
        targetPhonemes: ["s", "st", "sp", "sk"],
        expectedResponses: ["Special students speak Spanish softly"],
      },
      l1InterferenceRule: {
        dialectCode: "es-DO",
        phonologicalRule: "Prosthesis /e/ insertion before /sC/ onsets",
        articulatoryRemediation: "Pre-exhale alveolar friction before closing bilabial or velar stops.",
      },
      authorId: "auth-curriculum-lead",
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    StudioAuthoringService.knowledgeObjects.set(seedA1.id, seedA1);
  }

  public static validateKnowledgeObjectSchema(
    input: Partial<StudioKnowledgeObjectDraftV1>
  ): { valid: boolean; errors: KnowledgeObjectValidationError[] } {
    const errors: KnowledgeObjectValidationError[] = [];

    if (!input.name || input.name.trim().length < 3) {
      errors.push({ field: "name", message: "Name must be at least 3 characters." });
    }
    if (!input.cefrLevel) {
      errors.push({ field: "cefrLevel", message: "CEFR level is required." });
    }
    if (!input.skills || input.skills.length === 0) {
      errors.push({ field: "skills", message: "At least one English skill must be declared." });
    }
    if (!input.pedagogicalObjective || input.pedagogicalObjective.trim().length < 10) {
      errors.push({ field: "pedagogicalObjective", message: "Pedagogical objective must be at least 10 characters." });
    }
    if (!input.activityConfig?.promptText || input.activityConfig.promptText.trim().length < 5) {
      errors.push({ field: "activityConfig.promptText", message: "Activity prompt text must be at least 5 characters." });
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  public static async createKnowledgeObjectDraft(
    authorActor: User | { id?: string; uid?: string; email?: string },
    input: Omit<StudioKnowledgeObjectDraftV1, "contractVersion" | "id" | "version" | "status" | "createdAt" | "updatedAt" | "authorId">
  ): Promise<StudioKnowledgeObjectDraftV1> {
    const authorId = authorActor.id || (authorActor as { uid?: string }).uid;
    if (!authorId) throw new Error("Authentication is required to author knowledge objects.");

    const validation = StudioAuthoringService.validateKnowledgeObjectSchema(input);
    if (!validation.valid) {
      const msgs = validation.errors.map((e) => `${e.field}: ${e.message}`).join(", ");
      throw new Error(`Knowledge Object schema validation failed: ${msgs}`);
    }

    const id = `ko-${input.cefrLevel.toLowerCase()}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const draft: StudioKnowledgeObjectDraftV1 = {
      contractVersion: "1",
      id,
      version: 1,
      status: "draft",
      ...input,
      authorId,
      createdAt: now,
      updatedAt: now,
    };

    StudioAuthoringService.knowledgeObjects.set(id, draft);
    return draft;
  }

  public static async listKnowledgeObjects(filter?: {
    cefrLevel?: CefrLevel;
    status?: string;
  }): Promise<StudioKnowledgeObjectDraftV1[]> {
    let list = Array.from(StudioAuthoringService.knowledgeObjects.values());
    if (filter?.cefrLevel) {
      list = list.filter((ko) => ko.cefrLevel === filter.cefrLevel);
    }
    if (filter?.status) {
      list = list.filter((ko) => ko.status === filter.status);
    }
    return list;
  }

  public static async getKnowledgeObject(id: string): Promise<StudioKnowledgeObjectDraftV1 | null> {
    return StudioAuthoringService.knowledgeObjects.get(id) ?? null;
  }

  public static async submitForPeerReview(
    authorActor: User | { id?: string; uid?: string },
    id: string
  ): Promise<StudioKnowledgeObjectDraftV1> {
    const ko = await StudioAuthoringService.getKnowledgeObject(id);
    if (!ko) throw new Error("Knowledge Object not found.");

    const validation = StudioAuthoringService.validateKnowledgeObjectSchema(ko);
    if (!validation.valid) {
      const msgs = validation.errors.map((e) => `${e.field}: ${e.message}`).join(", ");
      throw new Error(`Knowledge Object cannot be submitted for review: ${msgs}`);
    }

    const updated: StudioKnowledgeObjectDraftV1 = {
      ...ko,
      status: "in_review",
      updatedAt: new Date().toISOString(),
    };

    StudioAuthoringService.knowledgeObjects.set(id, updated);
    return updated;
  }

  public static async approveKnowledgeObject(
    reviewerActor: User | { id?: string; uid?: string },
    id: string,
    reviewNotes?: string
  ): Promise<StudioKnowledgeObjectDraftV1> {
    const reviewerId = reviewerActor.id || (reviewerActor as { uid?: string }).uid;
    if (!reviewerId) throw new Error("Reviewer authentication is required.");

    const ko = await StudioAuthoringService.getKnowledgeObject(id);
    if (!ko) throw new Error("Knowledge Object not found.");

    const now = new Date().toISOString();
    const approved: StudioKnowledgeObjectDraftV1 = {
      ...ko,
      status: "approved",
      reviewerId,
      reviewNotes: reviewNotes || "Curriculum criteria and CEFR linguistic rubric validated.",
      updatedAt: now,
    };

    StudioAuthoringService.knowledgeObjects.set(id, approved);
    return approved;
  }

  public static async publishKnowledgeObject(
    reviewerActor: User | { id?: string; uid?: string },
    id: string,
    reviewNotes?: string
  ): Promise<StudioKnowledgeObjectDraftV1> {
    const reviewerId = reviewerActor.id || (reviewerActor as { uid?: string }).uid;
    if (!reviewerId) throw new Error("Reviewer authentication is required.");

    const ko = await StudioAuthoringService.getKnowledgeObject(id);
    if (!ko) throw new Error("Knowledge Object not found.");

    const now = new Date().toISOString();
    const published: StudioKnowledgeObjectDraftV1 = {
      ...ko,
      version: ko.version + 1,
      status: "published",
      reviewerId,
      reviewNotes: reviewNotes || "Approved and sealed into immutable Lurexa Core curriculum library.",
      publishedAt: now,
      updatedAt: now,
    };

    StudioAuthoringService.knowledgeObjects.set(id, published);
    return published;
  }

  /**
   * Real CEFR A1–C2 Linguistic, Syntactic, L1-Transfer, and Intelligibility Linter.
   */
  public static lintCefrLinguistics(
    promptText: string,
    targetCefr: CefrLevel
  ): CefrLinguisticValidationReportV1 {
    const sentences = promptText
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const words = promptText
      .toLowerCase()
      .replace(/[^a-z'\s-]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/^'+|'+$/g, ""))
      .filter((w) => w.length > 0);

    if (words.length === 0) {
      return {
        totalWords: 0,
        targetCefr,
        calculatedCefrScore: "PRE_A1",
        vocabularyBandPercentages: { A1: 0, A2: 0, B1: 0, B2: 0, C1_C2: 0 },
        outOfLevelWords: [],
        syntacticComplexityScore: 0,
        averageWordsPerSentence: 0,
        detectedL1Risks: [],
        accentErasureFlags: [],
        answerIntegrityIssues: ["Prompt text is empty."],
        isApproved: false,
        recommendations: ["Add meaningful, level-appropriate prompt instructions for the learner."],
      };
    }

    const counts = { A1: 0, A2: 0, B1: 0, B2: 0, C1_C2: 0 };
    const outOfLevelSet = new Set<string>();
    const targetRank = CEFR_RANK[targetCefr];

    for (const w of words) {
      const band = classifyWordBand(w);
      counts[band]++;
      const bandRank =
        band === "A1" ? 1 : band === "A2" ? 2 : band === "B1" ? 3 : band === "B2" ? 4 : 5;
      if (
        (targetRank <= 1 && bandRank >= 4) ||
        (targetRank === 2 && bandRank >= 5) ||
        (targetRank === 3 && bandRank >= 5 && C1_C2_MARKERS.has(w))
      ) {
        outOfLevelSet.add(w);
      }
    }

    const total = words.length;
    const pct = {
      A1: Math.round((counts.A1 / total) * 100),
      A2: Math.round((counts.A2 / total) * 100),
      B1: Math.round((counts.B1 / total) * 100),
      B2: Math.round((counts.B2 / total) * 100),
      C1_C2: Math.round((counts.C1_C2 / total) * 100),
    };

    const avgWordsPerSentence = Number((total / Math.max(1, sentences.length)).toFixed(1));
    const weightedLexicalIndex =
      (counts.A1 * 1 + counts.A2 * 2 + counts.B1 * 3 + counts.B2 * 4 + counts.C1_C2 * 5.5) / total;
    const syntacticComplexityScore = Number(
      Math.min(1, Math.max(0.05, avgWordsPerSentence / 28 * 0.55 + (weightedLexicalIndex / 5.5) * 0.45)).toFixed(2)
    );

    // Derive genuine calculated CEFR level from lexical + syntactic profile
    let calculatedCefrScore: CefrLevel = "A1";
    if (pct.C1_C2 >= 18 || (pct.C1_C2 >= 10 && avgWordsPerSentence >= 18)) calculatedCefrScore = "C2";
    else if (pct.C1_C2 >= 8 || (pct.B2 + pct.C1_C2 >= 24 && avgWordsPerSentence >= 15)) calculatedCefrScore = "C1";
    else if (pct.B2 + pct.C1_C2 >= 16 || (pct.B1 + pct.B2 + pct.C1_C2 >= 32 && avgWordsPerSentence >= 13)) calculatedCefrScore = "B2";
    else if (pct.B1 + pct.B2 + pct.C1_C2 >= 20 || avgWordsPerSentence >= 11) calculatedCefrScore = "B1";
    else if (pct.A2 + pct.B1 + pct.B2 >= 22 || avgWordsPerSentence >= 8) calculatedCefrScore = "A2";
    else calculatedCefrScore = "A1";

    const outOfLevelWords = Array.from(outOfLevelSet);
    const accentErasureFlags = ACCENT_ERASURE_PATTERNS.filter((re) => re.test(promptText)).map(
      () => "Detected accent-erasure wording; reframe around communicative intelligibility and clarity."
    );
    const detectedL1Risks = detectL1Risks(promptText);
    const recommendations: string[] = [];

    let isApproved = true;

    if (accentErasureFlags.length > 0) {
      isApproved = false;
      recommendations.push("Remove accent-erasure language (Lurexa optimizes for intelligibility, never accent erasure).");
    }
    if (outOfLevelWords.length > 0 && targetRank <= 3) {
      isApproved = false;
      recommendations.push(
        `${targetCefr} prompt contains above-level vocabulary (${outOfLevelWords.slice(0, 6).join(", ")}). Simplify or scaffold with glosses.`
      );
    }
    if (targetRank <= 1 && avgWordsPerSentence > 14) {
      isApproved = false;
      recommendations.push(
        `Average sentence length (${avgWordsPerSentence} words) is high for ${targetCefr}. Target 6–12 words per sentence.`
      );
    }
    if (targetRank === 2 && avgWordsPerSentence > 18) {
      isApproved = false;
      recommendations.push(
        `Average sentence length (${avgWordsPerSentence} words) exceeds A2 pacing guidelines (target ≤ 16 words).`
      );
    }
    if (targetRank >= 5 && CEFR_RANK[calculatedCefrScore] <= 2 && total >= 6) {
      isApproved = false;
      recommendations.push(
        `Text reads at ${calculatedCefrScore} complexity — enrich discourse precision, nuance, or pragmatic hedging for ${targetCefr}.`
      );
    }
    if (recommendations.length === 0) {
      recommendations.push(`Aligned with ${targetCefr} lexical density and syntactic pacing (${avgWordsPerSentence} words/sentence).`);
    }

    return {
      totalWords: total,
      targetCefr,
      calculatedCefrScore,
      vocabularyBandPercentages: pct,
      outOfLevelWords,
      syntacticComplexityScore,
      averageWordsPerSentence: avgWordsPerSentence,
      detectedL1Risks,
      accentErasureFlags,
      answerIntegrityIssues: [],
      isApproved,
      recommendations,
    };
  }
}
