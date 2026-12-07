"use client";

import React, { useState } from "react";
import Link from "next/link";
import { TeachShell } from "../../../components/TeachShell";
import { TeachPrivate } from "../../../components/TeachPrivate";
import { ClassroomSimulatorPanel } from "../../../components/ClassroomSimulatorPanel";
import { Card } from "@lurexa/ui/card";
import { Badge } from "@lurexa/ui/Badge";

export default function T1CapstoneDefensePage() {
  const [topic, setTopic] = useState("Ordering Food & Describing Daily Routines (A1)");
  const [warmup, setWarmup] = useState("Show Dominican colmado pictures; elicit 3 food items in 4 minutes.");
  const [presentation, setPresentation] = useState("Introduce target structure 'I would like...' with meaning and CCQs.");
  const [controlled, setControlled] = useState("Pair dialogue cards with fill-in prompts (12 minutes).");
  const [production, setProduction] = useState("Colmado roleplay: student A is customer, student B is clerk (15 minutes).");
  const [closure, setClosure] = useState("Delayed feedback on coda /s/ and pronunciation check.");
  const [sttRatio, setSttRatio] = useState(70);
  const [tttRatio, setTttRatio] = useState(30);
  const [l1Scaffolding, setL1Scaffolding] = useState(
    "Target final /s/ reduction ('two pesos' not 'two peso') and avoid epenthetic /e/ before /st/ clusters."
  );
  const [submittedEvidenceId, setSubmittedEvidenceId] = useState<string | null>(null);

  const lessonPlanSummary = [
    `Topic: ${topic}`,
    `Stage 1 (Warm-up): ${warmup}`,
    `Stage 2 (Presentation): ${presentation}`,
    `Stage 3 (Controlled Practice): ${controlled}`,
    `Stage 4 (Production / Create & Apply): ${production}`,
    `Stage 5 (Closure): ${closure}`,
    `Planned Pacing: STT ${sttRatio}% / TTT ${tttRatio}%`,
    `L1 Scaffolding: ${l1Scaffolding}`,
  ].join("\n");

  return (
    <TeachShell active="Learning">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1320px] px-5 py-10 sm:px-8 space-y-8">
          <div>
            <Link
              href="/courses/t1-the-first-coherent-lesson"
              className="text-xs font-bold text-[var(--lx-primary)] hover:underline"
            >
              ← Back to T1 Course Modules
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-4 mt-2">
              <div>
                <span className="rounded-full bg-[var(--lx-primary)]/10 border border-[var(--lx-border)] px-3 py-1 text-xs font-bold text-[var(--lx-primary)] uppercase tracking-wider">
                  T1 Stage-Exit Capstone · Governed Mentor Review
                </span>
                <h1 className="text-3xl sm:text-4xl font-black text-[var(--lx-ink)] mt-2">
                  T1 Capstone: The First Coherent Lesson
                </h1>
                <p className="text-sm text-[var(--lx-muted)] mt-1 max-w-3xl">
                  Draft your 5-stage CEFR lesson plan and run the live Bidirectional AI Classroom Simulator. Submitting attaches both your lesson blueprint and simulation rubric to your Core Evidence Portfolio for human mentor verification (canonical LTX credential issuance).
                </p>
              </div>
              {submittedEvidenceId ? (
                <Badge variant="success" className="px-4 py-2 text-xs font-bold">
                  ✓ Submitted for Human Mentor Review (Evidence ID: {submittedEvidenceId.slice(0, 8)}…)
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Left Column: 5-Stage Lesson Plan Blueprint */}
            <Card className="p-7 space-y-5 bg-[var(--lx-surface)] border border-[var(--lx-border)]">
              <h2 className="text-lg font-bold text-[var(--lx-ink)] border-b border-[var(--lx-border)] pb-3">
                1. Five-Stage Lesson Plan Blueprint
              </h2>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Lesson Topic &amp; Target CEFR
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs font-semibold text-[var(--lx-ink)]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Stage 1: Warm-up &amp; Schema Activation (5 min)
                  </label>
                  <input
                    type="text"
                    value={warmup}
                    onChange={(e) => setWarmup(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs text-[var(--lx-ink)]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Stage 2: Guided Presentation &amp; Clarification (10 min)
                  </label>
                  <input
                    type="text"
                    value={presentation}
                    onChange={(e) => setPresentation(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs text-[var(--lx-ink)]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Stage 3: Controlled Practice (12 min)
                  </label>
                  <input
                    type="text"
                    value={controlled}
                    onChange={(e) => setControlled(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs text-[var(--lx-ink)]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Stage 4: Free Production / Create &amp; Apply (15 min)
                  </label>
                  <input
                    type="text"
                    value={production}
                    onChange={(e) => setProduction(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs text-[var(--lx-ink)]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Stage 5: Formative Closure &amp; Error Feedback (5 min)
                  </label>
                  <input
                    type="text"
                    value={closure}
                    onChange={(e) => setClosure(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs text-[var(--lx-ink)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block font-bold text-[var(--lx-muted)] uppercase">
                      Student Talk Time Target (%)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={95}
                      value={sttRatio}
                      onChange={(e) => {
                        const val = Math.min(95, Math.max(10, Number(e.target.value) || 65));
                        setSttRatio(val);
                        setTttRatio(100 - val);
                      }}
                      className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs font-bold text-[var(--lx-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--lx-muted)] uppercase">
                      Teacher Talk Time (Max 35%)
                    </label>
                    <input
                      type="number"
                      value={tttRatio}
                      disabled
                      className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs font-bold text-[var(--lx-muted)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[var(--lx-muted)] uppercase">
                    Dominican Spanish L1 Phonological Scaffolding Strategy
                  </label>
                  <textarea
                    rows={2}
                    value={l1Scaffolding}
                    onChange={(e) => setL1Scaffolding(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2.5 text-xs text-[var(--lx-ink)]"
                  />
                </div>
              </div>
            </Card>

            {/* Right Column: Live Bidirectional AI Classroom Simulator */}
            <Card className="p-7 space-y-5 bg-[var(--lx-surface)] border border-[var(--lx-border)]">
              <h2 className="text-lg font-bold text-[var(--lx-ink)] border-b border-[var(--lx-border)] pb-3">
                2. Bidirectional AI Classroom Defense
              </h2>
              <ClassroomSimulatorPanel
                courseId="t1-the-first-coherent-lesson"
                moduleId="t1-capstone"
                scenarioId="t1-capstone-colmado"
                learnerPersona="Kelvin & Altagracia (A1 Dominican Adult Class)"
                learnerL1="es-DO"
                targetCefr="A1"
                openingLearnerUtterance="Kelvin: 'Teacher, my friend work in Santo Domingo every day. He like music.' Altagracia: 'And I estudy English with Kelvin because is very important!'"
                teacherGoal="Deliver encouraging, intelligibility-first recasts for final /s/ ('works', 'likes') and initial /st/ ('study'), keep TTT concise, and end with an active learner prompt."
                competencyIds={["lesson-planning", "task-design"]}
                lessonPlanSummary={lessonPlanSummary}
                evidenceTitle={`T1 Capstone Defense: ${topic}`}
                onEvidenceSubmitted={(id) => setSubmittedEvidenceId(id)}
              />
              {submittedEvidenceId ? (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs text-emerald-950 dark:text-emerald-100 space-y-1">
                  <p className="font-black">Evidence Recorded in Lurexa Core</p>
                  <p>
                    Your 5-stage blueprint and live simulation rubric are now queued in your{" "}
                    <Link href="/growth" className="underline font-bold">
                      Evidence Portfolio
                    </Link>{" "}
                    for mentor review. Once verified, Core automatically issues your canonical{" "}
                    <code>LTX-…</code> T1 credential.
                  </p>
                </div>
              ) : null}
            </Card>
          </div>
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}
