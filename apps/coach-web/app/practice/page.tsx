"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type {
  CascadedDialogueTurn,
  CoachSession,
  CoachSessionEndResult,
  CoachSessionStartResult,
  LearnerContext,
  ProductBridgeResolutionV1,
} from "@lurexa/types";
import {
  CoachCatalogService,
  L1_CONTRASTIVE_PROFILES,
  getProfileByL1Code,
} from "@lurexa/backend";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { AudioPreflightModal } from "@lurexa/ui/AudioPreflightModal";
import { AudioWaveform } from "@lurexa/ui/AudioWaveform";
import { selectSupportedAudioRecordingMimeType } from "@lurexa/ui/audio-codec";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";
import { CoachRealtimeAudio } from "./CoachRealtimeAudio";

const ACTIVE_SESSION_KEY = "lurexa.coach.active-session";

interface CoachUpgradeGuidance {
  badge: string;
  title: string;
  unlockExplanation: string;
  recommendedPlan: "coach_plus" | "ultra";
  ctaLabel: string;
}

function classifyCoachUpgradeError(rawMessage: string): CoachUpgradeGuidance | null {
  const msg = rawMessage.trim();
  if (!msg) return null;
  const lower = msg.toLowerCase();

  // Exclude unauthenticated / guest preview messages
  if (
    lower.includes("signed-in account")
    || lower.includes("authentication is required")
    || lower.includes("preview turn limit")
    || lower.includes("preview access")
    || lower.includes("preview rate limit")
  ) {
    return null;
  }

  // 1. Gemini Live streaming audio lock or live audio cap
  if (
    lower.includes("gemini live")
    || lower.includes("streaming audio")
    || lower.includes("live streaming")
    || lower.includes("real-time voice")
    || lower.includes("live voice")
  ) {
    return {
      badge: "Lurexa Ultra Feature",
      title: "Real-Time Gemini Live Audio Requires Lurexa Ultra",
      unlockExplanation:
        "Upgrade to Lurexa Ultra (360 voice mins/mo incl. up to 60 mins PCM16 Gemini Live + all 6 Career Tracks) or Lurexa Guided to unlock ultra-low-latency live voice streaming.",
      recommendedPlan: "ultra",
      ctaLabel: "Unlock with Lurexa Ultra →",
    };
  }

  // 2. Career Track Coach pack entitlement lock
  if (lower.includes("career coach pack") || lower.includes("career track")) {
    const unlockedByCoachPlus =
      lower.includes("requires lurexa coach plus")
      || (lower.includes("coach plus") && !lower.includes("upgrade to lurexa ultra"));

    if (unlockedByCoachPlus) {
      return {
        badge: "Coach Plus & Ultra",
        title: "Career Roleplay Pack Locked on Current Plan",
        unlockExplanation:
          "Coach Plus (180 voice mins/mo + BPO & Hospitality packs) unlocks BPO and Hospitality workplace roleplays. Lurexa Ultra (360 voice mins/mo incl. up to 60 mins PCM16 Gemini Live + all 6 Career Tracks) unlocks every Career Track.",
        recommendedPlan: "coach_plus",
        ctaLabel: "Upgrade to Coach Plus or Ultra →",
      };
    }

    return {
      badge: "Lurexa Ultra Career Track",
      title: "This Career Track Pack Unlocks with Lurexa Ultra",
      unlockExplanation:
        "Coach Plus includes 180 voice mins/mo + BPO & Hospitality packs. Upgrade to Lurexa Ultra (360 voice mins/mo incl. up to 60 mins PCM16 Gemini Live + all 6 Career Tracks) to unlock Software, Remote Ops, Healthcare, and Logistics packs.",
      recommendedPlan: "ultra",
      ctaLabel: "Upgrade to Lurexa Ultra →",
    };
  }

  // 3. Monthly AI turns / voice minutes quota exceeded or entitlement restriction
  if (
    lower.includes("limit reached")
    || lower.includes("quota exceeded")
    || lower.includes("allowance exceeded")
    || lower.includes("not included in the resolved entitlement")
    || lower.includes("upgrade for expanded")
    || lower.includes("upgrade to lurexa")
    || lower.includes("not available on the")
  ) {
    return {
      badge: "Monthly Quota / Entitlement",
      title: "Expand Your Monthly Coach Voice & AI Quota",
      unlockExplanation:
        "Coach Plus unlocks 180 voice mins/mo (Chirp 3: HD) + BPO & Hospitality packs, while Lurexa Ultra unlocks 360 voice mins/mo (incl. up to 60 mins PCM16 Gemini Live) + 2,500 AI turns/mo + all 6 Career Tracks.",
      recommendedPlan: "coach_plus",
      ctaLabel: "View Plans & Upgrade →",
    };
  }

  return null;
}

function CoachErrorBanner({
  error,
  learnUrl,
  onDismiss,
}: {
  error: string;
  learnUrl: string;
  onDismiss?: () => void;
}) {
  if (!error) return null;
  const guidance = classifyCoachUpgradeError(error);
  if (!guidance) {
    return (
      <p
        role="alert"
        className="rounded-2xl bg-[var(--lx-destructive-surface)] p-4 text-xs sm:text-sm font-bold text-[var(--lx-destructive)]"
      >
        {error}
      </p>
    );
  }

  const billingHref = `${learnUrl}/billing?plan=${guidance.recommendedPlan}`;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-indigo-300 bg-gradient-to-br from-indigo-50 via-white to-cyan-50/70 p-4 sm:p-5 dark:border-indigo-700/70 dark:from-indigo-950/70 dark:via-slate-900 dark:to-cyan-950/40 shadow-sm space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-full bg-[var(--lx-primary)]/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)] dark:text-cyan-300">
          {guidance.badge}
        </span>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs font-bold text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            aria-label="Dismiss upgrade message"
          >
            ✕
          </button>
        ) : null}
      </div>

      <div className="space-y-1">
        <p className="text-sm font-black text-[var(--lx-ink)]">{guidance.title}</p>
        <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{error}</p>
        <p className="text-xs leading-relaxed text-[var(--lx-muted)]">{guidance.unlockExplanation}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <a
          href={billingHref}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white shadow-sm hover:opacity-95 transition"
        >
          {guidance.ctaLabel}
        </a>
        <a
          href={`${learnUrl}/billing`}
          className="inline-flex items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)] transition"
        >
          Compare Coach Plus vs Ultra
        </a>
      </div>
    </div>
  );
}

type L1Code = "es-DO" | "es-PR" | "es-MX" | "es-CO";

const GLOBAL_ACCENTS = [
  { locale: "en-US", label: "US English (General)" },
  { locale: "en-GB", label: "UK English (British)" },
  { locale: "en-AU", label: "Australian English" },
  { locale: "en-IN", label: "Indian English" },
] as const;

interface BrowserSpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface BrowserSpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}

function Bubble({
  sender,
  text,
  onReplay,
  replaying,
}: {
  sender: "coach" | "learner";
  text: string;
  onReplay?: () => void;
  replaying?: boolean;
}) {
  const coach = sender === "coach";
  return (
    <div className={`flex ${coach ? "justify-start" : "justify-end"}`}>
      <article
        className={`max-w-[86%] rounded-[22px] px-5 py-4 text-sm leading-6 shadow-sm sm:max-w-[74%] ${
          coach
            ? "rounded-tl-md border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)]"
            : "rounded-tr-md bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] text-white"
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-3">
          <p
            className={`text-[10px] font-black uppercase tracking-[.16em] ${
              coach ? "text-[var(--lx-primary)]" : "text-cyan-100"
            }`}
          >
            {coach ? "Lurexa Coach" : "You"}
          </p>
          {coach && onReplay ? (
            <button
              type="button"
              onClick={onReplay}
              disabled={replaying}
              className="inline-flex min-h-9 items-center rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--lx-primary)] transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] disabled:opacity-50"
            >
              {replaying ? "Playing…" : "🔊 Listen"}
            </button>
          ) : null}
        </div>
        <p className="whitespace-pre-wrap">{text}</p>
      </article>
    </div>
  );
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] ?? "" : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

function SpeakingStudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urls = resolveLurexaPublicUrls();
  const requestedBridgeId = searchParams.get("bridge") || undefined;
  const requestedPackId = searchParams.get("packId") || undefined;
  const requestedMode = searchParams.get("mode") === "educator_professional" ? "educator_professional" : "learner";
  const requestedL1 = (searchParams.get("l1") as L1Code | null) ?? "es-DO";
  const requestedAccent = searchParams.get("accent") ?? "en-US";

  const selectedPack = useMemo(
    () => (requestedPackId ? CoachCatalogService.getPackById(requestedPackId) ?? null : null),
    [requestedPackId]
  );

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const transcriptPreviewRef = useRef<string>("");
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const resolvedBridgeRef = useRef<string | null>(null);

  const [session, setSession] = useState<CoachSession | null>(null);
  const [context, setContext] = useState<LearnerContext | null>(null);
  const [selectedL1, setSelectedL1] = useState<L1Code>(
    ["es-DO", "es-PR", "es-MX", "es-CO"].includes(requestedL1) ? requestedL1 : "es-DO"
  );
  const [selectedAccent, setSelectedAccent] = useState<string>(requestedAccent);
  const [input, setInput] = useState("");
  const [cue, setCue] = useState<string | null>(null);
  const [recast, setRecast] = useState<string | null>(null);
  const [goalAchieved, setGoalAchieved] = useState(false);
  const [twistActive, setTwistActive] = useState(false);
  const [evaluationSource, setEvaluationSource] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [replayingIndex, setReplayingIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [showPreflight, setShowPreflight] = useState(false);
  const [diagnosticReport, setDiagnosticReport] = useState<{
    score?: number;
    fluency?: number;
    patterns?: string[];
    remedialAction?: string;
  } | null>(null);

  const currentL1Profile = getProfileByL1Code(selectedL1) ?? L1_CONTRASTIVE_PROFILES[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.transcript]);

  // Consume single-use Product Bridge handoff when arriving from Lurexa Learn / Teach
  useEffect(() => {
    if (!requestedBridgeId || resolvedBridgeRef.current === requestedBridgeId) return;
    resolvedBridgeRef.current = requestedBridgeId;
    void authenticatedFetch("/api/product-bridge?action=resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bridgeId: requestedBridgeId,
        destination: "coach",
      }),
    }).catch(() => {
      // Non-blocking: packId and l1 query params still launch the targeted speaking pack cleanly
    });
  }, [requestedBridgeId]);

  // Restore active session unless the user explicitly requested a different packId
  useEffect(() => {
    if (requestedPackId) return;
    const sessionId = window.sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!sessionId) return;
    let cancelled = false;
    void authenticatedFetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resumeSession", sessionId }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as CoachSessionStartResult & { error?: string };
        if (!response.ok || !payload.session) throw new Error(payload.error ?? "Unable to restore Coach session.");
        if (!cancelled) {
          setSession(payload.session);
          setContext(payload.learnerContext);
          if (payload.session.focus.l1Profile) {
            setSelectedL1(payload.session.focus.l1Profile);
          }
          if (payload.session.focus.accentLocale) {
            setSelectedAccent(payload.session.focus.accentLocale);
          }
        }
      })
      .catch(() => {
        if (!cancelled) window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
      });
    return () => {
      cancelled = true;
    };
  }, [requestedPackId]);

  const playBase64Audio = (audioBase64: string, contentType = "audio/mpeg") => {
    if (typeof window === "undefined" || !audioBase64) return;
    try {
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }
      const audio = new Audio(`data:${contentType};base64,${audioBase64}`);
      currentAudioRef.current = audio;
      void audio.play();
    } catch {
      // Browser autoplay restriction; learner can tap Listen button
    }
  };

  const replayCoachLine = async (text: string, index: number, slow = false) => {
    setReplayingIndex(index);
    try {
      const response = await authenticatedFetch("/api/coach/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          cefrLevel: session?.focus.cefr ?? "A2",
          accentLocale: session?.focus.accentLocale ?? selectedAccent,
          slow,
        }),
      });
      const payload = (await response.json()) as {
        audioBase64?: string;
        contentType?: string;
        error?: string;
      };
      if (response.ok && payload.audioBase64) {
        playBase64Audio(payload.audioBase64, payload.contentType ?? "audio/mpeg");
      } else {
        setError(payload.error ?? "Unable to synthesize Coach voice right now.");
      }
    } catch {
      setError("Unable to play Coach neural audio right now.");
    } finally {
      setReplayingIndex(null);
    }
  };

  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await authenticatedFetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "startSession",
          mode: requestedMode,
          ...(requestedPackId ? { packId: requestedPackId } : {}),
          l1Profile: selectedL1,
          accentLocale: selectedAccent,
        }),
      });
      const payload = (await response.json()) as CoachSessionStartResult & { error?: string };
      if (!response.ok || !payload.session) {
        throw new Error(payload.error ?? "Unable to start Coach session.");
      }
      window.sessionStorage.setItem(ACTIVE_SESSION_KEY, payload.session.id);
      setSession(payload.session);
      setContext(payload.learnerContext);
      setGoalAchieved(false);
      setTwistActive(false);
      setCue(null);
      setRecast(null);
      setDiagnosticReport(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to start Coach session.");
    } finally {
      setBusy(false);
    }
  }

  function handleStartClick() {
    const isVerified =
      typeof window !== "undefined" &&
      window.sessionStorage.getItem("lurexa_audio_preflight_verified") === "true";
    if (!isVerified) {
      setShowPreflight(true);
    } else {
      void start();
    }
  }

  async function sendTurn(options?: {
    text?: string;
    audioBase64?: string;
    audioMimeType?: string;
    audioDurationMs?: number;
  }) {
    const message = (options?.text ?? input).trim();
    if (!session || (!message && !options?.audioBase64) || busy || ending) return;
    setBusy(true);
    setError("");
    setInput("");

    try {
      const response = await authenticatedFetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sendCascadedTurn",
          sessionId: session.id,
          ...(message ? { message } : {}),
          ...(options?.audioBase64 ? { audioBase64: options.audioBase64 } : {}),
          ...(options?.audioMimeType ? { audioMimeType: options.audioMimeType } : {}),
          ...(options?.audioDurationMs !== undefined ? { audioDurationMs: options.audioDurationMs } : {}),
        }),
      });
      const payload = (await response.json()) as {
        session?: CoachSession;
        coachingCue?: string;
        cascadedTurn?: CascadedDialogueTurn;
        error?: string;
      };

      if (!response.ok || !payload.session) {
        throw new Error(payload.error ?? "Unable to send your Coach turn.");
      }
      setSession(payload.session);
      setCue(payload.cascadedTurn?.coachingCue ?? payload.coachingCue ?? null);
      setRecast(payload.cascadedTurn?.recastSuggestion ?? null);
      setEvaluationSource(payload.cascadedTurn?.evaluationSource ?? null);
      if (payload.cascadedTurn?.goalAchieved) setGoalAchieved(true);
      if (payload.cascadedTurn?.twistTriggered) setTwistActive(true);

      if (payload.cascadedTurn?.diagnostics) {
        const d = payload.cascadedTurn.diagnostics;
        setDiagnosticReport({
          score: d.intelligibilityScore > 1 ? d.intelligibilityScore / 100 : d.intelligibilityScore,
          fluency: d.fluencyScore,
          patterns: d.transferFlags ?? [],
          remedialAction: d.remediationSuggestions?.[0],
        });
      }

      if (payload.cascadedTurn?.audioBase64) {
        playBase64Audio(
          payload.cascadedTurn.audioBase64,
          payload.cascadedTurn.audioContentType ?? "audio/mpeg"
        );
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send your response.");
    } finally {
      setBusy(false);
    }
  }

  async function startVoiceRecording() {
    if (isRecording || busy || ending) return;
    setError("");
    transcriptPreviewRef.current = "";
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStartRef.current = new Date().getTime();
      const preferredMime = selectSupportedAudioRecordingMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationMs = Math.max(400, new Date().getTime() - recordStartRef.current);
        const resolvedMime = recorder.mimeType || preferredMime || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: resolvedMime });
        if (audioBlob.size === 0 && !transcriptPreviewRef.current.trim()) {
          setError("No voice audio was captured. Check microphone permissions and try again.");
          return;
        }
        try {
          const audioBase64 = audioBlob.size > 0 ? await blobToBase64(audioBlob) : undefined;
          await sendTurn({
            text: transcriptPreviewRef.current.trim() || input.trim() || undefined,
            audioBase64,
            audioMimeType: resolvedMime.split(";")[0],
            audioDurationMs: durationMs,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : "Failed to submit voice recording.");
        }
      };

      // Optional live browser transcription preview alongside real audio capture
      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognitionInstance }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognitionInstance }).webkitSpeechRecognition;
      if (SpeechRec) {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = selectedAccent || "en-US";
        recognition.onresult = (event) => {
          let text = "";
          for (let i = 0; i < event.results.length; i++) {
            const item = event.results.item(i);
            if (item && item.length > 0) text += item.item(0).transcript;
          }
          transcriptPreviewRef.current = text.trim();
          setInput(text.trim());
        };
        recognition.onerror = () => {
          // Real audio blob is still captured for multimodal Mind evaluation
        };
        try {
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          // Safe fallback to pure audio upload
        }
      }

      recorder.start();
      setIsRecording(true);
    } catch {
      setError("Microphone access was denied or unavailable. Please allow microphone access or type your response.");
    }
  }

  function stopVoiceRecording() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // safe
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  async function finish() {
    if (!session || busy || ending) return;
    setEnding(true);
    setError("");

    if (typeof window !== "undefined") {
      try {
        const guestData = window.sessionStorage.getItem("lurexa.coach.guest-session");
        if (guestData) {
          const parsed = JSON.parse(guestData) as { isGuest?: boolean };
          if (parsed.isGuest) {
            window.sessionStorage.setItem(
              "lurexa.coach.guest-session",
              JSON.stringify({ ...parsed, lessonsCompleted: 1 })
            );
            window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
            router.push("/login?mode=register&guestUpgrade=true");
            return;
          }
        }
      } catch {
        // safe
      }
    }

    try {
      const completionResponse = await authenticatedFetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "endSession", sessionId: session.id }),
      });
      const completion = (await completionResponse.json()) as CoachSessionEndResult & { error?: string };
      if (!completionResponse.ok || !completion.returnBridge) {
        throw new Error(completion.error ?? "Unable to finish this Coach session safely.");
      }
      const destination = completion.returnBridge.destination;
      const resolutionResponse = await authenticatedFetch("/api/product-bridge?action=resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bridgeId: completion.returnBridge.bridgeId, destination }),
      });
      const resolution = (await resolutionResponse.json()) as ProductBridgeResolutionV1 & { error?: string };
      if (!resolutionResponse.ok || !resolution.destinationRef) {
        throw new Error(resolution.error ?? "The return to your Lurexa product could not be validated.");
      }
      window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
      if (resolution.destinationRef.startsWith("/")) {
        router.push(resolution.destinationRef);
      } else {
        window.location.assign(resolution.destinationRef);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to finish this Coach session.");
      setEnding(false);
    }
  }

  const returnLabel =
    session?.mode === "educator_professional" ? "Finish & return to Teach" : "Finish & return to Learn";

  const contextItems = [
    session?.focus.cefr
      ? `CEFR ${session.focus.cefr}`
      : context?.proficiency?.cefr
        ? `CEFR ${context.proficiency.cefr}`
        : "CEFR context",
    `L1 ${session?.focus.l1Profile ?? selectedL1}`,
    session?.focus.accentLabel ?? selectedAccent,
    session?.focus.speakingRate ? `${session.focus.speakingRate.toFixed(2)}× pace` : null,
    context?.curriculum?.lessonId ? "Learn lesson connected" : null,
  ].filter(Boolean) as string[];

  const starters =
    session?.focus.starterPhrases?.length
      ? session.focus.starterPhrases
      : [
          "Tell me about your day.",
          "Help me practice a difficult sound.",
          "I want to sound clearer when I speak.",
          "Let's practice a work conversation.",
        ];

  if (!session) {
    return (
      <>
        <AudioPreflightModal
          isOpen={showPreflight}
          onClose={() => setShowPreflight(false)}
          onComplete={() => {
            setShowPreflight(false);
            void start();
          }}
        />
        <section className="mx-auto max-w-3xl">
          <article className="rounded-[34px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-10 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-black uppercase tracking-[.18em] text-[var(--lx-primary)]">
                {selectedPack
                  ? `Speaking Pack · ${selectedPack.cefrLevel}`
                  : requestedMode === "educator_professional"
                    ? "Educator Speaking Studio"
                    : "Speaking Studio"}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowPreflight(true)}
              >
                🎙️ Test Audio &amp; Mic
              </Button>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl font-black tracking-[-.04em] sm:text-5xl text-[var(--lx-ink)]">
                {selectedPack ? selectedPack.title : "Practice English out loud."}
              </h1>
              <p className="max-w-2xl text-sm leading-7 text-[var(--lx-muted)]">
                {selectedPack
                  ? `${selectedPack.description} Your goal: ${selectedPack.learnerGoal}`
                  : "Pick your language background and target accent below, then start speaking naturally with clear, supportive feedback focused on intelligibility — never accent erasure."}
              </p>
            </div>

            {/* L1 Profile & Partner Accent Selectors */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                  Your Spanish L1 Background
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {L1_CONTRASTIVE_PROFILES.map((prof) => (
                    <Button
                      key={prof.l1Code}
                      type="button"
                      variant="unstyled"
                      aria-pressed={selectedL1 === prof.l1Code}
                      onClick={() => setSelectedL1(prof.l1Code as L1Code)}
                      className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                        selectedL1 === prof.l1Code
                          ? "bg-[var(--lx-primary)] text-white shadow-sm"
                          : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40"
                      }`}
                    >
                      {prof.l1Code} · {prof.l1Name.toLowerCase().startsWith("puerto rican") ? "Puerto Rican" : prof.l1Name.split(" ")[0]}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                  Partner English Accent
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {GLOBAL_ACCENTS.map((accent) => (
                    <Button
                      key={accent.locale}
                      type="button"
                      variant="unstyled"
                      aria-pressed={selectedAccent === accent.locale}
                      onClick={() => setSelectedAccent(accent.locale)}
                      className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                        selectedAccent === accent.locale
                          ? "bg-[var(--lx-primary)] text-white shadow-sm"
                          : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40"
                      }`}
                    >
                      {accent.label.split(" ")[0]} ({accent.locale})
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {selectedPack ? (
              <div className="rounded-2xl border border-[var(--lx-primary)]/20 bg-[var(--lx-canvas)] p-4 text-xs space-y-1">
                <p className="font-black text-[var(--lx-ink)]">Scenario Partner: {selectedPack.scenarioRole}</p>
                <p className="text-[var(--lx-muted)]">Suggested turns: {selectedPack.suggestedTurns} · Goal: {selectedPack.learnerGoal}</p>
              </div>
            ) : null}

            <CoachErrorBanner
              error={error}
              learnUrl={urls.learn}
              onDismiss={() => setError("")}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={busy}
                onClick={handleStartClick}
                className="min-h-14 rounded-2xl px-8 text-sm font-black shadow-md"
              >
                {busy
                  ? "Connecting your session…"
                  : selectedPack
                    ? `Launch "${selectedPack.title}" →`
                    : "Start speaking session →"}
              </Button>
              <p className="text-xs font-medium text-[var(--lx-muted)]">
                Focus: <strong className="text-[var(--lx-ink)]">Intelligibility first</strong> · {currentL1Profile?.region}
              </p>
            </div>
          </article>
        </section>
      </>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Active Studio Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-4 shadow-sm sm:px-6">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Active
            </span>
            {contextItems.map((item) => (
              <span
                key={item}
                className="whitespace-nowrap rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--lx-muted)]"
              >
                {item}
              </span>
            ))}
          </div>
          <h1 className="truncate text-xl font-black text-[var(--lx-ink)] sm:text-2xl">
            {session.focus.packTitle
              ? session.focus.packTitle
              : session.mode === "educator_professional"
                ? "Professional English Coach"
                : "Speaking Practice Studio"}
          </h1>
        </div>

        <Button
          type="button"
          variant="secondary"
          disabled={busy || ending}
          onClick={() => void finish()}
          className="shrink-0 min-h-11 rounded-xl px-4 text-xs sm:text-sm font-extrabold"
        >
          {ending ? "Saving & returning…" : `${returnLabel} →`}
        </Button>
      </header>

      {/* Main Split Stage: Voice-First Transcript Left + Calm Coaching Panel Right */}
      <section className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <article className="overflow-hidden rounded-[32px] border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm">
          <div className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)]/50 p-4">
            <CoachRealtimeAudio
              sessionId={session.id}
              onTranscriptTurn={(sender, text) => {
                setSession((prev) =>
                  prev
                    ? {
                        ...prev,
                        transcript: [
                          ...prev.transcript,
                          { sender, text, timestamp: new Date().toISOString() },
                        ],
                      }
                    : null
                );
              }}
              onPhonemeDiagnostics={(diag) => {
                setDiagnosticReport(diag);
              }}
              onError={(err) => {
                setError(err);
              }}
            />
          </div>

          <div className="min-h-[260px] max-h-[45dvh] sm:min-h-[360px] sm:max-h-[500px] space-y-4 overflow-y-auto bg-[var(--lx-canvas)]/30 px-4 py-5 sm:px-7 sm:py-6">
            {session.transcript.map((message, index) => (
              <Bubble
                key={`${message.timestamp}-${index}`}
                sender={message.sender}
                text={message.text}
                replaying={replayingIndex === index}
                onReplay={
                  message.sender === "coach"
                    ? () => void replayCoachLine(message.text, index)
                    : undefined
                }
              />
            ))}
            {busy ? (
              <div role="status" className="text-xs italic text-[var(--lx-muted)]">
                Coach is listening &amp; preparing feedback…
              </div>
            ) : null}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-[var(--lx-border)] bg-[var(--lx-canvas)]/40 px-4 py-3 sm:px-5">
            <div className="flex gap-2 overflow-x-auto touch-scroll-x scrollbar-none sm:flex-wrap">
              {starters.map((starter) => (
                <Button
                  key={starter}
                  type="button"
                  variant="unstyled"
                  disabled={busy || ending || isRecording}
                  onClick={() => void sendTurn({ text: starter })}
                  className="shrink-0 whitespace-nowrap rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-primary)] hover:border-[var(--lx-primary)]/40 disabled:opacity-40"
                >
                  + {starter}
                </Button>
              ))}
            </div>
          </div>

          <footer className="sticky bottom-0 z-10 border-t border-[var(--lx-border)] bg-[var(--lx-surface)]/95 backdrop-blur-md p-3.5 sm:p-5 space-y-3">
            {isRecording ? (
              <div className="rounded-2xl border-2 border-[var(--lx-accent)] bg-[var(--lx-surface-tint)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-3 w-3 rounded-full bg-[var(--lx-accent)] animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-[var(--lx-ink)]">
                      Listening to your voice…
                    </p>
                    <AudioWaveform active={true} variant="recording" barCount={18} />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={stopVoiceRecording}
                >
                  Stop &amp; Send
                </Button>
              </div>
            ) : null}

            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="unstyled"
                disabled={busy || ending}
                onClick={() => (isRecording ? stopVoiceRecording() : void startVoiceRecording())}
                className={`inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                  isRecording
                    ? "bg-[var(--lx-accent)] text-slate-950 ring-2 ring-[var(--lx-accent)]/40"
                    : "bg-[var(--lx-primary)] text-white hover:brightness-110"
                }`}
                aria-label={isRecording ? "Stop and send voice recording" : "Push to talk"}
              >
                <span aria-hidden="true">{isRecording ? "■" : "●"}</span>
                <span className="hidden sm:inline">{isRecording ? "Stop" : "Speak"}</span>
              </Button>
              <Input
                value={input}
                disabled={ending || isRecording}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void sendTurn();
                }}
                placeholder="Or type your reply in English…"
                className="min-w-0 flex-1 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3 text-base sm:text-sm outline-none focus:border-[var(--lx-primary)]"
              />
              <Button
                type="button"
                variant="secondary"
                disabled={!input.trim() || busy || ending || isRecording}
                onClick={() => void sendTurn()}
                className="h-12 shrink-0 rounded-2xl px-4 text-sm font-black"
              >
                Send
              </Button>
            </div>
            <CoachErrorBanner
              error={error}
              learnUrl={urls.learn}
              onDismiss={() => setError("")}
            />
          </footer>
        </article>

        {/* Right Calm Coaching Panel */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          {session.focus.learnerGoal || goalAchieved || (twistActive && session.focus.twistPrompt) ? (
            <article className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 space-y-2.5 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-[.17em] text-[var(--lx-primary)]">
                Session Goal
              </p>
              {session.focus.learnerGoal ? (
                <p className="text-xs leading-5 text-[var(--lx-muted)]">{session.focus.learnerGoal}</p>
              ) : null}
              {goalAchieved ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200">
                  ✓ Goal achieved — keep practicing or finish to save your progress.
                </div>
              ) : null}
              {twistActive && session.focus.twistPrompt ? (
                <div className="rounded-xl bg-violet-50 border border-violet-200 px-3 py-2 text-xs font-semibold text-violet-900 dark:bg-violet-950/40 dark:border-violet-800 dark:text-violet-200">
                  ⚡ Twist: {session.focus.twistPrompt}
                </div>
              ) : null}
            </article>
          ) : null}

          <article className="rounded-[24px] border border-amber-200 bg-amber-50 p-5 dark:border-amber-800/60 dark:bg-amber-950/35 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-[.17em] text-amber-800 dark:text-amber-300">
              Coaching Tip
            </p>
            {cue ? (
              <>
                <p className="text-sm font-semibold leading-6 text-amber-950 dark:text-amber-100">{cue}</p>
                {recast ? (
                  <p className="rounded-xl bg-[var(--lx-surface)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)]">
                    Natural recast: “{recast}”
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-xs leading-5 text-amber-900/80 dark:text-amber-200/80">
                Take your first turn — your tip and natural phrasing recast will appear here.
              </p>
            )}
          </article>

          {diagnosticReport ? (
            <article className="rounded-[24px] border border-sky-200 bg-sky-50 p-5 dark:border-sky-800/60 dark:bg-sky-950/35 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[.17em] text-sky-800 dark:text-sky-300">
                  Intelligibility Feedback
                </p>
                {evaluationSource ? (
                  <span className="text-[10px] font-mono text-sky-700 dark:text-sky-300">
                    {evaluationSource}
                  </span>
                ) : null}
              </div>
              <p className="text-xs font-bold text-sky-900 dark:text-sky-100">
                Intelligibility: {Math.round((diagnosticReport.score ?? 0.85) * 100)}%
                {diagnosticReport.fluency !== undefined ? ` · Fluency: ${diagnosticReport.fluency}%` : ""}
              </p>
              {diagnosticReport.patterns?.length ? (
                <div className="flex flex-wrap gap-1">
                  {diagnosticReport.patterns.map((p) => (
                    <span
                      key={p}
                      className="rounded-md bg-[var(--lx-surface)] border border-sky-300 dark:border-sky-700 px-2 py-0.5 text-[10px] font-bold text-sky-900 dark:text-sky-200"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              ) : null}
              {diagnosticReport.remedialAction ? (
                <p className="text-[11px] text-sky-950 dark:text-sky-200 font-medium">
                  {diagnosticReport.remedialAction}
                </p>
              ) : null}
            </article>
          ) : null}

          <details className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-3 text-xs text-[var(--lx-muted)]">
            <summary className="cursor-pointer font-bold text-[var(--lx-ink)]">
              Privacy &amp; evidence boundary
            </summary>
            <p className="mt-2 leading-5">
              Learner sessions record minimized pronunciation evidence only — never raw long-term transcripts. Educator-professional sessions stay in professional evidence and remain separate from the ordinary learner evidence pipeline.
            </p>
          </details>
        </aside>
      </section>
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-sm font-semibold text-[var(--lx-muted)]">
          Loading Speaking Studio…
        </div>
      }
    >
      <SpeakingStudioInner />
    </Suspense>
  );
}
