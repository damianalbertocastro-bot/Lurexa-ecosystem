"use client";

import { useEffect, useRef, useState } from "react";
import type { LearnerLearningActivity, LessonCefrLevel } from "@lurexa/types";
import { Button } from "@lurexa/ui/button";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

type ModernFeedback = {
  passed: boolean;
  message: string;
  kind?: "error" | "notice";
};

type ModernActivityProps = {
  blockId: string;
  activity: LearnerLearningActivity;
  cefrLevel?: LessonCefrLevel;
  selectedAnswers: string[];
  responseText: string;
  feedback?: ModernFeedback;
  submitting: boolean;
  onSelectAnswers: (answers: string[]) => void;
  onChangeResponse: (value: string) => void;
  onSubmitOptions: () => void;
  onSubmitOpenResponse: () => void;
};

export function ModernActivityBlock({
  activity,
  cefrLevel = "A1",
  selectedAnswers,
  responseText,
  feedback,
  submitting,
  onSelectAnswers,
  onChangeResponse,
  onSubmitOptions,
  onSubmitOpenResponse,
}: ModernActivityProps) {
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioPlayed, setAudioPlayed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Timed Fluency state
  const totalSeconds = activity.timeLimitSeconds ?? 45;
  const [sprintActive, setSprintActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [sprintFinished, setSprintFinished] = useState(false);
  const [dictating, setDictating] = useState(false);
  const speechRecRef = useRef<{ stop?: () => void } | null>(null);

  useEffect(() => () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    try {
      speechRecRef.current?.stop?.();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!sprintActive) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setSprintActive(false);
          setSprintFinished(true);
          setDictating(false);
          try {
            speechRecRef.current?.stop?.();
          } catch {
            // ignore
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sprintActive]);

  async function playPromptAudio(text: string, speakingRate?: number) {
    if (!text.trim() || audioLoading) return;
    setAudioLoading(true);
    setAudioError(null);
    try {
      const response = await authenticatedFetch("/api/learning/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          locale: activity.audioLocale ?? "en-US",
          cefrLevel,
          ...(speakingRate ? { speakingRate } : {}),
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Unable to play audio prompt.");
      }
      const blob = await response.blob();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      if (audioRef.current) {
        audioRef.current.src = url;
        await audioRef.current.play();
      } else {
        const audio = new Audio(url);
        audioRef.current = audio;
        await audio.play();
      }
      setAudioPlayed(true);
    } catch (caught) {
      setAudioError(caught instanceof Error ? caught.message : "Audio playback failed.");
    } finally {
      setAudioLoading(false);
    }
  }

  function toggleVoiceDictation() {
    if (dictating) {
      try {
        speechRecRef.current?.stop?.();
      } catch {
        // ignore
      }
      setDictating(false);
      return;
    }
    if (typeof window === "undefined") return;
    const w = window as unknown as {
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
    const SpeechClass = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechClass) return;
    try {
      const rec = new SpeechClass();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = activity.audioLocale ?? "en-US";
      rec.onresult = (event) => {
        const segments: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript?.trim();
          if (piece) segments.push(piece);
        }
        const combined = segments.join(" ").trim();
        if (combined) {
          onChangeResponse(responseText ? `${responseText.trim()} ${combined}`.trim() : combined);
        }
      };
      rec.start();
      speechRecRef.current = rec;
      setDictating(true);
      if (!sprintActive && !sprintFinished) {
        setSprintActive(true);
      }
    } catch {
      setDictating(false);
    }
  }

  // 1. Minimal-Pair Ear Training & Phonetic Contrast
  if (activity.type === "minimal_pair_discrimination") {
    const contrast = activity.minimalPairContrast;
    const audioText = activity.audioPromptText || contrast?.targetWord || activity.prompt;
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--lx-warning)]">
              👂 Minimal-Pair Ear Training · Intelligibility Focus
            </span>
            {contrast?.l1ProfileId ? (
              <span className="rounded-full bg-[var(--lx-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--lx-muted)] border border-[var(--lx-border)]">
                L1 Focus: {contrast.l1ProfileId}
              </span>
            ) : null}
          </div>
          <p className="text-sm font-semibold text-[var(--lx-ink)]">{activity.prompt}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() => void playPromptAudio(audioText)}
              disabled={audioLoading}
              className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white"
            >
              {audioLoading ? "Loading Audio…" : audioPlayed ? "🔁 Replay Sound" : "🔊 Listen to Target Sound"}
            </Button>
            <Button
              type="button"
              onClick={() => void playPromptAudio(audioText, 0.78)}
              disabled={audioLoading}
              className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)]"
            >
              🐢 Slow (0.78×)
            </Button>
          </div>
          {audioError ? <p className="text-xs font-semibold text-[var(--lx-destructive)]">{audioError}</p> : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(activity.options ?? []).map((option) => {
            const isSelected = selectedAnswers.includes(option);
            const isTarget = contrast && option.toLowerCase().includes(contrast.targetWord.toLowerCase());
            const ipa = isTarget ? contrast?.ipaTarget : contrast?.ipaContrast;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onSelectAnswers([option])}
                className={`rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 ring-2 ring-[var(--lx-primary)]/20"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/50"
                }`}
              >
                <p className="text-base font-bold text-[var(--lx-ink)]">{option}</p>
                {ipa ? <p className="mt-1 font-mono text-xs text-[var(--lx-muted)]">{ipa}</p> : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={submitting || selectedAnswers.length === 0}
            onClick={onSubmitOptions}
            className="rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40"
          >
            {submitting ? "Checking…" : "Check Listening Choice"}
          </Button>
          {feedback?.passed && contrast?.articulatoryTip ? (
            <span className="text-xs font-medium text-[var(--lx-muted)]">
              💡 Articulation cue: {contrast.articulatoryTip}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  // 2. Contextual Cloze / Dialogue Completion
  if (activity.type === "cloze_dialogue") {
    const lines = activity.dialogueLines ?? [];
    const totalBlanks = Math.max(
      1,
      lines.reduce((acc, line) => acc + (line.text.match(/___/g)?.length ?? 0), 0),
    );
    let renderedBlankIndex = 0;

    return (
      <div className="space-y-4">
        <p className="text-sm font-semibold text-[var(--lx-ink)]">{activity.prompt}</p>
        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3">
          {lines.map((line, lineIdx) => {
            const parts = line.text.split("___");
            return (
              <div key={`${line.speaker}-${lineIdx}`} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2 text-sm">
                <span className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)] min-w-[78px]">
                  {line.speaker}:
                </span>
                <p className="text-[var(--lx-ink)] leading-relaxed">
                  {parts.map((part, partIdx) => {
                    const hasBlankAfter = partIdx < parts.length - 1;
                    const slotIdx = hasBlankAfter ? renderedBlankIndex++ : -1;
                    const chosen = slotIdx >= 0 ? selectedAnswers[slotIdx] : undefined;
                    return (
                      <span key={partIdx}>
                        {part}
                        {hasBlankAfter ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (!chosen) return;
                              const next = [...selectedAnswers];
                              next.splice(slotIdx, 1);
                              onSelectAnswers(next);
                            }}
                            className={`mx-1 inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-bold transition ${
                              chosen
                                ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/15 text-[var(--lx-primary)]"
                                : "border-dashed border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)]"
                            }`}
                          >
                            {chosen || `Blank ${slotIdx + 1}`}
                          </button>
                        ) : null}
                      </span>
                    );
                  })}
                </p>
              </div>
            );
          })}
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-2">
            Tap expressions in order to complete the dialogue ({selectedAnswers.length}/{totalBlanks}):
          </p>
          <div className="flex flex-wrap gap-2">
            {(activity.options ?? []).map((option) => {
              const used = selectedAnswers.includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  disabled={used || selectedAnswers.length >= totalBlanks}
                  onClick={() => onSelectAnswers([...selectedAnswers, option])}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    used
                      ? "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] opacity-45"
                      : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            disabled={submitting || selectedAnswers.length === 0}
            onClick={onSubmitOptions}
            className="rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40"
          >
            {submitting ? "Checking…" : "Check Dialogue"}
          </Button>
          {selectedAnswers.length > 0 ? (
            <Button
              type="button"
              onClick={() => onSelectAnswers([])}
              className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs font-bold text-[var(--lx-muted)]"
            >
              Clear Blanks
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  // 3. Error Spotting ("Fix the Message")
  if (activity.type === "error_spotting") {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--lx-destructive)]/30 bg-[var(--lx-destructive-surface)] p-4 space-y-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-destructive)]">
            🛠️ Fix the Message · Real-World Error Repair
          </span>
          {activity.flawedText ? (
            <p className="rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] p-3 text-sm font-semibold text-[var(--lx-ink)]">
              &ldquo;{activity.flawedText}&rdquo;
            </p>
          ) : null}
          <p className="text-xs text-[var(--lx-muted)]">{activity.prompt}</p>
        </div>

        <div className="space-y-2">
          {(activity.options ?? []).map((option) => {
            const isSelected = selectedAnswers.includes(option);
            return (
              <button
                key={option}
                type="button"
                onClick={() => onSelectAnswers([option])}
                className={`w-full rounded-2xl border p-3.5 text-left text-sm font-medium transition ${
                  isSelected
                    ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 text-[var(--lx-ink)] font-semibold"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          disabled={submitting || selectedAnswers.length !== 1}
          onClick={onSubmitOptions}
          className="rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40"
        >
          {submitting ? "Checking…" : "Submit Repair"}
        </Button>
      </div>
    );
  }

  // 4. CEFR Companion Volume Mediation Relay (MED)
  if (activity.type === "mediation_relay") {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--lx-info)]/30 bg-[var(--lx-info-surface)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-info)]">
              🌐 CEFR Mediation Task (MED) · Bridge Meaning Across Contexts
            </span>
            {activity.targetAudience ? (
              <span className="rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--lx-ink)]">
                Audience: {activity.targetAudience}
              </span>
            ) : null}
          </div>
          {activity.sourceLanguageText ? (
            <div className="rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] p-3.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)] mb-1">
                Source Information to Relay:
              </p>
              <p className="text-sm font-medium text-[var(--lx-ink)] leading-relaxed">{activity.sourceLanguageText}</p>
            </div>
          ) : null}
          <p className="text-xs font-semibold text-[var(--lx-ink)]">{activity.prompt}</p>
        </div>

        <textarea
          value={responseText}
          onChange={(event) => onChangeResponse(event.target.value)}
          rows={4}
          placeholder="Relay the key message clearly in English for your audience (do not translate word-for-word—adapt for clarity and tone)…"
          className="w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-sm text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
        />

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--lx-muted)]">
            {responseText.trim().split(/\s+/).filter(Boolean).length} words
          </span>
          <Button
            type="button"
            disabled={submitting || responseText.trim().length < 8}
            onClick={onSubmitOpenResponse}
            className="rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40"
          >
            {submitting ? "Saving Evidence…" : "Submit Mediated Message"}
          </Button>
        </div>
      </div>
    );
  }

  // 5. CEFR Companion Volume Online Interaction (ONLINE)
  if (activity.type === "online_interaction") {
    const channelLabel =
      activity.channel === "email"
        ? "📧 Workplace Email Thread"
        : activity.channel === "voice_note"
          ? "🎙️ Voice-Note / Async Thread"
          : activity.channel === "video_call_chat"
            ? "💻 Live Video-Call Chat"
            : "💬 Direct Chat Thread";

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
              {channelLabel} · CEFR Online Interaction
            </span>
          </div>
          {activity.dialogueLines && activity.dialogueLines.length > 0 ? (
            <div className="space-y-2">
              {activity.dialogueLines.map((line, idx) => (
                <div
                  key={`${line.speaker}-${idx}`}
                  className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-sm"
                >
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">{line.speaker}</p>
                  <p className="mt-0.5 text-[var(--lx-ink)]">{line.text}</p>
                </div>
              ))}
            </div>
          ) : null}
          <p className="text-xs font-semibold text-[var(--lx-ink)]">{activity.prompt}</p>
        </div>

        <textarea
          value={responseText}
          onChange={(event) => onChangeResponse(event.target.value)}
          rows={3}
          placeholder="Write a clear, appropriately polite online reply…"
          className="w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-sm text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
        />

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--lx-muted)]">
            {responseText.trim().split(/\s+/).filter(Boolean).length} words
          </span>
          <Button
            type="button"
            disabled={submitting || responseText.trim().length < 8}
            onClick={onSubmitOpenResponse}
            className="rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40"
          >
            {submitting ? "Sending…" : "Send Online Reply"}
          </Button>
        </div>
      </div>
    );
  }

  // 6. Timed Fluency Sprint
  const words = responseText.trim().split(/\s+/).filter(Boolean).length;
  const elapsed = Math.max(1, totalSeconds - secondsLeft);
  const wpm = sprintActive || sprintFinished ? Math.round((words / elapsed) * 60) : 0;
  const targetWords = activity.minimumWordCount ?? 20;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--lx-accent)]/30 bg-[var(--lx-canvas)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-accent)]">
            ⚡ Timed Fluency Sprint · Don&apos;t Over-Edit, Keep Flowing!
          </span>
          <div className="flex items-center gap-2 text-xs font-black">
            <span className="rounded-lg bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2.5 py-1 text-[var(--lx-ink)]">
              ⏱️ {secondsLeft}s
            </span>
            <span className="rounded-lg bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2.5 py-1 text-[var(--lx-primary)]">
              {words}/{targetWords} words {wpm > 0 ? `· ${wpm} WPM` : ""}
            </span>
          </div>
        </div>
        <p className="text-sm font-semibold text-[var(--lx-ink)]">{activity.prompt}</p>
        <div className="flex flex-wrap items-center gap-2">
          {!sprintActive ? (
            <Button
              type="button"
              onClick={() => {
                setSecondsLeft(totalSeconds);
                setSprintFinished(false);
                setSprintActive(true);
              }}
              className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white"
            >
              {sprintFinished ? "↻ Restart Sprint Timer" : `▶ Start ${totalSeconds}s Sprint`}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                setSprintActive(false);
                setSprintFinished(true);
              }}
              className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-xs font-bold text-[var(--lx-ink)]"
            >
              ⏹ Finish Early
            </Button>
          )}
          <Button
            type="button"
            onClick={toggleVoiceDictation}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
              dictating
                ? "border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
                : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)]"
            }`}
          >
            {dictating ? "⏹ Stop Voice Dictation" : "🎙️ Speak Sprint"}
          </Button>
        </div>
      </div>

      <textarea
        value={responseText}
        onChange={(event) => {
          if (!sprintActive && !sprintFinished) setSprintActive(true);
          onChangeResponse(event.target.value);
        }}
        rows={4}
        placeholder={`Speak or type continuously for ${totalSeconds} seconds (goal: ${targetWords}+ words)…`}
        className="w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-sm text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
      />

      <Button
        type="button"
        disabled={submitting || words < Math.min(8, targetWords)}
        onClick={onSubmitOpenResponse}
        className="rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40"
      >
        {submitting ? "Saving Fluency Evidence…" : "Save Fluency Sprint"}
      </Button>
    </div>
  );
}
