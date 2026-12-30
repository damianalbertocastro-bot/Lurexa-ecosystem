"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getEcosystemUrl } from "@lurexa/config/domains";
import type { TeachEntryPlacementAttempt, TeachEntryPlacementMindAdvice } from "@lurexa/types";
import { Button } from "@lurexa/ui/button";
import { TeachShell } from "../components/TeachShell";
import { useTeachAuth } from "../components/TeachAuthProvider";

type ProbeItem = {
  id: string;
  cefr: string;
  skill: "listening" | "vocabulary" | "grammar" | "reading" | "phonetics";
  title: string;
  prompt: string;
  contextText?: string;
  audioPrompt?: string;
  options: string[];
  focusArea: string;
};

type MicroProbeConfig = {
  id: string;
  speakingPrompt: string;
  speakingTargetSeconds: number;
  writingPrompt: string;
  listeningAudioPrompt: string;
  listeningQuestion: string;
  listeningOptions: string[];
};

type ExamPayload = {
  examId: string;
  requiredLevel: "B1";
  requiredSkills: Array<"listening" | "vocabulary" | "grammar" | "reading" | "speaking">;
  probes: ProbeItem[];
  microProbe: MicroProbeConfig;
  previousAttempt: TeachEntryPlacementAttempt | null;
};

type SkillBreakdownEntry = {
  score: number | null;
  maxScore: number;
  percent: number | null;
  level: string | null;
  untested: boolean;
  provisional: boolean;
};

type SubmissionResult = {
  passed: boolean;
  canAccessTeach: boolean;
  estimatedLevel: string;
  overallScorePercent: number;
  skillBreakdown: Record<string, SkillBreakdownEntry>;
  skillLevels: Record<"listening" | "vocabulary" | "grammar" | "reading" | "speaking", string | null>;
  weakestSkills: string[];
  mindAdvice: TeachEntryPlacementMindAdvice;
  evaluatedAt: string;
  canRetake: boolean;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const SKILL_SECTIONS: Array<{
  key: "listening" | "vocabulary" | "grammar" | "reading";
  label: string;
  description: string;
}> = [
  {
    key: "listening",
    label: "1. Listening Comprehension",
    description: "Listen to each short prompt and select the option that best matches the speaker's meaning.",
  },
  {
    key: "vocabulary",
    label: "2. Vocabulary in Context",
    description: "Choose the word or phrase that fits naturally and clearly in each situation.",
  },
  {
    key: "grammar",
    label: "3. Grammar & Structure",
    description: "Select the accurate grammatical form for clear written and spoken communication.",
  },
  {
    key: "reading",
    label: "4. Reading Comprehension",
    description: "Read each short passage carefully and answer the comprehension question.",
  },
];

const ALL_FIVE_SKILLS: Array<{ key: "listening" | "vocabulary" | "grammar" | "reading" | "speaking"; label: string }> = [
  { key: "listening", label: "Listening" },
  { key: "vocabulary", label: "Vocabulary" },
  { key: "grammar", label: "Grammar" },
  { key: "reading", label: "Reading" },
  { key: "speaking", label: "Speaking" },
];

const learnUrl = getEcosystemUrl("learn");
const coachUrl = getEcosystemUrl("coach");

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const emptySubscribe = () => () => {};
function getSpeechSupportSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export default function TeachEntryPlacementPage() {
  const router = useRouter();
  const { user, canAccessTeach, entryPathway, loading: authLoading, refreshProfile } = useTeachAuth();

  const [exam, setExam] = useState<ExamPayload | null>(null);
  const [loadingExam, setLoadingExam] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [listeningCheckAnswer, setListeningCheckAnswer] = useState("");
  const [spokenTranscript, setSpokenTranscript] = useState("");
  const [spokenDurationSeconds, setSpokenDurationSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [showRetakeForm, setShowRetakeForm] = useState(true);

  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const [audioNoticeByKey, setAudioNoticeByKey] = useState<Record<string, string>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const speechSupported = useSyncExternalStore(emptySubscribe, getSpeechSupportSnapshot, () => false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      recognitionRef.current?.stop();
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const loadExam = useCallback(async () => {
    if (!user) return;
    setLoadingExam(true);
    setLoadError(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teach/entry-placement", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = (await response.json()) as ExamPayload & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Unable to load the Teach B1+ entry placement exam.");
      }
      setExam(data);
      if (data.previousAttempt && !data.previousAttempt.meetsB1Requirement) {
        setShowRetakeForm(false);
      } else {
        setShowRetakeForm(true);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load placement exam.");
    } finally {
      setLoadingExam(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading || !user || canAccessTeach || entryPathway !== "teach_only_placement") {
      return;
    }
    let cancelled = false;
    user
      .getIdToken()
      .then((token) =>
        fetch("/api/teach/entry-placement", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }),
      )
      .then(async (response) => {
        const data = (await response.json()) as ExamPayload & { error?: string };
        if (!response.ok) {
          throw new Error(data.error || "Unable to load the Teach B1+ entry placement exam.");
        }
        if (cancelled) return;
        setExam(data);
        setShowRetakeForm(!(data.previousAttempt && !data.previousAttempt.meetsB1Requirement));
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Unable to load placement exam.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingExam(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, canAccessTeach, entryPathway]);

  const playAudioPrompt = useCallback(
    async (audioKey: string, text: string, slow = false) => {
      if (!user) return;
      setPlayingAudioKey(audioKey);
      setAudioNoticeByKey((prev) => {
        const next = { ...prev };
        delete next[audioKey];
        return next;
      });
      try {
        audioRef.current?.pause();
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        const token = await user.getIdToken();
        const response = await fetch("/api/teach/audio", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ text, accentLocale: "en-US", slow }),
        });

        if (response.ok) {
          const payload = (await response.json()) as { audioBase64?: string; contentType?: string };
          if (payload.audioBase64) {
            const audio = new Audio(`data:${payload.contentType || "audio/mpeg"};base64,${payload.audioBase64}`);
            audioRef.current = audio;
            audio.onended = () => setPlayingAudioKey(null);
            audio.onerror = () => {
              setPlayingAudioKey(null);
              setAudioNoticeByKey((prev) => ({
                ...prev,
                [audioKey]: "Audio playback failed. You can read the audio transcript below while continuing.",
              }));
            };
            await audio.play();
            return;
          }
        }
        throw new Error("TTS unavailable");
      } catch {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = "en-US";
            utterance.rate = slow ? 0.8 : 0.96;
            utterance.onend = () => setPlayingAudioKey(null);
            utterance.onerror = () => setPlayingAudioKey(null);
            window.speechSynthesis.speak(utterance);
            setAudioNoticeByKey((prev) => ({
              ...prev,
              [audioKey]: "Playing via device voice preview (studio neural audio is currently unavailable).",
            }));
            return;
          } catch {
            // Fall through to honest notice
          }
        }
        setPlayingAudioKey(null);
        setAudioNoticeByKey((prev) => ({
          ...prev,
          [audioKey]: "Audio synthesis is unavailable on this device. Please use the transcript shown below for this question.",
        }));
      }
    },
    [user],
  );

  const toggleSpeakingCapture = () => {
    setSpeechNotice(null);
    if (isRecording) {
      recognitionRef.current?.stop();
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      setIsRecording(false);
      setSpokenDurationSeconds((prev) => Math.max(prev, recordingSeconds));
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setSpeechNotice("Live browser speech capture is not available in this browser. Please practice aloud and type your exact spoken response below.");
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i]?.[0]?.transcript;
          if (item) parts.push(item);
        }
        setSpokenTranscript(parts.join(" ").trim());
      };
      recognition.onerror = (event) => {
        setSpeechNotice(`Microphone capture note (${event.error}). You can edit or type your spoken response directly below.`);
        setIsRecording(false);
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      };
      recognition.onend = () => {
        setIsRecording(false);
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      };
      recognitionRef.current = recognition;
      setRecordingSeconds(0);
      setIsRecording(true);
      recognition.start();
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((sec) => sec + 1);
        setSpokenDurationSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setSpeechNotice("Unable to access the microphone. Please practice aloud and type your spoken response below.");
      setIsRecording(false);
    }
  };

  const probesBySkill = useMemo(() => {
    const groups: Record<"listening" | "vocabulary" | "grammar" | "reading", ProbeItem[]> = {
      listening: [],
      vocabulary: [],
      grammar: [],
      reading: [],
    };
    for (const probe of exam?.probes ?? []) {
      if (probe.skill in groups) {
        groups[probe.skill as keyof typeof groups].push(probe);
      }
    }
    return groups;
  }, [exam?.probes]);

  const answeredCount = useMemo(
    () => Object.values(answers).filter((val) => val.trim().length > 0).length,
    [answers],
  );
  const speakingWordCount = countWords(spokenTranscript);
  const speakingComplete = speakingWordCount >= 5 && spokenTranscript.trim().length >= 15;
  const readyToSubmit = answeredCount >= 8 && speakingComplete && !submitting;

  const handleSubmitExam = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !readyToSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teach/entry-placement", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          answers,
          microProbe: {
            spokenTranscript: spokenTranscript.trim(),
            spokenDurationSeconds,
            ...(listeningCheckAnswer.trim() ? { listeningCheckAnswer: listeningCheckAnswer.trim() } : {}),
          },
        }),
      });
      const data = (await response.json()) as SubmissionResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Unable to evaluate your entry placement exam.");
      }
      setResult(data);
      setShowRetakeForm(false);
      await refreshProfile();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit exam.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartRetake = () => {
    setResult(null);
    setAnswers({});
    setListeningCheckAnswer("");
    setSpokenTranscript("");
    setSpokenDurationSeconds(0);
    setRecordingSeconds(0);
    setAudioNoticeByKey({});
    setSpeechNotice(null);
    setSubmitError(null);
    setShowRetakeForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderMindAdviceCard = (
    estimatedLevel: string,
    skillLevels: Record<"listening" | "vocabulary" | "grammar" | "reading" | "speaking", string | null>,
    weakestSkills: string[],
    mindAdvice: TeachEntryPlacementMindAdvice,
    passed: boolean,
    overallScorePercent: number,
  ) => (
    <section
      aria-live="polite"
      className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-lg sm:p-10 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider ${
              passed
                ? "bg-[var(--lx-success-surface)] text-[var(--lx-success-text)]"
                : "bg-[var(--lx-warning-surface)] text-[var(--lx-warning-text)]"
            }`}
          >
            {passed ? "B1+ Entry Requirement Met" : "Below B1 — Preparation Recommended"}
          </span>
          <h2 className="text-2xl font-black tracking-[-.04em] text-[var(--lx-ink)] sm:text-3xl">
            {passed
              ? `Welcome to Lurexa Teach (Provisional ${estimatedLevel})`
              : `Provisional Level: ${estimatedLevel} (${overallScorePercent}%)`}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--lx-muted)]">{mindAdvice.summary}</p>
        </div>

        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 py-4 text-center min-w-[130px]">
          <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
            Overall Score
          </span>
          <b className="mt-1 block text-3xl font-black text-[var(--lx-primary)]">{overallScorePercent}%</b>
          <span className="text-xs font-bold text-[var(--lx-ink)]">Level {estimatedLevel}</span>
        </div>
      </div>

      {/* 5-skill breakdown */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {ALL_FIVE_SKILLS.map(({ key, label }) => {
          const level = skillLevels[key];
          const isWeak = weakestSkills.includes(key);
          return (
            <div
              key={key}
              className={`rounded-2xl border p-4 text-center ${
                isWeak && !passed
                  ? "border-[var(--lx-warning)] bg-[var(--lx-warning-surface)]/50"
                  : "border-[var(--lx-border)] bg-[var(--lx-canvas)]"
              }`}
            >
              <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                {label}
              </span>
              <b className="mt-1 block text-lg font-black text-[var(--lx-ink)]">{level ?? "—"}</b>
              {isWeak && !passed ? (
                <span className="mt-0.5 block text-[10px] font-bold text-[var(--lx-warning-text)]">
                  Focus area
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Lurexa Mind Recommendations */}
      {mindAdvice.learnRecommendations.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--lx-primary)]">
            Lurexa Mind · Recommended Learn Lessons
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {mindAdvice.learnRecommendations.map((rec) => (
              <a
                key={`${rec.skill}-${rec.title}`}
                href={rec.targetUrl || learnUrl}
                className="group rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 transition hover:border-[var(--lx-primary)]"
              >
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                  {rec.skill}
                </span>
                <p className="mt-1 text-sm font-black text-[var(--lx-ink)] group-hover:text-[var(--lx-primary)]">
                  {rec.title} →
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--lx-muted)]">{rec.reason}</p>
              </a>
            ))}
          </div>
        </div>
      ) : null}

      {mindAdvice.coachRecommendations.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--lx-secondary)]">
            Lurexa Mind · Speaking Practice in Coach
          </h3>
          <div className="grid gap-3">
            {mindAdvice.coachRecommendations.map((rec) => (
              <a
                key={`${rec.focus}-${rec.title}`}
                href={rec.targetUrl || coachUrl}
                className="group rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 transition hover:border-[var(--lx-secondary)]"
              >
                <p className="text-sm font-black text-[var(--lx-ink)] group-hover:text-[var(--lx-secondary)]">
                  {rec.title} →
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--lx-muted)]">{rec.reason}</p>
              </a>
            ))}
          </div>
        </div>
      ) : null}

      <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3 text-xs leading-relaxed text-[var(--lx-muted)]">
        {mindAdvice.retakeGuidance}
      </p>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        {passed ? (
          <Button
            type="button"
            onClick={async () => {
              await refreshProfile();
              router.push("/dashboard");
            }}
            className="min-h-11 rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-black text-white hover:opacity-90"
          >
            Enter Lurexa Teach →
          </Button>
        ) : (
          <>
            <Button
              type="button"
              onClick={handleStartRetake}
              className="min-h-11 rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-black text-white hover:opacity-90"
            >
              Retake B1 Entry Exam
            </Button>
            <a
              href={learnUrl}
              className="inline-flex min-h-11 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 text-sm font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)]"
            >
              Go to Lurexa Learn
            </a>
            <a
              href={coachUrl}
              className="inline-flex min-h-11 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 text-sm font-bold text-[var(--lx-ink)] hover:border-[var(--lx-secondary)]"
            >
              Practice Speaking in Coach
            </a>
          </>
        )}
      </div>
    </section>
  );

  return (
    <TeachShell active="Assessment">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-5 py-10 sm:px-8 space-y-8">
        <header className="space-y-3">
          <span className="inline-flex rounded-full bg-[var(--lx-info-surface)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--lx-info-text)]">
            Teach Entry Placement · B1+ Required
          </span>
          <h1 className="text-3xl font-black tracking-[-.05em] text-[var(--lx-ink)] sm:text-4xl">
            5-Skill English Entry Exam
          </h1>
          <p className="text-sm leading-relaxed text-[var(--lx-muted)] max-w-2xl">
            New educators joining Lurexa Teach outside Lurexa Learn do not need admin approval. Complete this placement assessment covering{" "}
            <strong className="text-[var(--lx-ink)]">listening, vocabulary, grammar, reading, and speaking</strong>.
            Scoring <strong className="text-[var(--lx-ink)]">B1 or higher</strong> unlocks Teach immediately; below B1, Lurexa Mind recommends targeted Learn lessons and Coach speaking practice before you retake.
          </p>
        </header>

        {authLoading || !user ? (
          <div role="status" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-10 text-center text-sm font-bold text-[var(--lx-muted)]">
            Checking your Lurexa Teach eligibility…
          </div>
        ) : canAccessTeach && !result ? (
          <section className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 space-y-4">
            <h2 className="text-2xl font-black text-[var(--lx-ink)]">Your Lurexa Teach access is already unlocked.</h2>
            <p className="text-sm text-[var(--lx-muted)]">
              You are authorized to enter Lurexa Teach. You can head straight to your dashboard or take the optional classroom speaking diagnostic inside Assessment.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-5 text-sm font-black text-white hover:opacity-90"
              >
                Go to Teach Dashboard <span aria-hidden="true" className="ml-1">→</span>
              </Link>
              <Link
                href="/assessment/diagnostic"
                className="inline-flex min-h-11 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 text-sm font-bold text-[var(--lx-ink)]"
              >
                Open Speaking Diagnostic
              </Link>
            </div>
          </section>
        ) : entryPathway === "learn_approval_required" ? (
          <section className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 space-y-4">
            <h2 className="text-2xl font-black text-[var(--lx-ink)]">Administrator Approval Required for Learn Accounts</h2>
            <p className="text-sm text-[var(--lx-muted)]">
              Because your account is already registered in Lurexa Learn, entering Lurexa Teach requires submitting the Educator Access Request Form for your Institution Admin or Lurexa Super Admin.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-5 text-sm font-black text-white hover:opacity-90"
            >
              Complete Educator Access Request Form <span aria-hidden="true" className="ml-1">→</span>
            </Link>
          </section>
        ) : loadingExam ? (
          <div role="status" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-10 text-center text-sm font-bold text-[var(--lx-muted)]">
            Loading your 5-skill B1+ entry placement exam…
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-3xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-6 text-sm font-bold text-[var(--lx-destructive-text)] space-y-3">
            <p>{loadError}</p>
            <Button type="button" onClick={() => void loadExam()}>Retry</Button>
          </div>
        ) : result ? (
          renderMindAdviceCard(
            result.estimatedLevel,
            result.skillLevels,
            result.weakestSkills,
            result.mindAdvice,
            result.passed,
            result.overallScorePercent,
          )
        ) : exam?.previousAttempt && !showRetakeForm ? (
          renderMindAdviceCard(
            exam.previousAttempt.estimatedLevel,
            exam.previousAttempt.skillLevels,
            exam.previousAttempt.weakestSkills,
            exam.previousAttempt.mindAdvice,
            exam.previousAttempt.meetsB1Requirement,
            exam.previousAttempt.overallScorePercent,
          )
        ) : exam ? (
          <form onSubmit={handleSubmitExam} className="space-y-8">
            {/* Sticky progress strip */}
            <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/95 px-4 py-3 backdrop-blur-md shadow-sm">
              <div className="text-xs font-bold text-[var(--lx-muted)]">
                Answered: <strong className="text-[var(--lx-ink)]">{answeredCount}</strong> / {exam.probes.length} (min 8 required)
                <span className="mx-2">·</span>
                Speaking:{" "}
                <strong className={speakingComplete ? "text-[var(--lx-success-text)]" : "text-[var(--lx-warning-text)]"}>
                  {speakingComplete ? "Ready" : "Required (5+ words)"}
                </strong>
              </div>
              <span className="rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-3 py-1 text-[11px] font-black text-[var(--lx-primary)]">
                Target: Provisional B1+
              </span>
            </div>

            {SKILL_SECTIONS.map((section) => {
              const items = probesBySkill[section.key];
              if (items.length === 0) return null;
              return (
                <section
                  key={section.key}
                  className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8 space-y-6"
                >
                  <div className="border-b border-[var(--lx-border)] pb-4">
                    <h2 className="text-xl font-black text-[var(--lx-ink)]">{section.label}</h2>
                    <p className="mt-1 text-xs text-[var(--lx-muted)]">{section.description}</p>
                  </div>

                  <div className="space-y-6">
                    {items.map((item, idx) => {
                      const audioKey = `probe-${item.id}`;
                      const notice = audioNoticeByKey[audioKey];
                      return (
                        <fieldset key={item.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-4">
                          <legend className="text-sm font-black text-[var(--lx-ink)] px-1">
                            {idx + 1}. {item.title}
                            <span className="ml-2 rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--lx-muted)]">
                              {item.cefr}
                            </span>
                          </legend>

                          {item.audioPrompt ? (
                            <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => void playAudioPrompt(audioKey, item.audioPrompt!, false)}
                                  disabled={playingAudioKey === audioKey}
                                  className="rounded-lg bg-[var(--lx-primary)] px-4 text-xs font-black text-white"
                                >
                                  {playingAudioKey === audioKey ? "Playing…" : "Play Audio"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => void playAudioPrompt(audioKey, item.audioPrompt!, true)}
                                  disabled={playingAudioKey === audioKey}
                                  className="rounded-lg text-xs font-bold"
                                >
                                  Play Slower (0.8x)
                                </Button>
                              </div>
                              {notice ? (
                                <p role="status" aria-live="polite" className="text-[11px] font-medium text-[var(--lx-warning-text)]">{notice}</p>
                              ) : null}
                              <details className="text-xs text-[var(--lx-muted)]">
                                <summary className="cursor-pointer font-semibold hover:text-[var(--lx-ink)]">
                                  Show accessibility transcript
                                </summary>
                                <p className="mt-2 italic text-[var(--lx-ink)]">{item.audioPrompt}</p>
                              </details>
                            </div>
                          ) : null}

                          {item.contextText ? (
                            <blockquote className="rounded-xl border-l-4 border-[var(--lx-primary)] bg-[var(--lx-surface)] p-4 text-sm leading-relaxed text-[var(--lx-ink)]">
                              {item.contextText}
                            </blockquote>
                          ) : null}

                          <p className="text-sm font-semibold text-[var(--lx-ink)]">{item.prompt}</p>

                          <div className="grid gap-2">
                            {item.options.map((option) => {
                              const selected = answers[item.id] === option;
                              return (
                                <label
                                  key={option}
                                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                                    selected
                                      ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 text-[var(--lx-ink)] font-bold"
                                      : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`probe-${item.id}`}
                                    value={option}
                                    checked={selected}
                                    onChange={() => setAnswers((prev) => ({ ...prev, [item.id]: option }))}
                                    className="size-4 accent-[var(--lx-primary)]"
                                  />
                                  <span>{option}</span>
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      );
                    })}

                    {/* Additional Listening micro-probe check */}
                    {section.key === "listening" && exam.microProbe.listeningQuestion ? (
                      <fieldset className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-4">
                        <legend className="text-sm font-black text-[var(--lx-ink)] px-1">
                          {items.length + 1}. Real-World Audio Check
                          <span className="ml-2 rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--lx-muted)]">
                            Listening
                          </span>
                        </legend>
                        <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-2.5">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void playAudioPrompt("micro-listening", exam.microProbe.listeningAudioPrompt, false)}
                              disabled={playingAudioKey === "micro-listening"}
                              className="rounded-lg bg-[var(--lx-primary)] px-4 text-xs font-black text-white"
                            >
                              {playingAudioKey === "micro-listening" ? "Playing…" : "Play Audio"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => void playAudioPrompt("micro-listening", exam.microProbe.listeningAudioPrompt, true)}
                              disabled={playingAudioKey === "micro-listening"}
                              className="rounded-lg text-xs font-bold"
                            >
                              Play Slower (0.8x)
                            </Button>
                          </div>
                          {audioNoticeByKey["micro-listening"] ? (
                            <p role="status" aria-live="polite" className="text-[11px] font-medium text-[var(--lx-warning-text)]">
                              {audioNoticeByKey["micro-listening"]}
                            </p>
                          ) : null}
                          <details className="text-xs text-[var(--lx-muted)]">
                            <summary className="cursor-pointer font-semibold hover:text-[var(--lx-ink)]">
                              Show accessibility transcript
                            </summary>
                            <p className="mt-2 italic text-[var(--lx-ink)]">{exam.microProbe.listeningAudioPrompt}</p>
                          </details>
                        </div>
                        <p className="text-sm font-semibold text-[var(--lx-ink)]">{exam.microProbe.listeningQuestion}</p>
                        <div className="grid gap-2">
                          {exam.microProbe.listeningOptions.map((option) => {
                            const selected = listeningCheckAnswer === option;
                            return (
                              <label
                                key={option}
                                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                                  selected
                                    ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 text-[var(--lx-ink)] font-bold"
                                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="micro-listening-check"
                                  value={option}
                                  checked={selected}
                                  onChange={() => setListeningCheckAnswer(option)}
                                  className="size-4 accent-[var(--lx-primary)]"
                                />
                                <span>{option}</span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    ) : null}
                  </div>
                </section>
              );
            })}

            {/* 5. Speaking micro-probe (Required) */}
            <section className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8 space-y-5">
              <div className="border-b border-[var(--lx-border)] pb-4">
                <h2 className="text-xl font-black text-[var(--lx-ink)]">5. Speaking Response (Required)</h2>
                <p className="mt-1 text-xs text-[var(--lx-muted)]">
                  Aim for <strong>2–4 complete sentences (~{exam.microProbe.speakingTargetSeconds} seconds)</strong>. This quick check performs a provisional evaluation of communicative structure, vocabulary, and grammar from your spoken transcript (no audio is permanently uploaded; never accent erasure).
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-4">
                <p className="text-sm font-semibold text-[var(--lx-ink)]">{exam.microProbe.speakingPrompt}</p>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    onClick={toggleSpeakingCapture}
                    className={`rounded-xl px-5 text-xs font-black text-white ${
                      isRecording ? "bg-[var(--lx-destructive)]" : "bg-[var(--lx-primary)]"
                    }`}
                  >
                    {isRecording ? `Stop Recording (${recordingSeconds}s)` : "Start Speaking Capture"}
                  </Button>
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    Duration: {spokenDurationSeconds}s · Words: {speakingWordCount}
                  </span>
                </div>

                {!speechSupported ? (
                  <p className="text-xs text-[var(--lx-muted)]">
                    Live microphone transcription is unavailable in this browser. Practice your response aloud, then type your exact spoken transcript below.
                  </p>
                ) : (
                  <p className="text-xs text-[var(--lx-muted)]">
                    Browser speech-to-text may mis-transcribe Dominican or non-US English accents — please review and correct any misheard words in the box below before submitting.
                  </p>
                )}
                {speechNotice ? (
                  <p role="status" className="text-xs font-semibold text-[var(--lx-warning-text)]">
                    {speechNotice}
                  </p>
                ) : null}

                <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
                  Your Spoken Response Transcript (minimum 5 words)
                  <textarea
                    value={spokenTranscript}
                    onChange={(event) => setSpokenTranscript(event.target.value)}
                    rows={4}
                    required
                    placeholder="Record using the microphone above or type what you spoke verbatim…"
                    className="mt-2 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3.5 text-sm text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)] focus:ring-2 focus:ring-[var(--lx-primary)]/20"
                  />
                </label>
              </div>
            </section>

            {submitError ? (
              <div role="alert" className="rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-bold text-[var(--lx-destructive-text)]">
                {submitError}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
              <p className="text-xs text-[var(--lx-muted)] max-w-md">
                Your results are recorded as provisional evidence in the single Lurexa Learner Model so Lurexa Learn and Lurexa Coach can adapt smoothly if you need prep before entering Teach.
              </p>
              <Button
                type="submit"
                disabled={!readyToSubmit}
                className="min-h-12 rounded-xl bg-[var(--lx-primary)] px-7 text-sm font-black text-white hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? "Evaluating Your 5 Skills…" : "Submit B1+ Entry Exam"}
              </Button>
            </div>
          </form>
        ) : null}
      </main>
    </TeachShell>
  );
}
