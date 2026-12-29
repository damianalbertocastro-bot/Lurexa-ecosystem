"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { AudioWaveform } from "@lurexa/ui/AudioWaveform";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import type { CefrLevel } from "@lurexa/types";
import { Button } from "@lurexa/ui/button";
import { AudioPreflightModal } from "@lurexa/ui/AudioPreflightModal";
import { AuthService } from "@lurexa/backend";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { MicIcon } from "@lurexa/ui/LurexaIcons";

interface DiagnosticPrompt {
  level: CefrLevel;
  prompt: string;
  targetFocus: string;
  sampleExpected: string;
}

const DIAGNOSTIC_PROMPTS: DiagnosticPrompt[] = [
  {
    level: "A1",
    prompt: "Please state your name, where you are from, and what you usually do on weekdays.",
    targetFocus: "Basic sentence structure, initial /s/ cluster stability, and present tense clarity.",
    sampleExpected: "My name is Carlos. I am from Santo Domingo. On weekdays I work and study English.",
  },
  {
    level: "A2",
    prompt: "Describe an interesting place you visited in the past and what you enjoyed about it.",
    targetFocus: "Past tense regular -ed endings (/t/, /d/, /ɪd/) and chronological narrative flow.",
    sampleExpected: "Last year I visited Samaná. I enjoyed the beaches and walked along the coast.",
  },
  {
    level: "B1",
    prompt: "In your opinion, what is the best way to learn a new language and why?",
    targetFocus: "Opinion justification, discourse markers ('furthermore', 'in my view'), and natural rhythm.",
    sampleExpected: "In my opinion, the best way to learn is by practicing daily speaking in realistic conversations.",
  },
  {
    level: "B2",
    prompt: "A client asks for a 20% discount on a tight timeline. Explain how you would negotiate a conditional trade-off diplomatically.",
    targetFocus: "Executive conditionals ('provided that', 'whereas'), hedging, and contrastive stress.",
    sampleExpected: "Provided that your team commits to an annual plan, we would be prepared to adjust pricing while protecting quality.",
  },
  {
    level: "C1",
    prompt: "Should institutions prioritize communicative intelligibility over accent conformity in global English? Defend your stance with nuance.",
    targetFocus: "C1/C2 register control, syntactic variety (inversion/concession), and balanced prosodic cadence.",
    sampleExpected: "Were institutions to equate intelligibility with accent erasure, they would undermine authentic global communication.",
  },
];

interface TaskDiagnosticScore {
  taskIndex: number;
  targetLevel: CefrLevel;
  intelligibilityScore: number;
  passedBenchmark: boolean;
  detectedPatterns: string[];
  feedbackNotes: string;
}

interface OralPlacementResult {
  estimatedLevel: CefrLevel;
  overallIntelligibilityScore: number;
  confidence: "low" | "medium" | "high";
  isProvisional?: boolean;
  persistedToCore?: boolean;
  taskScores: TaskDiagnosticScore[];
  detectedTransferPatterns: string[];
  recommendedCourseId: string;
  recommendedStartingFocus: string;
  priorityTargets: string[];
  feedback: string;
  evaluatedAt: string;
}

interface BrowserSpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

function encodeBlobToBase64(blob?: Blob): Promise<string | undefined> {
  if (!blob || blob.size === 0) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = typeof reader.result === "string" ? reader.result : "";
      const base64 = value.includes(",") ? value.split(",")[1] : value;
      resolve(base64 || undefined);
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });
}

function decodeBase64ToBlob(base64?: string, mimeType = "audio/webm"): Blob | undefined {
  if (!base64 || typeof atob !== "function") return undefined;
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.byteLength > 0 ? new Blob([bytes], { type: mimeType }) : undefined;
  } catch {
    return undefined;
  }
}

export default function CoachPlacementPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlobs, setRecordedBlobs] = useState<Array<Blob | undefined>>([]);
  const [durationsMs, setDurationsMs] = useState<number[]>([]);
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [showPreflight, setShowPreflight] = useState(false);
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [result, setResult] = useState<OralPlacementResult | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const activeTranscriptRef = useRef<string>("");
  const recordStartRef = useRef<number>(0);
  const resumedRef = useRef(false);

  const { playClick, playSuccess, playAchievement } = useSoundEffects();

  const currentPrompt = DIAGNOSTIC_PROMPTS[currentStep];

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // cleanup safe
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        recognitionRef.current?.stop();
      } catch {
        // cleanup safe
      }
    };
  }, []);

  const pickSupportedAudioMimeType = (): string | undefined => {
    if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
      return undefined;
    }
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate));
  };

  const startRecording = async () => {
    setError(null);
    playClick();
    activeTranscriptRef.current = "";
    chunksRef.current = [];
    recordStartRef.current = Date.now();

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Audio recording is not supported in this browser. Please use a modern browser with microphone access enabled.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setIsRecording(false);
      setError(
        "Microphone access is required for honest oral placement. Please allow microphone access and try recording again."
      );
      return;
    }

    streamRef.current = stream;

    if (typeof window !== "undefined") {
      const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognitionClass) {
        try {
          const recognizer = new SpeechRecognitionClass();
          recognizer.continuous = true;
          recognizer.interimResults = true;
          recognizer.lang = "en-US";

          recognizer.onresult = (event: BrowserSpeechRecognitionEvent) => {
            let fullText = "";
            for (let i = 0; i < event.results.length; i++) {
              const item = event.results.item(i);
              if (item && item[0]) {
                fullText += " " + item[0].transcript;
              }
            }
            activeTranscriptRef.current = fullText.trim();
          };

          recognizer.onerror = () => {
            // Keep recording audio safely
          };

          recognizer.start();
          recognitionRef.current = recognizer;
        } catch {
          // Audio blob will still be evaluated server-side via Gemini multimodal audio
        }
      }
    }

    try {
      const preferredMimeType = pickSupportedAudioMimeType();
      const recorder = preferredMimeType
        ? new MediaRecorder(stream, { mimeType: preferredMimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const elapsedMs = Math.max(500, Date.now() - recordStartRef.current);
        const resolvedMime = recorder.mimeType || preferredMimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: resolvedMime });
        setRecordedBlobs((prev) => {
          const next = [...prev];
          next[currentStep] = blob;
          return next;
        });
        setDurationsMs((prev) => {
          const next = [...prev];
          next[currentStep] = elapsedMs;
          return next;
        });
        setTranscripts((prev) => {
          const next = [...prev];
          next[currentStep] = activeTranscriptRef.current.trim();
          return next;
        });
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      try {
        recognitionRef.current?.stop();
      } catch {
        // safe
      }
      setIsRecording(false);
      setError(
        "Could not start audio recording on this device. Please check your microphone and try again."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // safe
      }
    }
    setIsRecording(false);
    playSuccess();
  };

  const finishDiagnostic = useCallback(
    async (overrideTranscripts?: string[], overrideBlobs?: Array<Blob | undefined>) => {
      const activeTranscripts = overrideTranscripts || transcripts;
      const activeBlobs = overrideBlobs || recordedBlobs;

      const tasks = await Promise.all(
        DIAGNOSTIC_PROMPTS.map(async (prompt, idx) => {
          const blob = activeBlobs[idx];
          const audioBase64 = await encodeBlobToBase64(blob);
          const audioMimeType = blob?.type || "audio/webm";
          return {
            taskIndex: idx,
            targetLevel: prompt.level,
            prompt: prompt.prompt,
            transcript: (activeTranscripts[idx] ?? "").trim(),
            ...(audioBase64 ? { audioBase64, audioMimeType } : {}),
            durationMs: durationsMs[idx] ?? 0,
          };
        })
      );

      const hasAnySpeech = tasks.some((t) => t.transcript.length >= 3 || Boolean(t.audioBase64));
      if (!hasAnySpeech) {
        setError("Please record your spoken answer or type a response for at least one prompt before finishing placement.");
        return;
      }

      const persistPendingPlacement = () => {
        if (typeof window === "undefined") return;
        const strippedTasks = tasks.map(({ taskIndex, targetLevel, prompt, transcript, durationMs }) => ({
          taskIndex,
          targetLevel,
          prompt,
          transcript,
          durationMs,
        }));
        const withAudio = JSON.stringify({ tasks, transcripts: activeTranscripts });
        const payload = withAudio.length < 2_000_000
          ? withAudio
          : JSON.stringify({ tasks: strippedTasks, transcripts: activeTranscripts });
        try {
          window.sessionStorage.setItem("lurexa.coach.pending-placement", payload);
        } catch {
          try {
            window.sessionStorage.setItem(
              "lurexa.coach.pending-placement",
              JSON.stringify({ tasks: strippedTasks, transcripts: activeTranscripts })
            );
          } catch {
            // sessionStorage unavailable
          }
        }
      };

      // If user is not signed in, save progress and redirect to Log in / Sign up page
      const currentUser = AuthService.getCurrentUser();
      if (!currentUser || AuthService.isGuestUser(currentUser)) {
        persistPendingPlacement();
        router.push("/login?continue=/placement&placementPending=true");
        return;
      }

      setAnalyzing(true);
      setError(null);
      setPendingNotice(null);
      playAchievement();

      try {
        const response = await authenticatedFetch("/api/coach/placement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tasks }),
        });

        const data = (await response.json()) as OralPlacementResult & { error?: string };
        if (!response.ok || !data.estimatedLevel) {
          throw new Error(data.error ?? "Failed to evaluate spoken diagnostic.");
        }

        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("lurexa.coach.pending-placement");
        }
        setResult(data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unable to complete oral diagnostic assessment.";
        if (msg === "Sign in is required.") {
          persistPendingPlacement();
          router.push("/login?continue=/placement&placementPending=true");
          return;
        }
        setError(msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [transcripts, recordedBlobs, durationsMs, router, playAchievement]
  );

  useEffect(() => {
    // Auto-resume pending placement if returning from login/signup
    const unsubscribe = AuthService.onUserChanged((user) => {
      if (typeof window === "undefined" || !user || AuthService.isGuestUser(user) || resumedRef.current) {
        return;
      }
      try {
        const savedData = window.sessionStorage.getItem("lurexa.coach.pending-placement");
        if (!savedData) return;

        const parsed = JSON.parse(savedData) as {
          transcripts?: string[];
          tasks?: Array<{
            taskIndex?: number;
            transcript?: string;
            audioBase64?: string;
            audioMimeType?: string;
            durationMs?: number;
          }>;
        };

        const restoredTranscripts = Array.isArray(parsed.transcripts) && parsed.transcripts.length === DIAGNOSTIC_PROMPTS.length
          ? parsed.transcripts.map((t) => (typeof t === "string" ? t : ""))
          : DIAGNOSTIC_PROMPTS.map((_, idx) => {
              const matchingTask = parsed.tasks?.find((t) => t.taskIndex === idx);
              return typeof matchingTask?.transcript === "string" ? matchingTask.transcript : "";
            });

        const restoredBlobs = DIAGNOSTIC_PROMPTS.map((_, idx) => {
          const matchingTask = parsed.tasks?.find((t) => t.taskIndex === idx);
          return decodeBase64ToBlob(matchingTask?.audioBase64, matchingTask?.audioMimeType);
        });

        const hasRealTranscripts = restoredTranscripts.some((t) => t.trim().length >= 3);
        const hasRealAudio = restoredBlobs.some((b) => Boolean(b && b.size > 0));

        resumedRef.current = true;
        setTranscripts(restoredTranscripts);
        setRecordedBlobs(restoredBlobs);

        if (hasRealTranscripts || hasRealAudio) {
          setCurrentStep(DIAGNOSTIC_PROMPTS.length - 1);
          void finishDiagnostic(restoredTranscripts, restoredBlobs);
        } else {
          window.sessionStorage.removeItem("lurexa.coach.pending-placement");
          setPendingNotice(
            "Welcome back! Browser storage could not retain your previous audio clips. Please record a short answer or type your response below to continue placement."
          );
          setShowTextFallback(true);
        }
      } catch {
        // safe
      }
    });
    return () => unsubscribe();
  }, [finishDiagnostic]);

  const handleNextStep = () => {
    if (currentStep < DIAGNOSTIC_PROMPTS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      void finishDiagnostic();
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)] py-10 px-5 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between border-b border-[var(--lx-border)] pb-4 mb-8">
          <Link href="/">
            <ProductMark product="coach" size="sm" />
          </Link>
          <span className="text-xs font-bold text-[var(--lx-muted)]">
            Oral Placement Diagnostic
          </span>
        </header>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-[-.03em] text-[var(--lx-ink)]">
              Oral Placement Diagnostic
            </h1>
            <p className="mt-1 text-xs text-[var(--lx-muted)]">
              Short spoken prompts across CEFR A1–C1 so Coach starts at your real level.
            </p>
          </div>
          {!result ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowPreflight(true)}
              className="min-h-10 rounded-xl px-4 text-xs font-bold"
            >
              Test Mic
            </Button>
          ) : null}
        </div>

        {pendingNotice ? (
          <div
            className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
            role="status"
          >
            {pendingNotice}
          </div>
        ) : null}

        {error ? (
          <div
            className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        {!result ? (
          <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8">
            {/* Step Progress */}
            <div className="flex items-center justify-between text-xs font-bold text-[var(--lx-muted)] mb-4">
              <span>
                Task {currentStep + 1} of {DIAGNOSTIC_PROMPTS.length}
              </span>
              <span>Level Benchmark: {currentPrompt?.level}</span>
            </div>

            <div
              role="progressbar"
              aria-label="Placement diagnostic progress"
              aria-valuenow={Math.round(((currentStep + 1) / DIAGNOSTIC_PROMPTS.length) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full bg-[var(--lx-canvas)] rounded-full overflow-hidden mb-6"
            >
              <div
                className="h-full bg-gradient-to-r from-[var(--lx-accent)] to-[var(--lx-primary)] transition-all duration-300"
                style={{ width: `${((currentStep + 1) / DIAGNOSTIC_PROMPTS.length) * 100}%` }}
              />
            </div>

            <h2 className="text-xl font-extrabold tracking-[-.03em] text-[var(--lx-ink)]">
              Speaking Task {currentStep + 1}
            </h2>
            <p className="mt-4 text-base font-semibold leading-7 text-[var(--lx-ink)] bg-[var(--lx-canvas)] p-5 rounded-2xl border border-[var(--lx-border)]">
              “{currentPrompt?.prompt}”
            </p>

            <p className="mt-3 text-xs text-[var(--lx-muted)]">
              <strong>Evaluation Focus:</strong> {currentPrompt?.targetFocus}
            </p>

            {/* Audio Waveform */}
            <div className="my-6 min-h-[70px] flex flex-col items-center justify-center rounded-2xl bg-[var(--lx-canvas)] p-4 border border-[var(--lx-border)]">
              {isRecording ? (
                <div className="flex flex-col items-center gap-2">
                  <AudioWaveform active={true} variant="recording" barCount={20} />
                  <span className="text-xs font-black text-rose-500 animate-pulse motion-reduce:animate-none">
                    ● Recording your voice… Speak naturally
                  </span>
                </div>
              ) : recordedBlobs[currentStep] ? (
                <div className="flex flex-col items-center gap-1">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    ✓ Spoken sample captured successfully
                  </span>
                  {transcripts[currentStep] ? (
                    <span className="text-[11px] text-[var(--lx-muted)] italic text-center max-w-md line-clamp-2">
                      “{transcripts[currentStep]}”
                    </span>
                  ) : null}
                </div>
              ) : (
                <span className="text-xs text-[var(--lx-muted)] text-center">
                  Press Start Speaking and answer the prompt aloud, or type your response if you do not have a microphone right now.
                </span>
              )}
            </div>

            {/* Inline Text Fallback */}
            {showTextFallback || Boolean(error) || (transcripts[currentStep] ?? "").length > 0 ? (
              <div className="mb-6 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                <label
                  htmlFor={`placement-fallback-${currentStep}`}
                  className="block text-xs font-bold text-[var(--lx-ink)] mb-2"
                >
                  Written response (fallback if microphone is unavailable)
                </label>
                <textarea
                  id={`placement-fallback-${currentStep}`}
                  rows={3}
                  value={transcripts[currentStep] ?? ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    setTranscripts((prev) => {
                      const next = [...prev];
                      next[currentStep] = value;
                      return next;
                    });
                  }}
                  placeholder="Type your answer in English…"
                  className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-sm text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
                />
              </div>
            ) : (
              <div className="mb-5">
                <button
                  type="button"
                  onClick={() => setShowTextFallback(true)}
                  className="text-xs font-semibold text-[var(--lx-primary)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] rounded"
                >
                  No microphone right now? Type your response instead
                </button>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              {!isRecording ? (
                <Button
                  type="button"
                  variant="primary"
                  onClick={startRecording}
                  disabled={analyzing}
                  className="min-h-11 rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-2"
                >
                  <MicIcon className="h-4 w-4" />
                  <span>{recordedBlobs[currentStep] ? "Record Again" : "Start Speaking"}</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="unstyled"
                  onClick={stopRecording}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--lx-accent)] bg-[var(--lx-surface-tint)] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[var(--lx-primary-text)] shadow-sm transition hover:bg-[var(--lx-surface-elevated)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
                >
                  <span>⏹</span>
                  <span>Stop Recording</span>
                </Button>
              )}

              {(Boolean(recordedBlobs[currentStep]) || (transcripts[currentStep] ?? "").trim().length >= 3) && !isRecording && (
                <Button
                  type="button"
                  variant="unstyled"
                  onClick={handleNextStep}
                  disabled={analyzing}
                  className="inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] disabled:opacity-50"
                >
                  {analyzing
                    ? "Evaluating Spoken Audio…"
                    : currentStep < DIAGNOSTIC_PROMPTS.length - 1
                    ? "Next Task →"
                    : "View Placement Results →"}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 shadow-sm text-center animate-fade-slide-up">
            <h2 className="mt-2 text-2xl font-extrabold text-[var(--lx-ink)]">Oral Diagnostic Complete!</h2>
            <p className="mt-1 text-xs text-[var(--lx-muted)]">
              Your spoken performance has been evaluated and synced with your universal Learner Model.
            </p>

            <div className="my-6 inline-flex flex-col items-center justify-center rounded-3xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-6 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)]">
              <span className="text-xs font-black uppercase tracking-widest text-[var(--lx-primary-text)]">
                ASSESSED CEFR BENCHMARK
              </span>
              <span className="mt-2 text-5xl font-black text-[var(--lx-ink)]">{result.estimatedLevel}</span>
              <span className="mt-1 text-xs text-[var(--lx-muted)]">
                Intelligibility Score: {result.overallIntelligibilityScore}%
              </span>
            </div>

            {/* Diagnostic Breakdown */}
            <div className="space-y-3 text-left">
              <div className="rounded-2xl bg-[var(--lx-canvas)] p-5 text-xs leading-6 text-[var(--lx-ink)] border border-[var(--lx-border)]">
                <p className="font-bold text-[var(--lx-primary-text)] mb-1">Acoustic &amp; Fluency Analysis:</p>
                <p>{result.feedback}</p>
              </div>

              {result.priorityTargets.length > 0 ? (
                <div className="rounded-2xl border border-[var(--lx-warning)]/40 bg-[var(--lx-warning-surface)] p-4 text-xs">
                  <p className="font-bold text-[var(--lx-warning-text)] mb-1">Priority Practice Targets:</p>
                  <ul className="list-disc list-inside space-y-1 text-[var(--lx-ink)] font-medium">
                    {result.priorityTargets.map((target, i) => (
                      <li key={i}>{target}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {result.detectedTransferPatterns.length > 0 ? (
                <div className="rounded-2xl border border-[var(--lx-info)]/40 bg-[var(--lx-info-surface)] p-4 text-xs">
                  <p className="font-bold text-[var(--lx-info-text)] mb-1">Identified Linguistic Transfer Highlights:</p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {result.detectedTransferPatterns.map((pattern, i) => (
                      <span
                        key={i}
                        className="rounded-md border border-[var(--lx-info)]/30 bg-[var(--lx-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--lx-info-text)]"
                      >
                        {pattern}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Button
                type="button"
                variant="primary"
                onClick={() => router.push("/dashboard")}
                className="min-h-11 rounded-2xl px-8 py-3.5 text-xs font-black uppercase tracking-wider"
              >
                Go to Coach Dashboard →
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => router.push("/practice")}
                className="inline-flex min-h-11 items-center gap-2 rounded-2xl px-6 py-3.5 text-xs font-black uppercase tracking-wider"
              >
                <MicIcon className="h-4 w-4" />
                <span>Start Speaking Practice</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      <AudioPreflightModal
        isOpen={showPreflight}
        onClose={() => setShowPreflight(false)}
        onComplete={() => setShowPreflight(false)}
      />
    </main>
  );
}
