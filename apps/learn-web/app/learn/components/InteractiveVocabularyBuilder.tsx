"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

export type VocabStage =
  | "see"
  | "hear"
  | "recognize"
  | "pronounce"
  | "retrieve"
  | "use"
  | "recall_later";

export interface InteractiveVocabItem {
  id: string;
  term: string;
  meaning: string;
  contextSentence: string;
  ipaCue: string;
  dominicanTransferTip?: string;
  distractors: string[];
}

export interface VocabularyCompletionReport {
  itemsCompleted: number;
  firstAttemptAccuracyPercent: number;
  hintsUsed: number;
  recallScheduled: boolean;
}

interface InteractiveVocabularyBuilderProps {
  courseId: string;
  lessonId: string;
  items: InteractiveVocabItem[];
  learnerGoal?: string | null;
  isDominicanSpanish?: boolean;
  initialStage?: VocabStage;
  onCompleted?: (report: VocabularyCompletionReport) => void;
}

const STAGE_ORDER: readonly VocabStage[] = [
  "see",
  "hear",
  "recognize",
  "pronounce",
  "retrieve",
  "use",
  "recall_later",
];

const STAGE_META: Record<VocabStage, { step: number; label: string; prompt: string }> = {
  see: { step: 1, label: "See", prompt: "Notice the word in natural context before translating." },
  hear: { step: 2, label: "Hear", prompt: "Listen to natural stress and rhythm, then repeat softly." },
  recognize: { step: 3, label: "Recognize", prompt: "Select the accurate meaning in context." },
  pronounce: { step: 4, label: "Pronounce", prompt: "Focus on intelligibility and clear word stress (never accent erasure)." },
  retrieve: { step: 5, label: "Retrieve", prompt: "Recall the English word from memory without peeking." },
  use: { step: 6, label: "Use", prompt: "Write a short original sentence using this word for your real-life goal." },
  recall_later: { step: 7, label: "Recall Later", prompt: "Lock into your spaced retrieval schedule." },
};

function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9'\s-]/g, "").replace(/\s+/g, " ");
}

export function InteractiveVocabularyBuilder({
  courseId,
  lessonId,
  items,
  learnerGoal,
  isDominicanSpanish = false,
  initialStage = "see",
  onCompleted,
}: InteractiveVocabularyBuilderProps) {
  const safeItems = useMemo(() => items.slice(0, 6), [items]);
  const [itemIndex, setItemIndex] = useState(0);
  const [stage, setStage] = useState<VocabStage>(initialStage);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [selectedMeaning, setSelectedMeaning] = useState<string | null>(null);
  const [recognizeChecked, setRecognizeChecked] = useState(false);
  const [pronounceChecked, setPronounceChecked] = useState(false);
  const [retrieveInput, setRetrieveInput] = useState("");
  const [retrieveFeedback, setRetrieveFeedback] = useState<{ passed: boolean; message: string } | null>(null);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [useSentence, setUseSentence] = useState("");
  const [useFeedback, setUseFeedback] = useState<{ passed: boolean; message: string } | null>(null);
  const [firstAttemptTotal, setFirstAttemptTotal] = useState(0);
  const [firstAttemptPassed, setFirstAttemptPassed] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [recordedStageIds, setRecordedStageIds] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  const currentItem = safeItems[itemIndex];

  const recognizeOptions = useMemo(() => {
    if (!currentItem) return [];
    const unique = [currentItem.meaning, ...currentItem.distractors.filter((d) => d !== currentItem.meaning)].slice(0, 3);
    // Deterministic rotation by item index so the correct answer is not always index 0
    const shift = itemIndex % Math.max(1, unique.length);
    return [...unique.slice(shift), ...unique.slice(0, shift)];
  }, [currentItem, itemIndex]);

  const recordFirstAttempt = useCallback(
    (stageKey: string, passed: boolean, usedHint: boolean) => {
      if (recordedStageIds[stageKey]) return;
      setRecordedStageIds((prev) => ({ ...prev, [stageKey]: true }));
      setFirstAttemptTotal((prev) => prev + 1);
      if (passed && !usedHint) {
        setFirstAttemptPassed((prev) => prev + 1);
      }
    },
    [recordedStageIds],
  );

  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      for (const objectUrl of cache.values()) {
        URL.revokeObjectURL(objectUrl);
      }
      cache.clear();
    };
  }, []);

  const playAudio = useCallback(async (text: string) => {
    setAudioLoading(true);
    setAudioNotice(null);
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const cacheKey = text.trim().toLowerCase();
    try {
      let objectUrl = audioCacheRef.current.get(cacheKey);
      if (!objectUrl) {
        const response = await authenticatedFetch("/api/learning/audio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, locale: "en-US" }),
        });
        const contentType = response.headers.get("content-type") ?? "";
        if (!response.ok || !contentType.startsWith("audio/")) {
          throw new Error("Fallback to browser speech synthesis.");
        }
        const blob = await response.blob();
        if (blob.size === 0) {
          throw new Error("Fallback to browser speech synthesis.");
        }
        objectUrl = URL.createObjectURL(blob);
        audioCacheRef.current.set(cacheKey, objectUrl);
      }

      const audio = new Audio(objectUrl);
      activeAudioRef.current = audio;
      await audio.play();
      setAudioNotice("Played studio pronunciation audio.");
    } catch {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "en-US";
        utterance.rate = 0.92;
        window.speechSynthesis.speak(utterance);
        setAudioNotice("Played browser pronunciation preview.");
      } else {
        setAudioNotice("Read the IPA stress guide aloud at a steady pace.");
      }
    } finally {
      setAudioLoading(false);
    }
  }, []);

  if (!currentItem) return null;

  const currentStageIndex = STAGE_ORDER.indexOf(stage);
  const stageMeta = STAGE_META[stage];

  function resetItemStageState() {
    setSelectedMeaning(null);
    setRecognizeChecked(false);
    setPronounceChecked(false);
    setRetrieveInput("");
    setRetrieveFeedback(null);
    setHintRevealed(false);
    setUseSentence("");
    setUseFeedback(null);
    setAudioNotice(null);
  }

  function advanceStage() {
    const nextIdx = currentStageIndex + 1;
    if (nextIdx < STAGE_ORDER.length) {
      setStage(STAGE_ORDER[nextIdx]!);
      return;
    }

    // Completed all 7 stages for this item
    if (itemIndex + 1 < safeItems.length) {
      setItemIndex((prev) => prev + 1);
      setStage(initialStage);
      resetItemStageState();
      return;
    }

    const accuracy = firstAttemptTotal > 0 ? Math.round((firstAttemptPassed / firstAttemptTotal) * 100) : 100;
    setFinished(true);
    onCompleted?.({
      itemsCompleted: safeItems.length,
      firstAttemptAccuracyPercent: accuracy,
      hintsUsed,
      recallScheduled: true,
    });
  }

  function checkRecognize() {
    if (!selectedMeaning || !currentItem) return;
    const correct = selectedMeaning === currentItem.meaning;
    setRecognizeChecked(true);
    recordFirstAttempt(`${currentItem.id}:recognize`, correct, false);
  }

  function checkRetrieve() {
    if (!currentItem) return;
    const expected = normalizeAnswer(currentItem.term);
    const actual = normalizeAnswer(retrieveInput);
    const passed = actual === expected || (expected.length > 3 && actual.includes(expected));
    recordFirstAttempt(`${currentItem.id}:retrieve`, passed, hintRevealed);
    if (passed) {
      setRetrieveFeedback({
        passed: true,
        message: hintRevealed
          ? `Correct with hint: "${currentItem.term}". Lurexa recorded this as hint-assisted recall so you review it sooner.`
          : `Strong unassisted recall: "${currentItem.term}"!`,
      });
    } else {
      setRetrieveFeedback({
        passed: false,
        message: "Not quite yet — try again or tap 'Show Clue' for a scaffolded hint.",
      });
    }
  }

  function checkUseSentence() {
    if (!currentItem) return;
    const trimmed = useSentence.trim();
    const includesTerm = normalizeAnswer(trimmed).includes(normalizeAnswer(currentItem.term).split(" ")[0] ?? "");
    const hasLength = trimmed.split(/\s+/).length >= 4;
    const passed = includesTerm && hasLength;
    recordFirstAttempt(`${currentItem.id}:use`, passed, false);
    if (passed) {
      setUseFeedback({
        passed: true,
        message: "Great authentic sentence! Using vocabulary in your own context builds lasting production memory.",
      });
    } else {
      setUseFeedback({
        passed: false,
        message: `Write at least 4 words and include "${currentItem.term}" naturally.`,
      });
    }
  }

  const goalLabel = learnerGoal ? learnerGoal.replace(/_/g, " ") : "everyday communication";

  if (finished) {
    const accuracy = firstAttemptTotal > 0 ? Math.round((firstAttemptPassed / firstAttemptTotal) * 100) : 100;
    return (
      <section className="rounded-3xl border border-[var(--lx-success)]/35 bg-[var(--lx-success-surface)] p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[var(--lx-surface)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-success)]">
            7-Stage Vocabulary Complete
          </span>
          <span className="text-xs font-semibold text-[var(--lx-ink)]">
            First-attempt recall: {accuracy}% {hintsUsed > 0 ? `• ${hintsUsed} hint${hintsUsed === 1 ? "" : "s"} used` : "• Unassisted"}
          </span>
        </div>
        <h3 className="mt-3 text-xl font-bold text-[var(--lx-ink)]">
          {safeItems.length} target {safeItems.length === 1 ? "word" : "words"} locked into spaced retrieval
        </h3>
        <p className="mt-2 text-sm text-[var(--lx-muted)]">
          Lurexa recorded your unassisted first-attempt accuracy separately from hint-assisted retries and queued adaptive recall checks.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Interactive 7-Stage Vocabulary Builder"
      className="rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-[var(--lx-border)] sm:p-8"
      data-course-id={courseId}
      data-lesson-id={lessonId}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[var(--lx-primary)]/30 bg-[var(--lx-canvas)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-primary)]">
            Interactive Vocabulary • Step {stageMeta.step}/7: {stageMeta.label}
          </span>
          <span className="text-xs font-semibold text-[var(--lx-muted)]">
            Word {itemIndex + 1} of {safeItems.length}
          </span>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {STAGE_ORDER.map((stepKey, idx) => (
            <span
              key={stepKey}
              className={`h-2 w-5 rounded-full transition-colors ${
                idx <= currentStageIndex ? "bg-[var(--lx-primary)]" : "bg-[var(--lx-border)]"
              }`}
            />
          ))}
        </div>
      </div>

      <p className="mt-3 text-xs font-medium text-[var(--lx-muted)]">{stageMeta.prompt}</p>

      {/* Stage 1: SEE */}
      {stage === "see" ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5">
            <p className="text-2xl font-black text-[var(--lx-ink)]">{currentItem.term}</p>
            <p className="mt-1 text-sm font-semibold text-[var(--lx-primary)]">{currentItem.meaning}</p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--lx-ink)]">
              &ldquo;{currentItem.contextSentence}&rdquo;
            </p>
            {isDominicanSpanish && currentItem.dominicanTransferTip ? (
              <p className="mt-3 rounded-xl border border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)] px-3 py-2 text-xs font-medium text-[var(--lx-ink)]">
                Dominican Spanish (es-DO) intelligibility note: {currentItem.dominicanTransferTip}
              </p>
            ) : null}
          </div>
          <Button type="button" onClick={advanceStage}>
            Next: Hear Pronunciation →
          </Button>
        </div>
      ) : null}

      {/* Stage 2: HEAR */}
      {stage === "hear" ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5">
            <p className="text-xl font-bold text-[var(--lx-ink)]">{currentItem.term}</p>
            <p className="mt-1 font-mono text-xs text-[var(--lx-muted)]">{currentItem.ipaCue}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={audioLoading}
                onClick={() => void playAudio(currentItem.term)}
              >
                {audioLoading ? "Loading audio…" : "Hear Word"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={audioLoading}
                onClick={() => void playAudio(currentItem.contextSentence)}
              >
                Hear in Context
              </Button>
            </div>
            {audioNotice ? <p role="status" aria-live="polite" className="mt-2 text-xs text-[var(--lx-muted)]">{audioNotice}</p> : null}
          </div>
          <Button type="button" onClick={advanceStage}>
            Next: Recognize in Context →
          </Button>
        </div>
      ) : null}

      {/* Stage 3: RECOGNIZE */}
      {stage === "recognize" ? (
        <div className="mt-4 space-y-4">
          <p className="text-base font-bold text-[var(--lx-ink)]">
            What does <span className="text-[var(--lx-primary)]">&ldquo;{currentItem.term}&rdquo;</span> mean here?
          </p>
          <div className="grid gap-2.5" role="group" aria-label={`Meaning of ${currentItem.term}`}>
            {recognizeOptions.map((option) => {
              const isSelected = selectedMeaning === option;
              return (
                <Button
                  key={option}
                  type="button"
                  variant={isSelected ? "primary" : "secondary"}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedMeaning(option);
                    setRecognizeChecked(false);
                  }}
                  className="justify-start text-left"
                >
                  {option}
                </Button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!selectedMeaning} onClick={checkRecognize}>
              Check Meaning
            </Button>
            {recognizeChecked && selectedMeaning === currentItem.meaning ? (
              <Button type="button" variant="secondary" onClick={advanceStage}>
                Next: Pronounce Clearly →
              </Button>
            ) : null}
          </div>
          {recognizeChecked ? (
            <p className="text-sm font-medium text-[var(--lx-ink)]" role="status">
              {selectedMeaning === currentItem.meaning
                ? "Accurate! You recognized the meaning in context."
                : "Try another choice — think back to the example sentence."}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Stage 4: PRONOUNCE */}
      {stage === "pronounce" ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5">
            <p className="text-xl font-bold text-[var(--lx-ink)]">{currentItem.term}</p>
            <p className="mt-1 font-mono text-xs text-[var(--lx-primary)]">Stress &amp; sound guide: {currentItem.ipaCue}</p>
            <p className="mt-2 text-xs text-[var(--lx-muted)]">
              {currentItem.dominicanTransferTip ??
                "Keep your natural voice while pronouncing final consonants and stressed vowels clearly so listeners follow effortlessly."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={audioLoading}
                onClick={() => void playAudio(currentItem.term)}
              >
                Replay Model
              </Button>
              <Button
                type="button"
                variant={pronounceChecked ? "primary" : "secondary"}
                onClick={() => setPronounceChecked(true)}
              >
                {pronounceChecked ? "✓ Spoken Aloud Clearly" : "I Said It Aloud Clearly"}
              </Button>
            </div>
          </div>
          <Button type="button" disabled={!pronounceChecked} onClick={advanceStage}>
            Next: Retrieve from Memory →
          </Button>
        </div>
      ) : null}

      {/* Stage 5: RETRIEVE */}
      {stage === "retrieve" ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)]">Meaning Clue</p>
            <p className="mt-1 text-base font-semibold text-[var(--lx-ink)]">{currentItem.meaning}</p>
            {hintRevealed ? (
              <p className="mt-2 text-xs font-semibold text-[var(--lx-primary)]">
                Hint: Starts with &ldquo;{currentItem.term.slice(0, 2)}…&rdquo; ({currentItem.term.length} characters)
              </p>
            ) : null}
          </div>
          <Input
            label="Type the English word from memory"
            value={retrieveInput}
            onChange={(event) => setRetrieveInput(event.target.value)}
            placeholder="Type the English word…"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!retrieveInput.trim()} onClick={checkRetrieve}>
              Verify Recall
            </Button>
            {!hintRevealed ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setHintRevealed(true);
                  setHintsUsed((prev) => prev + 1);
                }}
              >
                Show Clue
              </Button>
            ) : null}
            {retrieveFeedback?.passed ? (
              <Button type="button" variant="secondary" onClick={advanceStage}>
                Next: Use in Your Own Sentence →
              </Button>
            ) : null}
          </div>
          {retrieveFeedback ? (
            <p className="text-sm font-medium text-[var(--lx-ink)]" role="status">
              {retrieveFeedback.message}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Stage 6: USE */}
      {stage === "use" ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-[var(--lx-ink)]">
            Write one original sentence using <strong className="text-[var(--lx-primary)]">{currentItem.term}</strong> for your{" "}
            <strong>{goalLabel}</strong> context.
          </p>
          <Input
            label={`Your sentence using "${currentItem.term}"`}
            value={useSentence}
            onChange={(event) => setUseSentence(event.target.value)}
            placeholder={`Example: I use "${currentItem.term}" when…`}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!useSentence.trim()} onClick={checkUseSentence}>
              Check My Sentence
            </Button>
            {useFeedback?.passed ? (
              <Button type="button" variant="secondary" onClick={advanceStage}>
                Next: Schedule Recall Later →
              </Button>
            ) : null}
          </div>
          {useFeedback ? (
            <p className="text-sm font-medium text-[var(--lx-ink)]" role="status">
              {useFeedback.message}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Stage 7: RECALL LATER */}
      {stage === "recall_later" ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5">
            <p className="text-base font-bold text-[var(--lx-ink)]">
              Ready to schedule &ldquo;{currentItem.term}&rdquo; for adaptive spaced recall
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">
              Lurexa schedules shorter recall intervals (1–3 days) when hints were used and expands to 7–14+ days after unassisted mastery.
            </p>
          </div>
          <Button type="button" onClick={advanceStage}>
            {itemIndex + 1 < safeItems.length ? "Save & Practice Next Word →" : "Finish 7-Stage Vocabulary Warmup ✓"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
