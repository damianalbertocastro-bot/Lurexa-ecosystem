/**
 * Lurexa Cascaded Coach AI Runtime Service
 *
 * Orchestrates dual-stage conversational AI:
 * 1. Fast Turn: Guardrail validation -> OpenRouter-primary Mind AIGateway (injected by server boundary) -> natural coaching reply.
 * 2. Deep Turn: Honest transcript-grounded phonological & Dominican Spanish (es-DO) intelligibility analysis (never accent erasure, never fabricated acoustics).
 */

import {
  CascadedDialogueTurn,
  TurnSpeechMetrics,
  TurnDiagnosticReport,
  PhonemicAlignmentSegment,
  DominicanTransferCategory,
  SpeechSynthesisVoiceId,
} from "@lurexa/types";
import { AIGuardrailsServerService } from "./mind/ai-guardrails.server";

export interface FastTurnRequest {
  sessionId: string;
  learnerId: string;
  spokenAudioBase64?: string;
  transcriptText: string;
  activeScenarioPrompt: string;
  scenarioRole?: string;
  turnIndex: number;
  cefrLevel?: string;
  learnerGoal?: string;
  l1Profile?: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  educatorMode?: boolean;
  twistPrompt?: string;
  transferFocus?: string[];
  recentTurns?: Array<{ sender: "learner" | "coach"; text: string }>;
  /** Server-injected Core-authorized AI executor (e.g., Mind AIGateway). */
  aiExecutor?: (input: { systemInstruction: string; prompt: string }) => Promise<string | null>;
}

export interface FastTurnResponse {
  turnId: string;
  replyText: string;
  audioUrl?: string;
  latencyMs: number;
  source?: "ai_gateway" | "context_fallback";
}

const L1_PROFILE_LABELS: Record<string, string> = {
  "es-DO": "Dominican Spanish (es-DO)",
  "es-PR": "Puerto Rican Spanish (es-PR)",
  "es-MX": "Mexican Spanish (es-MX)",
  "es-CO": "Colombian Spanish (es-CO)",
};

function buildCoachSystemInstruction(request: FastTurnRequest): string {
  const cefr = request.cefrLevel || "A2";
  const l1Label = L1_PROFILE_LABELS[request.l1Profile ?? "es-DO"] ?? "Spanish";
  const goal = request.learnerGoal ? request.learnerGoal.replace(/_/g, " ") : "natural spoken fluency";
  const focus = request.transferFocus?.length
    ? `Active phonological/intelligibility focus: ${request.transferFocus.join(", ")}.`
    : "Prioritize clear syllable-final consonants and natural stress-timed phrasing.";

  if (request.educatorMode) {
    return [
      `You are Lurexa Coach in Educator Professional Mode, supporting an English educator (L1 background: ${l1Label}) strengthening instructional English, classroom modeling clarity, and CEFR ${cefr} professional discourse.`,
      `Role: ${request.scenarioRole || "Instructional Language Coach & Peer Colleague"}.`,
      `Scenario: ${request.activeScenarioPrompt}. Goal: ${goal}.`,
      focus,
      "Prioritize classroom intelligibility, concise staging, supportive recasting, and professional poise. NEVER optimize for accent erasure.",
      "Respond in 1-2 natural conversational sentences and invite the educator's next spoken move.",
    ].join("\n");
  }

  return [
    `You are Lurexa Coach, an encouraging English speaking and pronunciation coach specializing in ${l1Label} to English linguistic transfer.`,
    `In-character partner role: ${request.scenarioRole || "Supportive Conversation Partner"}.`,
    `Learner CEFR level: ${cefr}. Primary goal: ${goal}.`,
    `Active speaking scenario: ${request.activeScenarioPrompt}.`,
    focus,
    ...(request.twistPrompt ? [`MID-CONVERSATION TWIST TO INTRODUCE NATURALLY NOW: ${request.twistPrompt}`] : []),
    "Prioritize intelligibility, naturalness, fluency, and spoken confidence. NEVER optimize for accent erasure.",
    "Respond in 1-2 natural conversational sentences that stay in character, acknowledge what the learner actually said, gently model a natural recast if helpful, and ask one focused follow-up question.",
  ].join("\n");
}

function buildContextAwareCoachFallback(request: FastTurnRequest, sanitizedText: string): string {
  const words = sanitizedText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const scenario = request.activeScenarioPrompt || "this speaking scenario";

  if (/\bi have \d+ years\b/i.test(sanitizedText)) {
    const match = sanitizedText.match(/\bi have (\d+) years\b/i);
    return `Got it — in English we say "I am ${match?.[1] ?? ""} years old." Keep going with ${scenario}: what else would you like to add?`;
  }
  if (/\be(st|sp|sk|sc)\w+/i.test(sanitizedText)) {
    return `Clear idea! Try starting the "s-" word smoothly with /s/ directly — no extra "e" before it — and tell me one more detail for ${scenario}.`;
  }
  if (wordCount <= 4) {
    return `Good start for ${scenario}. Try expanding that into one complete sentence with a specific detail or example.`;
  }
  return `Nice clarity and pacing on ${scenario}. Can you add one follow-up detail or ask a natural question to keep the conversation moving?`;
}

export class CoachCascadedRuntimeService {
  /**
   * Executes the Fast Turn conversational loop with guardrail validation
   * and server-injected OpenRouter-primary Mind AIGateway execution.
   */
  public static async executeFastTurn(request: FastTurnRequest): Promise<FastTurnResponse> {
    const startTime = Date.now();
    const turnId = `turn_${request.sessionId}_${request.turnIndex + 1}`;

    // 1. Validate incoming prompt input with guardrails
    const guardrailCheck = AIGuardrailsServerService.validateInput(request.transcriptText);
    if (!guardrailCheck.allowed) {
      return {
        turnId,
        replyText: "Let's keep our speaking practice focused on your English conversation goal. What would you like to say next?",
        latencyMs: Date.now() - startTime,
        source: "context_fallback",
      };
    }

    const sanitizedText = guardrailCheck.sanitizedInput || request.transcriptText;
    let rawReply: string | null = null;
    let source: FastTurnResponse["source"] = "context_fallback";

    // 2. Call server-injected Core-authorized Mind AIGateway when available
    if (request.aiExecutor) {
      try {
        const recentHistory = (request.recentTurns ?? [])
          .slice(-6)
          .map((turn) => `${turn.sender === "learner" ? "Learner" : "Coach"}: ${turn.text}`)
          .join("\n");
        const prompt = [
          recentHistory ? `Recent conversation:\n${recentHistory}` : "",
          `Learner turn #${request.turnIndex + 1}: ${sanitizedText}`,
        ]
          .filter(Boolean)
          .join("\n\n");

        const candidate = await request.aiExecutor({
          systemInstruction: buildCoachSystemInstruction(request),
          prompt,
        });
        if (typeof candidate === "string" && candidate.trim().length > 0) {
          rawReply = candidate.trim();
          source = "ai_gateway";
        }
      } catch {
        rawReply = null;
      }
    }

    // 3. Honest context-aware fallback (never verbatim echo)
    const finalReply = rawReply ?? buildContextAwareCoachFallback(request, sanitizedText);

    // 4. Validate outgoing response
    const outputCheck = AIGuardrailsServerService.validateOutput(finalReply);

    return {
      turnId,
      replyText: outputCheck.sanitizedOutput,
      latencyMs: Date.now() - startTime,
      source,
    };
  }

  /**
   * Executes Deep Turn phonological & Dominican Spanish (es-DO) intelligibility analysis.
   * Grounded strictly in the observed transcript and optional real audio duration — never fabricates
   * acoustic timings or fixed WPM/fluency constants when audio telemetry is absent.
   */
  public static analyzeDeepTurnDiagnostics(
    turnId: string,
    spokenText: string,
    options?: { durationMs?: number; speechOnsetLatencyMs?: number }
  ): TurnDiagnosticReport {
    const alignmentSegments: PhonemicAlignmentSegment[] = [];
    const transferFlags: DominicanTransferCategory[] = [];
    const remediationSuggestions: string[] = [];

    const cleaned = spokenText.trim();
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    const lower = cleaned.toLowerCase();

    // Pattern 1: /s/-cluster epenthesis (e.g., "estudent", "eschool", "espeak", "especial", "estart")
    const sClusterMatch = lower.match(/\b(e(?:st|sp|sk|sc)[a-z]+)\b/);
    if (sClusterMatch?.[1]) {
      const observedWord = sClusterMatch[1];
      const targetWord = observedWord.slice(1);
      transferFlags.push("s_cluster_epenthesis");
      alignmentSegments.push({
        word: targetWord,
        expectedIpa: `/${targetWord}/`,
        observedIpa: `/${observedWord}/`,
        isStressed: true,
        isTransferPoint: true,
        transferCategory: "s_cluster_epenthesis",
        score: 0.72,
        startTimeMs: 0,
        endTimeMs: 0,
      });
      remediationSuggestions.push(
        `Start "${targetWord}" directly on the /s/ airflow ("sss-${targetWord.slice(1)}") without an added "e-" vowel before it.`
      );
    }

    // Pattern 2: Coda /s/ or final consonant omission (e.g., plural/3rd-person singular drop: "two book", "she work", "tha")
    const codaDropMatch =
      lower.match(/\b(?:two|three|four|five|many|several|these|those)\s+(book|student|friend|day|year|hour|minute|word|thing|class|problem)\b/) ||
      lower.match(/\b(?:he|she|it)\s+(work|live|like|want|need|speak|play|study|go)\b/) ||
      lower.match(/\b(tha|focu|bes|las)\b/);
    if (codaDropMatch) {
      const targetWord = codaDropMatch[1] ?? codaDropMatch[0];
      transferFlags.push("coda_weakening");
      alignmentSegments.push({
        word: targetWord,
        expectedIpa: `/${targetWord}s/`,
        observedIpa: `/${targetWord}/`,
        isStressed: true,
        isTransferPoint: true,
        transferCategory: "coda_weakening",
        score: 0.7,
        startTimeMs: 0,
        endTimeMs: 0,
      });
      remediationSuggestions.push(
        `Hold the final consonant clearly on "${targetWord}" (plural -s / 3rd-person -s / final -t) so listeners catch tense and quantity cleanly.`
      );
    }

    // Pattern 3: Interdental fricative /θ, ð/ stopping ("tink", "dis", "dat", "tree" for three, "tank you")
    const interdentalMatch = lower.match(/\b(dis|dat|dey|dem|tink|tank you|tanks|wit|mudder|brudder)\b/);
    if (interdentalMatch?.[1]) {
      const observed = interdentalMatch[1];
      transferFlags.push("interdental_stopping");
      alignmentSegments.push({
        word: observed,
        expectedIpa: "/θ / ð/",
        observedIpa: "/t / d/",
        isStressed: false,
        isTransferPoint: true,
        transferCategory: "interdental_stopping",
        score: 0.74,
        startTimeMs: 0,
        endTimeMs: 0,
      });
      remediationSuggestions.push(
        `Let air flow lightly past the tongue tip on "th" sounds (think/this/thanks) for maximum international intelligibility — keep your natural voice.`
      );
    }

    // Pattern 4: Spanish-to-English lexical/morphosyntactic transfer ("I have 20 years", "is very good" missing dummy 'it', "depend of")
    if (/\bi have \d+\s*years\b/.test(lower)) {
      remediationSuggestions.push(`In English, express age with "be": "I am [age] years old" instead of "I have [age] years."`);
    } else if (/^(?:is|was)\s+(?:very|really|so|good|important|difficult|easy)\b/.test(lower)) {
      remediationSuggestions.push(`Include the subject "It" at the start of the clause (e.g., "It is very important…").`);
    }

    // Compute honest transcript-grounded scores (no hardcoded 84 or 120 WPM)
    const lexicalRichnessBoost = Math.min(10, Math.floor(tokens.length / 3) * 2);
    const intelligibilityScore = tokens.length === 0
      ? 0
      : Math.max(55, Math.min(98, 86 + lexicalRichnessBoost - transferFlags.length * 11));

    const realDurationMs = typeof options?.durationMs === "number" && options.durationMs > 0 ? Math.round(options.durationMs) : 0;
    const realWpm = realDurationMs > 0 ? Math.round((tokens.length / (realDurationMs / 60000))) : 0;
    const realArticulationRate = realDurationMs > 0 ? Number((tokens.length / (realDurationMs / 1000)).toFixed(2)) : 0;
    const pauseCount = (cleaned.match(/(\.\.\.|,|—|;|\buh\b|\bum\b)/gi) ?? []).length;

    const fluencyScore = tokens.length === 0
      ? 0
      : Math.max(50, Math.min(96, 72 + Math.min(20, tokens.length * 2) - Math.min(12, pauseCount * 3)));

    const metrics: TurnSpeechMetrics = {
      speechOnsetLatencyMs: typeof options?.speechOnsetLatencyMs === "number" && options.speechOnsetLatencyMs >= 0
        ? Math.round(options.speechOnsetLatencyMs)
        : 0,
      durationMs: realDurationMs,
      wpm: realWpm,
      articulationRate: realArticulationRate,
      pauseCount,
    };

    return {
      turnId,
      intelligibilityScore,
      fluencyScore,
      alignmentSegments,
      metrics,
      transferFlags,
      remediationSuggestions,
    };
  }

  /**
   * Constructs an authoritative CascadedDialogueTurn record for persistence into Core.
   */
  public static createTurnRecord(
    id: string,
    sessionId: string,
    learnerTranscript: string,
    coachResponseText: string,
    latencyMs: number,
    synthesizedVoice: SpeechSynthesisVoiceId = "en-US-Neural2-F",
    diagnostics?: TurnDiagnosticReport,
    audioUrl?: string
  ): CascadedDialogueTurn {
    return {
      id,
      sessionId,
      learnerTranscript,
      coachResponseText,
      audioUrl,
      synthesizedVoice,
      latencyMs,
      diagnostics,
      timestamp: new Date().toISOString(),
    };
  }
}
