"use client";

import { useEffect, useRef, useState } from "react";

import type {
  AIRoleplayCapability,
  LearnTutorGraduatedHint,
  LearnTutorTurn,
  LearnTutorTurnResult,
  ModelListeningCapability,
  RecordedSpeakingCapability,
  SpokenEvidenceRecord,
} from "@lurexa/types";

import { AuthService, OfflineSyncService, type DeferredSpeakingRetryItem } from "@lurexa/backend";
import { AudioWaveform } from "@lurexa/ui/AudioWaveform";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { AudioPreflightModal } from "@lurexa/ui/AudioPreflightModal";
import { selectSupportedAudioRecordingMimeType } from "@lurexa/ui/audio-codec";

type CapabilityContext = {
  courseId: string;
  lessonId: string;
};

type OptionalCapabilityContext = Partial<CapabilityContext>;

function currentLessonContext(context: OptionalCapabilityContext): CapabilityContext {
  if (context.courseId && context.lessonId) return { courseId: context.courseId, lessonId: context.lessonId };
  const segments = window.location.pathname.split("/").filter(Boolean);
  if (segments[0] === "learn" && segments[1] && segments[2]) {
    return { courseId: decodeURIComponent(segments[1]), lessonId: decodeURIComponent(segments[2]) };
  }
  throw new Error("This learning capability is not attached to a trusted lesson route.");
}

async function requestModelAudio(input: CapabilityContext & { activityId: string; speakingRate?: number }): Promise<Blob> {
  const response = await authenticatedFetch("/api/learning/audio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json()) as { error?: string };
    throw new Error(payload.error ?? "Model audio could not be generated.");
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("Model audio returned an empty response.");
  return blob;
}

async function requestTextAudio(input: {
  text: string;
  locale?: string;
  cefrLevel?: string;
  speakingRate?: number;
}): Promise<Blob> {
  const response = await authenticatedFetch("/api/learning/audio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error ?? "Audio clip could not be generated.");
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("Audio clip returned an empty response.");
  return blob;
}

function inferCefrFromCourse(courseId?: string): string {
  const lower = (courseId ?? "").toLowerCase();
  if (lower.includes("c2")) return "C2";
  if (lower.includes("c1")) return "C1";
  if (lower.includes("b2")) return "B2";
  if (lower.includes("b1")) return "B1";
  if (lower.includes("a2")) return "A2";
  return "A1";
}

async function recordListeningCompletion(input: CapabilityContext & { activityId: string }): Promise<void> {
  const response = await authenticatedFetch("/api/learning/capability-completion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = (await response.json()) as { error?: string };
    throw new Error(payload.error ?? "Listening completion could not be saved.");
  }
}

export function ModelListeningActivity({
  courseId,
  lessonId,
  capability,
  onCompleted,
}: OptionalCapabilityContext & {
  capability: ModelListeningCapability;
  onCompleted?: (activityId: string) => void;
}) {
  const generatedUrlRef = useRef<string | null>(null);
  const snippetUrlRef = useRef<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const completionRecordedRef = useRef(false);
  const [audioSource, setAudioSource] = useState<string | null>(capability.audioUrl ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState(Boolean(capability.audioUrl));
  const [completed, setCompleted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [listeningPass, setListeningPass] = useState<1 | 2 | 3>(1);
  const [predictionNote, setPredictionNote] = useState("");
  const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);
  const [playingLineIndex, setPlayingLineIndex] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(capability.transcriptVisibility !== "hidden");

  const resolvedCefr = capability.cefr ?? inferCefrFromCourse(courseId);
  const accentBadge = capability.accentLabel ?? capability.locale ?? "en-US";

  const transcriptLines: Array<{ speaker?: string; text: string; locale?: string }> =
    capability.speakers && capability.speakers.length > 0
      ? capability.speakers.map((turn) => ({ speaker: turn.name, text: turn.text, locale: turn.locale }))
      : capability.modelText
          .split(/(?<=[.!?])\s+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((text) => ({ text }));

  useEffect(() => () => {
    if (generatedUrlRef.current) URL.revokeObjectURL(generatedUrlRef.current);
    if (snippetUrlRef.current) URL.revokeObjectURL(snippetUrlRef.current);
  }, []);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, audioSource]);

  async function generateModelAudio() {
    if (audioSource || loading) return;
    setLoading(true);
    setError(null);
    try {
      const context = currentLessonContext({ courseId, lessonId });
      const blob = await requestModelAudio({ ...context, activityId: capability.id });
      const objectUrl = URL.createObjectURL(blob);
      if (generatedUrlRef.current) URL.revokeObjectURL(generatedUrlRef.current);
      generatedUrlRef.current = objectUrl;
      setAudioSource(objectUrl);
      setGenerated(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Model audio could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  async function replayTranscriptLine(index: number, text: string, locale?: string) {
    if (playingLineIndex !== null) return;
    setActiveLineIndex(index);
    setPlayingLineIndex(index);
    try {
      const blob = await requestTextAudio({
        text: text.slice(0, 480),
        locale: locale ?? capability.locale ?? "en-US",
        cefrLevel: resolvedCefr,
      });
      if (snippetUrlRef.current) URL.revokeObjectURL(snippetUrlRef.current);
      const url = URL.createObjectURL(blob);
      snippetUrlRef.current = url;
      const clip = new Audio(url);
      clip.playbackRate = playbackSpeed;
      clip.onended = () => setPlayingLineIndex(null);
      clip.onerror = () => setPlayingLineIndex(null);
      await clip.play();
    } catch {
      setPlayingLineIndex(null);
    }
  }

  async function completeListening() {
    if (completionRecordedRef.current) return;
    completionRecordedRef.current = true;
    setError(null);
    try {
      const context = currentLessonContext({ courseId, lessonId });
      await recordListeningCompletion({ ...context, activityId: capability.id });
      setCompleted(true);
      setListeningPass((prev) => (prev < 2 ? 2 : prev));
      onCompleted?.(capability.id);
    } catch (completionError) {
      completionRecordedRef.current = false;
      setError(completionError instanceof Error ? completionError.message : "Listening completion could not be saved.");
    }
  }

  return (
    <section className="rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-slate-200/80 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-700">
            🎧 Multi-Pass Micro-Listening
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-950">{capability.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-semibold text-[var(--lx-muted)]">
            CEFR {resolvedCefr} Audio Model
          </span>
          <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 text-[11px] font-bold text-sky-800">
            🌍 {accentBadge}
          </span>
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">{capability.instructions}</p>

      {/* Pre-Listening Prediction Prompt */}
      {capability.preListeningPrompt ? (
        <div className="mt-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2">
          <p className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
            1. Pre-Listening Prediction
          </p>
          <p className="text-xs font-medium text-[var(--lx-ink)]">{capability.preListeningPrompt}</p>
          <Input
            value={predictionNote}
            onChange={(event) => setPredictionNote(event.target.value)}
            placeholder="Jot down 2-3 words or ideas you expect to hear (optional)…"
            className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs text-[var(--lx-ink)]"
          />
        </div>
      ) : null}

      {/* Multi-Pass Stepper */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {[
          { step: 1 as const, label: "Pass 1: Main Idea (Gist)" },
          { step: 2 as const, label: "Pass 2: Key Chunks & Detail" },
          { step: 3 as const, label: "Pass 3: Interactive Transcript" },
        ].map(({ step, label }) => (
          <button
            key={step}
            type="button"
            onClick={() => {
              setListeningPass(step);
              if (step === 3) setShowTranscript(true);
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              listeningPass === step
                ? "bg-sky-600 text-white shadow-xs"
                : "bg-[var(--lx-canvas)] text-[var(--lx-muted)] border border-[var(--lx-border)] hover:text-[var(--lx-ink)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {capability.gistQuestion && listeningPass === 1 ? (
        <p className="mt-3 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-100 rounded-xl px-3 py-2">
          🎯 Listen for: {capability.gistQuestion}
        </p>
      ) : null}

      {audioSource ? (
        <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50/60 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-sky-950">
              {generated ? "Model audio ready — choose your listening speed:" : "Approved lesson audio:"}
            </p>
            <div className="flex items-center gap-1.5">
              {[0.75, 1.0, 1.15].map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setPlaybackSpeed(speed)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    playbackSpeed === speed
                      ? "bg-sky-700 text-white"
                      : "bg-white text-sky-900 border border-sky-200 hover:bg-sky-100"
                  }`}
                >
                  {speed}×
                </button>
              ))}
              {completed ? (
                <span className="ml-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  ✓ Listening Logged
                </span>
              ) : (
                <span className="ml-1 text-xs font-medium text-sky-700">Listen completely to save</span>
              )}
            </div>
          </div>
          <audio
            ref={audioElRef}
            className="w-full"
            controls
            autoPlay
            preload="metadata"
            src={audioSource}
            onLoadedMetadata={() => {
              if (audioElRef.current) audioElRef.current.playbackRate = playbackSpeed;
            }}
            onEnded={() => void completeListening()}
          >
            Your browser does not support audio playback.
          </audio>
        </div>
      ) : (
        <Button
          type="button"
          onClick={() => void generateModelAudio()}
          disabled={loading}
          className="mt-5 rounded-2xl bg-sky-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-sky-500 disabled:opacity-50 transition flex items-center gap-2"
        >
          <span>▶</span>
          <span>{loading ? "Generating Model Audio…" : "Generate & play model audio"}</span>
        </Button>
      )}

      {error ? (
        <div className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900" role="alert">
          <p className="font-semibold">Listening evidence could not be recorded.</p>
          <p className="mt-1">{error}</p>
          <Button
            type="button"
            className="mt-3 rounded-xl border border-rose-300 bg-[var(--lx-surface)] px-4 py-2 text-xs font-bold text-rose-900 shadow-sm"
            onClick={() => (audioSource ? void completeListening() : void generateModelAudio())}
          >
            {audioSource ? "Retry Recording Listening Completion" : "Retry Generating Audio"}
          </Button>
        </div>
      ) : null}

      {/* Interactive Clickable Transcript */}
      <div className="mt-5">
        <Button
          type="button"
          onClick={() => setShowTranscript((current) => !current)}
          className="text-xs font-bold text-indigo-700 hover:text-indigo-900 underline flex items-center gap-1"
        >
          <span>{showTranscript ? "Hide Interactive Transcript" : "Show Interactive Transcript (Tap any line to replay)"}</span>
        </Button>
        {showTranscript ? (
          <div className="mt-3 rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-4 space-y-2 animate-in fade-in duration-200">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
              Interactive Audio Script — tap any line to hear it isolated:
            </p>
            <div className="space-y-1.5">
              {transcriptLines.map((line, idx) => (
                <button
                  key={`${idx}-${line.text.slice(0, 16)}`}
                  type="button"
                  onClick={() => void replayTranscriptLine(idx, line.text, line.locale)}
                  className={`w-full text-left rounded-xl px-3 py-2 text-sm transition flex items-start gap-2 ${
                    activeLineIndex === idx
                      ? "bg-sky-100/80 border border-sky-300 text-slate-950 font-semibold"
                      : "bg-[var(--lx-surface)] border border-transparent hover:border-[var(--lx-border)] text-[var(--lx-ink)]"
                  }`}
                >
                  <span className="text-xs mt-0.5">{playingLineIndex === idx ? "🔊" : "▶"}</span>
                  <span>
                    {line.speaker ? <strong className="text-sky-800 mr-1.5">{line.speaker}:</strong> : null}
                    {line.text}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export interface SpokenEvaluationPayload {
  score: number;
  maxScore: number;
  passed: boolean;
  intelligibilityScore: number;
  feedback: string;
  detectedPatterns: string[];
}

export function RecordedSpeakingActivity({
  courseId,
  lessonId,
  capability,
  onCompleted,
}: CapabilityContext & {
  capability: RecordedSpeakingCapability;
  onCompleted?: (activityId: string, score?: number) => void;
}) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const modelAudioUrlRef = useRef<string | null>(null);
  const previewAudioUrlRef = useRef<string | null>(null);
  const recognitionRef = useRef<{ stop?: () => void } | null>(null);
  const liveTranscriptRef = useRef<string>("");

  const [recording, setRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [status, setStatus] = useState<"idle" | "ready" | "uploading" | "saved" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string>("");
  const [evaluation, setEvaluation] = useState<SpokenEvaluationPayload | null>(null);
  const [modelAudioSource, setModelAudioSource] = useState<string | null>(null);
  const [modelAudioLoading, setModelAudioLoading] = useState(false);
  const [modelAudioError, setModelAudioError] = useState<string | null>(null);
  const [showPreflight, setShowPreflight] = useState(false);
  const [deferredRetry, setDeferredRetry] = useState<DeferredSpeakingRetryItem | null>(null);
  const [micUnavailableReason, setMicUnavailableReason] = useState<"mic_unavailable" | "mic_permission_denied" | null>(null);

  const { playClick, playAchievement } = useSoundEffects();

  useEffect(() => {
    let active = true;
    OfflineSyncService.listDeferredSpeakingRetries({ courseId, lessonId })
      .then((items) => {
        if (!active) return;
        const match = items.find((item) => item.activityId === capability.id) ?? null;
        setDeferredRetry(match);
      })
      .catch(() => {
        // Non-blocking IndexedDB lookup fallback
      });
    return () => {
      active = false;
    };
  }, [courseId, lessonId, capability.id]);

  async function queueMicUnavailableRetry() {
    const learnerId = AuthService.getCurrentUser()?.uid || "anonymous";
    const reason = micUnavailableReason ?? "mic_unavailable";
    try {
      const id = await OfflineSyncService.enqueueDeferredSpeakingRetry({
        learnerId,
        courseId,
        lessonId,
        activityId: capability.id,
        competencyIds: capability.competencyIds,
        reason,
        prompt: capability.prompt,
      });
      setDeferredRetry({
        id,
        learnerId,
        courseId,
        lessonId,
        activityId: capability.id,
        competencyIds: capability.competencyIds,
        reason,
        status: "awaiting_recording",
        masteryGranted: false,
        prompt: capability.prompt,
        syncAttempts: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      setMessage(
        "Queued for speaking retry — mastery stays pending until real spoken audio is recorded and evaluated.",
      );
    } catch {
      setMessage("Unable to queue speaking retry locally. Please try recording again when a microphone is available.");
    }
  }

  function handleStartRecordingClick() {
    playClick();
    const isVerified = typeof window !== "undefined" && window.sessionStorage.getItem("lurexa_audio_preflight_verified") === "true";
    if (!isVerified) {
      setShowPreflight(true);
    } else {
      void startRecording();
    }
  }

  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (modelAudioUrlRef.current) URL.revokeObjectURL(modelAudioUrlRef.current);
    if (previewAudioUrlRef.current) URL.revokeObjectURL(previewAudioUrlRef.current);
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // safe
    }
  }, []);

  async function loadSpeakingModelAudio() {
    if (!capability.targetText || modelAudioSource || modelAudioLoading) return;
    setModelAudioLoading(true);
    setModelAudioError(null);
    try {
      const blob = await requestModelAudio({ courseId, lessonId, activityId: capability.id });
      const objectUrl = URL.createObjectURL(blob);
      if (modelAudioUrlRef.current) URL.revokeObjectURL(modelAudioUrlRef.current);
      modelAudioUrlRef.current = objectUrl;
      setModelAudioSource(objectUrl);
    } catch (caught) {
      setModelAudioError(caught instanceof Error ? caught.message : "Pronunciation model audio is unavailable.");
    } finally {
      setModelAudioLoading(false);
    }
  }

  async function startRecording() {
    if (recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicUnavailableReason("mic_unavailable");
      setStatus("error");
      setMessage("Audio recording is not supported in this browser. You can queue this speaking task for retry when a mic is available.");
      return;
    }

    setMicUnavailableReason(null);
    setEvaluation(null);
    liveTranscriptRef.current = "";
    setLiveTranscript("");

    // Initialize speech recognition if available in browser
    if (typeof window !== "undefined") {
      const windowWithSpeech = window as unknown as {
        SpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (event: { results: ArrayLike<{ [index: number]: { transcript?: string } }> }) => void;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (event: { results: ArrayLike<{ [index: number]: { transcript?: string } }> }) => void;
          start: () => void;
          stop: () => void;
        };
      };
      const SpeechClass = windowWithSpeech.SpeechRecognition || windowWithSpeech.webkitSpeechRecognition;
      if (SpeechClass) {
        try {
          const recognizer = new SpeechClass();
          recognizer.continuous = true;
          recognizer.interimResults = true;
          recognizer.lang = "en-US";
          recognizer.onresult = (event: { results: ArrayLike<{ [index: number]: { transcript?: string } }> }) => {
            let text = "";
            for (let i = 0; i < event.results.length; i++) {
              if (event.results[i]?.[0]?.transcript) {
                text += " " + event.results[i][0].transcript;
              }
            }
            const trimmed = text.trim();
            liveTranscriptRef.current = trimmed;
            setLiveTranscript(trimmed);
          };
          recognizer.start();
          recognitionRef.current = recognizer;
        } catch {
          // safe fallback
        }
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferredMime = selectSupportedAudioRecordingMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const mimeType =
          recorder.mimeType ||
          chunksRef.current[0]?.type ||
          preferredMime ||
          "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const finalDurationMs = Math.max(
          1_000,
          startedAtRef.current ? Date.now() - startedAtRef.current : chunksRef.current.length * 1_000
        );
        setAudioBlob(blob);
        setDurationMs(finalDurationMs);

        if (previewAudioUrlRef.current) URL.revokeObjectURL(previewAudioUrlRef.current);
        const objectUrl = URL.createObjectURL(blob);
        previewAudioUrlRef.current = objectUrl;
        setPreviewUrl(objectUrl);
        setStatus("ready");

        stream.getTracks().forEach((track) => track.stop());
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      };

      startedAtRef.current = Date.now();
      setElapsedSeconds(0);
      recorder.start();
      setRecording(true);
      setStatus("idle");
      setMessage(null);

      timerIntervalRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } catch (caught) {
      const errorName = caught instanceof Error ? caught.name : "";
      setMicUnavailableReason(
        errorName === "NotAllowedError" || errorName === "PermissionDeniedError"
          ? "mic_permission_denied"
          : "mic_unavailable",
      );
      setStatus("error");
      setMessage(caught instanceof Error ? caught.message : "Microphone access was denied.");
    }
  }

  function stopRecording() {
    if (!recording || !recorderRef.current) return;
    recorderRef.current.stop();
    setRecording(false);
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // safe
    }
  }

  async function saveRecording() {
    if (!audioBlob) return;
    const finalDurationMs = durationMs || 2_000;
    if (finalDurationMs < capability.minimumSeconds * 1_000) {
      setStatus("error");
      setMessage(`Audio must be at least ${capability.minimumSeconds} seconds to demonstrate spoken control.`);
      return;
    }

    setStatus("uploading");
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("audio", audioBlob, "spoken-attempt.webm");
      formData.append("courseId", courseId);
      formData.append("lessonId", lessonId);
      formData.append("activityId", capability.id);
      formData.append("durationMs", String(finalDurationMs));
      formData.append("targetPhrase", capability.prompt);
      formData.append("stage", capability.stage);
      if (liveTranscriptRef.current) {
        formData.append("transcript", liveTranscriptRef.current);
      }

      const response = await authenticatedFetch("/api/learning/spoken-evidence", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `Upload failed with status ${response.status}`);
      }

      const payload = (await response.json()) as {
        evidence?: SpokenEvidenceRecord;
        evaluation?: SpokenEvaluationPayload;
        success?: boolean;
        error?: string;
      };

      if ((!payload.evidence && !payload.success) || !payload.evaluation) {
        throw new Error(
          payload.error ?? "Your recording could not be evaluated right now. Please try recording again.",
        );
      }

      if (deferredRetry?.id) {
        await OfflineSyncService.resolveDeferredSpeakingRetry(deferredRetry.id).catch(() => undefined);
        setDeferredRetry(null);
      }
      const evalData = payload.evaluation;
      setEvaluation(evalData);
      setStatus("saved");
      setMessage("Your spoken evidence was recorded and evaluated into your Learner Model!");
      onCompleted?.(capability.id, evalData.score);
    } catch (caught: unknown) {
      console.error("Failed to save spoken evidence:", caught);
      const rawMessage = caught instanceof Error ? caught.message : "";
      const isOfflineOrNetwork =
        (typeof navigator !== "undefined" && !navigator.onLine)
        || /failed to fetch|network|timeout|offline/i.test(rawMessage);
      if (isOfflineOrNetwork) {
        const learnerId = AuthService.getCurrentUser()?.uid || "anonymous";
        const reason = typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "upload_failed";
        try {
          const id = await OfflineSyncService.enqueueDeferredSpeakingRetry({
            learnerId,
            courseId,
            lessonId,
            activityId: capability.id,
            competencyIds: capability.competencyIds,
            reason,
            audioBlob,
            audioDurationMs: finalDurationMs,
            transcript: liveTranscriptRef.current || undefined,
            prompt: capability.prompt,
          });
          setDeferredRetry({
            id,
            learnerId,
            courseId,
            lessonId,
            activityId: capability.id,
            competencyIds: capability.competencyIds,
            reason,
            status: "queued_for_upload",
            masteryGranted: false,
            audioBlob,
            audioDurationMs: finalDurationMs,
            transcript: liveTranscriptRef.current || undefined,
            prompt: capability.prompt,
            syncAttempts: 0,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
          setStatus("error");
          setMessage("Saved offline to Speaking Retry Queue — will sync automatically when online; mastery updates after evaluation.");
          return;
        } catch {
          // Fall through to generic error message if IndexedDB is unavailable
        }
      }
      setStatus("error");
      setMessage(caught instanceof Error ? caught.message : "Spoken evidence could not be preserved.");
    }
  }

  const seconds = Math.round(durationMs / 1000);
  const meetsDuration = durationMs >= capability.minimumSeconds * 1000;
  const resolvedSpeakingCefr = capability.cefr ?? inferCefrFromCourse(courseId);

  return (
    <>
      <AudioPreflightModal
        isOpen={showPreflight}
        onClose={() => setShowPreflight(false)}
        onComplete={() => {
          setShowPreflight(false);
          void startRecording();
        }}
      />
      <section className="rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-slate-200/80 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700">
            {capability.shadowingMode ? "🔁 A/B Shadowing & Phonetics" : "🗣️ Spoken Practice & Phonetics"}
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-950">{capability.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-semibold text-[var(--lx-muted)]">
            CEFR {resolvedSpeakingCefr}
          </span>
          <span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-semibold text-[var(--lx-muted)]">
            Target: {capability.minimumSeconds}s Minimum
          </span>
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">{capability.instructions}</p>

      {/* Target Phrase Callout + IPA & L1 Intelligibility Focus */}
      <div className="mt-4 rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-5 space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">Target Spoken Phrase:</p>
        <p className="text-lg font-bold text-[var(--lx-ink)]">“{capability.prompt}”</p>
        {capability.targetText ? (
          <p className="text-xs text-[var(--lx-muted)] font-medium">Focus: {capability.targetText}</p>
        ) : null}
        {capability.ipaHint ? (
          <p className="font-mono text-xs font-semibold text-indigo-700">IPA guide: {capability.ipaHint}</p>
        ) : null}
        {capability.l1TransferFocus ? (
          <p className="text-xs font-medium text-amber-800 bg-amber-50/70 border border-amber-200/70 rounded-xl px-3 py-1.5">
            💡 Intelligibility focus: {capability.l1TransferFocus}
          </p>
        ) : null}
      </div>

      {/* Model Audio Player Option (Step 1 of Shadowing Loop) */}
      {capability.targetText ? (
        <div className="mt-4">
          {!modelAudioSource ? (
            <Button
              type="button"
              disabled={modelAudioLoading}
              onClick={() => void loadSpeakingModelAudio()}
              className="text-xs font-bold text-indigo-700 hover:text-indigo-900 underline flex items-center gap-1.5"
            >
              <span>🔊</span>
              <span>
                {modelAudioLoading
                  ? "Loading model audio…"
                  : capability.shadowingMode
                    ? "Step 1: Listen to Shadowing Model"
                    : "Hear model pronunciation"}
              </span>
            </Button>
          ) : (
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
              <p className="text-xs font-bold text-indigo-950 mb-2">
                {capability.shadowingMode ? "A · Model Rhythm & Intonation (Shadow immediately after listening):" : "Model Pronunciation Audio:"}
              </p>
              <audio className="w-full" controls src={modelAudioSource}>
                Your browser does not support audio playback.
              </audio>
            </div>
          )}
          {modelAudioError ? (
            <div className="mt-2 text-xs font-semibold text-rose-700" role="alert">
              <p>{modelAudioError}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Active Recording Waveform */}
      {recording ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 animate-fade-in flex flex-col items-center gap-2">
          <AudioWaveform active={recording} variant="recording" barCount={22} />
          <span className="text-xs font-black text-rose-600 animate-pulse">
            ● Capturing vocal frequency ({elapsedSeconds}s)
          </span>
          {liveTranscript ? (
            <span className="text-xs text-rose-800 italic mt-1 max-w-md text-center">
              “{liveTranscript}”
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Recording Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!recording ? (
          <Button
            type="button"
            onClick={handleStartRecordingClick}
            className="rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 transition flex items-center gap-2 active:scale-95"
          >
            <span className="h-3 w-3 rounded-full bg-rose-400 animate-pulse" />
            <span>{previewUrl ? "Record Again (Retry)" : capability.shadowingMode ? "Step 2: Record Your Shadowing" : "Start Recording"}</span>
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => {
              playClick();
              stopRecording();
            }}
            className="rounded-2xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-rose-500 transition flex items-center gap-2 active:scale-95"
          >
            <span className="h-3 w-3 rounded-sm bg-[var(--lx-surface)]" />
            <span>Stop Recording ({elapsedSeconds}s)</span>
          </Button>
        )}

        {previewUrl ? (
          <Button
            type="button"
            disabled={!meetsDuration || status === "uploading" || status === "saved"}
            onClick={() => {
              playAchievement();
              void saveRecording();
            }}
            className="rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-sm hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 transition active:scale-95"
          >
            {status === "uploading" ? "Evaluating Spoken Audio…" : status === "saved" ? "Evaluated & Saved ✓" : "Evaluate Spoken Attempt"}
          </Button>
        ) : null}
      </div>

      {/* Recorded Audio Preview Player (Step 3 A/B Compare) */}
      {previewUrl ? (
        <div className="mt-4 rounded-2xl bg-[var(--lx-canvas)] border border-[var(--lx-border)] p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-2">
            {capability.shadowingMode ? `B · Your Recording (${seconds}s) — Compare rhythm & clarity with Model A:` : `Your Recorded Attempt (${seconds}s):`}
          </p>
          <audio className="w-full" controls src={previewUrl}>
            Your browser does not support audio playback.
          </audio>
        </div>
      ) : null}

      {/* Real Acoustic & Phonetic Evaluation Results */}
      {evaluation ? (
        <div className="mt-5 rounded-2xl bg-gradient-to-br from-indigo-900 to-slate-950 p-5 text-white shadow-lg space-y-3 animate-in fade-in duration-300">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-emerald-400/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
              {evaluation.passed ? "✓ Passed Target Benchmark" : "Practice Iteration Saved"}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-200">Score:</span>
              <span className="text-lg font-black text-white">{evaluation.score}%</span>
            </div>
          </div>

          <div className="rounded-xl bg-white/10 p-3 text-xs leading-relaxed text-slate-200">
            <strong className="text-teal-300 block mb-1">Acoustic &amp; Phonetic Feedback:</strong>
            {evaluation.feedback}
          </div>

          {evaluation.detectedPatterns.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-slate-400">Noticed Patterns:</span>
              {evaluation.detectedPatterns.map((pat, i) => (
                <span key={i} className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                  {pat}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {audioBlob && !meetsDuration ? (
        <p className="mt-2 text-xs font-semibold text-amber-700">
          ⚠️ Please record at least {capability.minimumSeconds} seconds before saving.
        </p>
      ) : null}

      {deferredRetry ? (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <p className="font-bold">
            {deferredRetry.status === "awaiting_recording"
              ? "Queued for speaking retry (awaiting microphone recording)"
              : "Queued offline for spoken-evidence upload"}
          </p>
          <p className="mt-1">
            Mastery remains pending until real spoken audio is uploaded and evaluated.
          </p>
        </div>
      ) : null}

      {message && !evaluation ? (
        <div
          className={`mt-4 rounded-2xl p-4 text-sm ${
            status === "error" ? "bg-rose-50 text-rose-800 border border-rose-200" : "bg-emerald-50 text-emerald-900 border border-emerald-200"
          }`}
          role={status === "error" ? "alert" : "status"}
        >
          <p className="font-semibold">{status === "error" ? "Recording issue" : "✓ Great job"}</p>
          <p className="mt-1">{message}</p>
          {micUnavailableReason && !deferredRetry ? (
            <Button
              type="button"
              onClick={() => void queueMicUnavailableRetry()}
              className="mt-3 rounded-xl border border-amber-400 bg-amber-100 px-3.5 py-2 text-xs font-bold text-amber-950 hover:bg-amber-200"
            >
              Queue Speaking Retry (Mic Unavailable)
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
    </>
  );
}

function defaultScaffoldingChipsForCefr(cefr: AIRoleplayCapability["cefr"]): string[] {
  switch (cefr) {
    case "A1":
      return [
        "Could you repeat that slowly, please?",
        "Excuse me, how do you say this in English?",
        "Yes, that sounds great!",
      ];
    case "A2":
      return [
        "Could you explain that one more time?",
        "What time works best for you?",
        "That sounds good — could we also check one detail?",
      ];
    case "B1":
      return [
        "From my perspective, the main priority is…",
        "Could you clarify what you meant by that?",
        "I see your point, although I would suggest…",
      ];
    default:
      return [
        "To build on that point, we should consider…",
        "Could we explore an alternative approach?",
        "Let me summarize our agreement to be sure.",
      ];
  }
}

export function AIRoleplayActivity({
  courseId,
  lessonId,
  capability,
  scaffoldMode = "guided",
  onCompleted,
}: CapabilityContext & {
  capability: AIRoleplayCapability;
  scaffoldMode?: "high_support" | "guided" | "independent_transfer";
  onCompleted?: (activityId: string) => void;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<LearnTutorTurn[]>([]);
  const [learnerMessage, setLearnerMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [provider, setProvider] = useState<LearnTutorTurnResult["provider"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [goalAchieved, setGoalAchieved] = useState(false);
  const [goalProgressSummary, setGoalProgressSummary] = useState<string | null>(null);
  const [communicativeRecast, setCommunicativeRecast] = useState<string | null>(null);
  const [graduatedHint, setGraduatedHint] = useState<LearnTutorGraduatedHint | null>(null);
  const [requestedHintLevel, setRequestedHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [hintUsedForNextTurn, setHintUsedForNextTurn] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [maximumTurnsReachedWithoutGoal, setMaximumTurnsReachedWithoutGoal] = useState(false);

  // Bidirectional Voice-Out controls
  const [partnerVoiceEnabled, setPartnerVoiceEnabled] = useState<boolean>(capability.autoPlayPartnerAudio ?? true);
  const [listeningChallengeMode, setListeningChallengeMode] = useState<boolean>(false);
  const [speakingTurnIndex, setSpeakingTurnIndex] = useState<number | null>(null);
  const partnerAudioUrlRef = useRef<string | null>(null);
  const partnerAudioElRef = useRef<HTMLAudioElement | null>(null);

  // Voice recording states for roleplay turns
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceElapsedSeconds, setVoiceElapsedSeconds] = useState(0);
  const [voiceTranscriptPreview, setVoiceTranscriptPreview] = useState("");
  const voiceMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voicePreferredMimeRef = useRef<string | undefined>(undefined);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceRecognitionRef = useRef<unknown>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { playClick, playAchievement } = useSoundEffects();

  async function speakPartnerText(text: string, turnIndex?: number) {
    const clean = text.trim().slice(0, 480);
    if (!clean) return;
    if (turnIndex !== undefined) setSpeakingTurnIndex(turnIndex);
    try {
      const blob = await requestTextAudio({
        text: clean,
        locale: capability.voiceLocale ?? "en-US",
        cefrLevel: capability.cefr,
      });
      if (partnerAudioUrlRef.current) URL.revokeObjectURL(partnerAudioUrlRef.current);
      const url = URL.createObjectURL(blob);
      partnerAudioUrlRef.current = url;
      if (partnerAudioElRef.current) {
        partnerAudioElRef.current.pause();
      }
      const audio = new Audio(url);
      partnerAudioElRef.current = audio;
      audio.onended = () => setSpeakingTurnIndex(null);
      audio.onerror = () => setSpeakingTurnIndex(null);
      await audio.play();
    } catch {
      setSpeakingTurnIndex(null);
    }
  }

  // Initialize dynamic live opener on mount
  useEffect(() => {
    let mounted = true;
    async function initOpener() {
      setInitialLoading(true);
      setError(null);
      try {
        const response = await authenticatedFetch("/api/learning/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "generateOpener",
            courseId,
            lessonId,
            activityId: capability.id,
          }),
        });
        const data = (await response.json()) as {
          sessionId?: string;
          openingLine?: string;
          transcript?: LearnTutorTurn[];
          provider?: LearnTutorTurnResult["provider"];
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? "Live conversational tutor unavailable.");
        if (mounted) {
          setSessionId(data.sessionId ?? null);
          const initialTranscript = data.transcript?.length
            ? data.transcript
            : [
                {
                  sender: "tutor" as const,
                  text: data.openingLine ?? capability.scenario.openingLine,
                  timestamp: new Date().toISOString(),
                },
              ];
          setTranscript(initialTranscript);
          setProvider(data.provider ?? null);
          setFallbackMode(data.provider === "deterministic_fallback");
        }
      } catch {
        if (mounted) {
          setTranscript([
            {
              sender: "tutor",
              text: capability.scenario.openingLine,
              timestamp: "scenario-opening",
            },
          ]);
          setFallbackMode(true);
        }
      } finally {
        if (mounted) setInitialLoading(false);
      }
    }

    void initOpener();
    return () => {
      mounted = false;
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      if (voiceStreamRef.current) voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      if (partnerAudioElRef.current) partnerAudioElRef.current.pause();
      if (partnerAudioUrlRef.current) URL.revokeObjectURL(partnerAudioUrlRef.current);
    };
  }, [courseId, lessonId, capability.id, capability.scenario.openingLine]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  function handleRoleplayResult(result: LearnTutorTurnResult) {
    setSessionId(result.sessionId);
    const updatedTranscript = result.transcript;
    setTranscript(updatedTranscript);
    setProvider(result.provider);
    setFallbackMode(result.provider === "deterministic_fallback");

    if (typeof result.goalAchieved === "boolean") {
      setGoalAchieved(result.goalAchieved);
    }
    if (result.goalProgressSummary) {
      setGoalProgressSummary(result.goalProgressSummary);
    }
    setCommunicativeRecast(result.communicativeRecast ?? null);
    setMaximumTurnsReachedWithoutGoal(result.maximumTurnsReachedWithoutGoal === true);
    if (result.graduatedHint) {
      setGraduatedHint(result.graduatedHint);
      setRequestedHintLevel(result.graduatedHint.level);
    } else if (result.goalAchieved === true) {
      setGraduatedHint(null);
      setRequestedHintLevel(0);
    }
    setHintUsedForNextTurn(false);

    if (partnerVoiceEnabled && result.reply?.text) {
      void speakPartnerText(result.reply.text, updatedTranscript.length - 1);
    }

    const updatedLearnerTurns = updatedTranscript.filter((t) => t.sender === "learner").length;
    const achieved =
      result.goalAchieved === true
      || (result.goalAchieved === undefined && updatedLearnerTurns >= capability.scenario.minimumTurns);
    if (achieved) {
      setGoalAchieved(true);
      setMaximumTurnsReachedWithoutGoal(false);
      playAchievement();
      onCompleted?.(capability.id);
    }
  }

  async function requestNextHint() {
    if (hintLoading || goalAchieved) return;
    const nextLevel = Math.min(3, requestedHintLevel + 1) as 1 | 2 | 3;
    setHintLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/learning/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "requestHint",
          courseId,
          lessonId,
          activityId: capability.id,
          ...(sessionId ? { sessionId } : {}),
          hintLevel: nextLevel,
        }),
      });
      const data = (await response.json()) as {
        sessionId?: string | null;
        graduatedHint?: LearnTutorGraduatedHint;
        error?: string;
      };
      if (!response.ok || !data.graduatedHint) {
        throw new Error(data.error ?? "Unable to load a hint right now.");
      }
      if (data.sessionId) setSessionId(data.sessionId);
      setGraduatedHint(data.graduatedHint);
      setRequestedHintLevel(data.graduatedHint.level);
      setHintUsedForNextTurn(true);
    } catch (hintError) {
      setError(hintError instanceof Error ? hintError.message : "Unable to load a hint right now.");
    } finally {
      setHintLoading(false);
    }
  }

  async function restartScenario() {
    setInitialLoading(true);
    setError(null);
    setSessionId(null);
    setGoalAchieved(false);
    setGoalProgressSummary(null);
    setCommunicativeRecast(null);
    setGraduatedHint(null);
    setRequestedHintLevel(0);
    setHintUsedForNextTurn(false);
    setMaximumTurnsReachedWithoutGoal(false);
    setLearnerMessage("");
    try {
      const response = await authenticatedFetch("/api/learning/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generateOpener",
          courseId,
          lessonId,
          activityId: capability.id,
        }),
      });
      const data = (await response.json()) as {
        sessionId?: string;
        openingLine?: string;
        transcript?: LearnTutorTurn[];
        provider?: LearnTutorTurnResult["provider"];
      };
      if (!response.ok) throw new Error("Unable to restart scenario.");
      setSessionId(data.sessionId ?? null);
      setTranscript(
        data.transcript?.length
          ? data.transcript
          : [{ sender: "tutor", text: data.openingLine ?? capability.scenario.openingLine, timestamp: new Date().toISOString() }],
      );
      setProvider(data.provider ?? null);
      setFallbackMode(data.provider === "deterministic_fallback");
    } catch {
      setTranscript([{ sender: "tutor", text: capability.scenario.openingLine, timestamp: "scenario-opening" }]);
      setFallbackMode(true);
    } finally {
      setInitialLoading(false);
    }
  }

  async function sendTurn(customMessage?: string) {
    const message = (customMessage ?? learnerMessage).trim();
    if (!message || sending) return;

    const usedHint = hintUsedForNextTurn || requestedHintLevel > 0;
    const optimisticTurn: LearnTutorTurn = {
      sender: "learner",
      text: message,
      timestamp: new Date().toISOString(),
      ...(usedHint ? { hintUsed: true, hintLevel: requestedHintLevel || 1 } : {}),
    };
    const previousTranscript = transcript;
    setTranscript((prev) => [...prev, optimisticTurn]);
    setLearnerMessage("");
    setSending(true);
    setError(null);

    try {
      const response = await authenticatedFetch("/api/learning/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          lessonId,
          activityId: capability.id,
          ...(sessionId ? { sessionId } : {}),
          learnerMessage: message,
          ...(usedHint ? { hintUsed: true, hintLevel: requestedHintLevel || 1 } : {}),
        }),
      });
      const result = (await response.json()) as LearnTutorTurnResult & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to continue the roleplay.");
      handleRoleplayResult(result);
    } catch (sendError) {
      setTranscript(previousTranscript);
      setLearnerMessage(message);
      const rawMsg = sendError instanceof Error ? sendError.message : "Unable to continue the roleplay.";
      const friendlyMsg =
        rawMsg.includes("extensible") ||
        rawMsg.includes("unenv") ||
        rawMsg.includes("network") ||
        rawMsg.includes("Failed to fetch") ||
        rawMsg.includes("Unexpected token")
          ? "We encountered a temporary connection issue. Offline practice mode is active—you can retry or keep practicing."
          : rawMsg;
      setError(friendlyMsg);
      setFallbackMode(true);
    } finally {
      setSending(false);
    }
  }

  async function startVoiceRecording() {
    if (sending || isRecordingVoice) return;
    setError(null);
    playClick();

    if (typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)) {
      try {
        const SpeechRec = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
          || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
        if (typeof SpeechRec === "function") {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const recognizer = new (SpeechRec as any)();
          recognizer.continuous = true;
          recognizer.interimResults = true;
          recognizer.lang = capability.voiceLocale ?? "en-US";
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          recognizer.onresult = (event: any) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              interim += event.results[i][0].transcript;
            }
            setVoiceTranscriptPreview(interim);
          };
          recognizer.start();
          voiceRecognitionRef.current = recognizer;
        }
      } catch {
        // SpeechRecognition optional preview
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      const preferredMime = selectSupportedAudioRecordingMimeType();
      voicePreferredMimeRef.current = preferredMime;
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      voiceMediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) voiceChunksRef.current.push(event.data);
      };

      recorder.start();
      setIsRecordingVoice(true);
      setVoiceElapsedSeconds(0);
      setVoiceTranscriptPreview("");

      voiceTimerRef.current = setInterval(() => {
        setVoiceElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Microphone access was denied.");
    }
  }

  function cancelVoiceRecording() {
    if (!isRecordingVoice) return;
    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    if (voiceMediaRecorderRef.current && voiceMediaRecorderRef.current.state !== "inactive") {
      voiceMediaRecorderRef.current.stop();
    }
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (voiceRecognitionRef.current as any)?.stop?.();
    } catch {
      // safe
    }
    setIsRecordingVoice(false);
    setVoiceElapsedSeconds(0);
    setVoiceTranscriptPreview("");
  }

  async function stopVoiceRecordingAndSend() {
    if (!isRecordingVoice || !voiceMediaRecorderRef.current) return;
    playClick();

    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (voiceRecognitionRef.current as any)?.stop?.();
    } catch {
      // safe
    }

    const recorder = voiceMediaRecorderRef.current;
    const stream = voiceStreamRef.current;

    recorder.onstop = async () => {
      const mimeType =
        recorder.mimeType ||
        voiceChunksRef.current[0]?.type ||
        voicePreferredMimeRef.current ||
        "audio/webm";
      const audioBlob = new Blob(voiceChunksRef.current, { type: mimeType });
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      setIsRecordingVoice(false);

      if (audioBlob.size <= 0) {
        setError("No audio captured. Please try speaking again.");
        return;
      }

      const optimisticTurn: LearnTutorTurn = {
        sender: "learner",
        text: voiceTranscriptPreview ? `🎙️ “${voiceTranscriptPreview}”` : "🎙️ [Spoken voice turn]",
        timestamp: new Date().toISOString(),
        isAudio: true,
      };
      const previousTranscript = transcript;
      setTranscript((prev) => [...prev, optimisticTurn]);
      setSending(true);
      setError(null);

      try {
        const formData = new FormData();
        formData.append("courseId", courseId);
        formData.append("lessonId", lessonId);
        formData.append("activityId", capability.id);
        if (sessionId) formData.append("sessionId", sessionId);
        formData.append("audio", audioBlob, "roleplay-spoken-turn.webm");
        if (voiceTranscriptPreview) formData.append("transcript", voiceTranscriptPreview);
        const usedHint = hintUsedForNextTurn || requestedHintLevel > 0;
        if (usedHint) {
          formData.append("hintUsed", "true");
          formData.append("hintLevel", String(requestedHintLevel || 1));
        }

        const response = await authenticatedFetch("/api/learning/tutor", {
          method: "POST",
          body: formData,
        });

        const result = (await response.json()) as LearnTutorTurnResult & { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Unable to evaluate spoken roleplay turn.");
        handleRoleplayResult(result);
      } catch (voiceError) {
        setTranscript(previousTranscript);
        const rawMsg = voiceError instanceof Error ? voiceError.message : "Unable to send spoken roleplay turn.";
        const friendlyMsg =
          rawMsg.includes("extensible") ||
          rawMsg.includes("unenv") ||
          rawMsg.includes("network") ||
          rawMsg.includes("Failed to fetch") ||
          rawMsg.includes("Unexpected token")
            ? "We encountered a temporary connection issue evaluating the audio. Offline practice mode is active—you can retry or keep practicing."
            : rawMsg;
        setError(friendlyMsg);
        setFallbackMode(true);
      } finally {
        setSending(false);
        setVoiceElapsedSeconds(0);
        setVoiceTranscriptPreview("");
      }
    };

    recorder.stop();
  }

  const learnerTurns = transcript.filter((turn) => turn.sender === "learner").length;
  const quickScaffoldingChips =
    capability.scenario.scaffoldingChips && capability.scenario.scaffoldingChips.length > 0
      ? capability.scenario.scaffoldingChips
      : defaultScaffoldingChipsForCefr(capability.cefr);
  const showScaffoldingChips = scaffoldMode !== "independent_transfer" && quickScaffoldingChips.length > 0;

  return (
    <section className="rounded-3xl bg-slate-950 p-6 text-white shadow-xl sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-full bg-teal-400/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-teal-300 ring-1 ring-teal-400/30">
            💬 Bidirectional Voice AI Roleplay · CEFR {capability.cefr}
          </span>
          <h2 className="mt-3 text-xl font-bold">{capability.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPartnerVoiceEnabled((prev) => !prev)}
            className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
              partnerVoiceEnabled
                ? "border-teal-400/40 bg-teal-400/15 text-teal-200"
                : "border-white/20 bg-white/5 text-slate-300"
            }`}
          >
            {partnerVoiceEnabled ? "🔊 Partner Voice: ON" : "🔇 Partner Voice: OFF"}
          </button>
          <button
            type="button"
            onClick={() => setListeningChallengeMode((prev) => !prev)}
            className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
              listeningChallengeMode
                ? "border-indigo-400/50 bg-indigo-400/20 text-indigo-200"
                : "border-white/20 bg-white/5 text-slate-300"
            }`}
          >
            {listeningChallengeMode ? "👂 Listening Mode (Text Hidden)" : "👁️ Show Partner Text"}
          </button>
          {provider ? (
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                provider === "gemini"
                  ? "bg-teal-400/20 text-teal-200 ring-1 ring-teal-400/30"
                  : provider === "openrouter"
                    ? "bg-purple-400/20 text-purple-200 ring-1 ring-purple-400/30"
                    : "bg-amber-400/20 text-amber-200"
              }`}
            >
              {provider === "gemini"
                ? "✨ Lurexa Mind AI (Gemini)"
                : provider === "openrouter"
                  ? "🚀 Lurexa Mind AI (OpenRouter)"
                  : "Practice Mode"}
            </span>
          ) : null}
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 text-slate-300">{capability.instructions}</p>

      {/* Scenario Context & Goal Criteria Card */}
      <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-4 text-xs text-slate-300 space-y-2">
        <div className="flex flex-wrap gap-4">
          <span>
            <strong className="text-teal-300">Partner Role:</strong> {capability.scenario.role}
          </span>
          <span>
            <strong className="text-teal-300">Your Communicative Goal:</strong> {capability.scenario.learnerGoal}
          </span>
        </div>
        {capability.scenario.goalCriteria && capability.scenario.goalCriteria.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Success Criteria:</span>
            {capability.scenario.goalCriteria.map((criterion) => (
              <span key={criterion} className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] text-slate-200">
                • {criterion}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Fallback Notice Banner only if explicit network/provider error occurred */}
      {fallbackMode && error ? (
        <div className="mt-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3.5 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>⚠️ Offline practice mode active. Your conversational turns continue saving to your Learner Model.</span>
        </div>
      ) : null}

      {/* Chat Transcript Window */}
      <div ref={scrollRef} className="mt-5 max-h-96 space-y-3 overflow-y-auto rounded-2xl bg-black/40 border border-white/10 p-4">
        {initialLoading ? (
          <div className="flex items-center gap-3 p-4 text-xs text-teal-200 animate-pulse">
            <div className="h-2.5 w-2.5 rounded-full bg-teal-400 animate-ping" />
            <span>Connecting to live conversational partner…</span>
          </div>
        ) : (
          transcript.map((turn, index) => (
            <div
              key={`${turn.timestamp}-${index}`}
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                turn.sender === "learner"
                  ? "ml-auto bg-indigo-600 text-white font-medium"
                  : "bg-white/10 text-slate-100 ring-1 ring-white/10"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[10px] uppercase font-bold tracking-wider opacity-60">
                  {turn.sender === "learner" ? "You" : capability.scenario.role}
                </p>
                <div className="flex items-center gap-1.5">
                  {turn.sender === "tutor" ? (
                    <button
                      type="button"
                      onClick={() => void speakPartnerText(turn.text, index)}
                      className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold text-teal-200 hover:bg-white/25 transition"
                    >
                      {speakingTurnIndex === index ? "🔊 Playing…" : "🔊 Listen"}
                    </button>
                  ) : null}
                  {turn.isAudio ? (
                    <span className="text-[10px] bg-white/20 text-white/90 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                      🎙️ Spoken
                    </span>
                  ) : null}
                </div>
              </div>
              {turn.sender === "tutor" && listeningChallengeMode ? (
                <p className="italic text-xs text-slate-300">
                  [Listening Challenge active — tap 🔊 Listen above or toggle &ldquo;Show Partner Text&rdquo; to reveal.]
                </p>
              ) : (
                <p>{turn.text}</p>
              )}
              {turn.audioFeedback?.feedback ? (
                <div className="mt-2 text-[11px] rounded-lg bg-black/30 p-2 text-teal-200 border border-teal-400/20">
                  <span className="font-semibold text-teal-300">Speaking note: </span>
                  {turn.audioFeedback.feedback}
                </div>
              ) : null}
            </div>
          ))
        )}
        {sending ? (
          <div className="bg-white/10 text-slate-300 rounded-2xl px-4 py-3 max-w-[50%] text-xs italic animate-pulse">
            Partner is thinking &amp; replying…
          </div>
        ) : null}
      </div>

      {/* Natural Communicative Recast Tip */}
      {communicativeRecast ? (
        <div className="mt-3 rounded-xl bg-teal-500/15 border border-teal-400/30 px-3.5 py-2.5 text-xs text-teal-100">
          <strong className="text-teal-300">✨ Natural Phrasing Tip:</strong> {communicativeRecast}
        </div>
      ) : null}

      {/* Graduated Hint Panel */}
      {graduatedHint && !goalAchieved ? (
        <div className="mt-3 rounded-xl bg-amber-500/15 border border-amber-400/30 px-3.5 py-2.5 text-xs text-amber-100 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-amber-300">💡 Hint Level {graduatedHint.level} of 3</strong>
            <span className="text-[10px] uppercase tracking-wider text-amber-200/80">Recorded as supported attempt</span>
          </div>
          <p>{graduatedHint.cue}</p>
          {graduatedHint.exampleStarter ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <code className="rounded-lg bg-black/30 px-2.5 py-1 text-amber-200">{graduatedHint.exampleStarter}</code>
              <Button
                type="button"
                disabled={sending || initialLoading || isRecordingVoice}
                onClick={() => setLearnerMessage(graduatedHint.exampleStarter ?? "")}
                className="rounded-lg border border-amber-300/40 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/20"
              >
                Use Starter
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Dynamic CEFR-Aware Scaffolding Helper Chips */}
      {showScaffoldingChips ? (
        <div className="mt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-1.5">
            Useful {capability.cefr} Scenario Starters:
          </p>
          <div className="flex flex-wrap gap-2">
            {quickScaffoldingChips.map((phrase) => (
              <Button
                key={phrase}
                type="button"
                onClick={() => void sendTurn(phrase)}
                disabled={sending || initialLoading || isRecordingVoice}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/15 transition disabled:opacity-40"
              >
                + {phrase}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Fluid Text & Voice Input Section */}
      {isRecordingVoice ? (
        <div className="mt-4 rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <AudioWaveform active={true} variant="recording" barCount={16} />
            <div>
              <span className="text-xs font-black text-rose-300 animate-pulse block">
                ● Recording your spoken turn ({voiceElapsedSeconds}s)
              </span>
              {voiceTranscriptPreview ? (
                <span className="text-xs text-slate-300 italic block mt-0.5 max-w-sm truncate">
                  “{voiceTranscriptPreview}”
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={cancelVoiceRecording}
              className="rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-white/10 transition"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void stopVoiceRecordingAndSend()}
              className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-md hover:bg-emerald-300 transition"
            >
              ✓ Send Spoken Turn
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap sm:flex-nowrap items-center gap-2">
          <Input
            value={learnerMessage}
            onChange={(event) => setLearnerMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && learnerTurns < capability.scenario.maximumTurns + 3) void sendTurn();
            }}
            disabled={initialLoading || sending || (!goalAchieved && learnerTurns >= capability.scenario.maximumTurns + 3)}
            placeholder="Speak with mic or type your English response…"
            className="min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder-slate-400 outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 disabled:opacity-50"
          />
          <Button
            type="button"
            title="Speak your answer with microphone"
            disabled={sending || initialLoading || (!goalAchieved && learnerTurns >= capability.scenario.maximumTurns + 3)}
            onClick={() => void startVoiceRecording()}
            className="rounded-2xl border border-teal-400/40 bg-teal-400/10 px-4 py-3 text-sm font-bold text-teal-300 hover:bg-teal-400/20 transition disabled:opacity-40 flex items-center gap-1.5"
          >
            <span>🎙️</span>
            <span className="hidden sm:inline">Speak</span>
          </Button>
          <Button
            type="button"
            disabled={!learnerMessage.trim() || sending || initialLoading || (!goalAchieved && learnerTurns >= capability.scenario.maximumTurns + 3)}
            onClick={() => void sendTurn()}
            className="rounded-2xl bg-teal-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-sm hover:bg-teal-300 disabled:opacity-40 transition"
          >
            {sending ? "…" : "Send"}
          </Button>
        </div>
      )}

      {/* Goal Progress, Graduated Hints & Remedial Restart */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Turns: <strong>{learnerTurns}</strong> / {capability.scenario.maximumTurns}
          </span>
          {!goalAchieved ? (
            <Button
              type="button"
              disabled={hintLoading || initialLoading || requestedHintLevel >= 3}
              onClick={() => void requestNextHint()}
              className="rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/20 disabled:opacity-40"
            >
              {hintLoading
                ? "Loading hint…"
                : requestedHintLevel >= 3
                  ? "Max hint shown"
                  : requestedHintLevel > 0
                    ? `Next hint (${requestedHintLevel + 1}/3)`
                    : "Need a hint?"}
            </Button>
          ) : null}
          {!goalAchieved && (maximumTurnsReachedWithoutGoal || learnerTurns >= capability.scenario.maximumTurns + 3) ? (
            <Button
              type="button"
              onClick={() => void restartScenario()}
              className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20"
            >
              Restart scenario
            </Button>
          ) : null}
        </div>
        <span className={goalAchieved ? "text-teal-300 font-semibold" : "text-slate-300"}>
          {goalProgressSummary
            ? goalProgressSummary
            : goalAchieved
              ? "✓ Communicative goal achieved! Ready to complete."
              : `Work toward your goal (${capability.scenario.minimumTurns}+ substantive turns).`}
        </span>
      </div>

      {error ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/20 p-4 text-sm text-rose-200" role="alert">
          <div className="flex items-center gap-2">
            <span className="text-base select-none">⚠️</span>
            <span>{error}</span>
          </div>
          <Button
            type="button"
            onClick={() => {
              setError(null);
              if (learnerMessage.trim()) {
                void sendTurn();
              }
            }}
            className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition"
          >
            Retry Turn
          </Button>
        </div>
      ) : null}
    </section>
  );
}
