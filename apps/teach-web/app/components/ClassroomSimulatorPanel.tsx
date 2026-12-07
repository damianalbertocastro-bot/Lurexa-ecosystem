"use client";

import React, { useRef, useState } from "react";
import type {
  ClassroomSimulationRubric,
  ClassroomSimulationTurn,
  TeachCefrLevel,
} from "@lurexa/types";
import { Button } from "@lurexa/ui/button";
import { teachAuthenticatedFetch } from "../../lib/authenticated-fetch";

export interface ClassroomSimulatorPanelProps {
  courseId?: string;
  moduleId?: string;
  scenarioId: string;
  learnerPersona: string;
  learnerL1: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  targetCefr: TeachCefrLevel;
  openingLearnerUtterance: string;
  teacherGoal: string;
  competencyIds?: string[];
  lessonPlanSummary?: string;
  evidenceTitle?: string;
  onEvidenceSubmitted?: (evidenceId: string) => void;
}

export function ClassroomSimulatorPanel({
  courseId,
  moduleId,
  scenarioId,
  learnerPersona,
  learnerL1,
  targetCefr,
  openingLearnerUtterance,
  teacherGoal,
  competencyIds,
  lessonPlanSummary,
  evidenceTitle,
  onEvidenceSubmitted,
}: ClassroomSimulatorPanelProps) {
  const [turns, setTurns] = useState<ClassroomSimulationTurn[]>([
    {
      sender: "student",
      speakerName: learnerPersona.split("(")[0]?.trim() || "Simulated Learner",
      text: openingLearnerUtterance,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [teacherInput, setTeacherInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [rubric, setRubric] = useState<ClassroomSimulationRubric | null>(null);
  const [submittedEvidenceId, setSubmittedEvidenceId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playTurnAudio = (audioBase64?: string, contentType = "audio/mpeg") => {
    if (!audioBase64 || typeof window === "undefined") return;
    try {
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(`data:${contentType};base64,${audioBase64}`);
      audioRef.current = audio;
      void audio.play();
    } catch {
      // Autoplay guard
    }
  };

  async function sendTeacherMove(submitAsEvidence = false) {
    const text = teacherInput.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");

    const teacherTurn: ClassroomSimulationTurn = {
      sender: "teacher",
      speakerName: "You (Educator)",
      text,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...turns, teacherTurn];
    setTurns(nextHistory);
    setTeacherInput("");

    try {
      const response = await teachAuthenticatedFetch("/api/teach/classroom-sim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          moduleId,
          scenarioId,
          learnerPersona,
          learnerL1,
          targetCefr,
          teacherGoal,
          lessonPlanSummary,
          competencyIds,
          evidenceTitle,
          submitAsEvidence,
          history: turns.map((t) => ({
            sender: t.sender,
            speakerName: t.speakerName,
            text: t.text,
          })),
          teacherMessage: text,
        }),
      });

      const payload = (await response.json()) as {
        studentTurn?: ClassroomSimulationTurn;
        rubric?: ClassroomSimulationRubric;
        submittedEvidence?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.studentTurn || !payload.rubric) {
        throw new Error(payload.error ?? "Unable to process classroom simulation turn.");
      }

      setTurns([...nextHistory, payload.studentTurn]);
      setRubric(payload.rubric);
      if (payload.studentTurn.audioBase64) {
        playTurnAudio(payload.studentTurn.audioBase64, payload.studentTurn.audioContentType);
      }
      if (payload.submittedEvidence?.id) {
        setSubmittedEvidenceId(payload.submittedEvidence.id);
        onEvidenceSubmitted?.(payload.submittedEvidence.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
            BIDIRECTIONAL AI CLASSROOM SIMULATOR · CEFR {targetCefr} · {learnerL1}
          </p>
          <p className="mt-1 text-xs font-bold text-[var(--lx-ink)]">
            Simulated Class: {learnerPersona}
          </p>
          <p className="text-xs text-[var(--lx-muted)]">Goal: {teacherGoal}</p>
        </div>
        {submittedEvidenceId ? (
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
            ✓ Submitted to Evidence Portfolio for Mentor Review
          </span>
        ) : null}
      </div>

      {/* Classroom Exchange */}
      <div className="space-y-2.5 max-h-72 overflow-y-auto rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4">
        {turns.map((turn, idx) => (
          <div
            key={`${turn.timestamp}-${idx}`}
            className={`flex ${turn.sender === "teacher" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-5 ${
                turn.sender === "teacher"
                  ? "bg-[var(--lx-primary)] text-white"
                  : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider opacity-80">
                  {turn.speakerName}
                </span>
                {turn.audioBase64 ? (
                  <button
                    type="button"
                    onClick={() => playTurnAudio(turn.audioBase64, turn.audioContentType)}
                    className="rounded bg-[var(--lx-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--lx-primary)]"
                  >
                    🔊 Play
                  </button>
                ) : null}
              </div>
              <p className="whitespace-pre-wrap">{turn.text}</p>
            </div>
          </div>
        ))}
        {busy ? (
          <p className="text-xs italic text-[var(--lx-muted)]">
            Simulated learner is responding &amp; Mind is scoring TTT/STT, ICQ/CCQ, and recast quality…
          </p>
        ) : null}
      </div>

      {/* Educator Input */}
      <div className="space-y-2">
        <textarea
          rows={3}
          value={teacherInput}
          disabled={busy}
          onChange={(e) => setTeacherInput(e.target.value)}
          placeholder="Deliver your classroom response, concise ICQ/CCQ, or intelligibility-first recast…"
          className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-xs text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={busy || teacherInput.trim().length < 10}
            onClick={() => void sendTeacherMove(false)}
            className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white disabled:opacity-40"
          >
            {busy ? "Simulating…" : "Deliver Teacher Move →"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy || teacherInput.trim().length < 10}
            onClick={() => void sendTeacherMove(true)}
            className="rounded-xl border border-[var(--lx-primary)] px-4 py-2 text-xs font-black text-[var(--lx-primary)] disabled:opacity-40"
          >
            Deliver &amp; Submit as Portfolio Evidence
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-[var(--lx-destructive-surface)] p-3 text-xs font-bold text-[var(--lx-destructive)]">
          {error}
        </p>
      ) : null}

      {/* Live Pedagogical Rubric */}
      {rubric ? (
        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[var(--lx-ink)]">
              Pedagogical Simulation Rubric · Overall {rubric.overallScore}%
            </span>
            <span className="font-mono text-[10px] text-[var(--lx-muted)]">
              {rubric.evaluationSource} · Formative Coaching (Human review required for credentials)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-xl bg-[var(--lx-canvas)] p-2.5 text-center border border-[var(--lx-border)]">
              <p className="text-[10px] font-bold text-[var(--lx-muted)]">TTT / STT</p>
              <p className="font-black text-[var(--lx-ink)]">
                {rubric.tttRatioPercent}% / {rubric.sttRatioPercent}%
              </p>
            </div>
            <div className="rounded-xl bg-[var(--lx-canvas)] p-2.5 text-center border border-[var(--lx-border)]">
              <p className="text-[10px] font-bold text-[var(--lx-muted)]">ICQ / CCQ</p>
              <p className="font-black text-[var(--lx-primary)]">{rubric.icqCcqScore}%</p>
            </div>
            <div className="rounded-xl bg-[var(--lx-canvas)] p-2.5 text-center border border-[var(--lx-border)]">
              <p className="text-[10px] font-bold text-[var(--lx-muted)]">Recast</p>
              <p className="font-black text-[var(--lx-primary)]">{rubric.recastQualityScore}%</p>
            </div>
            <div className="rounded-xl bg-[var(--lx-canvas)] p-2.5 text-center border border-[var(--lx-border)]">
              <p className="text-[10px] font-bold text-[var(--lx-muted)]">L1 Focus</p>
              <p className="font-black text-[var(--lx-primary)]">{rubric.l1AwarenessScore}%</p>
            </div>
            <div className="rounded-xl bg-[var(--lx-canvas)] p-2.5 text-center border border-[var(--lx-border)]">
              <p className="text-[10px] font-bold text-[var(--lx-muted)]">Intelligibility</p>
              <p className="font-black text-emerald-600">{rubric.intelligibilityFirstScore}%</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="font-black text-emerald-700 dark:text-emerald-300">Strengths</p>
              <ul className="mt-1 space-y-1 text-[var(--lx-muted)]">
                {rubric.strengths.map((s) => (
                  <li key={s}>✓ {s}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-black text-amber-700 dark:text-amber-300">Next Instructional Moves</p>
              <ul className="mt-1 space-y-1 text-[var(--lx-muted)]">
                {rubric.nextMoves.map((m) => (
                  <li key={m}>→ {m}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
