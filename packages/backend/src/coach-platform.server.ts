import type {
  CefrLevel,
  CoachSession,
  CoachSessionStartResult,
  LinguisticEvidencePayload,
  PhonemeEvaluation,
  CascadedDialogueTurn,
  CoachStreamingTokenResponse,
  CoachSelectiveEvidenceSubmission,
  LearningEvidence,
} from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { getScopedLearnerContext } from "./learner-context.server";
import type { AuthenticatedActor, SandboxedGuestTokenPayload } from "./course-platform.server";
import { CoachA1Service } from "./coach-a1.service";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { LinguisticIntelligenceService } from "./linguistic-intelligence.service";
import { refreshLearnerIntelligence } from "./core/learner-intelligence.server";
import { CoachCascadedRuntimeService } from "./coach-cascaded-runtime.service";
import { QuotaEnforcementServerService } from "./core/quota-enforcement.server";
import { BusinessUsageService } from "./business-usage.server";
import { AIGateway } from "./mind/ai-gateway.server";
import { CoachCatalogService } from "./coach-catalog";
import { SpeechGateway } from "./speech-gateway.server";
import { UsageLedgerService } from "./usage-ledger.server";
import {
  CoachHistorySequencerService,
  type PhonemePracticeRecord,
} from "./coach-history-sequencer.server";
import { resolveCefrSpeakingRate } from "./curriculum/curriculum-utils";
import {
  authorizeCommercialCapability,
  resolveCanonicalCommercialEntitlements,
} from "./capability-enforcement.server";
import { evaluateCoachCareerPackAccess } from "./specialized-tracks-access.server";

export const DEFAULT_GEMINI_LIVE_MODEL = "gemini-3.1-flash-live-preview";

export function isGeminiLiveEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.LUREXA_ENABLE_GEMINI_LIVE?.trim().toLowerCase() === "true";
}

export function resolveGeminiLiveModel(env: Record<string, string | undefined> = process.env): string {
  const configured = env.LUREXA_GEMINI_LIVE_MODEL?.trim();
  return configured ? configured.replace(/^models\//, "") : DEFAULT_GEMINI_LIVE_MODEL;
}

export interface CoachTurnResult {
  session: CoachSession;
  coachingCue?: string;
  intelligibilityScore?: number;
}

export interface CoachOverviewPhonemeMastery {
  phoneme: string;
  masteryStatus: "struggling" | "practicing" | "mastered";
  averageAccuracy: number;
  totalAttempts: number;
  nextScheduledReviewAt: string;
}

export interface CoachOverviewRecommendation {
  phoneme: string;
  ipa: string;
  targetPattern: string;
  reason: string;
  suggestedWords: string[];
  estimatedMinutes: number;
  priority: "urgent" | "high" | "normal";
}

export interface CoachOverviewResult {
  learnerContext: CoachSessionStartResult["learnerContext"];
  phonemeMastery: CoachOverviewPhonemeMastery[];
  dailyRecommendations: CoachOverviewRecommendation[];
  recentSessions: Array<{
    id: string;
    mode: "learner" | "educator_professional";
    cefr: string;
    packId?: string;
    packTitle?: string;
    status: "active" | "completed";
    updatedAt: string;
    completedAt?: string;
  }>;
  summary: {
    totalCompletedSessions: number;
    masteredCount: number;
    practicingCount: number;
    strugglingCount: number;
    averageIntelligibility: number | null;
  };
}

function buildOpeningMessage(result: CoachSessionStartResult["learnerContext"]): string {
  const parts = ["Welcome to Lurexa Coach! I'm here to practice spoken English with you."];
  if (result.proficiency?.cefr) parts.push(`I'll keep our speaking practice comfortable for CEFR ${result.proficiency.cefr}.`);
  if (result.curriculum?.lessonId) parts.push("We can connect our conversation to what you've recently practiced in Learn.");
  if (result.activeTargets?.pronunciation?.length) parts.push(`Pronunciation focus: ${result.activeTargets.pronunciation.slice(0, 2).join(", ")}.`);
  else if (result.activeTargets?.fluency?.length) parts.push(`Fluency focus: ${result.activeTargets.fluency.slice(0, 2).join(", ")}.`);
  else parts.push("We will focus on clear intelligibility, natural rhythm, and speaking confidence—not accent erasure.");
  parts.push("To start, what's your name, or what would you like to talk about today?");
  return parts.join(" ");
}

function detectLinguisticObservation(learnerText: string) {
  const normalized = learnerText.trim().toLowerCase();
  if (/\b(e|es)[-]?(student|special|speak|school|start|spanish|study)\b/i.test(normalized)) {
    return {
      patternId: "DO-ENG-PRO-002",
      domain: "E01" as const,
      learnerForm: normalized,
      intendedMeaning: "Word-initial /s/ + consonant cluster",
      communicativeImpact: "CI1" as const,
      recurrence: "R1_REPEATED_SAME_SESSION" as const,
      cue: "Tip: Start words like 'study' or 'speak' directly with a soft 's' sound without an 'e' in front: 's-tudent'.",
    };
  }
  if (/\b(yesterday|last (week|month|year))\b/i.test(normalized) && /\b(work|play|finish|start|watch)\b/i.test(normalized) && !/\b(worked|played|finished|started|watched)\b/i.test(normalized)) {
    return {
      patternId: "DO-ENG-PRO-006",
      domain: "E01" as const,
      learnerForm: normalized,
      intendedMeaning: "Regular past tense -ed closure",
      communicativeImpact: "CI2" as const,
      recurrence: "R1_REPEATED_SAME_SESSION" as const,
      cue: "Tip: When talking about the past, make sure the regular '-ed' ending is audible (e.g., 'worked', 'finished').",
    };
  }
  return null;
}

function generateCoachResponse(learnerText: string, cefr: string = "A1"): { reply: string; coachingCue?: string; intelligibilityScore: number; detectedPatternId?: string } {
  const normalized = learnerText.trim().toLowerCase();
  const linguisticObs = detectLinguisticObservation(learnerText);
  const phonemeEvals: PhonemeEvaluation[] = normalized.split(/\s+/).map((word) => {
    const hasFinalReductionTarget = ["went", "friend", "student", "fast", "first", "last"].some((w) => word.includes(w));
    const hasThTarget = ["think", "this", "that", "the", "with"].some((w) => word.includes(w));
    const hasSConsonant = ["student", "special", "speak", "school", "start"].some((w) => word.includes(w));
    const phonemeStr = hasFinalReductionTarget ? "t" : hasThTarget ? "θ" : hasSConsonant ? "st" : "ə";
    return { phoneme: phonemeStr, targetIpa: phonemeStr, isIntelligible: true, intelligibilityScore: 0.85, confidence: 0.9 };
  });
  const calibration = CoachA1Service.calibrateA1Utterance(phonemeEvals, learnerText, "guided_conversation");
  let reply = "";
  if (normalized.includes("hello") || normalized.includes("hi") || normalized.includes("my name is") || normalized.includes("i'm ") || normalized.includes("i am ")) reply = "Nice to meet you! It's great to connect. Where are you from, or where are you currently living?";
  else if (normalized.includes("dominican") || normalized.includes("santo domingo") || normalized.includes("santiago") || normalized.includes("from ")) reply = "Wonderful! That is a vibrant place. What do you do on a typical day—do you work, study, or both?";
  else if (normalized.includes("work") || normalized.includes("study") || normalized.includes("job") || normalized.includes("student") || normalized.includes("routine")) reply = "That sounds like a busy and productive routine. What do you like to do in your free time when you relax?";
  else if (normalized.includes("music") || normalized.includes("dance") || normalized.includes("bachata") || normalized.includes("sport") || normalized.includes("movie") || normalized.includes("food")) reply = "That is a great interest! Engaging with hobbies in English builds natural fluency. How often do you get to do that?";
  else if (normalized.includes("repeat") || normalized.includes("sorry") || normalized.includes("understand") || normalized.includes("help")) reply = "Of course! Take your time. We can practice short, natural sentences step by step. What would you like to say?";
  else reply = cefr === "A2" ? "Thank you for sharing! That makes complete sense. Could you tell me a little more about that, or ask me a question?" : "Great job expressing yourself clearly! Tell me one more detail about that.";
  return { reply, coachingCue: linguisticObs?.cue ?? calibration.coachingCue, intelligibilityScore: calibration.intelligibilityScore, detectedPatternId: linguisticObs?.patternId };
}

import { devCoachSessionStore } from "./coach-session-state.server";

interface PreviewSessionEntry {
  session: CoachSession;
  expiresAtMs: number;
}

const PREVIEW_SESSION_MAX_ENTRIES = 2_000;
const previewCoachSessionStore = new Map<string, PreviewSessionEntry>();

function prunePreviewSessions(nowMs: number): void {
  for (const [sessionId, entry] of previewCoachSessionStore.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      previewCoachSessionStore.delete(sessionId);
    }
  }
  while (previewCoachSessionStore.size >= PREVIEW_SESSION_MAX_ENTRIES) {
    const oldestKey = previewCoachSessionStore.keys().next().value;
    if (oldestKey === undefined) break;
    previewCoachSessionStore.delete(oldestKey);
  }
}

function buildPreviewLearnerContext(preview: SandboxedGuestTokenPayload, now: string): CoachSessionStartResult["learnerContext"] {
  return {
    learnerId: preview.uid,
    generatedAt: now,
    proficiency: { cefr: "A1" },
  };
}

export const CoachPlatformService = {
  startPreviewSession(preview: SandboxedGuestTokenPayload): CoachSessionStartResult {
    const nowMs = Date.now();
    prunePreviewSessions(nowMs);

    const now = new Date(nowMs).toISOString();
    const learnerContext = buildPreviewLearnerContext(preview, now);
    const sessionId = `coach_preview_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    const session: CoachSession = {
      id: sessionId,
      learnerId: preview.uid,
      status: "active",
      focus: { cefr: "A1" },
      transcript: [{ sender: "coach", text: buildOpeningMessage(learnerContext), timestamp: now }],
      createdAt: now,
      updatedAt: now,
    };

    previewCoachSessionStore.set(session.id, {
      session,
      expiresAtMs: preview.exp * 1_000,
    });

    return { session, learnerContext };
  },

  resumePreviewSession(
    preview: SandboxedGuestTokenPayload,
    input: { sessionId: string },
  ): CoachSessionStartResult {
    const nowMs = Date.now();
    prunePreviewSessions(nowMs);

    const sessionId = input.sessionId.trim();
    if (!sessionId) throw new Error("sessionId is required for resuming a Coach session.");
    const entry = previewCoachSessionStore.get(sessionId);
    if (!entry || entry.expiresAtMs <= nowMs) {
      throw new Error("Coach session not found.");
    }
    if (entry.session.learnerId !== preview.uid) {
      throw new Error("You do not have access to this Coach session.");
    }
    if (entry.session.status !== "active") {
      throw new Error("This Coach session has already been completed.");
    }

    return {
      session: entry.session,
      learnerContext: buildPreviewLearnerContext(preview, new Date(nowMs).toISOString()),
    };
  },

  sendPreviewTurn(
    preview: SandboxedGuestTokenPayload,
    input: { sessionId: string; message: string },
  ): CoachTurnResult {
    const nowMs = Date.now();
    prunePreviewSessions(nowMs);

    const message = input.message.trim();
    if (!message) throw new Error("A message is required to continue the Coach conversation.");
    if (message.length > 500) {
      throw new Error("Preview messages are limited to 500 characters.");
    }

    const entry = previewCoachSessionStore.get(input.sessionId);
    if (!entry || entry.expiresAtMs <= nowMs) {
      throw new Error("Coach session not found.");
    }
    const { session } = entry;
    if (session.learnerId !== preview.uid) {
      throw new Error("You do not have access to this Coach session.");
    }
    if (session.status !== "active") {
      throw new Error("This Coach session has already been completed.");
    }

    const learnerTurnCount = session.transcript.filter((turn) => turn.sender === "learner").length;
    if (learnerTurnCount >= preview.maxTurns) {
      throw new Error("Preview turn limit reached. Sign in to continue practicing with Lurexa Coach.");
    }

    const now = new Date(nowMs).toISOString();
    const { reply, coachingCue, intelligibilityScore } = generateCoachResponse(message, "A1");
    const updatedSession: CoachSession = {
      ...session,
      transcript: [
        ...session.transcript,
        { sender: "learner" as const, text: message, timestamp: now },
        { sender: "coach" as const, text: reply, timestamp: new Date(nowMs + 200).toISOString() },
      ],
      updatedAt: now,
    };

    previewCoachSessionStore.set(session.id, {
      session: updatedSession,
      expiresAtMs: entry.expiresAtMs,
    });

    return { session: updatedSession, coachingCue, intelligibilityScore };
  },

  endPreviewSession(
    preview: SandboxedGuestTokenPayload,
    input: { sessionId: string },
  ): { session: CoachSession } {
    const nowMs = Date.now();
    prunePreviewSessions(nowMs);

    const sessionId = input.sessionId.trim();
    if (!sessionId) throw new Error("sessionId is required for ending a Coach session.");
    const entry = previewCoachSessionStore.get(sessionId);
    if (!entry || entry.expiresAtMs <= nowMs) {
      throw new Error("Coach session not found.");
    }
    if (entry.session.learnerId !== preview.uid) {
      throw new Error("You do not have access to this Coach session.");
    }
    if (entry.session.status !== "active") {
      throw new Error("This Coach session has already been completed.");
    }

    const completedAt = new Date(nowMs).toISOString();
    const completedSession: CoachSession = {
      ...entry.session,
      status: "completed",
      transcript: [],
      completedAt,
      updatedAt: completedAt,
    };
    previewCoachSessionStore.delete(sessionId);
    return { session: completedSession };
  },

  async getOverview(actor: AuthenticatedActor): Promise<CoachOverviewResult> {
    let scopedContext: CoachSessionStartResult["learnerContext"] = {
      learnerId: actor.uid,
      generatedAt: new Date().toISOString(),
      proficiency: { cefr: "A1" },
    };
    try {
      const scoped = await getScopedLearnerContext({
        actorId: actor.uid,
        request: {
          contractVersion: "1",
          learnerId: actor.uid,
          requestingProduct: "coach",
          purpose: "coach_session_adaptation",
          domains: ["proficiency", "curriculum", "grammar", "vocabulary", "pronunciation", "fluency", "goal", "recommendation"],
        },
      });
      scopedContext = scoped.context;
    } catch {
      // Offline / dev fallback
    }

    const recentSessions: CoachOverviewResult["recentSessions"] = [];
    const phonemeMap = new Map<
      string,
      {
        phoneme: string;
        category: string;
        attempts: number;
        scoreSum: number;
        lastPracticedAt: string;
      }
    >();
    let intelligibilitySum = 0;
    let intelligibilityCount = 0;

    try {
      const database = getServerFirestore();
      const [sessionsSnap, evidenceSnap] = await Promise.all([
        database
          .collection("coach-sessions")
          .where("learnerId", "==", actor.uid)
          .limit(20)
          .get(),
        database
          .collection("learning-evidence")
          .where("learnerId", "==", actor.uid)
          .limit(100)
          .get(),
      ]);

      for (const docSnap of sessionsSnap.docs) {
        const s = docSnap.data() as CoachSession;
        recentSessions.push({
          id: s.id,
          mode: s.mode === "educator_professional" ? "educator_professional" : "learner",
          cefr: s.focus?.cefr ?? "A1",
          ...(s.focus?.packId ? { packId: s.focus.packId } : {}),
          ...(s.focus?.packTitle ? { packTitle: s.focus.packTitle } : {}),
          status: s.status,
          updatedAt: s.updatedAt,
          ...(s.completedAt ? { completedAt: s.completedAt } : {}),
        });
      }
      recentSessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      for (const docSnap of evidenceSnap.docs) {
        const ev = docSnap.data() as LearningEvidence;
        if (ev.source?.product !== "coach") continue;
        const payload = (ev.payload ?? {}) as Record<string, unknown>;
        const rawScore = payload.intelligibilityScore;
        if (typeof rawScore === "number" && Number.isFinite(rawScore)) {
          const normalized = rawScore <= 1 ? Math.round(rawScore * 100) : Math.round(rawScore);
          intelligibilitySum += normalized;
          intelligibilityCount += 1;
        }

        const deviations = Array.isArray(payload.phonemeDeviations)
          ? (payload.phonemeDeviations as Array<{ phoneme?: string; category?: string; score?: number }>)
          : [];
        for (const item of deviations) {
          const phoneme = item.phoneme || "/s/";
          const category = item.category || "coda_weakening";
          const score = typeof item.score === "number" ? (item.score <= 1 ? item.score * 100 : item.score) : 72;
          const prev = phonemeMap.get(phoneme) ?? {
            phoneme,
            category,
            attempts: 0,
            scoreSum: 0,
            lastPracticedAt: ev.observedAt,
          };
          prev.attempts += 1;
          prev.scoreSum += score;
          if (ev.observedAt > prev.lastPracticedAt) prev.lastPracticedAt = ev.observedAt;
          phonemeMap.set(phoneme, prev);
        }

        const flags = Array.isArray(payload.transferFlags)
          ? payload.transferFlags.filter((f): f is string => typeof f === "string")
          : [];
        for (const flag of flags) {
          const prev = phonemeMap.get(flag) ?? {
            phoneme: flag,
            category: flag,
            attempts: 0,
            scoreSum: 0,
            lastPracticedAt: ev.observedAt,
          };
          prev.attempts += 1;
          prev.scoreSum += typeof rawScore === "number" ? (rawScore <= 1 ? rawScore * 100 : rawScore) : 68;
          if (ev.observedAt > prev.lastPracticedAt) prev.lastPracticedAt = ev.observedAt;
          phonemeMap.set(flag, prev);
        }
      }
    } catch {
      // Dev fallback
    }

    const practiceRecords: PhonemePracticeRecord[] = Array.from(phonemeMap.values()).map((entry) => {
      const avg = Math.round(entry.scoreSum / Math.max(1, entry.attempts));
      const successfulAttempts = Math.round((avg / 100) * entry.attempts);
      return CoachHistorySequencerService.calculatePhonemeStatus({
        phonemeTargetId: entry.phoneme,
        phonemeSymbol: entry.phoneme,
        description: entry.category,
        totalAttempts: entry.attempts,
        successfulAttempts,
        lastPracticedAt: entry.lastPracticedAt,
      });
    });

    const phonemeMastery: CoachOverviewPhonemeMastery[] = practiceRecords.map((rec) => ({
      phoneme: rec.phonemeSymbol,
      masteryStatus: rec.masteryStatus === "emerging" ? "practicing" : rec.masteryStatus,
      averageAccuracy: Math.round(rec.accuracyRate * 100),
      totalAttempts: rec.totalAttempts,
      nextScheduledReviewAt: rec.nextScheduledReviewAt,
    }));

    const plan = CoachHistorySequencerService.generatePracticePlan(actor.uid, practiceRecords);
    const dailyRecommendations: CoachOverviewRecommendation[] = [
      ...plan.urgentRemediationTargets.map((rec) => ({
        phoneme: rec.phonemeSymbol,
        ipa: rec.phonemeSymbol.startsWith("/") ? rec.phonemeSymbol : `/${rec.phonemeSymbol}/`,
        targetPattern: rec.description,
        reason: `${Math.round(rec.accuracyRate * 100)}% accuracy across ${rec.totalAttempts} attempt(s) — recommended ${rec.recommendedDrillType.replaceAll("_", " ")}.`,
        suggestedWords: [],
        estimatedMinutes: 3,
        priority: (rec.masteryStatus === "struggling" ? "urgent" : "high") as "urgent" | "high" | "normal",
      })),
      ...plan.maintenanceTargets.map((rec) => ({
        phoneme: rec.phonemeSymbol,
        ipa: rec.phonemeSymbol.startsWith("/") ? rec.phonemeSymbol : `/${rec.phonemeSymbol}/`,
        targetPattern: rec.description,
        reason: `Maintenance review (${Math.round(rec.accuracyRate * 100)}% accuracy).`,
        suggestedWords: [],
        estimatedMinutes: 2,
        priority: "normal" as const,
      })),
    ];

    return {
      learnerContext: scopedContext,
      phonemeMastery,
      dailyRecommendations,
      recentSessions: recentSessions.slice(0, 10),
      summary: {
        totalCompletedSessions: recentSessions.filter((s) => s.status === "completed").length,
        masteredCount: phonemeMastery.filter((p) => p.masteryStatus === "mastered").length,
        practicingCount: phonemeMastery.filter((p) => p.masteryStatus === "practicing").length,
        strugglingCount: phonemeMastery.filter((p) => p.masteryStatus === "struggling").length,
        averageIntelligibility:
          intelligibilityCount > 0 ? Math.round(intelligibilitySum / intelligibilityCount) : null,
      },
    };
  },

  async startSession(
    actor: AuthenticatedActor,
    options?: {
      packId?: string;
      l1Profile?: "es-DO" | "es-PR" | "es-MX" | "es-CO";
      accentLocale?: string;
    },
  ): Promise<CoachSessionStartResult> {
    let scopedContext: CoachSessionStartResult["learnerContext"] = {
      learnerId: actor.uid,
      generatedAt: new Date().toISOString(),
      proficiency: { cefr: "A1" },
    };
    try {
      const scoped = await getScopedLearnerContext({
        actorId: actor.uid,
        request: {
          contractVersion: "1",
          learnerId: actor.uid,
          requestingProduct: "coach",
          purpose: "coach_session_adaptation",
          domains: ["proficiency", "curriculum", "grammar", "vocabulary", "pronunciation", "fluency", "goal", "recommendation"],
        },
      });
      scopedContext = scoped.context;
    } catch {
      // Graceful in dev
    }

    const selectedPack = options?.packId ? CoachCatalogService.getPackById(options.packId) : undefined;
    if (selectedPack?.trackId) {
      const organizationId = await BusinessUsageService.getLearnerOrganizationId(actor.uid).catch(() => null);
      const canonical = await resolveCanonicalCommercialEntitlements({
        learnerId: actor.uid,
        product: "COACH",
        organizationId: organizationId ?? undefined,
        enforceOrgMembership: false,
      });
      const packAccess = evaluateCoachCareerPackAccess({
        trackId: selectedPack.trackId,
        effectiveTier: canonical.effectiveTier,
        subscribedProduct: canonical.subscribedProduct,
        planKey: canonical.planKey,
        hasBusinessCoachAccess: canonical.hasBusinessAccess,
      });
      if (!packAccess.isUnlocked) {
        throw new Error(packAccess.reason);
      }
    }
    const cefr: CefrLevel = selectedPack?.cefrLevel ?? scopedContext.proficiency?.cefr ?? "A1";
    const allowedL1 = new Set(["es-DO", "es-PR", "es-MX", "es-CO"]);
    const l1Profile = (
      options?.l1Profile && allowedL1.has(options.l1Profile) ? options.l1Profile : "es-DO"
    ) as "es-DO" | "es-PR" | "es-MX" | "es-CO";

    const allowedAccents: Record<string, string> = {
      "en-US": "US English (en-US)",
      "en-GB": "British English (en-GB)",
      "en-AU": "Australian English (en-AU)",
      "en-IN": "Indian English (en-IN)",
    };
    const accentLocale =
      options?.accentLocale && allowedAccents[options.accentLocale]
        ? options.accentLocale
        : "en-US";
    const accentLabel = allowedAccents[accentLocale] ?? "US English (en-US)";
    const speakingRate = resolveCefrSpeakingRate(cefr);

    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const sessionId = `coach_session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const openingText = selectedPack
      ? selectedPack.openingLine
      : buildOpeningMessage(scopedContext);

    const session: CoachSession = {
      id: sessionId,
      learnerId: actor.uid,
      mode: "learner",
      status: "active",
      focus: {
        cefr,
        l1Profile,
        accentLocale,
        accentLabel,
        speakingRate,
        ...(selectedPack
          ? {
              packId: selectedPack.id,
              packTitle: selectedPack.title,
              scenarioRole: selectedPack.scenarioRole,
              learnerGoal: selectedPack.learnerGoal,
              starterPhrases: selectedPack.starterPhrases,
              suggestedTurns: selectedPack.suggestedTurns,
              ...(selectedPack.learnModuleLink ? { learnModuleLink: selectedPack.learnModuleLink } : {}),
              ...(selectedPack.trackSlug ? { returnPath: `/learn/tracks/${selectedPack.trackSlug}` } : {}),
              twistPrompt:
                selectedPack.twistPrompt
                ?? `Introduce one realistic unexpected follow-up detail or polite constraint that fits "${selectedPack.title}" so the learner adapts spontaneously.`,
            }
          : {}),
        ...(selectedPack?.trackId
          ? { courseId: selectedPack.trackId }
          : scopedContext.curriculum?.courseId
            ? { courseId: scopedContext.curriculum.courseId }
            : {}),
        ...(selectedPack?.trackId && selectedPack.learnModuleLink?.includes("/")
          ? { lessonId: selectedPack.learnModuleLink.split("/")[1] }
          : scopedContext.curriculum?.lessonId
            ? { lessonId: scopedContext.curriculum.lessonId }
            : {}),
        ...(selectedPack
          ? { goals: [selectedPack.learnerGoal] }
          : scopedContext.goals?.length
            ? { goals: scopedContext.goals }
            : {}),
        ...(selectedPack?.targetPhonemes?.length
          ? {
              pronunciationTargets: [
                ...(selectedPack.l1InterferenceFocus ? [selectedPack.l1InterferenceFocus] : []),
                ...selectedPack.targetPhonemes,
              ],
            }
          : scopedContext.activeTargets?.pronunciation?.length
            ? { pronunciationTargets: scopedContext.activeTargets.pronunciation }
            : {}),
        ...(scopedContext.activeTargets?.fluency?.length ? { fluencyTargets: scopedContext.activeTargets.fluency } : {}),
        ...(scopedContext.recommendations?.length ? { recommendedActions: scopedContext.recommendations } : {}),
      },
      transcript: [{ sender: "coach", text: openingText, timestamp: now }],
      createdAt: now,
      updatedAt: now,
      expiresAt,
    };

    devCoachSessionStore.set(session.id, { ...session });

    try {
      const database = getServerFirestore();
      await database.collection("coach-sessions").doc(session.id).set(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("credentials") || msg.includes("default credentials")) {
        // Fallback handled
      } else {
        throw err;
      }
    }

    return { session, learnerContext: scopedContext };
  },

  async sendTurn(actor: AuthenticatedActor, input: { sessionId: string; message: string; audioDurationMs?: number }): Promise<CoachTurnResult> {
    const message = input.message.trim();
    if (!message) throw new Error("A message is required to continue the Coach conversation.");

    let session: CoachSession | null = devCoachSessionStore.get(input.sessionId) ?? null;
    try {
      const database = getServerFirestore();
      const sessionDoc = await database.collection("coach-sessions").doc(input.sessionId).get();
      if (sessionDoc.exists) {
        session = sessionDoc.data() as CoachSession;
      }
    } catch {
      // Dev fallback
    }

    if (!session) session = devCoachSessionStore.get(input.sessionId) ?? null;
    if (!session) throw new Error("Coach session not found.");
    if (session.learnerId !== actor.uid) throw new Error("You do not have access to this Coach session.");

    // Enforce quota BEFORE persisting or generating turn
    const businessUsageApplied = await BusinessUsageService.consumeIfBusiness({
      learnerId: actor.uid,
      aiTurns: 1,
      product: "COACH",
    });
    if (!businessUsageApplied) {
      const quotaCheck = await QuotaEnforcementServerService.assertAndConsumeQuota({
        actorId: actor.uid,
        product: "COACH",
        usageType: "ai_turns",
        unitsToConsume: 1,
      });
      if (!quotaCheck.allowed) {
        throw new Error(quotaCheck.message || "Monthly AI conversation quota exceeded.");
      }
    }

    const now = new Date().toISOString();
    const { reply, coachingCue, intelligibilityScore, detectedPatternId } = generateCoachResponse(message, session.focus?.cefr ?? "A1");
    const updatedTranscript = [
      ...session.transcript,
      { sender: "learner" as const, text: message, timestamp: now },
      { sender: "coach" as const, text: reply, timestamp: new Date(Date.now() + 500).toISOString() },
    ];
    const updatedSession: CoachSession = { ...session, transcript: updatedTranscript, updatedAt: now };
    devCoachSessionStore.set(session.id, { ...updatedSession });

    try {
      const database = getServerFirestore();
      await database.collection("coach-sessions").doc(session.id).set(updatedSession, { merge: true });
    } catch {
      // Dev fallback
    }

    if (session.mode !== "educator_professional") {
      try {
        const evidenceRepository = new FirestoreLearningEvidenceRepository();
        const intelligenceService = new LinguisticIntelligenceService();
        const l1Variety = (session.focus?.l1Profile?.split("-")[1] ?? "DO") as "DO" | "PR" | "MX" | "CO";
        const decision = intelligenceService.decideIntervention(
          {
            learnerId: actor.uid,
            taskMode: "guided_conversation",
            sessionGoal: "conversation",
            l1Profile: { language: "es", variety: l1Variety, useForTransferHypotheses: true },
            cefr: (session.focus?.cefr as CefrLevel | undefined) ?? "A1",
          },
          {
            domain: "pronunciation",
            patternId: detectedPatternId,
            learnerForm: "[minimized]",
            communicativeImpact: detectedPatternId ? "CI2" : "CI1",
            communicationBreakdown: false,
            currentTarget: Boolean(detectedPatternId),
            acceptableVariation: false,
            learnerSelfCorrected: false,
          },
        );
        // Privacy-minimized evidence: never persist raw learner utterances in learning-evidence
        const payload: Omit<LinguisticEvidencePayload, "learnerForm"> & { intelligibilityScore: number } = {
          patternId: detectedPatternId ?? "DO-ENG-GEN-001",
          domain: "pronunciation",
          intendedMeaning: "Spoken communicative turn in Coach session",
          communicativeImpact: detectedPatternId ? "CI2" : "CI1",
          recurrence: "R1_REPEATED_SAME_SESSION",
          taskMode: "guided_conversation",
          intervention: decision.action,
          correctionTiming: decision.timing,
          selfCorrected: false,
          retrySuccessful: intelligibilityScore > 0.8,
          intelligibilityScore: Math.round(intelligibilityScore * 100),
        };
        await evidenceRepository.append({
          contractVersion: "1",
          id: `coach_turn_${actor.uid}_${Date.now()}`,
          learnerId: actor.uid,
          organizationId: "lurexa-self-paced",
          source: { product: "coach", activityId: session.id },
          type: "pronunciation_observation",
          observedAt: now,
          dataClassification: "standard",
          payload,
          provenance: { method: "system_observed", actorId: actor.uid, confidence: 0.85 },
        });
        void refreshLearnerIntelligence({ learnerId: actor.uid, organizationId: "lurexa-self-paced" }).catch((refreshErr) => {
          console.warn("Learner intelligence refresh deferred:", refreshErr);
        });
      } catch (evidenceError) {
        console.error("Failed to append coach turn evidence:", evidenceError);
      }
    }

    return { session: updatedSession, coachingCue, intelligibilityScore };
  },

  async sendCascadedTurn(
    actor: AuthenticatedActor,
    input: {
      sessionId: string;
      message?: string;
      audioBase64?: string;
      audioMimeType?: string;
      audioDurationMs?: number;
    }
  ): Promise<{
    session: CoachSession;
    cascadedTurn: CascadedDialogueTurn;
    coachingCue?: string;
  }> {
    let message = (input.message ?? "").trim();
    const audioBase64 =
      typeof input.audioBase64 === "string" && input.audioBase64.length > 100
        ? input.audioBase64
        : undefined;
    if (!message && !audioBase64) {
      throw new Error("A spoken recording or message is required to continue the Coach conversation.");
    }

    let session: CoachSession | null = devCoachSessionStore.get(input.sessionId) ?? null;
    try {
      const database = getServerFirestore();
      const sessionDoc = await database.collection("coach-sessions").doc(input.sessionId).get();
      if (sessionDoc.exists) {
        session = sessionDoc.data() as CoachSession;
      }
    } catch {
      // Dev fallback
    }

    if (!session) session = devCoachSessionStore.get(input.sessionId) ?? null;
    if (!session) throw new Error("Coach session not found.");
    if (session.learnerId !== actor.uid) throw new Error("You do not have access to this Coach session.");

    const resolvedOrgId =
      (await BusinessUsageService.getLearnerOrganizationId(actor.uid)) ?? "lurexa-self-paced";
    const voiceMinutes =
      input.audioDurationMs && input.audioDurationMs > 0
        ? Math.ceil(input.audioDurationMs / 60000)
        : 0;

    // Charge voice minutes ONCE (AIGateway enforces ai_turns quota once — eliminating double billing)
    if (voiceMinutes > 0) {
      const businessVoiceApplied = await BusinessUsageService.consumeIfBusiness({
        learnerId: actor.uid,
        voiceMinutes,
        product: "COACH",
      });
      if (!businessVoiceApplied) {
        const voiceCheck = await QuotaEnforcementServerService.assertAndConsumeQuota({
          actorId: actor.uid,
          product: "COACH",
          organizationId: resolvedOrgId,
          usageType: "voice_minutes",
          unitsToConsume: voiceMinutes,
        });
        if (!voiceCheck.allowed) {
          throw new Error(voiceCheck.message || "Monthly voice quota exceeded.");
        }
      }
    }

    let evaluationSource: CascadedDialogueTurn["evaluationSource"] = "transcript_ai";
    let multimodalIntelligibility: number | undefined;
    let multimodalRecast: string | undefined;
    let multimodalFlags: string[] = [];
    let multimodalTips: string[] = [];

    // 1. Optional Stage 0: Multimodal Gemini Audio Evaluation when real recorded audio is submitted
    if (audioBase64) {
      try {
        const audioEval = await AIGateway.execute({
          capabilityId: "mind.speech_analysis",
          product: "COACH",
          task: "speech_analysis",
          systemInstruction: `You are Lurexa Coach's acoustic & intelligibility analyzer for a ${session.focus?.l1Profile ?? "es-DO"} speaker at CEFR ${session.focus?.cefr ?? "A2"}. Transcribe what the learner actually said, evaluate intelligibility (0-100), detect genuine phonological/prosodic transfer flags (e.g. s_cluster_epenthesis, coda_weakening, interdental_stopping, vowel_contrast), and offer one warm natural recast (NEVER accent erasure). Return strict JSON: { "transcript": string, "intelligibilityScore": number, "transferFlags": string[], "recastSuggestion": string, "tip": string }.`,
          input: JSON.stringify({
            cefr: session.focus?.cefr ?? "A2",
            l1Profile: session.focus?.l1Profile ?? "es-DO",
            hintTranscript: message || null,
            scenario: session.focus?.packTitle ?? session.focus?.goals?.[0] ?? "Speaking practice",
          }),
          audioBase64,
          audioMimeType: input.audioMimeType ?? "audio/webm",
          responseMimeType: "application/json",
          cefr: session.focus?.cefr ?? "A2",
          actorId: actor.uid,
          learnerId: actor.uid,
          organizationId: resolvedOrgId,
          maxOutputTokens: 280,
        });

        if (audioEval.provider !== "deterministic_fallback") {
          const cleaned = audioEval.text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
          const parsed = JSON.parse(cleaned) as {
            transcript?: unknown;
            intelligibilityScore?: unknown;
            transferFlags?: unknown;
            recastSuggestion?: unknown;
            tip?: unknown;
          };
          if (typeof parsed.transcript === "string" && parsed.transcript.trim()) {
            message = parsed.transcript.trim();
          }
          if (typeof parsed.intelligibilityScore === "number" && Number.isFinite(parsed.intelligibilityScore)) {
            multimodalIntelligibility = Math.max(25, Math.min(98, Math.round(parsed.intelligibilityScore)));
          }
          if (Array.isArray(parsed.transferFlags)) {
            multimodalFlags = parsed.transferFlags.filter((f): f is string => typeof f === "string").slice(0, 3);
          }
          if (typeof parsed.recastSuggestion === "string" && parsed.recastSuggestion.trim()) {
            multimodalRecast = parsed.recastSuggestion.trim();
          }
          if (typeof parsed.tip === "string" && parsed.tip.trim()) {
            multimodalTips = [parsed.tip.trim()];
          }
          evaluationSource = "multimodal_audio";
        }
      } catch {
        // Continue with transcript-grounded evaluation
      }
    }

    if (!message) {
      message = "[Spoken voice response]";
    }

    // 2. Stage 1: Conversational Fast Turn via Core-authorized Mind AIGateway
    const priorLearnerTurns = session.transcript.filter((t) => t.sender === "learner").length;
    const learnerTurnNumber = priorLearnerTurns + 1;
    const twistTriggered = Boolean(session.focus?.twistPrompt && learnerTurnNumber === 3);

    const focusGoal = session.focus?.learnerGoal || session.focus?.goals?.[0];
    const focusScenario =
      session.focus?.packTitle ||
      session.focus?.recommendedActions?.[0]?.label ||
      focusGoal ||
      (session.focus?.cefr ? `${session.focus.cefr} interactive speaking practice` : "Interactive English speaking practice");

    const fastTurn = await CoachCascadedRuntimeService.executeFastTurn({
      sessionId: session.id,
      learnerId: actor.uid,
      transcriptText: message,
      activeScenarioPrompt: focusScenario,
      scenarioRole: session.focus?.scenarioRole,
      turnIndex: session.transcript.length,
      cefrLevel: session.focus?.cefr,
      learnerGoal: focusGoal,
      l1Profile: session.focus?.l1Profile ?? "es-DO",
      educatorMode: session.mode === "educator_professional",
      ...(twistTriggered ? { twistPrompt: session.focus?.twistPrompt } : {}),
      transferFocus: session.focus?.pronunciationTargets,
      recentTurns: session.transcript.slice(-6).map((turn) => ({
        sender: turn.sender === "learner" ? "learner" : "coach",
        text: turn.text,
      })),
      aiExecutor: async ({ systemInstruction, prompt }) => {
        const result = await AIGateway.execute({
          capabilityId: "coach.cascaded_turn",
          product: "COACH",
          task: "coach_cascaded_turn",
          systemInstruction,
          input: prompt,
          maxOutputTokens: 220,
          actorId: actor.uid,
          learnerId: actor.uid,
          organizationId: resolvedOrgId,
          cefr: session.focus?.cefr,
        });
        if (result.provider === "deterministic_fallback") {
          if (evaluationSource !== "multimodal_audio") {
            evaluationSource = "deterministic_fallback";
          }
          return null;
        }
        return result.text;
      },
    });

    // 3. Stage 2: Deep Turn Diagnostics (merges multimodal audio analysis when available)
    const baseDiagnostic = CoachCascadedRuntimeService.analyzeDeepTurnDiagnostics(
      fastTurn.turnId,
      message,
      { durationMs: input.audioDurationMs ?? Math.round(voiceMinutes * 60_000) }
    );
    const deepDiagnostic = {
      ...baseDiagnostic,
      intelligibilityScore: multimodalIntelligibility ?? baseDiagnostic.intelligibilityScore,
      transferFlags: Array.from(new Set([...multimodalFlags, ...baseDiagnostic.transferFlags])),
      remediationSuggestions: Array.from(
        new Set([...multimodalTips, ...baseDiagnostic.remediationSuggestions]),
      ),
    };

    // 4. Stage 3: Synthesize Coach's spoken reply via SpeechGateway (CEFR-calibrated rate + global accent)
    let replyAudioBase64: string | undefined;
    let replyAudioContentType: string | undefined;
    const accentLocale = session.focus?.accentLocale || "en-US";
    const speakingRate = session.focus?.speakingRate ?? resolveCefrSpeakingRate(session.focus?.cefr ?? "A2");
    try {
      const cefrForRate = session.focus?.cefr && session.focus.cefr !== "PRE_A1" ? session.focus.cefr : "A2";
      const tts = await SpeechGateway.synthesize({
        capabilityId: "coach_cascaded_voice_reply",
        text: fastTurn.replyText,
        locale: accentLocale,
        cefrLevel: cefrForRate,
        speakingRate,
        actorId: actor.uid,
        learnerId: actor.uid,
        organizationId: resolvedOrgId,
        product: "COACH",
      });
      replyAudioBase64 = Buffer.from(tts.bytes).toString("base64");
      replyAudioContentType = tts.contentType;
    } catch {
      // Non-blocking: UI displays reply text gracefully when TTS provider keys are absent in local dev
    }

    const suggestedTurns = session.focus?.suggestedTurns ?? 4;
    const goalAchieved =
      learnerTurnNumber >= suggestedTurns && deepDiagnostic.intelligibilityScore >= 70;
    const coachingCue =
      deepDiagnostic.remediationSuggestions[0] ??
      (goalAchieved
        ? "Great job hitting your scenario goal! Finish the session to lock in your summary and review cards."
        : undefined);

    const voiceId =
      accentLocale === "en-GB"
        ? "en-GB-Neural2-A"
        : accentLocale === "en-AU"
          ? "en-AU-Neural2-A"
          : accentLocale === "en-IN"
            ? "en-IN-Neural2-A"
            : "en-US-Neural2-F";

    const now = new Date().toISOString();
    const baseRecord = CoachCascadedRuntimeService.createTurnRecord(
      fastTurn.turnId,
      session.id,
      message,
      fastTurn.replyText,
      fastTurn.latencyMs,
      voiceId,
      deepDiagnostic,
      fastTurn.audioUrl
    );
    const cascadedTurn: CascadedDialogueTurn = {
      ...baseRecord,
      ...(coachingCue ? { coachingCue } : {}),
      ...(multimodalRecast ? { recastSuggestion: multimodalRecast } : {}),
      goalAchieved,
      twistTriggered,
      evaluationSource,
      ...(replyAudioBase64 ? { audioBase64: replyAudioBase64, audioContentType: replyAudioContentType } : {}),
    };

    const updatedTranscript = [
      ...session.transcript,
      { sender: "learner" as const, text: message, timestamp: now },
      { sender: "coach" as const, text: fastTurn.replyText, timestamp: new Date(Date.now() + 200).toISOString() },
    ];
    const updatedSession: CoachSession = { ...session, transcript: updatedTranscript, updatedAt: now };
    devCoachSessionStore.set(session.id, { ...updatedSession });

    try {
      const database = getServerFirestore();
      await database.collection("coach-sessions").doc(session.id).set(updatedSession, { merge: true });
    } catch {
      // Dev fallback
    }

    // 5. Append privacy-minimized Core LearningEvidence (NO raw learner transcript!)
    if (session.mode !== "educator_professional") {
      try {
        const evidenceRepository = new FirestoreLearningEvidenceRepository();
        await evidenceRepository.append({
          contractVersion: "1",
          id: `coach_cascaded_${actor.uid}_${Date.now()}`,
          learnerId: actor.uid,
          organizationId: resolvedOrgId,
          source: {
            product: "coach",
            activityId: session.id,
            ...(session.focus?.packId ? { lessonId: session.focus.packId } : {}),
          },
          type: "pronunciation_observation",
          observedAt: now,
          dataClassification: "standard",
          payload: {
            event: "coach.cascaded_turn_evaluated",
            cefrLevel: session.focus?.cefr ?? "A2",
            packId: session.focus?.packId ?? null,
            l1Profile: session.focus?.l1Profile ?? "es-DO",
            intelligibilityScore: deepDiagnostic.intelligibilityScore,
            fluencyScore: deepDiagnostic.fluencyScore,
            transferFlags: deepDiagnostic.transferFlags,
            retrySuccessful: deepDiagnostic.intelligibilityScore >= 78,
            goalAchieved,
            evaluationSource,
          },
          provenance: {
            method: "system_observed",
            actorId: actor.uid,
            confidence: evaluationSource === "multimodal_audio" ? 0.9 : 0.78,
          },
        });
        void refreshLearnerIntelligence({ learnerId: actor.uid, organizationId: resolvedOrgId }).catch(() => {
          // Non-blocking
        });
      } catch (evidenceError) {
        console.warn("Deferred Coach turn evidence persistence:", evidenceError);
      }
    }

    return { session: updatedSession, cascadedTurn, ...(coachingCue ? { coachingCue } : {}) };
  },

  async createStreamingToken(
    actor: AuthenticatedActor,
    input: { sessionId: string; targetCefr?: CefrLevel }
  ): Promise<CoachStreamingTokenResponse> {
    let session: CoachSession | null = devCoachSessionStore.get(input.sessionId) ?? null;
    try {
      const database = getServerFirestore();
      const sessionDoc = await database.collection("coach-sessions").doc(input.sessionId).get();
      if (sessionDoc.exists) {
        session = sessionDoc.data() as CoachSession;
      }
    } catch {
      // Dev fallback
    }
    if (!session) session = devCoachSessionStore.get(input.sessionId) ?? null;
    if (!session) throw new Error("Coach session not found.");
    if (session.learnerId !== actor.uid) throw new Error("You do not have access to this Coach session.");

    const cefr = input.targetCefr || session.focus?.cefr || "A1";
    const l1Code = session.focus?.l1Profile ?? "es-DO";
    const l1Name =
      l1Code === "es-PR"
        ? "Puerto Rican Spanish"
        : l1Code === "es-MX"
          ? "Mexican Spanish"
          : l1Code === "es-CO"
            ? "Colombian Spanish"
            : "Dominican Spanish";

    const organizationId = await BusinessUsageService.getLearnerOrganizationId(actor.uid);
    const resolvedOrgId = organizationId ?? "individual";

    await authorizeCommercialCapability({
      actorId: actor.uid,
      learnerId: actor.uid,
      organizationId: resolvedOrgId,
      product: "COACH",
      capabilityId: "coach.live_streaming",
    });

    const businessContract = organizationId ? await BusinessUsageService.getContract(organizationId) : null;
    if (
      businessContract
      && (!businessContract.productAccess.includes("COACH") || !businessContract.capabilities.includes("live_streaming"))
    ) {
      throw new Error("Business contract does not grant Coach live streaming access.");
    }

    const systemInstruction =
      session.mode === "educator_professional"
        ? `You are Lurexa Coach in Educator Professional Mode supporting an English educator (${l1Name} background) at CEFR ${cefr}. Role: ${session.focus?.scenarioRole ?? "Instructional Coach"}. Focus on clear classroom instructions, ICQs/CCQs, and supportive recasting—never accent erasure. Keep spoken turns concise (1-2 sentences).`
        : `You are Lurexa Coach, an empathetic spoken English partner for a ${l1Name} (${l1Code}) speaker at CEFR ${cefr}. Role: ${session.focus?.scenarioRole ?? "Conversation Partner"}. Scenario: ${session.focus?.packTitle ?? "Everyday Speaking"}. Learner goal: ${session.focus?.learnerGoal ?? "Build spoken clarity and confidence"}. Prioritize intelligibility and naturalness—NEVER optimize for accent erasure. Keep spoken turns concise (1-2 sentences) and prompt the learner to speak.`;

    // Soft-gate PCM16 streaming behind LUREXA_ENABLE_GEMINI_LIVE BEFORE consuming streaming_audio quota
    // until actual-duration session metering replaces upfront unit reservation.
    if (!isGeminiLiveEnabled()) {
      await UsageLedgerService.record({
        product: "COACH",
        capabilityId: "coach.live_streaming",
        provider: "google_chirp3_hd",
        organizationId: resolvedOrgId,
        userId: actor.uid,
        entitlementSource: businessContract ? "business_contract" : "individual_or_explicit",
        usage: { voiceMinutes: 0 },
        providerModel: "cascaded-chirp3-hd",
        outcome: "fallback",
        estimatedCostUsd: 0,
      }).catch(() => undefined);

      return {
        token: `lx-cascaded-hd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        wsUrl: "",
        model: "cascaded-chirp3-hd",
        audioSampleRateHz: 16000,
        systemInstruction,
        fallbackAvailable: true,
        mode: "cascaded_hd",
        softGatedReason: "Guided HD Voice Mode is active for this session.",
      };
    }

    if (businessContract) {
      const remaining = await BusinessUsageService.getRemainingAllowance(organizationId!);
      if (remaining.voiceMinutes <= 0) {
        throw new Error("Business monthly voice allowance exceeded.");
      }
      await BusinessUsageService.consumeCurrentUsage({
        organizationId: organizationId!,
        learnerId: actor.uid,
        voiceMinutes: 1,
      });
    } else {
      const streamingCheck = await QuotaEnforcementServerService.assertAndConsumeQuota({
        actorId: actor.uid,
        product: "COACH",
        organizationId: resolvedOrgId,
        usageType: "streaming_audio",
        unitsToConsume: 1,
      });
      if (!streamingCheck.allowed) {
        throw new Error(streamingCheck.message || "Streaming audio is not available.");
      }
    }

    const liveModel = resolveGeminiLiveModel();
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
          method: "POST",
          headers: {
            "x-goog-api-key": apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            uses: 1,
            expireTime,
            newSessionExpireTime,
            liveConnectConstraints: {
              model: `models/${liveModel}`,
              config: {
                sessionResumption: {},
                responseModalities: ["AUDIO"],
                systemInstruction: {
                  parts: [{ text: systemInstruction }],
                },
              },
            },
          }),
        });

        if (response.ok) {
          const data = (await response.json()) as { name?: string; token?: string };
          const token = data.name || data.token;
          if (token) {
            await UsageLedgerService.record({
              product: "COACH",
              capabilityId: "coach.live_streaming",
              provider: "gemini_live_pcm16",
              organizationId: resolvedOrgId,
              userId: actor.uid,
              entitlementSource: businessContract ? "business_contract" : "individual_or_explicit",
              usage: { voiceMinutes: 0 },
              providerModel: liveModel,
              outcome: "success",
            }).catch(() => undefined);

            return {
              token,
              expiresAt: expireTime,
              wsUrl: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?access_token=${token}`,
              model: liveModel,
              audioSampleRateHz: 16000,
              systemInstruction,
              fallbackAvailable: true,
              mode: "live_gemini",
            };
          }
        }
      } catch (tokenErr) {
        console.warn("Failed to provision live ephemeral token, providing fallback configuration:", tokenErr);
      }
    }

    const fallbackToken = `lx-live-sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return {
      token: fallbackToken,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      wsUrl: "",
      model: "cascaded-chirp3-hd",
      audioSampleRateHz: 16000,
      systemInstruction,
      fallbackAvailable: true,
      mode: "cascaded_hd",
    };
  },

  async recordSelectivePhonemeEvidence(
    actor: AuthenticatedActor,
    submission: CoachSelectiveEvidenceSubmission
  ): Promise<{ success: boolean; evidenceId: string }> {
    const evidenceId = `ev-coach-phoneme-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    // Privacy boundary: NEVER persist raw spokenText into long-term learning-evidence
    const evidenceRecord: LearningEvidence = {
      id: evidenceId,
      contractVersion: "1",
      learnerId: actor.uid,
      type: "assessment_result",
      dataClassification: "standard",
      observedAt: now,
      source: {
        product: "coach" as const,
        ...(submission.sessionId ? { activityId: submission.sessionId } : {}),
      },
      provenance: {
        actorId: actor.uid,
        method: "system_observed",
      },
      payload: {
        event: "coach_selective_phoneme_evidence",
        turnId: submission.turnId,
        intelligibilityScore: submission.intelligibilityScore,
        fluencyScore: submission.fluencyScore ?? 85,
        phonemeDeviations: submission.phonemeEvidences.map((p) => ({
          phoneme: p.phoneme,
          category: p.category,
          expectedIpa: p.expectedIpa,
          observedIpa: p.observedIpa,
          score: p.score,
          sampleWord: p.sampleWord,
          targetWord: p.targetWord,
        })),
        backgroundNoiseDetected: submission.backgroundNoiseDetected ?? false,
      },
    };

    try {
      const repo = new FirestoreLearningEvidenceRepository();
      await repo.append(evidenceRecord);
    } catch (err) {
      console.warn("Evidence repository append fallback:", err);
    }

    try {
      await refreshLearnerIntelligence({
        learnerId: actor.uid,
      });
    } catch {
      // Non-blocking
    }

    return { success: true, evidenceId };
  },
};

