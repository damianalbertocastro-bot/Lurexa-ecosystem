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
              className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-0.5 text-[10px] font-bold text-[var(--lx-primary)] hover:opacity-80 disabled:opacity-50"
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
        <section className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
          <article className="rounded-[34px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-black tracking-[.18em] text-[var(--lx-primary)]">
                {selectedPack
                  ? selectedPack.trackSlug && selectedPack.industry
                    ? `CAREER TRACK SPEAKING PACK · ${selectedPack.industry.toUpperCase()} · ${selectedPack.cefrLevel}`
                    : `SPEAKING PACK · ${selectedPack.cefrLevel}`
                  : requestedMode === "educator_professional"
                    ? "EDUCATOR PROFESSIONAL SPEAKING STUDIO"
                    : "CANONICAL SPEAKING STUDIO"}
              </p>
              <button
                type="button"
                onClick={() => setShowPreflight(true)}
                className="flex items-center gap-1.5 rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1 text-xs font-semibold text-[var(--lx-ink)] hover:opacity-80 transition"
              >
                <span>🎙️</span>
                <span>Test Audio &amp; Mic</span>
              </button>
            </div>

            <h1 className="text-3xl font-black tracking-[-.04em] sm:text-5xl text-[var(--lx-ink)]">
              {selectedPack ? selectedPack.title : "Continue from where you are."}
            </h1>
            <p className="max-w-2xl text-sm leading-7 text-[var(--lx-muted)]">
              {selectedPack
                ? `${selectedPack.description} Your mission: ${selectedPack.learnerGoal}`
                : "Coach connects your authorized learner context, adapts to your Spanish L1 phonology and CEFR speaking rate, and delivers dual-mode voice conversation (Gemini Live PCM16 + Multimodal Audio)."}
            </p>

            {/* L1 Profile & Global Accent Calibration */}
            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                  L1 Linguistic Profile
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {L1_CONTRASTIVE_PROFILES.map((prof) => (
                    <button
                      key={prof.l1Code}
                      type="button"
                      onClick={() => setSelectedL1(prof.l1Code as L1Code)}
                      className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                        selectedL1 === prof.l1Code
                          ? "bg-[var(--lx-primary)] text-white"
                          : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)]"
                      }`}
                    >
                      {prof.l1Code} · {prof.l1Name.split(" ")[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                  Partner English Accent
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {GLOBAL_ACCENTS.map((accent) => (
                    <button
                      key={accent.locale}
                      type="button"
                      onClick={() => setSelectedAccent(accent.locale)}
                      className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                        selectedAccent === accent.locale
                          ? "bg-[var(--lx-primary)] text-white"
                          : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)]"
                      }`}
                    >
                      {accent.label.split(" ")[0]} ({accent.locale})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <CoachErrorBanner
              error={error}
              learnUrl={urls.learn}
              onDismiss={() => setError("")}
            />

            <Button
              type="button"
              disabled={busy}
              onClick={handleStartClick}
              className="min-h-14 rounded-2xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-8 text-sm font-black text-white shadow-lg disabled:opacity-60"
            >
              {busy
                ? "Connecting your context…"
                : selectedPack
                  ? `Launch "${selectedPack.title}" →`
                  : "Start speaking session →"}
            </Button>
          </article>

          <aside className="rounded-[34px] bg-[var(--color-brand-navy)] p-8 text-white space-y-4">
            <p className="text-[10px] font-black tracking-[.18em] text-[var(--lx-accent)]">
              COACH BOUNDARY &amp; L1 FOCUS
            </p>
            <h2 className="text-2xl font-black">Intelligibility first. Never accent erasure.</h2>
            <p className="text-sm leading-7 text-indigo-200">
              Active L1 profile: <strong>{currentL1Profile?.l1Name}</strong> ({currentL1Profile?.region}). Coach uses Core-governed learner memory and stores only minimized acoustic evidence — never raw long-term transcripts.
            </p>
            {selectedPack ? (
              <div className="rounded-2xl bg-white/10 p-4 text-xs space-y-1">
                <p className="font-black text-cyan-200">Scenario Partner: {selectedPack.scenarioRole}</p>
                <p className="text-indigo-100">Suggested turns: {selectedPack.suggestedTurns}</p>
                <p className="text-indigo-100">Goal: {selectedPack.learnerGoal}</p>
              </div>
            ) : null}
          </aside>
        </section>
      </>
    );
  }

  return (
    <section className="grid gap-6 xl:grid-cols-[.75fr_1.25fr] xl:items-start">
      <aside className="space-y-4 xl:sticky xl:top-28">
        <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-3">
          <p className="text-[10px] font-black tracking-[.17em] text-[var(--lx-primary)]">
            SESSION CONTEXT
          </p>
          {session.focus.packTitle ? (
            <div>
              <h3 className="text-sm font-black text-[var(--lx-ink)]">{session.focus.packTitle}</h3>
              {session.focus.learnerGoal ? (
                <p className="mt-1 text-xs text-[var(--lx-muted)]">Goal: {session.focus.learnerGoal}</p>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {contextItems.map((item) => (
              <span
                key={item}
                className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1 text-xs font-bold text-[var(--lx-primary)]"
              >
                {item}
              </span>
            ))}
          </div>
          {goalAchieved ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-black text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200">
              ✓ Mission Goal Achieved! You can keep practicing or finish to save your evidence.
            </div>
          ) : null}
          {twistActive && session.focus.twistPrompt ? (
            <div className="rounded-xl bg-violet-50 border border-violet-200 px-3 py-2 text-xs font-semibold text-violet-900 dark:bg-violet-950/40 dark:border-violet-800 dark:text-violet-200">
              ⚡ Conversational Twist: {session.focus.twistPrompt}
            </div>
          ) : null}
        </article>

        {cue ? (
          <article className="rounded-[28px] border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/40">
            <p className="text-[10px] font-black tracking-[.17em] text-amber-800 dark:text-amber-300">
              COACHING TIP
            </p>
            <p className="mt-2 text-sm font-semibold leading-6 text-amber-950 dark:text-amber-100">{cue}</p>
            {recast ? (
              <p className="mt-2 rounded-xl bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                Natural recast: “{recast}”
              </p>
            ) : null}
          </article>
        ) : null}

        {diagnosticReport ? (
          <article className="rounded-[28px] border border-sky-200 bg-sky-50 p-5 dark:border-sky-800 dark:bg-sky-950/40 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black tracking-[.17em] text-sky-800 dark:text-sky-300">
                ACOUSTIC &amp; L1 DIAGNOSTIC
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
                    className="rounded-md bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 px-2 py-0.5 text-[10px] font-bold text-sky-900 dark:text-sky-200"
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

        <article className="rounded-[28px] border border-[var(--lx-accent)] bg-[var(--lx-surface)] p-5">
          <p className="text-[10px] font-black tracking-[.17em] text-[var(--lx-success)]">EVIDENCE BOUNDARY</p>
          <p className="mt-2 text-xs leading-5 text-[var(--lx-muted)]">
            Learner-mode sessions contribute minimized learning evidence. Educator-professional sessions stay in professional evidence and do not enter the ordinary learner evidence pipeline.
          </p>
        </article>

        <Button
          type="button"
          disabled={busy || ending}
          onClick={() => void finish()}
          className="w-full min-h-12 rounded-xl bg-[var(--color-brand-navy)] px-5 text-sm font-black text-white disabled:opacity-50"
        >
          {ending ? "Saving & validating return…" : `${returnLabel} →`}
        </Button>
      </aside>

      <article className="overflow-hidden rounded-[34px] border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm">
        <header className="flex items-center justify-between border-b border-[var(--lx-border)] px-6 py-5">
          <div>
            <p className="text-[10px] font-black tracking-[.17em] text-[var(--lx-primary)]">
              LIVE SPEAKING STUDIO
            </p>
            <h2 className="mt-1 text-xl font-black text-[var(--lx-ink)]">
              {session.focus.packTitle
                ? session.focus.packTitle
                : session.mode === "educator_professional"
                  ? "Professional English Coach"
                  : "Adaptive Speaking Coach"}
            </h2>
          </div>
          <span className="rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-3 py-1.5 text-xs font-black text-[var(--lx-success)]">
            Active
          </span>
        </header>

        <div className="p-4 border-b border-[var(--lx-border)] bg-[var(--lx-canvas)]/50">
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

        <div className="min-h-[380px] max-h-[520px] space-y-4 overflow-y-auto bg-[var(--lx-canvas)]/40 px-5 py-7 sm:px-8">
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
            <div className="text-xs italic text-[var(--lx-muted)]">
              Coach is analyzing your audio &amp; preparing neural voice feedback…
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-[var(--lx-border)] bg-[var(--lx-canvas)]/40 px-6 py-3">
          <div className="flex flex-wrap gap-2">
            {starters.map((starter) => (
              <Button
                key={starter}
                type="button"
                disabled={busy || ending || isRecording}
                onClick={() => void sendTurn({ text: starter })}
                className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-primary)] disabled:opacity-40"
              >
                + {starter}
              </Button>
            ))}
          </div>
        </div>

        <footer className="border-t border-[var(--lx-border)] p-5 space-y-3">
          {isRecording ? (
            <div className="rounded-2xl border-2 border-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full bg-rose-600 animate-ping" />
                <div>
                  <p className="text-xs font-black text-rose-800 dark:text-rose-200">
                    Recording real voice audio for Mind acoustic evaluation…
                  </p>
                  <AudioWaveform active={true} variant="recording" barCount={18} />
                </div>
              </div>
              <Button
                type="button"
                onClick={stopVoiceRecording}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white"
              >
                ⏹ Stop &amp; Send Voice
              </Button>
            </div>
          ) : null}

          <div className="flex gap-2.5">
            <Input
              value={input}
              disabled={ending || isRecording}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void sendTurn();
              }}
              placeholder="Speak with Push-to-Talk 🎙️ or type your response in English…"
              className="min-w-0 flex-1 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3.5 text-sm outline-none focus:border-[var(--lx-primary)]"
            />
            <Button
              type="button"
              disabled={!input.trim() || busy || ending || isRecording}
              onClick={() => void sendTurn()}
              className="rounded-2xl bg-[var(--lx-primary)] px-5 text-sm font-black text-white disabled:opacity-40"
            >
              Send
            </Button>
            <Button
              type="button"
              disabled={busy || ending}
              onClick={() => (isRecording ? stopVoiceRecording() : void startVoiceRecording())}
              className={`rounded-2xl px-4 text-sm font-black transition ${
                isRecording
                  ? "bg-rose-600 text-white animate-pulse"
                  : "bg-[var(--lx-accent)] text-[var(--color-brand-navy)]"
              }`}
              title={isRecording ? "Stop and send voice recording" : "Push to talk"}
            >
              {isRecording ? "⏹" : "🎙️"}
            </Button>
          </div>
          <CoachErrorBanner
            error={error}
            learnUrl={urls.learn}
            onDismiss={() => setError("")}
          />
        </footer>
      </article>
    </section>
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
