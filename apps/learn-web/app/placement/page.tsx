"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthService, MindRecommendationService } from "@lurexa/backend";
import { SkillRadarChart } from "@lurexa/ui/SkillRadarChart";
import { AudioWaveform } from "@lurexa/ui/AudioWaveform";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import type {
  CefrLevel,
  DiagnosticTransferHighlight,
  DominicanTransferCategory,
  PlacementSkill,
} from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { useTranslation } from "@lurexa/i18n";
import { persistLearnerUiLocale } from "../components/LearnerLocaleSync";

interface PlacementProbeItem {
  id: string;
  cefr: CefrLevel;
  skill: PlacementSkill;
  title: string;
  prompt: string;
  contextText?: string;
  audioPrompt?: string;
  options: string[];
  focusArea: string;
}

interface PlacementMicroProbeConfig {
  id: string;
  speakingPrompt: string;
  speakingTargetSeconds: number;
  writingPrompt: string;
  listeningAudioPrompt: string;
  listeningQuestion: string;
  listeningOptions: string[];
}

interface PlacementSkillResult {
  score: number | null;
  maxScore: number;
  percent: number | null;
  level: CefrLevel | null;
  untested: boolean;
  provisional: boolean;
  evidenceSource: "probe_items" | "micro_probe_spoken" | "micro_probe_written" | "untested";
}

interface PlacementDiagnosticResult {
  estimatedLevel: CefrLevel;
  confidence: "low" | "medium" | "high";
  isProvisional?: boolean;
  recommendedCourseId: string;
  recommendedLessonId: string;
  recommendedStartingPoint: string;
  overallScorePercent: number;
  skillBreakdown: Record<PlacementSkill, PlacementSkillResult>;
  untestedSkills?: PlacementSkill[];
  microProbeCompleted?: {
    speaking: boolean;
    writing: boolean;
    listening: boolean;
  };
  priorityReinforcements: string[];
  transferHighlights?: DiagnosticTransferHighlight[];
  rationale: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous?: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (event: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

const skillConfig: Record<PlacementSkill, { label: string; shortLabel: string; icon: string; badgeColor: string }> = {
  listening: { label: "Listening Comprehension", shortLabel: "Listening", icon: "🎧", badgeColor: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-800/60" },
  speaking: { label: "Spoken Interaction & Fluency", shortLabel: "Speaking", icon: "🎙️", badgeColor: "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-800/60" },
  grammar: { label: "Grammar & Structure", shortLabel: "Grammar", icon: "🧩", badgeColor: "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-800/60" },
  vocabulary: { label: "Vocabulary in Context", shortLabel: "Vocabulary", icon: "📚", badgeColor: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60" },
  reading: { label: "Reading & Discourse", shortLabel: "Reading", icon: "📖", badgeColor: "bg-violet-50 text-violet-800 border-violet-200" },
  writing: { label: "Written Communication", shortLabel: "Writing", icon: "✍️", badgeColor: "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800/60" },
  phonetics: { label: "Phonetics & Pronunciation", shortLabel: "Phonetics", icon: "🗣️", badgeColor: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60" },
};

function getSpeechRecognitionConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

function PlacementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialGoal = searchParams.get("goal");
  const initialDialect = searchParams.get("dialect");
  const autostart = searchParams.get("autostart");

  const { playClick } = useSoundEffects();
  const { t, setLocale } = useTranslation();
  const [authReady, setAuthReady] = useState(false);
  const [stage, setStage] = useState<"intro" | "testing" | "micro_probe" | "evaluating" | "results">("intro");
  const [goal, setGoal] = useState<string>(initialGoal || "daily_life");
  const [dialect] = useState<string | undefined>(initialDialect || undefined);
  const [items, setItems] = useState<PlacementProbeItem[]>([]);
  const [microProbeConfig, setMicroProbeConfig] = useState<PlacementMicroProbeConfig | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [bypassLoading, setBypassLoading] = useState(false);
  const [result, setResult] = useState<PlacementDiagnosticResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(0.9);
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);

  // Optional 30-second Speaking / Writing / Listening Micro-Probe state
  const [microSpokenTranscript, setMicroSpokenTranscript] = useState("");
  const [microSpokenSeconds, setMicroSpokenSeconds] = useState(0);
  const [microSpeakingActive, setMicroSpeakingActive] = useState(false);
  const [microSpeechUnsupported, setMicroSpeechUnsupported] = useState(false);
  const [microWrittenResponse, setMicroWrittenResponse] = useState("");
  const [microListeningAnswer, setMicroListeningAnswer] = useState<string | null>(null);
  const microRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const microTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged((user) => {
      if (!user) {
        router.push("/login?returnUrl=/placement");
      } else {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [router]);

  useEffect(() => {
    if (authReady && autostart === "1" && stage === "intro" && items.length === 0 && !loading) {
      void startPlacement();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, autostart]);

  useEffect(() => {
    return () => {
      if (microTimerRef.current) {
        clearInterval(microTimerRef.current);
      }
      if (microRecognitionRef.current) {
        try {
          microRecognitionRef.current.stop();
        } catch {
          // ignore stop errors on unmount
        }
      }
    };
  }, []);

  async function startPlacement() {
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/learning/placement");
      const data = (await response.json()) as {
        probes?: PlacementProbeItem[];
        microProbe?: PlacementMicroProbeConfig;
        error?: string;
      };
      if (!response.ok || !data.probes?.length) {
        throw new Error(data.error ?? "Unable to initialize placement probes.");
      }
      setItems(data.probes);
      if (data.microProbe) {
        setMicroProbeConfig(data.microProbe);
      }
      setCurrentIndex(0);
      setAnswers({});
      setSelectedOption(null);
      setVoiceTranscript(null);
      setMicroSpokenTranscript("");
      setMicroSpokenSeconds(0);
      setMicroWrittenResponse("");
      setMicroListeningAnswer(null);
      setStage("testing");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load placement test.");
    } finally {
      setLoading(false);
    }
  }

  function playAudioPrompt(text: string, rate = playbackRate) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.onstart = () => setAudioPlaying(true);
    utterance.onend = () => setAudioPlaying(false);
    utterance.onerror = () => setAudioPlaying(false);
    window.speechSynthesis.speak(utterance);
  }

  function startVoiceRecording() {
    const SpeechRecognitionConstructor = getSpeechRecognitionConstructor();

    if (!SpeechRecognitionConstructor) {
      setError("Speech recognition is not supported in this browser. Please select an option manually.");
      return;
    }

    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      setIsVoiceRecording(true);
      setVoiceTranscript("");

      recognition.onresult = (event: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => {
        const transcript = Array.from(event.results)
          .map((res) => res[0]?.transcript || "")
          .join(" ")
          .trim();
        setVoiceTranscript(transcript);

        const currentItem = items[currentIndex];
        if (currentItem && transcript) {
          const lower = transcript.toLowerCase();
          const matched = currentItem.options.find(
            (opt) => lower.includes(opt.toLowerCase()) || opt.toLowerCase().includes(lower)
          );
          if (matched) {
            setSelectedOption(matched);
          }
        }
      };

      recognition.onerror = () => {
        setIsVoiceRecording(false);
      };

      recognition.onend = () => {
        setIsVoiceRecording(false);
      };

      recognition.start();
    } catch {
      setIsVoiceRecording(false);
    }
  }

  function stopMicroProbeSpeaking() {
    if (microTimerRef.current) {
      clearInterval(microTimerRef.current);
      microTimerRef.current = null;
    }
    if (microRecognitionRef.current) {
      try {
        microRecognitionRef.current.stop();
      } catch {
        // safe ignore
      }
      microRecognitionRef.current = null;
    }
    setMicroSpeakingActive(false);
  }

  function startMicroProbeSpeaking() {
    const SpeechRecognitionConstructor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionConstructor) {
      setMicroSpeechUnsupported(true);
      return;
    }

    try {
      stopMicroProbeSpeaking();
      const recognition = new SpeechRecognitionConstructor();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      microRecognitionRef.current = recognition;
      setMicroSpeakingActive(true);
      setMicroSpokenSeconds(0);
      setMicroSpeechUnsupported(false);

      const maxSeconds = microProbeConfig?.speakingTargetSeconds ?? 30;
      microTimerRef.current = setInterval(() => {
        setMicroSpokenSeconds((prev) => {
          const next = prev + 1;
          if (next >= maxSeconds) {
            stopMicroProbeSpeaking();
          }
          return next;
        });
      }, 1000);

      recognition.onresult = (event: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => {
        const transcript = Array.from(event.results)
          .map((res) => res[0]?.transcript || "")
          .join(" ")
          .trim();
        setMicroSpokenTranscript(transcript);
      };

      recognition.onerror = () => {
        stopMicroProbeSpeaking();
      };

      recognition.onend = () => {
        stopMicroProbeSpeaking();
      };

      recognition.start();
    } catch {
      stopMicroProbeSpeaking();
    }
  }

  async function finalizeDiagnostic(
    submittedAnswers: Record<string, string>,
    includeMicroProbe: boolean
  ) {
    stopMicroProbeSpeaking();
    setLoading(true);
    setError(null);
    setStage("evaluating");
    try {
      const microProbePayload = includeMicroProbe
        ? {
            ...(microSpokenTranscript.trim()
              ? {
                  spokenTranscript: microSpokenTranscript.trim(),
                  spokenDurationSeconds: microSpokenSeconds,
                }
              : {}),
            ...(microWrittenResponse.trim()
              ? { writtenResponse: microWrittenResponse.trim() }
              : {}),
            ...(microListeningAnswer
              ? { listeningCheckAnswer: microListeningAnswer }
              : {}),
          }
        : undefined;

      const submitResponse = await authenticatedFetch("/api/learning/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submitPlacement",
          answers: submittedAnswers,
          goal,
          ...(dialect ? { dialect } : {}),
          ...(microProbePayload && Object.keys(microProbePayload).length > 0
            ? { microProbe: microProbePayload }
            : {}),
        }),
      });
      const finalResult = (await submitResponse.json()) as PlacementDiagnosticResult & { error?: string };
      if (!submitResponse.ok || !finalResult.estimatedLevel) {
        throw new Error(finalResult.error ?? "Placement evaluation failed.");
      }
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem("lurexa_placement_completed", "true");
          localStorage.setItem("lurexa_placement_level", finalResult.estimatedLevel);
          localStorage.setItem("lurexa_placement_result", JSON.stringify(finalResult));
        }
      } catch {
        // safe ignore storage quota or sandbox errors
      }
      setResult(finalResult);
      setStage("results");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error evaluating placement.");
      setStage(microProbeConfig ? "micro_probe" : "testing");
    } finally {
      setLoading(false);
    }
  }

  async function handleNextQuestion() {
    if (!selectedOption) return;
    const currentItem = items[currentIndex];
    if (!currentItem) return;

    const updatedAnswers = { ...answers, [currentItem.id]: selectedOption };
    setAnswers(updatedAnswers);
    setSelectedOption(null);
    setVoiceTranscript(null);

    // If there are more items currently loaded in this batch, advance
    if (currentIndex + 1 < items.length) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    // Otherwise check adaptive escalation strictly server-side
    setLoading(true);
    setError(null);
    try {
      const adaptiveResponse = await authenticatedFetch("/api/learning/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "adaptiveNext", answers: updatedAnswers }),
      });
      const adaptiveData = (await adaptiveResponse.json()) as {
        completed: boolean;
        nextItems: PlacementProbeItem[];
        microProbe?: PlacementMicroProbeConfig;
      };

      if (!adaptiveData.completed && adaptiveData.nextItems?.length > 0) {
        setItems((prev) => [...prev, ...adaptiveData.nextItems]);
        setCurrentIndex((prev) => prev + 1);
        setLoading(false);
        return;
      }

      if (adaptiveData.microProbe) {
        setMicroProbeConfig(adaptiveData.microProbe);
      }

      // Transition to the optional 30-second Speaking / Writing / Listening Micro-Probe step
      setLoading(false);
      setStage("micro_probe");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error evaluating placement.");
      setStage("testing");
      setLoading(false);
    }
  }

  async function handleZeroBeginnerBypass() {
    if (loading || bypassLoading) return;
    playClick();
    setBypassLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/placement/bypass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceLanguage: dialect || "es-DO",
          goal,
        }),
      });
      const data = (await response.json()) as {
        assessedLevel?: string;
        placementMode?: string;
        recommendedCourseId?: string;
        recommendedLessonId?: string;
        error?: string;
      };
      if (!response.ok || !data.recommendedCourseId || !data.recommendedLessonId) {
        throw new Error(data.error ?? t("learn.placement.zeroBeginnerError"));
      }
      setLocale("es", { refresh: false });
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem("lurexa_placement_completed", "true");
          localStorage.setItem("lurexa_placement_level", data.assessedLevel ?? "A1");
          localStorage.setItem("lurexa_placement_mode", data.placementMode ?? "zero_beginner_bypass");
        }
      } catch {
        // safe ignore storage quota or sandbox errors
      }
      router.push(`/learn/${data.recommendedCourseId}/${data.recommendedLessonId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("learn.placement.zeroBeginnerError"));
      setBypassLoading(false);
    }
  }

  if (!authReady) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        <p className="mt-4 text-sm font-semibold text-[var(--lx-muted)]">{t("learn.placement.verifyingSession")}</p>
      </div>
    );
  }

  const currentItem = items[currentIndex];
  const progressPercent = items.length > 0 ? Math.round(((currentIndex + 1) / items.length) * 100) : 0;

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--learn-canvas)] pb-16 pt-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <Link
            href="/dashboard"
            className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] hover:text-indigo-600 transition flex items-center gap-1"
          >
            <span>←</span>
            <span>{t("learn.placement.backToDashboard")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSelector
              variant="segmented"
              compact
              locales={["es", "en"]}
              onLocaleChange={(next) => {
                void persistLearnerUiLocale(next, { uiLocaleOverride: true });
              }}
            />
            <span className="hidden sm:inline-flex rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] px-3.5 py-1 text-xs font-bold text-[var(--lx-primary-text)]">
              {t("learn.placement.engineBadge")}
            </span>
          </div>
        </div>

        {/* STAGE 1: INTRO */}
        {stage === "intro" ? (
          <section className="rounded-3xl border border-[var(--lx-border)]/80 bg-[var(--lx-surface)] p-6 shadow-sm sm:p-10">
            <span className="rounded-full border border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-success-text)]">
              {t("learn.placement.adaptiveBadge")}
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
              {t("learn.placement.title")}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[var(--lx-muted)]">
              {t("learn.placement.subtitle")}
            </p>

            {/* Communicative Goal Selection */}
            <div className="mt-8">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-3">
                {t("learn.placement.goalLabel")}
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { id: "work", label: t("learn.placement.goalWork"), icon: "💼" },
                  { id: "daily_life", label: t("learn.placement.goalDailyLife"), icon: "✈️" },
                  { id: "study", label: t("learn.placement.goalStudy"), icon: "🎓" },
                  { id: "teaching", label: t("learn.placement.goalTeaching"), icon: "🧑‍🏫" },
                ].map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    onClick={() => setGoal(item.id)}
                    className={`flex flex-col items-center justify-center rounded-2xl border p-4 text-center transition ${
                      goal === item.id
                        ? "border-[var(--lx-primary)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)] font-bold ring-2 ring-[var(--lx-primary)]/20"
                        : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)] hover:border-[var(--lx-border)]"
                    }`}
                  >
                    <span className="text-2xl mb-1">{item.icon}</span>
                    <span className="text-xs font-bold">{item.label}</span>
                  </Button>
                ))}
              </div>
            </div>

            {/* Diagnostic Feature Callouts */}
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-4">
                <span className="text-lg">⚡</span>
                <h3 className="mt-1 text-xs font-bold text-[var(--lx-ink)]">{t("learn.placement.featureAdaptiveTitle")}</h3>
                <p className="mt-1 text-[11px] text-[var(--lx-muted)]">{t("learn.placement.featureAdaptiveDesc")}</p>
              </div>
              <div className="rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-4">
                <span className="text-lg">🎧</span>
                <h3 className="mt-1 text-xs font-bold text-[var(--lx-ink)]">{t("learn.placement.featureMultiSkillTitle")}</h3>
                <p className="mt-1 text-[11px] text-[var(--lx-muted)]">{t("learn.placement.featureMultiSkillDesc")}</p>
              </div>
              <div className="rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-4">
                <span className="text-lg">📈</span>
                <h3 className="mt-1 text-xs font-bold text-[var(--lx-ink)]">{t("learn.placement.featureModelTitle")}</h3>
                <p className="mt-1 text-[11px] text-[var(--lx-muted)]">{t("learn.placement.featureModelDesc")}</p>
              </div>
            </div>

            {error ? (
              <div className="mt-6 rounded-2xl bg-[var(--lx-destructive-surface)] border border-[var(--lx-destructive-text)]/25 p-4 text-sm text-[var(--lx-destructive-text)]" role="alert">
                {error}
              </div>
            ) : null}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button
                type="button"
                disabled={loading || bypassLoading}
                onClick={() => void startPlacement()}
                className="rounded-2xl bg-indigo-600 px-8 py-4 text-base font-bold text-white shadow-md hover:bg-indigo-500 disabled:opacity-50 transition"
              >
                {loading ? t("learn.placement.startingCta") : t("learn.placement.beginCta")}
              </Button>
              <span className="text-xs text-[var(--lx-muted)]">{t("learn.placement.durationNote")}</span>
            </div>

            <div className="mt-5 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
              <Button
                type="button"
                variant="secondary"
                disabled={loading || bypassLoading}
                onClick={() => void handleZeroBeginnerBypass()}
                className="w-full sm:w-auto rounded-2xl border border-[var(--lx-primary)]/35 bg-[var(--lx-surface)] px-6 py-3 text-sm font-bold text-[var(--lx-primary-text)] shadow-xs hover:bg-[var(--lx-surface-tint)] disabled:opacity-50 transition"
              >
                {bypassLoading ? t("learn.placement.zeroBeginnerLoading") : t("learn.placement.zeroBeginnerCta")}
              </Button>
              <p className="mt-2 text-xs text-[var(--lx-muted)]">
                {t("learn.placement.zeroBeginnerSubtext")}
              </p>
            </div>
          </section>
        ) : null}

        {/* STAGE 2: TESTING */}
        {stage === "testing" && currentItem ? (
          <div className="space-y-6">
            {/* Header & Progress */}
            <div className="rounded-3xl border border-[var(--lx-border)]/80 bg-[var(--lx-surface)] p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 font-bold border ${
                      skillConfig[currentItem.skill].badgeColor
                    }`}
                  >
                    {skillConfig[currentItem.skill].icon} {skillConfig[currentItem.skill].label}
                  </span>
                  <span className="rounded-full bg-[var(--lx-canvas)] px-2.5 py-1 font-bold text-[var(--lx-muted)]">
                    Target: {currentItem.cefr}
                  </span>
                  <span className="rounded-full bg-[var(--lx-info-surface)] px-2.5 py-1 font-bold text-[var(--lx-primary)]">
                    {items.length > 10 ? "Stage 2 of 2: Extended Calibration" : "Stage 1: Core Placement"}
                  </span>
                </div>
                <span className="font-bold text-[var(--lx-muted)]">
                  Question {currentIndex + 1} of {items.length} ({progressPercent}%)
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Placement diagnostic progress"
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--lx-border)]"
              >
                <div
                  className={`h-full bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-accent)] transition-all duration-300 ease-out ${
                    progressPercent > 0 ? "min-w-[6px]" : ""
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Probe Content Card */}
            <section className="rounded-3xl border border-[var(--lx-border)]/80 bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8">
              <h2 className="text-lg font-bold text-[var(--lx-ink)]">{currentItem.title}</h2>

              {/* Context Text for Reading */}
              {currentItem.contextText ? (
                <div className="mt-4 rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)]/80 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-1">Passage Context:</p>
                  <p className="text-sm font-medium text-[var(--lx-ink)] leading-relaxed italic">
                    “{currentItem.contextText}”
                  </p>
                </div>
              ) : null}

              {/* Audio Prompt for Listening */}
              {currentItem.audioPrompt ? (
                <div className="mt-4 rounded-2xl bg-[var(--lx-info-surface)] border border-[var(--lx-info-text)]/25 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[var(--lx-info-text)]">Audio Comprehension Sample</p>
                      <p className="text-xs text-sky-700">Listen carefully to the spoken dialogue:</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={() => {
                          const nextRate = playbackRate === 0.9 ? 0.75 : 0.9;
                          setPlaybackRate(nextRate);
                          if (audioPlaying) playAudioPrompt(currentItem.audioPrompt!, nextRate);
                        }}
                        className="rounded-xl border border-[var(--lx-info)]/40 bg-[var(--lx-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--lx-info-text)] hover:bg-[var(--lx-surface-elevated)]"
                      >
                        Speed: {playbackRate === 0.9 ? "1.0x" : "0.75x"}
                      </Button>
                      <Button
                        type="button"
                        onClick={() => {
                          playClick();
                          playAudioPrompt(currentItem.audioPrompt!);
                        }}
                        className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition flex items-center gap-1.5"
                      >
                        <span>{audioPlaying ? "Playing…" : "▶ Play Audio"}</span>
                      </Button>
                    </div>
                  </div>
                  {audioPlaying && (
                    <div className="rounded-xl border border-[var(--lx-info)]/30 bg-[var(--lx-surface)] p-3 shadow-xs">
                      <AudioWaveform active={true} variant="playback" />
                    </div>
                  )}
                </div>
              ) : null}

              {/* Live Microphone Voice Input for Speaking / Phonetics Probes */}
              {(currentItem.skill === "speaking" || currentItem.skill === "phonetics") && (
                <div className="mt-4 rounded-2xl bg-[var(--lx-surface-tint)] border border-[var(--lx-surface-tint-border)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[var(--lx-primary-text)]">Spoken Interaction &amp; Phonetic Check</p>
                      <p className="text-xs text-[var(--lx-muted)]">You can answer by speaking into your microphone or selecting an option below:</p>
                    </div>
                    <Button
                      type="button"
                      onClick={() => {
                        playClick();
                        startVoiceRecording();
                      }}
                      disabled={isVoiceRecording}
                      className={`rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition flex items-center gap-1.5 ${
                        isVoiceRecording
                          ? "border border-[var(--lx-accent)] bg-[var(--lx-surface)] text-[var(--lx-primary-text)] animate-pulse"
                          : "bg-[var(--lx-primary)] text-white hover:opacity-95"
                      }`}
                    >
                      <span>{isVoiceRecording ? "Listening…" : "Speak Your Answer"}</span>
                    </Button>
                  </div>

                  {isVoiceRecording && (
                    <div className="rounded-xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] p-3 shadow-xs">
                      <AudioWaveform active={true} variant="recording" />
                      <p className="mt-2 text-center text-xs font-semibold text-[var(--lx-primary-text)] animate-pulse">
                        Speak clearly into your microphone now…
                      </p>
                    </div>
                  )}

                  {voiceTranscript && (
                    <div className="rounded-xl bg-teal-100/70 p-3 border border-teal-300 text-xs">
                      <p className="font-bold text-teal-950">Captured Speech Transcript:</p>
                      <p className="mt-1 font-semibold text-teal-900 italic">“{voiceTranscript}”</p>
                    </div>
                  )}
                </div>
              )}

              {/* Question Prompt */}
              <div className="mt-5 rounded-2xl bg-[var(--lx-surface-tint)] border border-[var(--lx-surface-tint-border)] p-4">
                <p className="text-base font-bold text-[var(--lx-ink)]">{currentItem.prompt}</p>
              </div>

              {/* Options */}
              <div className="mt-6 grid gap-3" role="radiogroup" aria-label={currentItem.prompt}>
                {currentItem.options.map((option) => {
                  const isSelected = selectedOption === option;
                  return (
                    <Button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedOption(option)}
                      className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left text-sm font-semibold transition ${
                        isSelected
                          ? "border-[var(--lx-primary)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)] ring-2 ring-[var(--lx-primary)]/20"
                          : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-indigo-300 hover:bg-[var(--lx-canvas)]"
                      }`}
                    >
                      <span>{option}</span>
                      {isSelected ? <span className="text-xs font-bold text-indigo-600">✓ Selected</span> : null}
                    </Button>
                  );
                })}
              </div>

              {/* Next Action */}
              <div className="mt-8 flex items-center justify-between gap-4 border-t border-[var(--lx-border)] pt-6">
                <span className="text-xs text-[var(--lx-muted)]">Select an answer to proceed.</span>
                <Button
                  type="button"
                  disabled={!selectedOption || loading}
                  onClick={() => void handleNextQuestion()}
                  className="rounded-2xl bg-indigo-600 px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-40 transition"
                >
                  {loading
                    ? "Evaluating…"
                    : currentIndex + 1 < items.length
                    ? "Next Question →"
                    : "Finish & Evaluate →"}
                </Button>
              </div>
            </section>
          </div>
        ) : null}

        {/* STAGE 2.5: OPTIONAL 30-SECOND SPEAKING / WRITING / LISTENING MICRO-PROBE */}
        {stage === "micro_probe" && microProbeConfig ? (
          <section className="rounded-3xl border border-[var(--lx-border)]/80 bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full border border-[var(--lx-info)]/40 bg-[var(--lx-info-surface)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-info-text)]">
                Optional 30-Second Micro-Probe
              </span>
              <span className="text-xs font-semibold text-[var(--lx-muted)]">
                Captures real Speaking &amp; Writing evidence
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-[var(--lx-ink)]">
                Add Real Spoken &amp; Written Evidence (Optional)
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--lx-muted)]">
                Multiple-choice questions alone cannot directly measure speaking or writing. Complete any of these quick checks below to include initial Speaking and Writing ratings—or skip and Lurexa will transparently mark them as untested until your first lesson or Coach session.
              </p>
            </div>

            {error ? (
              <div className="rounded-2xl bg-[var(--lx-destructive-surface)] border border-[var(--lx-destructive-text)]/25 p-4 text-sm text-[var(--lx-destructive-text)]" role="alert">
                {error}
              </div>
            ) : null}

            {/* 1. Speaking 30-second Micro-Probe */}
            <div className="rounded-2xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--lx-ink)]">
                    1. 30-Second Speaking Self-Introduction
                  </h3>
                  <p className="mt-1 text-xs text-[var(--lx-muted)] leading-relaxed">
                    {microProbeConfig.speakingPrompt}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--lx-surface)] border border-teal-200 px-3 py-1 text-xs font-bold text-teal-900">
                    {microSpokenSeconds}s / {microProbeConfig.speakingTargetSeconds}s
                  </span>
                  {microSpeakingActive ? (
                    <Button
                      type="button"
                      onClick={stopMicroProbeSpeaking}
                      className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-500 transition"
                    >
                      ■ Stop Recording
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => {
                        playClick();
                        startMicroProbeSpeaking();
                      }}
                      className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-600 transition"
                    >
                      🎙️ Start 30s Speaking Check
                    </Button>
                  )}
                </div>
              </div>

              {microSpeakingActive ? (
                <div className="rounded-xl bg-[var(--lx-surface)] p-3 border border-teal-300">
                  <AudioWaveform active={true} variant="recording" />
                  <p className="mt-2 text-center text-xs font-semibold text-teal-900">
                    Speaking captured live… focus on clarity and natural flow.
                  </p>
                </div>
              ) : null}

              {microSpeechUnsupported ? (
                <p className="rounded-xl border border-[var(--lx-warning)]/40 bg-[var(--lx-warning-surface)] p-3 text-xs font-semibold text-[var(--lx-warning-text)]">
                  Browser speech recognition is unavailable on this device. You can skip the speaking check and calibrate Speaking later in Lurexa Coach.
                </p>
              ) : null}

              {microSpokenTranscript ? (
                <div className="rounded-xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--lx-ink)]">Captured Speaking Transcript:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMicroSpokenTranscript("");
                        setMicroSpokenSeconds(0);
                      }}
                      className="text-[11px] font-bold text-[var(--lx-destructive-text)] hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  <p className="italic text-[var(--lx-ink)]">“{microSpokenTranscript}”</p>
                </div>
              ) : null}
            </div>

            {/* 2. Short Writing Micro-Probe */}
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--lx-ink)]">
                  2. Short Written Response (2–4 sentences)
                </h3>
                <span className="text-xs font-semibold text-[var(--lx-muted)]">
                  {microWrittenResponse.trim()
                    ? `${microWrittenResponse.trim().split(/\s+/).length} words`
                    : "Optional"}
                </span>
              </div>
              <p className="text-xs text-[var(--lx-muted)]">{microProbeConfig.writingPrompt}</p>
              <textarea
                rows={3}
                value={microWrittenResponse}
                onChange={(event) => setMicroWrittenResponse(event.target.value)}
                placeholder="Example: Every weekday I work with international clients, so I want to express technical ideas more naturally in English..."
                className="w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3.5 text-sm text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)]/70 focus:border-[var(--lx-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--lx-focus-ring)]/20"
              />
            </div>

            {/* 3. Listening Comprehension Micro-Check */}
            <div className="rounded-2xl border border-[var(--lx-info)]/40 bg-[var(--lx-info-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--lx-ink)]">
                    3. Quick Listening Comprehension Check
                  </h3>
                  <p className="text-xs text-[var(--lx-info-text)]">{microProbeConfig.listeningQuestion}</p>
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    playClick();
                    playAudioPrompt(microProbeConfig.listeningAudioPrompt);
                  }}
                  className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition"
                >
                  {audioPlaying ? "Playing…" : "▶ Play Listening Clip"}
                </Button>
              </div>
              <div className="grid gap-2" role="radiogroup" aria-label={microProbeConfig.listeningQuestion}>
                {microProbeConfig.listeningOptions.map((option) => {
                  const selected = microListeningAnswer === option;
                  return (
                    <Button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setMicroListeningAnswer(option)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-semibold transition ${
                        selected
                          ? "border-sky-600 bg-[var(--lx-surface)] text-sky-950 ring-2 ring-sky-500/20"
                          : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-sky-300"
                      }`}
                    >
                      <span>{option}</span>
                      {selected ? <span className="font-bold text-sky-700">✓ Selected</span> : null}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--lx-border)] pt-6">
              <Button
                type="button"
                disabled={loading}
                onClick={() => void finalizeDiagnostic(answers, false)}
                className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-3 text-xs font-bold text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] transition"
              >
                Skip Micro-Probe &amp; Finish →
              </Button>
              <Button
                type="button"
                disabled={loading}
                onClick={() => void finalizeDiagnostic(answers, true)}
                className="rounded-2xl bg-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50 transition"
              >
                {loading ? "Synthesizing…" : "Submit & Synthesize Results →"}
              </Button>
            </div>
          </section>
        ) : null}

        {/* STAGE 3: EVALUATING */}
        {stage === "evaluating" ? (
          <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center rounded-3xl bg-[var(--lx-surface)] p-8 text-center shadow-sm">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-teal-200 border-t-teal-600" />
            <h2 className="mt-6 text-xl font-bold text-[var(--lx-ink)]">Synthesizing Diagnostic Model</h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">
              Evaluating multi-skill accuracies across A1–C2, mapping CEFR competencies, and recording initial Learner Model baseline in Lurexa Core…
            </p>
          </div>
        ) : null}

        {/* STAGE 4: RESULTS */}
        {stage === "results" && result ? (
          <section className="rounded-3xl border border-[var(--lx-border)]/80 bg-[var(--lx-surface)] p-6 shadow-sm sm:p-10 animate-in fade-in duration-300">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full border border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-success-text)]">
                ✓ Diagnostic Placement Complete
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {result.isProvisional ? (
                  <span className="rounded-full border border-[var(--lx-warning)]/40 bg-[var(--lx-warning-surface)] px-3 py-1 text-xs font-bold text-[var(--lx-warning-text)]">
                    Provisional Estimate
                  </span>
                ) : null}
                <span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-bold text-[var(--lx-muted)]">
                  Confidence: {result.confidence.toUpperCase()}
                </span>
              </div>
            </div>

            {/* CEFR Level Hero Badge */}
            <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 rounded-3xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-6 sm:p-8 text-[var(--lx-ink)] shadow-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
                  Estimated Proficiency
                </p>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-5xl font-extrabold sm:text-6xl text-[var(--lx-ink)]">{result.estimatedLevel}</span>
                  <span className="text-lg font-bold text-[var(--lx-muted)]">({result.overallScorePercent}% Accuracy)</span>
                </div>
                <p className="mt-3 max-w-md text-xs leading-relaxed text-[var(--lx-muted)]">{result.rationale}</p>
              </div>

              <div className="shrink-0 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-center sm:text-right">
                <p className="text-[10px] uppercase font-bold text-[var(--lx-primary-text)] tracking-wider">Recommended Entry:</p>
                <p className="mt-1 text-sm font-bold text-[var(--lx-ink)] max-w-xs">{result.recommendedStartingPoint}</p>
              </div>
            </div>

            {/* Skill Breakdown & Radar Map */}
            <div className="mt-10">
              <h3 className="text-sm font-black uppercase tracking-wider text-[var(--lx-ink)] mb-6">
                Learner Competency Radar &amp; Multi-Skill Breakdown:
              </h3>
              <div className="grid gap-8 lg:grid-cols-[1.1fr_1.3fr] lg:items-center">
                {/* Radar Chart Visualizer — plots ONLY directly assessed skills */}
                {(() => {
                  const assessedSkills = (
                    Object.entries(result.skillBreakdown) as [PlacementSkill, PlacementSkillResult][]
                  )
                    .filter(([, data]) => !data.untested && data.percent !== null)
                    .map(([skill, data]) => ({
                      skill: skillConfig[skill].shortLabel,
                      score: data.percent ?? 0,
                      level: data.level ?? undefined,
                    }));

                  return (
                    <div className="flex flex-col items-center justify-center rounded-3xl border border-indigo-100 bg-[var(--lx-canvas)] p-6 shadow-inner">
                      {assessedSkills.length >= 3 ? (
                        <SkillRadarChart skills={assessedSkills} size={300} />
                      ) : (
                        <p className="py-12 text-center text-xs font-semibold text-[var(--lx-muted)]">
                          Complete at least 3 skill domains to render the competency radar.
                        </p>
                      )}
                      <p className="mt-3 text-center text-[11px] font-bold text-[var(--lx-muted)]">
                        {assessedSkills.length} Directly Assessed Skill{assessedSkills.length === 1 ? "" : "s"} ({result.estimatedLevel})
                      </p>
                      {result.untestedSkills && result.untestedSkills.length > 0 ? (
                        <p className="mt-1 text-center text-[11px] text-[var(--lx-muted)]">
                          Untested skills ({result.untestedSkills.map((s) => skillConfig[s].shortLabel).join(", ")}) are excluded until directly evidenced.
                        </p>
                      ) : null}
                    </div>
                  );
                })()}

                {/* Linear Skill Bars */}
                <div className="grid gap-3 sm:grid-cols-1">
                  {(Object.entries(result.skillBreakdown) as [PlacementSkill, PlacementSkillResult][]).map(
                    ([skill, data]) => {
                      const isUntested = data.untested || data.level === null || data.percent === null;
                      const pct = data.percent ?? 0;
                      return (
                        <div key={skill} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/80 p-3.5">
                          <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                            <span className="font-bold text-[var(--lx-ink)] flex items-center gap-1.5">
                              <span>{skillConfig[skill].icon}</span>
                              <span>{skillConfig[skill].label}</span>
                            </span>
                            {isUntested ? (
                              <span className="rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2.5 py-0.5 font-bold text-[var(--lx-muted)] text-[11px]">
                                Untested
                              </span>
                            ) : (
                              <span className="rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2.5 py-0.5 font-bold text-indigo-700 text-[11px]">
                                {data.level}
                                {data.provisional ? " · Provisional" : ""}
                              </span>
                            )}
                          </div>
                          {isUntested ? (
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              Not yet assessed — will calibrate automatically from your first speaking/writing activity or Coach session.
                            </p>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--lx-surface)]">
                                <div
                                  className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-bold text-[var(--lx-muted)]">{pct}%</span>
                            </div>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            </div>

            {/* Priority Focus Areas */}
            {result.priorityReinforcements.length > 0 ? (
              <div className="mt-8 rounded-2xl border border-[var(--lx-warning)]/40 bg-[var(--lx-warning-surface)] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-warning-text)] mb-2">
                  Priority Reinforcement Focus Areas:
                </p>
                <div className="flex flex-wrap gap-2">
                  {result.priorityReinforcements.map((focus) => (
                    <span
                      key={focus}
                      className="rounded-xl border border-[var(--lx-warning)]/30 bg-[var(--lx-surface)] px-3 py-1 text-xs font-semibold text-[var(--lx-warning-text)] shadow-sm"
                    >
                      • {focus}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Dominican Spanish Linguistic Transfer Highlights */}
            {result.transferHighlights && result.transferHighlights.length > 0 ? (
              <div className="mt-8 rounded-3xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-6 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)]">
                <div className="flex items-center gap-2 mb-2">
                  <p className="text-xs font-black uppercase tracking-widest text-[var(--lx-primary-text)]">
                    Linguistic Transfer Intelligence (Lurexa Mind)
                  </p>
                </div>
                <h4 className="text-base font-bold text-[var(--lx-ink)] mb-3">Dominican Spanish to English Focus Patterns</h4>
                <div className="space-y-3">
                  {result.transferHighlights.map((highlight, idx) => (
                    <div key={idx} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--lx-primary-text)] font-bold mb-1">
                        <span>{highlight.detectedPattern}</span>
                        <span className="rounded-md bg-[var(--lx-surface-tint)] px-2 py-0.5 text-[10px] text-[var(--lx-primary-text)]">
                          Focus: {highlight.suggestedFocusModule}
                        </span>
                      </div>
                      <p className="text-[var(--lx-muted)] leading-relaxed">{highlight.pedagogicalNote}</p>
                      <p className="mt-2 text-[var(--lx-ink)] font-semibold">Target pattern: {highlight.expectedPattern}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Mind Recommended Ecosystem Plan */}
            {(() => {
              const transfers: DominicanTransferCategory[] =
                result.transferHighlights?.map((t) => t.category) ?? [];

              const ecosystemPlan = MindRecommendationService.generatePlacementEcosystemPlan({
                cefrLevel: result.estimatedLevel,
                overallScorePercent: result.overallScorePercent,
                identifiedDominicanTransfers: transfers,
                priorityReinforcements: result.priorityReinforcements,
                goal,
              });

              return (
                <div className="mt-8 space-y-6">
                  {/* Ecosystem Multi-Tool Synergy Card */}
                  <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-[var(--lx-ink)] shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <span className="rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">
                        ⚡ Lurexa Mind Tool Synergy Plan: {ecosystemPlan.recommendedTier}
                      </span>
                      <span className="text-xs font-bold text-[var(--lx-muted)]">Universal Learner Model Calibrated</span>
                    </div>

                    <h4 className="mt-3 text-lg font-extrabold text-[var(--lx-ink)]">Your Tailored Multi-Product Learning Roadmap</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--lx-muted)]">{ecosystemPlan.tierSynergyReason}</p>

                    {/* 3 Pillars: Learn, Coach, Tracks */}
                    <div className="mt-5 grid gap-4 md:grid-cols-3">
                      {/* Learn Pillar */}
                      <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                        <div className="flex items-center gap-2 text-[var(--lx-success-text)] font-bold text-xs mb-2">
                          <span>📚</span>
                          <span>Lurexa Learn</span>
                        </div>
                        <h5 className="font-bold text-sm text-[var(--lx-ink)]">{ecosystemPlan.primaryCourse.title}</h5>
                        <p className="mt-1 text-[11px] text-[var(--lx-muted)] line-clamp-2">{ecosystemPlan.primaryCourse.description}</p>
                        <p className="mt-3 text-[10px] font-semibold text-[var(--lx-success-text)]">First Step: {ecosystemPlan.primaryCourse.firstLessonTitle}</p>
                      </div>

                      {/* Coach Pillar */}
                      <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                        <div className="flex items-center gap-2 text-[var(--lx-info-text)] font-bold text-xs mb-2">
                          <span>🗣️</span>
                          <span>Lurexa Coach</span>
                        </div>
                        <h5 className="font-bold text-sm text-[var(--lx-ink)]">{ecosystemPlan.coachDrills[0]?.title ?? "Targeted Voice Practice"}</h5>
                        <p className="mt-1 text-[11px] text-[var(--lx-muted)] line-clamp-2">{ecosystemPlan.coachDrills[0]?.reason ?? "Work on conversational fluency and phonetics."}</p>
                        <Link
                          href={ecosystemPlan.coachDrills[0]?.actionHref ?? "/coach"}
                          className="mt-3 inline-block text-[10px] font-bold text-[var(--lx-primary-text)] hover:underline"
                        >
                          Launch Coach Voice Session →
                        </Link>
                      </div>

                      {/* Career Tracks Pillar */}
                      <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                        <div className="flex items-center gap-2 text-[var(--lx-warning-text)] font-bold text-xs mb-2">
                          <span>💼</span>
                          <span>Career Tracks</span>
                        </div>
                        <div className="space-y-1.5">
                          {ecosystemPlan.recommendedCareerTracks.map((trk) => (
                            <div key={trk.slug} className="flex items-center justify-between text-[11px]">
                              <span className="text-[var(--lx-ink)] truncate">{trk.title}</span>
                              <span className={`text-[10px] font-bold ${trk.status === "unlocked" ? "text-emerald-400" : "text-slate-500"}`}>
                                {trk.status === "unlocked" ? "✓ Ready" : `🔒 ${trk.minimumLevel}+`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Subscription Benefits */}
                    <div className="mt-5 border-t border-white/10 pt-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-2">Plan Synergy Benefits:</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {ecosystemPlan.synergyBenefits.map((benefit, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                            <span className="text-cyan-400">✓</span>
                            <span>{benefit}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Action CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[var(--lx-border)] pt-6">
              <Button
                type="button"
                onClick={() => router.push(`/learn/${result.recommendedCourseId}/${result.recommendedLessonId}`)}
                className="rounded-2xl bg-[var(--lx-success)] px-8 py-4 text-base font-bold text-white shadow-md hover:brightness-110 transition"
              >
                Start Your Recommended Path →
              </Button>
              <Link
                href="/coach"
                className="rounded-2xl border border-[var(--lx-border)] px-6 py-4 text-sm font-bold text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] transition"
              >
                Practice Spoken English in Coach 🗣️
              </Link>
              <Button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="rounded-2xl px-5 py-4 text-xs font-bold text-[var(--lx-muted)] hover:text-[var(--lx-ink)] transition"
              >
                Go to Dashboard
              </Button>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default function PlacementPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="mt-4 text-sm font-semibold text-[var(--lx-muted)]">Loading Placement Assessment…</p>
        </div>
      }
    >
      <PlacementContent />
    </Suspense>
  );
}
