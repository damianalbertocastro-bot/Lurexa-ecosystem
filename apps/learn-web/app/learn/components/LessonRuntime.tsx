"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import type {
  LearnerLearningActivity,
  LearnerQuizContentBlockData,
  LearningCapability,
  Lesson,
  StudentProgress,
} from "@lurexa/types";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";
import {
  AIRoleplayActivity,
  ModelListeningActivity,
  RecordedSpeakingActivity,
} from "./AdvancedLearningCapabilities";
import { InteractiveGrammarCard } from "./InteractiveGrammarCard";
import {
  InteractiveVocabularyBuilder,
  type InteractiveVocabItem,
  type VocabStage,
} from "./InteractiveVocabularyBuilder";
import { ModernActivityBlock } from "./ModernActivityBlocks";
import { Button } from "@lurexa/ui/button";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { useTranslation } from "@lurexa/i18n";
import { persistLearnerUiLocale } from "../../components/LearnerLocaleSync";

type ScaffoldMode = "high_support" | "guided" | "independent_transfer";

type LearnerRuntimeAdaptation = {
  cefrLevel: string | null;
  primaryGoal: string | null;
  dailyTimeBudgetMinutes: number | null;
  isDominicanSpanish: boolean;
  l1Label: string | null;
  observedTransferFocus: string[];
  adaptationMode: ScaffoldMode;
  adaptationMessage: string | null;
};

type LessonPayload = {
  lesson: Lesson;
  progress: StudentProgress | null;
  nextLesson: Lesson | null;
};

type Feedback = {
  passed: boolean;
  message: string;
  kind?: "error" | "notice";
};

type LessonRuntimeProps = {
  courseId: string;
  lessonId: string;
  retrievalScheduleId?: string;
};

function readError(payload: unknown, fallback: string): string {
  if (typeof payload === "object" && payload !== null && !Array.isArray(payload)) {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string") return error;
  }
  return fallback;
}

function readText(data: Record<string, unknown>): string | null {
  return typeof data.text === "string" ? data.text : null;
}

function readMediaUrl(data: Record<string, unknown>): string | null {
  for (const key of ["url", "src", "videoUrl", "imageUrl"]) {
    if (typeof data[key] === "string") return data[key] as string;
  }
  return null;
}

function readQuiz(data: Record<string, unknown>): LearnerQuizContentBlockData | null {
  if (typeof data.prompt !== "string" || !Array.isArray(data.options) || !data.options.every((option) => typeof option === "string")) return null;
  return { prompt: data.prompt, options: data.options as string[] };
}

function readActivity(data: Record<string, unknown>): LearnerLearningActivity | null {
  const activity = data.activity;
  if (typeof activity !== "object" || activity === null || Array.isArray(activity)) return null;
  const candidate = activity as Partial<LearnerLearningActivity>;
  if (
    candidate.schemaVersion !== "1" ||
    typeof candidate.type !== "string" ||
    typeof candidate.stage !== "string" ||
    typeof candidate.title !== "string" ||
    typeof candidate.instructions !== "string" ||
    typeof candidate.prompt !== "string"
  ) {
    return null;
  }
  return candidate as LearnerLearningActivity;
}

function readCapability(data: Record<string, unknown>): LearningCapability | null {
  const capability = data.capability;
  if (typeof capability !== "object" || capability === null || Array.isArray(capability)) return null;
  const candidate = capability as Partial<LearningCapability>;
  if (
    candidate.schemaVersion !== "1" ||
    !["model_listening", "recorded_speaking", "ai_roleplay"].includes(candidate.kind ?? "") ||
    typeof candidate.id !== "string" ||
    typeof candidate.title !== "string" ||
    typeof candidate.instructions !== "string" ||
    !Array.isArray(candidate.competencyIds) ||
    !candidate.competencyIds.every((id) => typeof id === "string")
  ) {
    return null;
  }
  return candidate as LearningCapability;
}

function getStageBadge(stage: string | undefined, t: (path: string) => string): { label: string; color: string; icon: string } {
  switch (stage) {
    case "CONTEXTUAL_INPUT":
      return { label: t("learn.player.stageContextualInput"), color: "bg-[var(--lx-info-surface)] text-[var(--lx-info-text)] border-[var(--lx-info-text)]/25", icon: "🎧" };
    case "COMPREHENSION":
      return { label: t("learn.player.stageComprehension"), color: "bg-[var(--lx-surface-tint)] text-[var(--lx-primary-text)] border-[var(--lx-surface-tint-border)]", icon: "🎯" };
    case "GUIDED_PRACTICE":
      return { label: t("learn.player.stageGuidedPractice"), color: "bg-[var(--lx-surface-elevated)] text-[var(--lx-secondary)] border-[var(--lx-border)]", icon: "🧩" };
    case "PHONETICS_FOCUS":
      return { label: t("learn.player.stagePhonetics"), color: "bg-[var(--lx-warning-surface)] text-[var(--lx-warning-text)] border-[var(--lx-warning-text)]/25", icon: "🗣️" };
    case "CONVERSATION":
      return { label: t("learn.player.stageConversation"), color: "bg-[var(--lx-surface-tint)] text-[var(--lx-accent)] border-[var(--lx-accent)]/30", icon: "💬" };
    case "CREATE_APPLY":
      return { label: t("learn.player.stageCreateApply"), color: "bg-[var(--lx-success-surface)] text-[var(--lx-success-text)] border-[var(--lx-success-text)]/25", icon: "✍️" };
    default:
      return { label: t("learn.player.stageInteractive"), color: "bg-[var(--lx-canvas)] text-[var(--lx-muted)] border-[var(--lx-border)]", icon: "⚡" };
  }
}

export function LessonRuntime({ courseId, lessonId, retrievalScheduleId }: LessonRuntimeProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const openedAt = useRef<number | null>(null);
  const [payload, setPayload] = useState<LessonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [retrievalCompleted, setRetrievalCompleted] = useState(false);
  const [highlightedBlockId, setHighlightedBlockId] = useState<string | null>(null);
  const [incompleteTargetBlockId, setIncompleteTargetBlockId] = useState<string | null>(null);
  const [incompleteTargetTitle, setIncompleteTargetTitle] = useState<string | null>(null);
  const [adaptation, setAdaptation] = useState<LearnerRuntimeAdaptation | null>(null);
  const [firstAttemptMisses, setFirstAttemptMisses] = useState(0);
  const [consecutiveHits, setConsecutiveHits] = useState(0);
  const [scaffoldOverride, setScaffoldOverride] = useState<ScaffoldMode | null>(null);
  const [showExtensions, setShowExtensions] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setError("Sign in to continue this lesson.");
        setLoading(false);
        return;
      }

      openedAt.current = Date.now();
      try {
        const [response, contextResponse] = await Promise.all([
          authenticatedFetch(
            `/api/learning?courseId=${encodeURIComponent(courseId)}&lessonId=${encodeURIComponent(lessonId)}`
          ),
          authenticatedFetch(
            `/api/learner-context?learnerId=${encodeURIComponent(user.uid)}&domain=proficiency&domain=goal&domain=pronunciation&domain=fluency&domain=vocabulary&domain=grammar&includeSummary=1`
          ).catch(() => null),
        ]);

        if (contextResponse && contextResponse.ok) {
          try {
            const ctxBody = (await contextResponse.json()) as {
              context?: {
                proficiency?: { cefr?: string; cefrLevel?: string };
                goals?: string[];
                adaptationGuidance?: Array<{ mode?: string; summary?: string }>;
              };
              summary?: {
                activeGoals?: string[];
                dailyTimeBudgetMinutes?: number | null;
                l1Profile?: { isDominicanSpanish?: boolean; label?: string | null };
                observedTransferFocus?: string[];
                proficiencyEstimate?: { cefr?: string | null; cefrLevel?: string | null };
              };
            };
            const guidance = ctxBody.context?.adaptationGuidance?.[0];
            const derivedMode: ScaffoldMode =
              guidance?.mode === "zpd_high_scaffold" || guidance?.mode === "pronunciation_intelligibility_cue"
                ? "high_support"
                : guidance?.mode === "fade_scaffolds_transfer"
                  ? "independent_transfer"
                  : "guided";
            setAdaptation({
              cefrLevel:
                ctxBody.summary?.proficiencyEstimate?.cefr
                ?? ctxBody.context?.proficiency?.cefr
                ?? ctxBody.summary?.proficiencyEstimate?.cefrLevel
                ?? ctxBody.context?.proficiency?.cefrLevel
                ?? null,
              primaryGoal: ctxBody.summary?.activeGoals?.[0] ?? ctxBody.context?.goals?.[0] ?? null,
              dailyTimeBudgetMinutes: ctxBody.summary?.dailyTimeBudgetMinutes ?? null,
              isDominicanSpanish: ctxBody.summary?.l1Profile?.isDominicanSpanish === true,
              l1Label: ctxBody.summary?.l1Profile?.label ?? null,
              observedTransferFocus: Array.isArray(ctxBody.summary?.observedTransferFocus)
                ? ctxBody.summary.observedTransferFocus.slice(0, 3)
                : [],
              adaptationMode: derivedMode,
              adaptationMessage: typeof guidance?.summary === "string" ? guidance.summary : null,
            });
          } catch {
            // Non-fatal: continue lesson with default guided mode
          }
        }

        const body: unknown = await response.json();
        if (!response.ok) throw new Error(readError(body, "Unable to load this lesson."));
        const lessonPayload = body as LessonPayload;
        setPayload(lessonPayload);

        if (!lessonPayload.progress?.completed) {
          try {
            const startResponse = await authenticatedFetch("/api/learning", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "startLesson", courseId, lessonId }),
            });
            const startBody: unknown = await startResponse.json();
            if (startResponse.ok) {
              setPayload((current) => (current ? { ...current, progress: startBody as StudentProgress } : current));
            }
          } catch (progressError) {
            console.warn("Non-fatal: could not save initial start progress, continuing interactive lesson:", progressError);
          }
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load this lesson.");
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, [courseId, lessonId]);

  // Content blocks sorted
  const blocks = useMemo(() => {
    if (!payload?.lesson?.contentBlocks) return [];
    return [...payload.lesson.contentBlocks].sort((a, b) => a.order - b.order);
  }, [payload]);

  const courseLevel = useMemo(() => {
    const id = courseId.toLowerCase();
    if (id.includes("a2")) return "A2 Elementary";
    if (id.includes("b1")) return "B1 Intermediate";
    if (id.includes("b2")) return "B2 Upper Intermediate";
    if (id.includes("c1")) return "C1 Advanced";
    if (id.includes("c2")) return "C2 Mastery";
    return "A1 Foundations";
  }, [courseId]);

  const levelBadge = useMemo(() => {
    const match = courseId.match(/([a-c][1-2])/i);
    return match ? match[1].toUpperCase() : "A1";
  }, [courseId]);

  const visibleInteractiveBlocks = useMemo(() => {
    const extensionIds = new Set(payload?.lesson?.extensionBlockIds ?? []);
    return blocks.filter((b) => {
      if (b.type === "quiz_embed") return true;
      if (b.type === "interactive") {
        const isExtension = extensionIds.has(b.id) || readActivity(b.data)?.isExtension === true;
        if (isExtension && !showExtensions) return false;
        const cap = readCapability(b.data);
        return cap?.kind !== "model_listening";
      }
      return false;
    });
  }, [blocks, payload?.lesson?.extensionBlockIds, showExtensions]);

  const totalInteractiveBlocks = visibleInteractiveBlocks.length;

  const completedInteractiveBlocks = useMemo(() => {
    if (payload?.progress?.completed) return totalInteractiveBlocks;
    const completedSet = new Set(payload?.progress?.attempts.map((a) => a.quizId) ?? []);
    return visibleInteractiveBlocks.filter((b) => completedSet.has(b.id)).length;
  }, [payload?.progress?.attempts, payload?.progress?.completed, totalInteractiveBlocks, visibleInteractiveBlocks]);

  const progressPercent = useMemo(() => {
    if (payload?.progress?.completed) return 100;
    if (totalInteractiveBlocks === 0) return 100;
    return Math.min(100, Math.round((completedInteractiveBlocks / totalInteractiveBlocks) * 100));
  }, [completedInteractiveBlocks, payload?.progress?.completed, totalInteractiveBlocks]);

  function scrollToBlock(blockId: string) {
    setHighlightedBlockId(blockId);
    const element = document.getElementById(`block-${blockId}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setTimeout(() => {
      setHighlightedBlockId((curr) => (curr === blockId ? null : curr));
    }, 4500);
  }

  function appendOptimisticAttempt(
    current: LessonPayload,
    attempt: StudentProgress["attempts"][number],
  ): StudentProgress {
    const existing = current.progress;
    if (existing) {
      return {
        ...existing,
        lastAccessedAt: attempt.completedAt,
        attempts: [
          ...existing.attempts.filter((a) => a.quizId !== attempt.quizId),
          attempt,
        ],
      };
    }
    return {
      id: lessonId,
      studentId: "",
      lessonId,
      moduleId: current.lesson.moduleId,
      courseId,
      completed: false,
      status: "in_progress",
      timeSpentSeconds: 0,
      attempts: [attempt],
      lastAccessedAt: attempt.completedAt,
    };
  }

  function handleCapabilityCompleted(activityId: string, score: number = 100) {
    setPayload((current) => {
      if (!current) return current;
      const attempt: StudentProgress["attempts"][number] = {
        quizId: activityId,
        activityId,
        score: Math.max(0, Math.min(100, Math.round(score))),
        maxScore: 100,
        passed: score >= 60,
        completedAt: new Date().toISOString(),
        firstAttempt: true,
      };
      return {
        ...current,
        progress: appendOptimisticAttempt(current, attempt),
      };
    });
  }

  function handleSingleChoice(blockId: string, option: string) {
    setSelections((current) => ({ ...current, [blockId]: [option] }));
  }

  function handleMultipleChoice(blockId: string, option: string) {
    setSelections((current) => {
      const existing = current[blockId] ?? [];
      const updated = existing.includes(option)
        ? existing.filter((item) => item !== option)
        : [...existing, option];
      return { ...current, [blockId]: updated };
    });
  }

  function addSentenceToken(blockId: string, token: string) {
    setSelections((current) => {
      const existing = current[blockId] ?? [];
      return { ...current, [blockId]: [...existing, token] };
    });
  }

  function removeSentenceToken(blockId: string, indexToRemove: number) {
    setSelections((current) => {
      const existing = current[blockId] ?? [];
      return {
        ...current,
        [blockId]: existing.filter((_, index) => index !== indexToRemove),
      };
    });
  }

  function clearSentenceBuilder(blockId: string) {
    setSelections((current) => ({ ...current, [blockId]: [] }));
  }

  async function submitBlock(blockId: string, kind: "quiz" | "activity", activity?: LearnerLearningActivity) {
    const answers = selections[blockId] ?? [];
    if (!answers.length) {
      setFeedback((current) => ({
        ...current,
        [blockId]: { passed: false, message: "Choose or assemble an answer before submitting.", kind: "notice" },
      }));
      return;
    }

    setSubmittingId(blockId);
    try {
      const requestBody =
        kind === "quiz"
          ? { action: "submitQuizAttempt", courseId, lessonId, quizId: blockId, answer: answers[0] }
          : { action: "submitActivityAttempt", courseId, lessonId, activityId: blockId, answers };
      const response = await authenticatedFetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(readError(body, "Unable to submit this activity."));
      const result = body as { attempt: StudentProgress["attempts"][number]; explanation: string | null };
      const message =
        result.explanation ??
        (result.attempt.passed
          ? "Excellent! Your response is correct and saved to your learning evidence."
          : "Your attempt was saved. Review the clue and try again when you are ready.");
      setFeedback((current) => ({ ...current, [blockId]: { passed: result.attempt.passed, message, kind: "notice" } }));
      if (result.attempt.passed) {
        setConsecutiveHits((hits) => hits + 1);
      } else {
        setConsecutiveHits(0);
        setFirstAttemptMisses((misses) => misses + 1);
      }
      setPayload((current) =>
        current
          ? {
              ...current,
              progress: appendOptimisticAttempt(current, { ...result.attempt, quizId: blockId }),
            }
          : current
      );
      if (activity?.type === "single_choice") setSelections((current) => ({ ...current, [blockId]: answers.slice(0, 1) }));
    } catch (caught) {
      setFeedback((current) => ({
        ...current,
        [blockId]: { passed: false, message: caught instanceof Error ? caught.message : "Unable to submit this activity.", kind: "error" },
      }));
    } finally {
      setSubmittingId(null);
    }
  }

  async function submitShortResponse(blockId: string) {
    const responseText = (responses[blockId] ?? "").trim();
    if (responseText.length < 8) {
      setFeedback((current) => ({
        ...current,
        [blockId]: { passed: false, message: "Write at least a full phrase (8+ characters) before saving.", kind: "notice" },
      }));
      return;
    }
    setSubmittingId(blockId);
    try {
      const response = await authenticatedFetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submitShortResponse", courseId, lessonId, activityId: blockId, response: responseText }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(readError(body, "Unable to submit this response."));
      const result = body as { attempt: StudentProgress["attempts"][number]; explanation: string | null };
      setFeedback((current) => ({
        ...current,
        [blockId]: { passed: true, message: result.explanation ?? "Your response was preserved as authentic productive evidence.", kind: "notice" },
      }));
      setPayload((current) =>
        current
          ? {
              ...current,
              progress: appendOptimisticAttempt(current, { ...result.attempt, quizId: blockId }),
            }
          : current
      );
    } catch (caught) {
      setFeedback((current) => ({
        ...current,
        [blockId]: { passed: false, message: caught instanceof Error ? caught.message : "Unable to submit this response.", kind: "error" },
      }));
    } finally {
      setSubmittingId(null);
    }
  }

  async function finish() {
    if (!payload || completing) return;
    setCompleting(true);
    try {
      if (retrievalScheduleId) {
        const response = await authenticatedFetch("/api/learning/adaptation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "completeRetrieval", scheduleId: retrievalScheduleId }),
        });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(readError(body, "Unable to complete this retrieval check."));
        setRetrievalCompleted(true);
        setFeedback((current) => ({
          ...current,
          completion: {
            passed: true,
            message: "Retrieval evidence saved! This reinforces long-term retention in your Learner Model.",
            kind: "notice",
          },
        }));
        return;
      }

      const startedAt = openedAt.current ?? Date.now();
      const timeSpentSeconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      const response = await authenticatedFetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, lessonId, timeSpentSeconds }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(readError(body, "Unable to complete this lesson."));
      setPayload((current) => (current ? { ...current, progress: body as StudentProgress } : current));

      let retrievalScheduled = false;
      try {
        const retrievalResponse = await authenticatedFetch("/api/learning/adaptation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "scheduleLessonRetrieval", courseId, lessonId }),
        });
        retrievalScheduled = retrievalResponse.ok;
      } catch {
        retrievalScheduled = false;
      }

      setFeedback((current) => ({
        ...current,
        completion: {
          passed: true,
          kind: "notice",
          message: retrievalScheduled
            ? "Lesson complete! +25 XP earned and spaced retrieval scheduled. Continuing to next lesson…"
            : "Lesson complete! +25 XP earned and progress saved. Continuing to next lesson…",
        },
      }));

      const nextId = payload.nextLesson?.id;
      if (nextId) {
        setTimeout(() => {
          router.push(`/learn/${courseId}/${nextId}`);
        }, 1200);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to finish this learning step.";
      let targetId: string | null = null;
      let targetTitle: string | null = null;

      // Identify the incomplete activity from the message or by finding first incomplete interactive block
      for (const block of blocks) {
        const cap = readCapability(block.data);
        const act = readActivity(block.data);
        const title = cap?.title ?? act?.title ?? (block.type === "quiz_embed" ? "Quiz" : "");
        if (title && message.toLowerCase().includes(title.toLowerCase())) {
          targetId = block.id;
          targetTitle = title;
          break;
        }
      }

      if (!targetId) {
        const completedIds = new Set(payload.progress?.attempts.map((a) => a.quizId) ?? []);
        const firstIncomplete = blocks.find(
          (b) =>
            (b.type === "interactive" || b.type === "quiz_embed") &&
            !completedIds.has(b.id) &&
            readCapability(b.data)?.kind !== "model_listening"
        );
        if (firstIncomplete) {
          targetId = firstIncomplete.id;
          const cap = readCapability(firstIncomplete.data);
          const act = readActivity(firstIncomplete.data);
          targetTitle = cap?.title ?? act?.title ?? "Incomplete activity";
        }
      }

      setIncompleteTargetBlockId(targetId);
      setIncompleteTargetTitle(targetTitle);
      setFeedback((current) => ({
        ...current,
        completion: { passed: false, message, kind: "error" },
      }));

      // Programmatically auto-scroll to the incomplete exercise section
      if (targetId) {
        scrollToBlock(targetId);
      }
    } finally {
      setCompleting(false);
    }
  }

  const activeScaffoldMode: ScaffoldMode = useMemo(() => {
    if (scaffoldOverride) return scaffoldOverride;
    if (consecutiveHits >= 2) return "independent_transfer";
    if (firstAttemptMisses >= 1) return "high_support";
    return adaptation?.adaptationMode ?? "guided";
  }, [adaptation?.adaptationMode, consecutiveHits, firstAttemptMisses, scaffoldOverride]);

  const vocabInitialStage: VocabStage = useMemo(() => {
    if (activeScaffoldMode === "independent_transfer") return "retrieve";
    if (adaptation?.cefrLevel && ["B2", "C1", "C2"].includes(adaptation.cefrLevel)) return "recognize";
    return "see";
  }, [activeScaffoldMode, adaptation?.cefrLevel]);

  const lessonVocabItems = useMemo<InteractiveVocabItem[]>(() => {
    const rawEntries: Array<{
      id: string;
      term: string;
      meaning: string;
      contextSentence: string;
      ipaCue: string;
      dominicanTransferTip?: string;
      explicitDistractors: string[];
    }> = [];

    for (const block of blocks) {
      const rawVocab = block.data.vocabulary;
      if (Array.isArray(rawVocab)) {
        for (let idx = 0; idx < rawVocab.length; idx += 1) {
          const entry = rawVocab[idx] as Record<string, unknown> | null;
          if (!entry || typeof entry.term !== "string" || typeof entry.meaning !== "string") continue;
          rawEntries.push({
            id: `${block.id}-v-${idx}`,
            term: entry.term,
            meaning: entry.meaning,
            contextSentence:
              typeof entry.example === "string"
                ? entry.example
                : typeof entry.contextSentence === "string"
                  ? entry.contextSentence
                  : `Practice using "${entry.term}" in a clear English sentence.`,
            ipaCue: typeof entry.ipa === "string" ? entry.ipa : `/${entry.term.toLowerCase()}/`,
            dominicanTransferTip: typeof entry.transferTip === "string" ? entry.transferTip : undefined,
            explicitDistractors: Array.isArray(entry.distractors)
              ? entry.distractors.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
              : [],
          });
        }
      }
    }

    if (rawEntries.length === 0) return [];

    const allMeanings = rawEntries.map((entry) => entry.meaning);
    return rawEntries.slice(0, 4).map((entry) => {
      const siblingDistractors = allMeanings.filter((m) => m !== entry.meaning);
      const distractors = entry.explicitDistractors.length > 0
        ? entry.explicitDistractors
        : siblingDistractors.slice(0, 2);
      return {
        id: entry.id,
        term: entry.term,
        meaning: entry.meaning,
        contextSentence: entry.contextSentence,
        ipaCue: entry.ipaCue,
        dominicanTransferTip: entry.dominicanTransferTip,
        distractors,
      };
    });
  }, [blocks]);

  const isDominicanContext = adaptation?.isDominicanSpanish ?? true;

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-6 py-16 text-center" role="status" aria-live="polite" aria-busy="true">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        <p className="mt-4 text-sm font-semibold text-[var(--lx-muted)]">{t("learn.player.loading")}</p>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600">Lurexa Learn</p>
          <h1 className="mt-3 text-3xl font-bold text-[var(--lx-ink)]">{t("learn.player.unavailableTitle")}</h1>
          <p className="mt-3 text-[var(--lx-muted)]">{error ?? t("learn.player.unavailableFallback")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="unstyled" className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-500" onClick={() => router.refresh()}>{t("learn.player.tryAgain")}</Button>
            <Button variant="secondary" className="rounded-xl px-5 py-3 font-semibold" onClick={() => router.push("/dashboard")}>{t("learn.player.backToDashboard")}</Button>
          </div>
        </div>
      </div>
    );
  }

  const { lesson, progress, nextLesson } = payload;
  const inRetrievalMode = Boolean(retrievalScheduleId);
  const isLessonCompleted = Boolean(progress?.completed || retrievalCompleted);

  const introBlocks: typeof blocks = [];
  const remainingBlocks: typeof blocks = [];
  let passedIntro = false;
  for (const block of blocks) {
    const text = readText(block.data);
    const isGrammar =
      block.type === "text" && (
        block.data.category === "grammar" ||
        (text?.includes("Grammar Focus") ?? false) ||
        block.id.includes("grammar")
      );
    const isModelListening =
      block.type === "interactive" && readCapability(block.data)?.kind === "model_listening";
    const isIntroCandidate =
      (block.type === "text" && Boolean(text) && !isGrammar)
      || block.type === "video"
      || block.type === "image"
      || isModelListening;
    if (!passedIntro && isIntroCandidate) {
      introBlocks.push(block);
    } else {
      passedIntro = true;
      remainingBlocks.push(block);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--learn-canvas)] pb-16">
      {/* Sticky Top Header & Progress */}
      <header className="sticky top-0 z-30 border-b border-[var(--lx-border)]/80 bg-[var(--lx-surface)]/95 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 py-3 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => router.push("/dashboard")}
              className="group inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] hover:text-[var(--lx-primary)] transition"
            >
              <span>←</span>
              <span>{t("learn.player.dashboard")}</span>
            </Button>
            <div className="flex items-center gap-2">
              <LanguageSelector
                variant="segmented"
                compact
                locales={["es", "en"]}
                onLocaleChange={(next) => {
                  void persistLearnerUiLocale(next, { uiLocaleOverride: true });
                }}
              />
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:ring-indigo-700">
                {courseLevel}
              </span>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${isLessonCompleted ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-700" : "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-700"}`}>
                {inRetrievalMode ? t("learn.player.retrievalReview") : isLessonCompleted ? t("learn.player.completed") : t("learn.player.inProgress")}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-3 flex items-center gap-3">
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Lesson progress"
              className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--lx-border)]"
            >
              <div
                className={`h-full bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-success)] transition-all duration-500 ease-out ${
                  progressPercent > 0 ? "min-w-[6px]" : ""
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-xs font-bold text-[var(--lx-muted)]">
              {completedInteractiveBlocks}/{totalInteractiveBlocks} {t("learn.player.doneSuffix")} ({progressPercent}%)
            </span>
          </div>
        </div>
      </header>

      {/* Lesson Content Body */}
      <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-8">
        {/* Title Hero */}
        <section className="rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-[var(--lx-border)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary)]">English {lesson.cefrLevel ?? levelBadge} • {courseLevel}</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-[var(--lx-ink)] sm:text-3xl lg:text-4xl">
            {lesson.title}
          </h1>
          {lesson.summary ? <p className="mt-3 max-w-2xl text-base text-[var(--lx-muted)] leading-relaxed">{lesson.summary}</p> : null}
          {lesson.canDoStatement ? (
            <div className="mt-4 rounded-2xl border border-[var(--lx-primary)]/20 bg-[var(--lx-canvas)] px-4 py-3 text-xs font-semibold text-[var(--lx-ink)]">
              <span className="font-black uppercase tracking-wider text-[var(--lx-primary)] mr-1.5">{t("learn.player.canDoLabel")}</span>
              {lesson.canDoStatement}
            </div>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-[var(--lx-muted)]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span>⏱️</span>
                <span>
                  {lesson.pacingMode === "hybrid_micro" && lesson.coreEstimatedMinutes
                    ? `${t("learn.player.coreMicroLabel")}: ~${lesson.coreEstimatedMinutes} min (~${lesson.estimatedMinutes} min)`
                    : `~${lesson.estimatedMinutes} ${t("learn.player.minutesLabel")}`}
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <span>✨</span>
                <span>{t("learn.player.xpReward")}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span>💾</span>
                <span>{t("learn.player.autoSaveNote")}</span>
              </span>
            </div>
            {(lesson.extensionBlockIds?.length ?? 0) > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowExtensions((prev) => !prev)}
              >
                {showExtensions ? t("learn.player.focusCoreOnly") : t("learn.player.showExtensions")}
              </Button>
            ) : null}
          </div>
        </section>

        {/* Adaptive Learner Context & Dynamic ZPD Scaffolding Bar */}
        <section
          aria-label="Adaptive Learning Support"
          className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-[var(--lx-surface-tint)] px-3 py-1 font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">
                {t("learn.player.adaptiveModeLabel")}{" "}
                {activeScaffoldMode === "high_support"
                  ? t("learn.player.extraSupport")
                  : activeScaffoldMode === "independent_transfer"
                    ? t("learn.player.independentMode")
                    : t("learn.player.guidedPractice")}
              </span>
              {adaptation?.cefrLevel ? (
                <span className="rounded-full bg-[var(--lx-canvas)] px-2.5 py-1 text-[var(--lx-muted)]">
                  CEFR {adaptation.cefrLevel}
                </span>
              ) : null}
              {adaptation?.primaryGoal ? (
                <span className="rounded-full bg-[var(--lx-canvas)] px-2.5 py-1 text-[var(--lx-muted)]">
                  {t("learn.player.goalLabel")} {adaptation.primaryGoal.replace(/_/g, " ")}
                </span>
              ) : null}
              {adaptation?.dailyTimeBudgetMinutes ? (
                <span className="rounded-full bg-[var(--lx-canvas)] px-2.5 py-1 text-[var(--lx-muted)]">
                  {adaptation.dailyTimeBudgetMinutes} min/day
                </span>
              ) : null}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setScaffoldOverride((prev) =>
                  (prev ?? activeScaffoldMode) === "high_support" ? "independent_transfer" : "high_support"
                )
              }
            >
              {activeScaffoldMode === "high_support" ? "Hide Hints" : "Show helpful hints"}
            </Button>
          </div>
          {activeScaffoldMode === "high_support" ? (
            <div className="mt-3 rounded-2xl border border-[var(--lx-warning-text)]/25 bg-[var(--lx-warning-surface)] p-3.5 text-xs leading-relaxed text-[var(--lx-ink)]">
              <p className="font-bold">
                {isDominicanContext
                  ? "Dominican Spanish → English clarity tips & sentence starters:"
                  : "Helpful practice tips:"}
              </p>
              <p className="mt-1">
                {adaptation?.adaptationMessage ??
                  "Focus on subject + verb clarity and clear final consonants (-s, -ed, -t). Answer two items cleanly on your first try and Lurexa will automatically fade these hints."}
              </p>
              {adaptation?.observedTransferFocus.length ? (
                <p className="mt-1 font-semibold text-[var(--lx-primary)]">
                  Active focus: {adaptation.observedTransferFocus.join(" • ")}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>

        {inRetrievalMode ? (
          <section className="rounded-3xl border border-amber-300 bg-amber-50 p-6 text-[var(--lx-ink)] dark:border-amber-800/60 dark:bg-amber-950/40 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-amber-800 dark:text-amber-300">Spaced Retrieval Session</p>
            <h2 className="mt-2 text-xl font-bold text-[var(--lx-ink)]">Recall before reviewing solutions.</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">
              Complete at least one activity from memory now. Lurexa records retention evidence without lowering your existing level.
            </p>
          </section>
        ) : null}

        {/* Comprehensible Input First (Dialogue / Narrative / Media / Model Listening) */}
        {introBlocks.map((block) => {
          const isHighlighted = highlightedBlockId === block.id;
          const blockWrapperClass = `transition-all duration-500 ${
            isHighlighted
              ? "ring-4 ring-indigo-500 shadow-2xl scale-[1.01] rounded-3xl"
              : ""
          }`;
          if (block.type === "text") {
            const text = readText(block.data);
            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={`rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8 ${blockWrapperClass}`}
              >
                <div className="flex items-center gap-2 mb-4">
                  <span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                    📖 Lesson Dialogue &amp; Goal
                  </span>
                </div>
                <div className="whitespace-pre-wrap leading-7 text-[var(--lx-ink)] font-medium">
                  {text}
                </div>
              </section>
            );
          }
          if (block.type === "video" || block.type === "image") {
            const url = readMediaUrl(block.data);
            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={`rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8 ${blockWrapperClass}`}
              >
                <p className="text-sm font-semibold text-[var(--lx-ink)]">Learning Media</p>
                {url ? (
                  <a className="mt-3 inline-flex items-center gap-1 font-semibold text-[var(--lx-primary)] underline" href={url} target="_blank" rel="noreferrer">
                    <span>Open resource</span>
                    <span>↗</span>
                  </a>
                ) : (
                  <p className="mt-2 text-sm text-[var(--lx-muted)]">This media resource is unavailable.</p>
                )}
              </section>
            );
          }
          const capability = readCapability(block.data);
          if (capability?.kind === "model_listening") {
            return (
              <div key={block.id} id={`block-${block.id}`} className={blockWrapperClass}>
                <ModelListeningActivity
                  capability={capability}
                  courseId={courseId}
                  lessonId={lessonId}
                  onCompleted={handleCapabilityCompleted}
                />
              </div>
            );
          }
          return null;
        })}

        {/* Interactive Vocabulary Builder (after introductory input) */}
        {lessonVocabItems.length > 0 ? (
          <InteractiveVocabularyBuilder
            courseId={courseId}
            lessonId={lessonId}
            items={lessonVocabItems}
            learnerGoal={adaptation?.primaryGoal}
            isDominicanSpanish={isDominicanContext}
            initialStage={vocabInitialStage}
            onCompleted={(report) => {
              handleCapabilityCompleted(`vocab-${lessonId}`, report.firstAttemptAccuracyPercent);
            }}
          />
        ) : null}

        {/* Remaining Content & Practice Blocks */}
        {remainingBlocks.map((block) => {
          const isHighlighted = highlightedBlockId === block.id;
          const blockWrapperClass = `transition-all duration-500 ${
            isHighlighted
              ? "ring-4 ring-indigo-500 shadow-2xl scale-[1.01] rounded-3xl"
              : ""
          }`;

          const text = readText(block.data);
          if (block.type === "text" && text) {
            const isGrammar =
              block.data.category === "grammar" ||
              text.includes("Grammar Focus") ||
              block.id.includes("grammar");

            if (isGrammar) {
              return (
                <InteractiveGrammarCard
                  key={block.id}
                  blockId={block.id}
                  rawText={text}
                  wrapperClass={blockWrapperClass}
                  initialDialect={adaptation?.isDominicanSpanish === false ? "es" : "es-DO"}
                />
              );
            }

            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={`rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8 ${blockWrapperClass}`}
              >
                <div className="flex items-center gap-2 mb-4">
                  <span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                    📖 Lesson Dialogue &amp; Goal
                  </span>
                </div>
                <div className="whitespace-pre-wrap leading-7 text-[var(--lx-ink)] font-medium">
                  {text}
                </div>
              </section>
            );
          }

          if (block.type === "video" || block.type === "image") {
            const url = readMediaUrl(block.data);
            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={`rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-slate-200/80 sm:p-8 ${blockWrapperClass}`}
              >
                <p className="text-sm font-semibold text-[var(--lx-ink)]">Learning Media</p>
                {url ? (
                  <a className="mt-3 inline-flex items-center gap-1 font-semibold text-indigo-700 underline hover:text-indigo-900" href={url} target="_blank" rel="noreferrer">
                    <span>Open resource</span>
                    <span>↗</span>
                  </a>
                ) : (
                  <p className="mt-2 text-sm text-[var(--lx-muted)]">This media resource is unavailable.</p>
                )}
              </section>
            );
          }

          if (block.type === "quiz_embed") {
            const quiz = readQuiz(block.data);
            if (!quiz) return null;
            const selected = selections[block.id] ?? [];
            const blockFeedback = feedback[block.id];
            const isSubmitted = Boolean(blockFeedback);

            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={`rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-slate-200/80 sm:p-8 ${blockWrapperClass}`}
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--lx-surface-tint)] border border-[var(--lx-surface-tint-border)] px-3 py-1 text-xs font-bold text-[var(--lx-primary-text)]">
                    🎯 Quick Comprehension Check
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold text-[var(--lx-ink)]">{quiz.prompt}</h2>
                <div className="mt-6 grid gap-4" role="group" aria-label={quiz.prompt}>
                  {quiz.options.map((option) => {
                    const isSelected = selected.includes(option);
                    let optionStyle = "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-indigo-300 hover:bg-[var(--lx-canvas)]";
                    if (isSelected) {
                      optionStyle = "border-[var(--lx-primary)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-primary)]/20";
                    }
                    if (isSubmitted && isSelected) {
                      optionStyle = blockFeedback.passed
                        ? "border-[var(--lx-success-text)] bg-[var(--lx-success-surface)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-success-text)]/20"
                        : "border-[var(--lx-warning-text)] bg-[var(--lx-warning-surface)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-warning-text)]/20";
                    }

                    return (
                      <Button
                        key={option}
                        type="button"
                        variant="unstyled"
                        aria-pressed={isSelected}
                        onClick={() => handleSingleChoice(block.id, option)}
                        className={`flex items-center justify-between rounded-2xl border px-6 py-4 text-left text-sm font-semibold transition shadow-xs ${optionStyle}`}
                      >
                        <span>{option}</span>
                        {isSelected ? <span className="text-xs font-black">✓</span> : null}
                      </Button>
                    );
                  })}
                </div>
                <div className="mt-6 flex items-center gap-3 pt-2">
                  <Button
                    variant="unstyled"
                    disabled={submittingId === block.id || !selected.length}
                    onClick={() => void submitBlock(block.id, "quiz")}
                    className="rounded-xl bg-indigo-600 px-8 py-3.5 text-sm font-black text-white shadow-md hover:bg-indigo-500 disabled:opacity-40 transition"
                  >
                    {submittingId === block.id ? "Checking…" : "Check Answer →"}
                  </Button>
                </div>
                {blockFeedback ? (
                  <div
                    className={`mt-4 rounded-2xl p-4 text-sm leading-relaxed ${
                      blockFeedback.passed ? "bg-[var(--lx-success-surface)] text-[var(--lx-ink)] border border-[var(--lx-success-text)]/25" : "bg-[var(--lx-warning-surface)] text-[var(--lx-ink)] border border-[var(--lx-warning-text)]/25"
                    }`}
                    role={blockFeedback.kind === "error" ? "alert" : "status"}
                  >
                    <p className="font-semibold">{blockFeedback.passed ? "✓ Correct" : "Keep going"}</p>
                    <p className="mt-1">{blockFeedback.message}</p>
                  </div>
                ) : null}
              </section>
            );
          }

          if (block.type === "interactive") {
            const isExtensionBlock =
              Boolean(lesson.extensionBlockIds?.includes(block.id))
              || (readActivity(block.data)?.isExtension === true);
            if (isExtensionBlock && !showExtensions) {
              return null;
            }
            const capability = readCapability(block.data);
            if (capability?.kind === "model_listening") {
              return (
                <div key={block.id} id={`block-${block.id}`} className={blockWrapperClass}>
                  <ModelListeningActivity
                    capability={capability}
                    courseId={courseId}
                    lessonId={lessonId}
                    onCompleted={handleCapabilityCompleted}
                  />
                </div>
              );
            }
            if (capability?.kind === "recorded_speaking") {
              return (
                <div key={block.id} id={`block-${block.id}`} className={blockWrapperClass}>
                  <RecordedSpeakingActivity
                    key={block.id}
                    courseId={courseId}
                    lessonId={lessonId}
                    capability={capability}
                    onCompleted={(_activityId, score) => handleCapabilityCompleted(block.id, score)}
                  />
                </div>
              );
            }
            if (capability?.kind === "ai_roleplay") {
              return (
                <div key={block.id} id={`block-${block.id}`} className={blockWrapperClass}>
                  <AIRoleplayActivity
                    key={block.id}
                    courseId={courseId}
                    lessonId={lessonId}
                    moduleId={lesson.moduleId}
                    capability={capability}
                    scaffoldMode={activeScaffoldMode}
                    onCompleted={() => handleCapabilityCompleted(block.id)}
                  />
                </div>
              );
            }

            const activity = readActivity(block.data);
            if (!activity) return null;
            const selected = selections[block.id] ?? [];
            const blockFeedback = feedback[block.id];
            const isSubmitted = Boolean(blockFeedback);
            const stageBadge = getStageBadge(activity.stage, t);
            const isModernInteractiveType =
              activity.type === "minimal_pair_discrimination"
              || activity.type === "cloze_dialogue"
              || activity.type === "error_spotting"
              || activity.type === "mediation_relay"
              || activity.type === "online_interaction"
              || activity.type === "timed_fluency";

            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={`rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-[var(--lx-border)] sm:p-8 ${blockWrapperClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider border ${stageBadge.color}`}>
                    {stageBadge.icon} {stageBadge.label}
                  </span>
                  {isExtensionBlock ? (
                    <span className="rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--lx-primary)]">
                      ✨ {t("learn.player.optionalExtension")}
                    </span>
                  ) : activity.required ? (
                    <span className="text-xs font-bold text-[var(--lx-muted)]">{t("learn.player.requiredActivity")}</span>
                  ) : null}
                </div>

                <h2 className="mt-4 text-xl font-bold text-[var(--lx-ink)]">{activity.title}</h2>
                <p className="mt-2 text-sm text-[var(--lx-muted)] leading-relaxed">
                  <span className="font-semibold text-[var(--lx-ink)]">{t("learn.player.taskInstructionPrefix")} </span>
                  {activity.instructions}
                </p>

                {isModernInteractiveType ? (
                  <div className="mt-4">
                    <ModernActivityBlock
                      blockId={block.id}
                      activity={activity}
                      cefrLevel={lesson.cefrLevel}
                      selectedAnswers={selected}
                      responseText={responses[block.id] ?? ""}
                      feedback={blockFeedback}
                      submitting={submittingId === block.id}
                      onSelectAnswers={(next) =>
                        setSelections((current) => ({ ...current, [block.id]: next }))
                      }
                      onChangeResponse={(value) =>
                        setResponses((current) => ({ ...current, [block.id]: value }))
                      }
                      onSubmitOptions={() => void submitBlock(block.id, "activity", activity)}
                      onSubmitOpenResponse={() => void submitShortResponse(block.id)}
                    />
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl bg-[var(--lx-canvas)] p-4 border border-[var(--lx-border)]">
                    <p className="text-sm font-semibold text-[var(--lx-ink)]">{activity.prompt}</p>
                  </div>
                )}

                {/* Short Response Type */}
                {activity.type === "short_response" ? (
                  <div className="mt-5 space-y-3">
                    <label className="sr-only" htmlFor={`response-${block.id}`}>
                      Your response to: {activity.prompt}
                    </label>
                    <textarea
                      id={`response-${block.id}`}
                      value={responses[block.id] ?? ""}
                      onChange={(event) =>
                        setResponses((current) => ({ ...current, [block.id]: event.target.value }))
                      }
                      className="min-h-32 w-full rounded-2xl border border-[var(--lx-border)] p-4 text-sm text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                      placeholder={t("learn.player.writePlaceholder")}
                    />
                    <div className="flex items-center justify-between text-xs text-[var(--lx-muted)]">
                      <span>{(responses[block.id] ?? "").length} {t("learn.player.charactersWritten")}</span>
                      <span>{t("learn.player.targetSentenceNote")} ({lesson.cefrLevel ?? levelBadge})</span>
                    </div>
                    <Button
                      variant="unstyled"
                      disabled={submittingId === block.id || !(responses[block.id] ?? "").trim()}
                      onClick={() => void submitShortResponse(block.id)}
                      className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-40 transition"
                    >
                      {submittingId === block.id ? t("learn.player.saving") : t("learn.player.saveResponse")}
                    </Button>
                  </div>
                ) : null}

                {/* Sentence Builder Type */}
                {activity.type === "sentence_builder" ? (
                  <div className="mt-5 space-y-4">
                    {/* Active Assembly Slot */}
                    <div className="min-h-16 rounded-2xl border-2 border-dashed border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)]/60 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-2">
                        {t("learn.player.builtSentenceLabel")}
                      </p>
                      {selected.length === 0 ? (
                        <p className="text-sm italic text-[var(--lx-muted)]">{t("learn.player.builtSentenceEmpty")}</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {selected.map((token, index) => (
                            <Button
                              key={`${token}-${index}`}
                              type="button"
                              variant="unstyled"
                              onClick={() => removeSentenceToken(block.id, index)}
                              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-bold text-white shadow-sm hover:bg-rose-600 transition flex items-center gap-1.5"
                            >
                              <span>{token}</span>
                              <span className="text-xs opacity-75">✕</span>
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Word Bank */}
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-2">{t("learn.player.availableWordsLabel")}</p>
                      <div className="flex flex-wrap gap-2">
                        {(activity.options ?? []).map((token, index) => (
                          <Button
                            key={`${token}-${index}`}
                            type="button"
                            variant="unstyled"
                            onClick={() => addSentenceToken(block.id, token)}
                            className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--lx-ink)] shadow-sm hover:border-[var(--lx-primary)] hover:bg-[var(--lx-surface-tint)] transition"
                          >
                            + {token}
                          </Button>
                        ))}
                        {selected.length > 0 ? (
                          <Button
                            type="button"
                            variant="unstyled"
                            onClick={() => clearSentenceBuilder(block.id)}
                            className="rounded-xl border border-[var(--lx-border)] px-3 py-2 text-xs font-bold text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] transition"
                          >
                            {t("learn.player.reset")}
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    <Button
                      variant="unstyled"
                      disabled={submittingId === block.id || selected.length === 0}
                      onClick={() => void submitBlock(block.id, "activity", activity)}
                      className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-40 transition"
                    >
                      {submittingId === block.id ? t("learn.player.checking") : t("learn.player.submitSentence")}
                    </Button>
                  </div>
                ) : null}

                {/* Single Choice / Multiple Selection */}
                {activity.type === "single_choice" || activity.type === "multiple_selection" ? (
                  <div className="mt-5 space-y-4">
                    <div className="grid gap-3" role="group" aria-label={activity.prompt}>
                      {(activity.options ?? []).map((option) => {
                        const isSelected = selected.includes(option);
                        let optionStyle = "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-indigo-300 hover:bg-[var(--lx-canvas)]";
                        if (isSelected) {
                          optionStyle = "border-[var(--lx-primary)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-primary)]/20";
                        }
                        if (isSubmitted && isSelected) {
                          optionStyle = blockFeedback.passed
                            ? "border-[var(--lx-success-text)] bg-[var(--lx-success-surface)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-success-text)]/20"
                            : "border-[var(--lx-warning-text)] bg-[var(--lx-warning-surface)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-warning-text)]/20";
                        }

                        return (
                          <Button
                            key={option}
                            type="button"
                            variant="unstyled"
                            aria-pressed={isSelected}
                            onClick={() =>
                              activity.type === "multiple_selection"
                                ? handleMultipleChoice(block.id, option)
                                : handleSingleChoice(block.id, option)
                            }
                            className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left text-sm font-medium transition ${optionStyle}`}
                          >
                            <span>{option}</span>
                            {isSelected ? <span className="text-xs font-bold">✓</span> : null}
                          </Button>
                        );
                      })}
                    </div>
                    <Button
                      variant="unstyled"
                      disabled={submittingId === block.id || selected.length === 0}
                      onClick={() => void submitBlock(block.id, "activity", activity)}
                      className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-40 transition"
                    >
                      {submittingId === block.id ? t("learn.player.checking") : t("learn.player.submitAnswer")}
                    </Button>
                  </div>
                ) : null}

                {/* Feedback Callout */}
                {blockFeedback ? (
                  <div
                    className={`mt-4 rounded-2xl p-4 text-sm leading-relaxed ${
                      blockFeedback.passed
                        ? "bg-[var(--lx-success-surface)] text-[var(--lx-ink)] border border-[var(--lx-success-text)]/25"
                        : "bg-[var(--lx-warning-surface)] text-[var(--lx-ink)] border border-[var(--lx-warning-text)]/25"
                    }`}
                    role={blockFeedback.kind === "error" ? "alert" : "status"}
                  >
                    <p className="font-semibold">{blockFeedback.passed ? t("learn.player.greatWork") : t("learn.player.almostThere")}</p>
                    <p className="mt-1">{blockFeedback.message}</p>
                  </div>
                ) : null}
              </section>
            );
          }

          return null;
        })}

        {/* Finish & Progression Section */}
        <section className="rounded-3xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-6 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-success-text)]">
                {inRetrievalMode ? t("learn.player.milestoneRetrieval") : t("learn.player.milestoneLesson")}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[var(--lx-ink)] sm:text-3xl">
                {isLessonCompleted ? t("learn.player.lessonCompletedTitle") : t("learn.player.readyToSaveTitle")}
              </h2>
            </div>
            {isLessonCompleted ? (
              <span className="rounded-full border border-[var(--lx-success-text)]/25 bg-[var(--lx-success-surface)] px-4 py-1.5 text-xs font-bold text-[var(--lx-success-text)]">
                +25 XP Earned
              </span>
            ) : null}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[var(--lx-muted)]">
            {isLessonCompleted
              ? t("learn.player.lessonCompletedBody")
              : inRetrievalMode
              ? t("learn.player.retrievalBody")
              : t("learn.player.readyToSaveBody")}
          </p>

          {/* Action CTAs */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {inRetrievalMode ? (
              !retrievalCompleted ? (
                <Button
                  variant="unstyled"
                  disabled={completing}
                  onClick={() => void finish()}
                  className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 py-3 font-bold text-white hover:brightness-110 disabled:opacity-50 transition"
                >
                  {completing ? t("learn.player.savingEvidence") : t("learn.player.completeRetrievalCta")}
                </Button>
              ) : null
            ) : !isLessonCompleted ? (
              <Button
                variant="unstyled"
                disabled={completing}
                onClick={() => void finish()}
                className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-xl bg-[var(--lx-success)] px-6 py-3 font-bold text-white shadow-md hover:brightness-110 disabled:opacity-50 transition"
              >
                {completing ? t("learn.player.savingProgress") : t("learn.player.completeLessonCta")}
              </Button>
            ) : null}

            {isLessonCompleted ? (
              <Button
                variant="unstyled"
                onClick={() => {
                  if (nextLesson?.id) {
                    router.push(`/learn/${courseId}/${nextLesson.id}`);
                  } else {
                    router.push("/dashboard");
                  }
                }}
                className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[var(--lx-primary)] px-7 py-3.5 font-bold text-white shadow-md hover:brightness-110 transition"
              >
                <span>{nextLesson ? t("learn.player.continueNextLesson") : t("learn.player.continueJourney")}</span>
                <span>→</span>
              </Button>
            ) : null}

            {isLessonCompleted ? (
              <Link
                href="/coach"
                className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-3 text-sm font-bold text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)] transition"
              >
                {t("learn.player.practiceInCoach")}
              </Link>
            ) : null}

            {isLessonCompleted ? (
              <Button
                variant="unstyled"
                onClick={() => router.push("/dashboard")}
                className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-xl border border-[var(--lx-border)] bg-transparent px-5 py-3 text-sm font-bold text-[var(--lx-muted)] hover:text-[var(--lx-ink)] hover:bg-[var(--lx-surface)] transition"
              >
                {t("learn.player.returnToDashboard")}
              </Button>
            ) : null}
          </div>

          {/* Actionable Validation Banner with Deep-Link Trigger */}
          {feedback.completion ? (
            <div
              className={`mt-5 rounded-2xl p-5 border transition-all ${
                feedback.completion.passed
                  ? "bg-[var(--lx-success-surface)] text-[var(--lx-ink)] border-[var(--lx-success-text)]/30"
                  : "bg-[var(--lx-warning-surface)] text-[var(--lx-ink)] border-[var(--lx-warning-text)]/30 shadow-sm"
              }`}
              role={feedback.completion.kind === "error" ? "alert" : "status"}
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex-1">
                  {!feedback.completion.passed ? (
                    <p className="font-bold text-[var(--lx-warning-text)] flex items-center gap-2 mb-1">
                      <span>{t("learn.player.requiredIncomplete")}</span>
                    </p>
                  ) : null}
                  <p className="text-sm leading-relaxed">{feedback.completion.message}</p>
                </div>
                {!feedback.completion.passed && incompleteTargetBlockId ? (
                  <Button
                    type="button"
                    variant="unstyled"
                    onClick={() => scrollToBlock(incompleteTargetBlockId)}
                    className="shrink-0 rounded-xl bg-[var(--lx-warning)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:brightness-110 transition flex items-center gap-1.5"
                  >
                    <span>{t("learn.player.jumpToActivity")} {incompleteTargetTitle ?? "Activity"}</span>
                    <span>↑</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
