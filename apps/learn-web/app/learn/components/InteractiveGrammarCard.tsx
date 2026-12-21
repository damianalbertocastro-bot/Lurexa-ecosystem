"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { auth } from "@lurexa/backend";
import { Button } from "@lurexa/ui/button";

export interface InteractiveGrammarCardProps {
  blockId: string;
  rawText: string;
  wrapperClass?: string;
  initialDialect?: "es-DO" | "es" | "ht" | string;
}

interface ParsedGrammarData {
  title: string;
  formula: string;
  explanation: string;
  forms: {
    affirmative: string;
    negative: string;
    question: string;
  };
  l1TransferTip: string;
  examples: string[];
}

function parseGrammarText(rawText: string): ParsedGrammarData {
  // Extract Title
  const titleMatch = rawText.match(/###\s*(?:📖\s*)?Grammar Focus:\s*(.+)/i);
  const title = titleMatch?.[1]?.trim() ?? "Grammar Focus & Language Architecture";

  // Extract Formula
  const formulaMatch = rawText.match(/\*\*Structural Formula:\*\*\s*(?:`([^`]+)`|`?([^`\n]+)`?)/i) ||
    rawText.match(/\*\*Formula:\*\*\s*(?:`([^`]+)`|`?([^`\n]+)`?)/i);
  const formula = formulaMatch?.[1]?.trim() ?? formulaMatch?.[2]?.trim() ?? "[Subject] + [Verb] + [Complement]";

  // Extract Explanation
  const explanationMatch = rawText.match(/\*\*(?:Explanation|Usage Note|Theoretical Explanation|Sovereign Explanation)[^*]*\*\*\s*([\s\S]*?)(?=\*\*Forms Breakdown:|\*\*💡|\*\*Practical Examples|\*\*Masterpiece Examples|\*\*Executive Examples|$)/i);
  const explanation = explanationMatch?.[1]?.trim() ?? "Master this grammatical structure to express your ideas with clarity and natural spoken fluency.";

  // Extract Forms
  const affirmativeMatch = rawText.match(/•\s*\*Affirmative:\*\s*(.+)/i);
  const negativeMatch = rawText.match(/•\s*\*Negative:\*\s*(.+)/i);
  const questionMatch = rawText.match(/•\s*\*(?:Question|Question \/ Inverted|Scholarly Inquiry \/ Inversion|Sovereign Inquest \/ Classical Inversion):\*\s*(.+)/i);

  const forms = {
    affirmative: affirmativeMatch?.[1]?.trim() ?? "I am ready to communicate with confidence.",
    negative: negativeMatch?.[1]?.trim() ?? "Ensure proper negation without double negative markers.",
    question: questionMatch?.[1]?.trim() ?? "Use standard inverted word order for inquiries.",
  };

  // Extract L1 Transfer Tip
  const l1Match = rawText.match(/\*\*💡[^*]+\*\*\s*([\s\S]*?)(?=\*\*Practical Examples|\*\*Masterpiece Examples|\*\*Executive Examples|\*\*Examples|$)/i);
  const l1TransferTip = l1Match?.[1]?.trim() ?? "Pay close attention to English subject pronouns and word order to avoid direct translation interference.";

  // Extract Examples
  const examplesSectionMatch = rawText.match(/\*\*(?:Practical Examples|Masterpiece Examples|Executive Examples|Examples)[^*]*\*\*\s*([\s\S]*)$/i);
  const examplesText = examplesSectionMatch?.[1] ?? "";
  const examples = examplesText
    .split("\n")
    .map((line) => line.replace(/^•\s*"?|"?\s*$/g, "").trim())
    .filter((line) => line.length > 0 && !line.startsWith("**"));

  return {
    title,
    formula,
    explanation,
    forms,
    l1TransferTip,
    examples: examples.length > 0 ? examples : [forms.affirmative],
  };
}

export function InteractiveGrammarCard({
  blockId,
  rawText,
  wrapperClass = "",
  initialDialect = "es-DO",
}: InteractiveGrammarCardProps) {
  const data = useMemo(() => parseGrammarText(rawText), [rawText]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [activeDialect, setActiveDialect] = useState<"es-DO" | "es" | "ht">(
    initialDialect === "es" || initialDialect === "ht" ? initialDialect : "es-DO"
  );
  const [playingText, setPlayingText] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [showQuickCheck, setShowQuickCheck] = useState(false);
  const [quizAnswerSelected, setQuizAnswerSelected] = useState<number | null>(null);

  // References to prevent V8 GC bug and track active audio / cached blobs
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const activeAudioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  // Preload available browser voices and cleanup on unmount
  useEffect(() => {
    const cache = audioCacheRef.current;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const updateVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices();
      };
      updateVoices();
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (activeAudioElementRef.current) {
        activeAudioElementRef.current.pause();
        activeAudioElementRef.current = null;
      }
      cache.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      cache.clear();
    };
  }, []);

  // Parse formula tokens: e.g. "[Subject] + [Verb 'to be'] + [Complement]"
  const formulaSlots = useMemo(() => {
    const regex = /\[([^\]]+)\]/g;
    const slots: string[] = [];
    let match;
    while ((match = regex.exec(data.formula)) !== null) {
      if (match[1]) slots.push(match[1]);
    }
    return slots.length > 0 ? slots : ["Subject", "Verb", "Structure"];
  }, [data.formula]);

  const stopAllAudio = useCallback(() => {
    if (activeAudioElementRef.current) {
      activeAudioElementRef.current.pause();
      activeAudioElementRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      activeUtteranceRef.current = null;
    }
    setPlayingText(null);
    setLoadingText(null);
  }, []);

  // Fallback Engine: Web Speech API with V8 GC fix, pause-resume protection, and cancel tick
  const playSpeechSynthesis = useCallback((cleanText: string, rawText: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        resolve(false);
        return;
      }

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = "en-US";
        utterance.rate = 0.9; // Measured tempo for pedagogical clarity

        const voices = voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
        const preferredVoice =
          voices.find((v) => (v.lang === "en-US" || v.lang === "en_US") && (v.name.includes("Google") || v.name.includes("Natural") || v.name.includes("Neural"))) ||
          voices.find((v) => v.lang === "en-US" || v.lang === "en_US") ||
          voices.find((v) => v.lang.startsWith("en-")) ||
          voices.find((v) => v.lang.startsWith("en"));

        if (preferredVoice) {
          utterance.voice = preferredVoice;
        }

        utterance.onstart = () => {
          setLoadingText(null);
          setPlayingText(rawText);
        };

        utterance.onend = () => {
          setPlayingText(null);
          activeUtteranceRef.current = null;
          resolve(true);
        };

        utterance.onerror = (event) => {
          console.warn("SpeechSynthesis utterance error:", event);
          setLoadingText(null);
          setPlayingText(null);
          activeUtteranceRef.current = null;
          resolve(false);
        };

        // CRITICAL: Retain in ref to prevent Chromium/V8 from garbage collecting the utterance
        activeUtteranceRef.current = utterance;

        // CRITICAL: 50ms tick after cancel prevents Chromium cancellation race
        setTimeout(() => {
          window.speechSynthesis.speak(utterance);
        }, 50);
      } catch (err) {
        console.warn("Web Speech API execution error:", err);
        resolve(false);
      }
    });
  }, []);

  // Primary Engine: Authenticated Server Audio Endpoint (/api/learning/audio) with in-memory caching
  const playServerAudio = useCallback(async (cleanText: string, rawText: string): Promise<boolean> => {
    try {
      let objectUrl = audioCacheRef.current.get(cleanText);
      if (!objectUrl) {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return false;

        const response = await fetch("/api/learning/audio", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ text: cleanText, locale: "en-US" }),
        });

        if (!response.ok) return false;
        const blob = await response.blob();
        if (!blob.size) return false;
        objectUrl = URL.createObjectURL(blob);
        audioCacheRef.current.set(cleanText, objectUrl);
      }

      return new Promise((resolve) => {
        const audio = new Audio(objectUrl);
        activeAudioElementRef.current = audio;

        audio.onplay = () => {
          setLoadingText(null);
          setPlayingText(rawText);
        };

        audio.onended = () => {
          setPlayingText(null);
          activeAudioElementRef.current = null;
          resolve(true);
        };

        audio.onerror = () => {
          setPlayingText(null);
          activeAudioElementRef.current = null;
          resolve(false);
        };

        audio.play().catch((err) => {
          console.warn("Audio element play error:", err);
          setPlayingText(null);
          activeAudioElementRef.current = null;
          resolve(false);
        });
      });
    } catch (err) {
      console.warn("Server audio request error:", err);
      return false;
    }
  }, []);

  // Main Audio Toggle Controller
  const handleToggleAudio = useCallback(async (text: string) => {
    if (playingText === text || loadingText === text) {
      stopAllAudio();
      return;
    }

    stopAllAudio();
    setAudioError(null);
    setLoadingText(text);

    const cleanText = text.replace(/^[•\s*"]+|["]+$/g, "").trim();

    // 1. Try authenticated Server Audio endpoint first
    const serverSuccess = await playServerAudio(cleanText, text);
    if (serverSuccess) return;

    // 2. Gracefully fall back to browser Web Speech API if unauthenticated or request fails
    const speechSuccess = await playSpeechSynthesis(cleanText, text);
    if (speechSuccess) return;

    setLoadingText(null);
    setPlayingText(null);
    setAudioError("Audio playback is unavailable in this browser environment.");
  }, [playingText, loadingText, stopAllAudio, playServerAudio, playSpeechSynthesis]);

  // Dialect-specific transfer note adaptations
  const adaptedTransferTip = useMemo(() => {
    if (activeDialect === "ht") {
      return `🇭🇹 Haitian Creole Contrast: Creole uses pre-verbal aspect markers (te, ap, pral) and invariant verbs without inflections. In English, conjugate auxiliary verbs directly and use explicit verb inflections (e.g. 3rd-person -s or past -ed). ${data.l1TransferTip.replace(/Spanish/gi, "Creole")}`;
    }
    if (activeDialect === "es") {
      return `🇪🇸 General Spanish Contrast: ${data.l1TransferTip.replace(/Dominican &/gi, "")}`;
    }
    return `🇩🇴 Dominican Spanish Contrast: ${data.l1TransferTip}`;
  }, [activeDialect, data.l1TransferTip]);

  // Quick Check Micro-Drill with pedagogical L1-transfer distractors
  const quickCheckOptions = useMemo(() => {
    const correct = data.forms.affirmative.trim();
    const words = correct.split(/\s+/);
    const hasAuxiliary = words.findIndex((w) => /^(is|are|am|was|were|do|does|did|have|has|had|will|can|should)$/i.test(w));
    const omittedAux = hasAuxiliary > 0
      ? [...words.slice(0, hasAuxiliary), ...words.slice(hasAuxiliary + 1)].join(" ")
      : words.length > 2
        ? words.slice(1).join(" ")
        : `${correct} not`;
    const spanishTransferNeg = `No ${correct.replace(/^[A-Z]/, (ch) => ch.toLowerCase())}`;
    const doubledNeg = hasAuxiliary > 0
      ? `${words.slice(0, hasAuxiliary).join(" ")} no ${words.slice(hasAuxiliary + 1).join(" ")}`
      : spanishTransferNeg;

    const distractor1 = omittedAux !== correct ? omittedAux : spanishTransferNeg;
    const distractor2 = doubledNeg !== correct && doubledNeg !== distractor1
      ? doubledNeg
      : spanishTransferNeg !== distractor1 && spanishTransferNeg !== correct
        ? spanishTransferNeg
        : `Not ${correct.toLowerCase()}`;

    const options = [
      { text: correct, isCorrect: true, explanation: "Accurately follows the target structural formula." },
      { text: distractor1, isCorrect: false, explanation: "Watch for omitted subject or auxiliary verbs — English requires explicit structure." },
      { text: distractor2, isCorrect: false, explanation: "Avoid direct Spanish 'no + verb' placement — use the English auxiliary form shown above." },
    ];
    const offset = correct.length % 3;
    return [...options.slice(offset), ...options.slice(0, offset)];
  }, [data.forms.affirmative]);

  return (
    <section
      id={`block-${blockId}`}
      className={`overflow-hidden rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8 shadow-sm transition-all duration-300 ${wrapperClass}`}
    >
      {/* Top Header Badge & Dialect Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lx-border)] pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lx-primary)] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-white shadow-sm">
            <span>📖</span>
            <span>Grammar Focus &amp; Architecture</span>
          </span>
          <span className="text-xs font-semibold text-[var(--lx-primary)] hidden sm:inline-block">Interactive Lesson Guide</span>
        </div>

        {/* Multi-L1 Profile Switcher */}
        <div className="flex flex-wrap items-center gap-1 bg-[var(--lx-canvas)] p-1 rounded-2xl border border-[var(--lx-border)] text-xs">
          <span className="text-[11px] font-bold text-[var(--lx-muted)] px-2">L1 Contrast:</span>
          <Button
            type="button"
            variant="unstyled"
            onClick={() => setActiveDialect("es-DO")}
            className={`rounded-xl px-2.5 py-1 text-xs font-bold transition ${
              activeDialect === "es-DO"
                ? "bg-[var(--lx-primary)] text-white shadow-sm"
                : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
            title="Dominican Spanish L1 Transfer"
          >
            🇩🇴 Dominican
          </Button>
          <Button
            type="button"
            variant="unstyled"
            onClick={() => setActiveDialect("es")}
            className={`rounded-xl px-2.5 py-1 text-xs font-bold transition ${
              activeDialect === "es"
                ? "bg-[var(--lx-primary)] text-white shadow-sm"
                : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
            title="Standard Spanish L1 Transfer"
          >
            🇪🇸 Spanish
          </Button>
          <Button
            type="button"
            variant="unstyled"
            onClick={() => setActiveDialect("ht")}
            className={`rounded-xl px-2.5 py-1 text-xs font-bold transition ${
              activeDialect === "ht"
                ? "bg-[var(--lx-primary)] text-white shadow-sm"
                : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
            title="Haitian Creole L1 Transfer"
          >
            🇭🇹 Kreyòl
          </Button>
        </div>
      </div>

      {/* Main Concept Title & Usage Explanation */}
      <div className="mt-5 space-y-2">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--lx-ink)]">
          {data.title}
        </h2>
        <p className="text-sm sm:text-base text-[var(--lx-muted)] leading-relaxed font-medium">
          {data.explanation}
        </p>
      </div>

      {/* Interactive Structural Formula Box */}
      <div className="mt-6 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-ink)] flex items-center gap-1.5">
            <span>🧩</span>
            <span>Structural Formula (Tap tokens to inspect structure):</span>
          </p>
          {selectedSlot ? (
            <Button
              type="button"
              variant="unstyled"
              onClick={() => setSelectedSlot(null)}
              className="text-[11px] font-bold text-[var(--lx-primary)] hover:underline"
            >
              Clear selection
            </Button>
          ) : null}
        </div>

        {/* Formula Chips */}
        <div className="flex flex-wrap items-center gap-2 font-mono text-sm sm:text-base">
          {formulaSlots.map((slot, index) => {
            const isSelected = selectedSlot === slot;
            return (
              <Button
                key={`${slot}-${index}`}
                type="button"
                variant="unstyled"
                onClick={() => setSelectedSlot(isSelected ? null : slot)}
                className={`rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-bold tracking-wide transition-all ${
                  isSelected
                    ? "bg-[var(--lx-primary)] text-white shadow-md ring-2 ring-[var(--lx-primary)]/40"
                    : "bg-[var(--lx-surface)] border border-[var(--lx-border)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]"
                }`}
              >
                [{slot}]
              </Button>
            );
          })}
        </div>

        {selectedSlot ? (
          <div className="mt-3 rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-primary)]/25 p-3 text-xs text-[var(--lx-ink)]">
            <span className="font-bold">Active Syntactic Slot: [{selectedSlot}]</span> — Notice how this element functions in the affirmative, negative, and question forms below.
          </div>
        ) : null}
      </div>

      {/* Forms Breakdown with Audio Narration */}
      <div className="mt-6 space-y-3">
        <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
          Forms Breakdown &amp; Spoken Narration:
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          {/* Affirmative */}
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 transition hover:border-emerald-300 dark:border-emerald-800/60 dark:bg-emerald-950/30">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                  <span>✓</span>
                  <span>Affirmative</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleAudio(data.forms.affirmative)}
                  disabled={loadingText === data.forms.affirmative}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                    playingText === data.forms.affirmative
                      ? "bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-300 animate-pulse"
                      : loadingText === data.forms.affirmative
                        ? "bg-emerald-100 border-emerald-300 text-emerald-800 cursor-wait dark:bg-emerald-900 dark:text-emerald-200"
                        : "bg-emerald-100/80 border-emerald-200 text-emerald-800 hover:bg-emerald-200/90 dark:bg-emerald-900/60 dark:border-emerald-700 dark:text-emerald-200"
                  }`}
                  title={
                    loadingText === data.forms.affirmative
                      ? "Generating audio..."
                      : playingText === data.forms.affirmative
                        ? "Stop audio"
                        : "Listen to affirmative form"
                  }
                  aria-label="Listen to affirmative form"
                >
                  <span className="text-xs select-none" aria-hidden="true">
                    {loadingText === data.forms.affirmative ? (
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                    ) : playingText === data.forms.affirmative ? (
                      "⏹"
                    ) : (
                      "🔊"
                    )}
                  </span>
                </button>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--lx-ink)] leading-snug">
                {data.forms.affirmative}
              </p>
            </div>
          </div>

          {/* Negative */}
          <div className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-rose-50/40 p-4 transition hover:border-rose-300 dark:border-rose-800/60 dark:bg-rose-950/30">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center gap-1">
                  <span>✕</span>
                  <span>Negative</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleAudio(data.forms.negative)}
                  disabled={loadingText === data.forms.negative}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                    playingText === data.forms.negative
                      ? "bg-rose-600 border-rose-600 text-white ring-2 ring-rose-300 animate-pulse"
                      : loadingText === data.forms.negative
                        ? "bg-rose-100 border-rose-300 text-rose-800 cursor-wait dark:bg-rose-900 dark:text-rose-200"
                        : "bg-rose-100/80 border-rose-200 text-rose-800 hover:bg-rose-200/90 dark:bg-rose-900/60 dark:border-rose-700 dark:text-rose-200"
                  }`}
                  title={
                    loadingText === data.forms.negative
                      ? "Generating audio..."
                      : playingText === data.forms.negative
                        ? "Stop audio"
                        : "Listen to negative form"
                  }
                  aria-label="Listen to negative form"
                >
                  <span className="text-xs select-none" aria-hidden="true">
                    {loadingText === data.forms.negative ? (
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                    ) : playingText === data.forms.negative ? (
                      "⏹"
                    ) : (
                      "🔊"
                    )}
                  </span>
                </button>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--lx-ink)] leading-snug">
                {data.forms.negative}
              </p>
            </div>
          </div>

          {/* Question */}
          <div className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50/40 p-4 transition hover:border-amber-300 dark:border-amber-800/60 dark:bg-amber-950/30">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1">
                  <span>?</span>
                  <span>Question / Inversion</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleAudio(data.forms.question)}
                  disabled={loadingText === data.forms.question}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                    playingText === data.forms.question
                      ? "bg-amber-600 border-amber-600 text-white ring-2 ring-amber-300 animate-pulse"
                      : loadingText === data.forms.question
                        ? "bg-amber-100 border-amber-300 text-amber-800 cursor-wait dark:bg-amber-900 dark:text-amber-200"
                        : "bg-amber-100/80 border-amber-200 text-amber-800 hover:bg-amber-200/90 dark:bg-amber-900/60 dark:border-amber-700 dark:text-amber-200"
                  }`}
                  title={
                    loadingText === data.forms.question
                      ? "Generating audio..."
                      : playingText === data.forms.question
                        ? "Stop audio"
                        : "Listen to question form"
                  }
                  aria-label="Listen to question form"
                >
                  <span className="text-xs select-none" aria-hidden="true">
                    {loadingText === data.forms.question ? (
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                    ) : playingText === data.forms.question ? (
                      "⏹"
                    ) : (
                      "🔊"
                    )}
                  </span>
                </button>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--lx-ink)] leading-snug">
                {data.forms.question}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* L1 Contrastive Tip Alert Card */}
      <div className="mt-6 rounded-2xl border border-[var(--lx-primary)]/25 bg-[var(--lx-canvas)] p-4 sm:p-5 text-[var(--lx-ink)] shadow-sm">
        <div className="flex items-start gap-3">
          <span className="text-xl sm:text-2xl mt-0.5">💡</span>
          <div className="space-y-1">
            <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[var(--lx-primary)]">
              L1 Contrast &amp; Linguistic Transfer Tip
            </h4>
            <p className="text-xs sm:text-sm font-medium leading-relaxed text-[var(--lx-ink)]">
              {adaptedTransferTip}
            </p>
          </div>
        </div>
      </div>

      {/* Practical Examples in Context with Audio */}
      {data.examples.length > 0 ? (
        <div className="mt-6 space-y-2.5">
          <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
            Practical Examples in Context (Tap 🔊 to listen):
          </p>
          <div className="grid gap-2">
            {data.examples.map((example, idx) => (
              <div
                key={`${example}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3 text-xs sm:text-sm font-semibold text-[var(--lx-ink)] shadow-sm hover:border-[var(--lx-primary)]/50 transition"
              >
                <span className="leading-relaxed">• &ldquo;{example}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => void handleToggleAudio(example)}
                  disabled={loadingText === example}
                  className={`shrink-0 flex items-center justify-center h-11 w-11 rounded-2xl border transition-all ${
                    playingText === example
                      ? "bg-[var(--lx-primary)] border-[var(--lx-primary)] text-white shadow-md ring-2 ring-[var(--lx-primary)]/30 animate-pulse"
                      : loadingText === example
                        ? "bg-[var(--lx-surface)] border-[var(--lx-border)] text-[var(--lx-primary)] cursor-wait"
                        : "bg-[var(--lx-primary)] hover:opacity-90 border-[var(--lx-primary)] text-white active:scale-95 shadow-xs"
                  }`}
                  title={
                    loadingText === example
                      ? "Generating audio..."
                      : playingText === example
                        ? "Stop audio"
                        : "Listen to example"
                  }
                  aria-label={
                    loadingText === example
                      ? `Generating audio for "${example}"`
                      : playingText === example
                        ? `Stop listening to "${example}"`
                        : `Listen to "${example}"`
                  }
                >
                  <span className="text-sm select-none" aria-hidden="true">
                    {loadingText === example ? (
                      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : playingText === example ? (
                      "⏹"
                    ) : (
                      "🔊"
                    )}
                  </span>
                </button>
              </div>
            ))}
          </div>

          {audioError ? (
            <div role="alert" className="mt-3 flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100">
              <div className="flex items-center gap-2">
                <span>⚠️</span>
                <span>{audioError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAudioError(null)}
                className="font-bold hover:underline ml-2"
              >
                Dismiss
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Quick Check Mini-Drill Trigger */}
      <div className="mt-6 border-t border-[var(--lx-border)] pt-4 flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setShowQuickCheck((prev) => !prev)}
        >
          <span>⚡</span>
          <span className="ml-1.5">{showQuickCheck ? "Hide Practice Check" : "Practice Check: Test Your Understanding"}</span>
        </Button>

        <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
          Self-check practice (does not affect mastery score)
        </span>
      </div>

      {/* Quick Check Card */}
      {showQuickCheck ? (
        <div className="mt-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 shadow-sm">
          <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-ink)] mb-2">
            ⚡ Practice Check: Select the sentence that correctly follows the target formula:
          </p>
          <div className="grid gap-2 mt-3">
            {quickCheckOptions.map((opt, idx) => {
              const isSelected = quizAnswerSelected === idx;
              let style = "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)] text-[var(--lx-ink)]";
              if (isSelected) {
                style = opt.isCorrect
                  ? "border-emerald-600 bg-emerald-50 text-emerald-950 font-bold dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "border-rose-600 bg-rose-50 text-rose-950 font-bold dark:bg-rose-950/40 dark:text-rose-100";
              }

              return (
                <button
                  key={`${opt.text}-${idx}`}
                  type="button"
                  onClick={() => setQuizAnswerSelected(idx)}
                  className={`w-full rounded-xl border p-3.5 text-left text-xs sm:text-sm transition flex items-center justify-between font-medium ${style}`}
                >
                  <span>{opt.text}</span>
                  {isSelected ? (
                    <span className="font-black text-xs shrink-0 ml-2">{opt.isCorrect ? "✓ Correct" : "✕ Try Again"}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {quizAnswerSelected !== null ? (
            <p className="mt-3 text-xs font-semibold text-[var(--lx-muted)]">
              {quickCheckOptions[quizAnswerSelected]?.explanation}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
