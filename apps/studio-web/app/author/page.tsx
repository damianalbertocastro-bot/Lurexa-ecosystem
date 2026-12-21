"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AuthService, StudioAuthoringService, type AuthenticatedUser } from "@lurexa/backend";
import type {
  CefrLevel,
  EnglishSkill,
  LearningActivityType,
  StudioCefrCompanionMode,
  StudioKnowledgeObjectV2,
  StudioL1ProfileCode,
} from "@lurexa/types";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { StudioShell } from "../components/StudioShell";
import { studioAuthenticatedFetch } from "../../lib/authenticated-fetch";

const ALL_SKILLS: EnglishSkill[] = [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "phonetics",
];

const CEFR_LEVELS: CefrLevel[] = ["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"];
const ALL_L1_PROFILES: StudioL1ProfileCode[] = ["es-DO", "es-PR", "es-MX", "es-CO"];
const ALL_CEFR_MODES: Array<{ code: StudioCefrCompanionMode; label: string }> = [
  { code: "MED", label: "Mediation (MED)" },
  { code: "ONLINE", label: "Online Interaction (ONLINE)" },
  { code: "PLURI", label: "Plurilingual (PLURI)" },
];

const ALL_ACTIVITY_TYPES: Array<{ value: LearningActivityType; label: string }> = [
  { value: "single_choice", label: "Single Choice" },
  { value: "multiple_selection", label: "Multiple Selection" },
  { value: "sentence_builder", label: "Sentence Builder" },
  { value: "short_response", label: "Short Response / Create & Apply" },
  { value: "minimal_pair_discrimination", label: "Minimal-Pair Discrimination (Phonetics)" },
  { value: "cloze_dialogue", label: "Cloze Dialogue Completion" },
  { value: "error_spotting", label: "Error Spotting & Repair" },
  { value: "mediation_relay", label: "CEFR Mediation Relay (MED)" },
  { value: "online_interaction", label: "Online Interaction Simulation (ONLINE)" },
  { value: "timed_fluency", label: "Timed Fluency Sprint" },
];

export default function StudioAuthorWorkbenchPage() {
  const [name, setName] = useState("");
  const [cefrLevel, setCefrLevel] = useState<CefrLevel>("A1");
  const [domain, setDomain] = useState<StudioKnowledgeObjectV2["domain"]>("phonology");
  const [culturalContext, setCulturalContext] = useState<StudioKnowledgeObjectV2["culturalContext"]>("dominican");
  const [selectedSkills, setSelectedSkills] = useState<EnglishSkill[]>(["speaking", "phonetics"]);
  const [selectedL1s, setSelectedL1s] = useState<StudioL1ProfileCode[]>(["es-DO"]);
  const [selectedModes, setSelectedModes] = useState<StudioCefrCompanionMode[]>(["PLURI"]);
  const [competencyIdsText, setCompetencyIdsText] = useState("EN.A1.PHON.S_CLUSTERS");
  const [canDoStatement, setCanDoStatement] = useState("Can pronounce common English words starting with /s/ + consonant clearly in everyday speech.");
  const [pacingMode, setPacingMode] = useState<StudioKnowledgeObjectV2["pacingMode"]>("core");
  const [coreEstimatedMinutes, setCoreEstimatedMinutes] = useState(5);

  // AGENTS.md mandatory pedagogical/AI declarations
  const [objective, setObjective] = useState("Improve intelligibility on initial /s/ + consonant clusters without prosthetic /e/.");
  const [expectedLearnerAction, setExpectedLearnerAction] = useState("Select or produce the target word clearly in a short communicative sentence.");
  const [feedbackBehavior, setFeedbackBehavior] = useState("Confirm meaning first and offer a tactile airflow cue without accent erasure.");
  const [evidencePurpose, setEvidencePurpose] = useState<StudioKnowledgeObjectV2["evidencePurpose"]>("practice");

  // Playable 10-type LearningActivity fields
  const [activityType, setActivityType] = useState<LearningActivityType>("minimal_pair_discrimination");
  const [instructions, setInstructions] = useState("Choose the clearest English phrase and read it aloud.");
  const [promptText, setPromptText] = useState("I speak Spanish and study English every day in Santo Domingo.");
  const [optionsText, setOptionsText] = useState("I speak Spanish and study English.\nI espeak Spanish and estudy English.");
  const [correctAnswersText, setCorrectAnswersText] = useState("I speak Spanish and study English.");
  const [explanation, setExplanation] = useState("Start directly with a soft continuous /s/ into 'speak' and 'study'.");
  const [l1TransferNotes, setL1TransferNotes] = useState("es-DO/es-PR/es-MX: Watch for prosthetic /e/ before /sC/ onsets.");

  // Mind AI Copilot state
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [copilotTopic, setCopilotTopic] = useState("");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
  }, []);

  const lintReport = useMemo(() => {
    return StudioAuthoringService.lintCefrLinguistics(promptText, cefrLevel);
  }, [promptText, cefrLevel]);

  const toggleSkill = (skill: EnglishSkill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const toggleL1 = (code: StudioL1ProfileCode) => {
    setSelectedL1s((prev) =>
      prev.includes(code)
        ? prev.length > 1 ? prev.filter((c) => c !== code) : prev
        : [...prev, code]
    );
  };

  const toggleMode = (mode: StudioCefrCompanionMode) => {
    setSelectedModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const handleGenerateWithMind = async () => {
    if (copilotTopic.trim().length < 3) {
      setStatusMessage({ type: "error", text: "Enter a topic (at least 3 characters) for the Mind AI Copilot." });
      return;
    }
    setGenerating(true);
    setStatusMessage(null);
    try {
      const response = await studioAuthenticatedFetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: copilotTopic.trim(),
          cefrLevel,
          activityType,
          l1ProfileIds: selectedL1s,
          culturalContext,
          cefrModes: selectedModes,
        }),
      });
      const payload = (await response.json()) as {
        draft?: Partial<StudioKnowledgeObjectV2>;
        source?: string;
        error?: string;
      };
      if (!response.ok || !payload.draft) {
        throw new Error(payload.error ?? "Mind AI Copilot generation failed.");
      }
      const d = payload.draft;
      if (d.name) setName(d.name);
      if (d.canDoStatement) setCanDoStatement(d.canDoStatement);
      if (d.pedagogicalObjective) setObjective(d.pedagogicalObjective);
      if (d.expectedLearnerAction) setExpectedLearnerAction(d.expectedLearnerAction);
      if (d.feedbackBehavior) setFeedbackBehavior(d.feedbackBehavior);
      if (d.competencyIds?.length) setCompetencyIdsText(d.competencyIds.join(", "));
      if (d.promptPreview) setPromptText(d.promptPreview);
      if (d.l1TransferNotes) setL1TransferNotes(d.l1TransferNotes);
      if (d.activity) {
        setInstructions(d.activity.instructions);
        if (d.activity.options?.length) setOptionsText(d.activity.options.join("\n"));
        if (d.activity.correctAnswers?.length) setCorrectAnswersText(d.activity.correctAnswers.join("\n"));
        if (d.activity.explanation) setExplanation(d.activity.explanation);
      }
      setStatusMessage({
        type: "success",
        text: `Draft populated via ${payload.source === "mind_ai" ? "Lurexa Mind AI" : "Studio Template Fallback"} with all 5 AGENTS.md pedagogical declarations.`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to generate draft.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraft = async (e: React.FormEvent, submitForReview = false) => {
    e.preventDefault();
    if (!name.trim() || !promptText.trim()) {
      setStatusMessage({ type: "error", text: "Please provide an Asset Name and Prompt Text." });
      return;
    }

    setSaving(true);
    setStatusMessage(null);

    const competencyIds = competencyIdsText
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
    const options = optionsText
      .split("\n")
      .map((o) => o.trim())
      .filter(Boolean);
    const correctAnswers = correctAnswersText
      .split("\n")
      .map((a) => a.trim())
      .filter(Boolean);

    try {
      const response = await studioAuthenticatedFetch("/api/knowledge-objects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          cefrLevel,
          domain,
          skills: selectedSkills,
          competencyIds: competencyIds.length > 0 ? competencyIds : [`EN.${cefrLevel}.GENERAL`],
          canDoStatement: canDoStatement.trim(),
          pacingMode,
          coreEstimatedMinutes,
          culturalContext,
          l1ProfileIds: selectedL1s,
          cefrModes: selectedModes,
          pedagogicalObjective: objective.trim(),
          expectedLearnerAction: expectedLearnerAction.trim(),
          feedbackBehavior: feedbackBehavior.trim(),
          evidencePurpose,
          promptPreview: promptText.trim(),
          l1TransferNotes: l1TransferNotes.trim(),
          status: submitForReview ? "in_review" : "draft",
          activity: {
            schemaVersion: "1",
            type: activityType,
            stage: "GUIDED_PRACTICE",
            title: name.trim(),
            instructions: instructions.trim() || "Complete the activity.",
            prompt: promptText.trim(),
            ...(activityType !== "short_response" ? { options, correctAnswers } : {}),
            explanation: explanation.trim(),
            competencyIds: competencyIds.length > 0 ? competencyIds : [`EN.${cefrLevel}.GENERAL`],
            estimatedMinutes: coreEstimatedMinutes,
            required: true,
          },
        }),
      });

      const payload = (await response.json()) as {
        object?: StudioKnowledgeObjectV2;
        error?: string;
      };
      if (!response.ok || !payload.object) {
        throw new Error(payload.error ?? "Failed to save Knowledge Object to Core Firestore.");
      }

      setStatusMessage({
        type: "success",
        text: `Saved "${payload.object.name}" (v${payload.object.version}, status: ${payload.object.status}) to governed Core Firestore (ID: ${payload.object.id}).`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save Knowledge Object.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <StudioShell active="Author Workbench">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8">
          <AppLoadingState product="studio" />
        </div>
      </StudioShell>
    );
  }

  if (!currentUser) {
    return (
      <StudioShell active="Author Workbench">
        <div className="mx-auto max-w-xl px-5 py-16 text-center space-y-4">
          <Card className="p-8 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
            <h1 className="text-2xl font-black text-[var(--lx-ink)]">Sign in to Lurexa Studio</h1>
            <p className="text-sm text-[var(--lx-muted)]">
              Authoring governed Knowledge Objects requires an authenticated Lurexa author, reviewer, or admin account.
            </p>
            <Link
              href="/login?continue=/author"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 py-3 text-sm font-black text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              Sign In to Studio →
            </Link>
          </Card>
        </div>
      </StudioShell>
    );
  }

  return (
    <StudioShell active="Author Workbench">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link href="/" className="text-xs font-bold text-[var(--lx-primary)] hover:underline">
                ← Studio Dashboard
              </Link>
              <span className="text-[var(--lx-muted)]">/</span>
              <span className="text-xs text-[var(--lx-muted)]">Author Workbench V2</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
              Author Governed Knowledge Object (V2)
            </h1>
            <p className="text-xs sm:text-sm text-[var(--lx-muted)]">
              Compose playable 10-activity CEFR objects stored in Lurexa Core Firestore, linted in real time across A1–C2, and directly importable into Learn &amp; Coach.
            </p>
          </div>
          <Link
            href="/catalog"
            className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-xs font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
          >
            Open Governed Catalog →
          </Link>
        </section>

        {/* Mind AI Authoring Copilot Bar */}
        <Card className="p-5 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                LUREXA MIND AI AUTHORING COPILOT
              </p>
              <p className="text-xs text-[var(--lx-muted)]">
                Draft a CEFR-calibrated, L1-aware activity with all 5 mandatory AGENTS.md pedagogical declarations, then refine and lint before saving.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <label htmlFor="copilot-topic" className="sr-only">
              Topic for Mind AI Copilot
            </label>
            <Input
              id="copilot-topic"
              value={copilotTopic}
              onChange={(e) => setCopilotTopic(e.target.value)}
              placeholder="e.g., Negotiating delivery delays at a BPO call center (B2)"
              className="flex-1 min-w-[260px] text-xs"
            />
            <Button
              type="button"
              variant="unstyled"
              disabled={generating}
              onClick={() => void handleGenerateWithMind()}
              className="rounded-xl bg-[var(--lx-primary)] px-5 text-xs font-black text-white hover:opacity-95"
            >
              {generating ? "Generating with Mind…" : "✨ Draft with Mind Copilot"}
            </Button>
          </div>
        </Card>

        {statusMessage && (
          <div
            role="status"
            className={`rounded-2xl border p-4 text-xs font-bold ${
              statusMessage.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100"
                : "border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
            }`}
          >
            {statusMessage.type === "success" ? "✓ " : "✕ "}
            {statusMessage.text}
          </div>
        )}

        <form onSubmit={(e) => void handleSaveDraft(e, false)} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            {/* Core Metadata */}
            <Card className="p-6 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
              <h2 className="text-base font-black text-[var(--lx-ink)]">1. CEFR, Multi-L1 &amp; Companion Volume Metadata</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asset-name" className="text-xs font-bold text-[var(--lx-ink)]">Asset Name *</label>
                  <Input
                    id="asset-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Dominican /s/-Cluster Intelligibility Drill"
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="competency-ids" className="text-xs font-bold text-[var(--lx-ink)]">Stable Competency IDs (comma separated) *</label>
                  <Input
                    id="competency-ids"
                    value={competencyIdsText}
                    onChange={(e) => setCompetencyIdsText(e.target.value)}
                    placeholder="EN.A1.PHON.S_CLUSTERS"
                    className="mt-1 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <label className="text-xs font-bold text-[var(--lx-ink)]">
                  CEFR Level
                  <select
                    value={cefrLevel}
                    onChange={(e) => setCefrLevel(e.target.value as CefrLevel)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                  >
                    {CEFR_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-bold text-[var(--lx-ink)]">
                  Domain
                  <select
                    value={domain}
                    onChange={(e) => setDomain(e.target.value as StudioKnowledgeObjectV2["domain"])}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                  >
                    <option value="phonology">Phonology</option>
                    <option value="grammar">Grammar</option>
                    <option value="lexicon">Lexicon</option>
                    <option value="pragmatics">Pragmatics</option>
                    <option value="discourse">Discourse</option>
                  </select>
                </label>

                <label className="text-xs font-bold text-[var(--lx-ink)]">
                  Cultural Context
                  <select
                    value={culturalContext}
                    onChange={(e) => setCulturalContext(e.target.value as StudioKnowledgeObjectV2["culturalContext"])}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                  >
                    <option value="dominican">Dominican</option>
                    <option value="caribbean">Caribbean</option>
                    <option value="latin_american">Latin American</option>
                    <option value="global">Global</option>
                  </select>
                </label>

                <fieldset className="min-w-0">
                  <legend className="text-xs font-bold text-[var(--lx-ink)]">Pacing / Core Min</legend>
                  <div className="mt-1 flex gap-1">
                    <select
                      aria-label="Pacing mode"
                      value={pacingMode}
                      onChange={(e) => setPacingMode(e.target.value as StudioKnowledgeObjectV2["pacingMode"])}
                      className="w-2/3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                    >
                      <option value="core">Core</option>
                      <option value="extended">Extended</option>
                      <option value="both">Both</option>
                    </select>
                    <input
                      aria-label="Core estimated minutes"
                      type="number"
                      min={1}
                      max={60}
                      value={coreEstimatedMinutes}
                      onChange={(e) => setCoreEstimatedMinutes(Number(e.target.value) || 5)}
                      className="w-1/3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                    />
                  </div>
                </fieldset>
              </div>

              <div>
                <p className="text-xs font-bold text-[var(--lx-ink)] mb-1.5">7 English Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_SKILLS.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      aria-pressed={selectedSkills.includes(skill)}
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize transition ${
                        selectedSkills.includes(skill)
                          ? "bg-[var(--lx-primary)] text-white"
                          : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)]"
                      }`}
                    >
                      {skill}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-bold text-[var(--lx-ink)] mb-1.5">Target Spanish L1 Profiles</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_L1_PROFILES.map((l1) => (
                      <button
                        key={l1}
                        type="button"
                        onClick={() => toggleL1(l1)}
                        aria-pressed={selectedL1s.includes(l1)}
                        className={`rounded-xl px-2.5 py-1 text-xs font-mono font-bold ${
                          selectedL1s.includes(l1)
                            ? "bg-[var(--lx-primary)] text-white"
                            : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                        }`}
                      >
                        {l1}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--lx-ink)] mb-1.5">CEFR Companion Modes</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_CEFR_MODES.map((m) => (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => toggleMode(m.code)}
                        aria-pressed={selectedModes.includes(m.code)}
                        className={`rounded-xl px-2.5 py-1 text-xs font-bold ${
                          selectedModes.includes(m.code)
                            ? "bg-[var(--lx-primary)] text-white"
                            : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="can-do-statement" className="text-xs font-bold text-[var(--lx-ink)]">CEFR Can-Do Statement *</label>
                <Input
                  id="can-do-statement"
                  value={canDoStatement}
                  onChange={(e) => setCanDoStatement(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
            </Card>

            {/* Playable 10-Type Activity Builder */}
            <Card className="p-6 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
              <h2 className="text-base font-black text-[var(--lx-ink)]">2. Playable Activity Payload (All 10 Learn Types)</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold text-[var(--lx-ink)]">
                  Activity Type
                  <select
                    value={activityType}
                    onChange={(e) => setActivityType(e.target.value as LearningActivityType)}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                  >
                    {ALL_ACTIVITY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-bold text-[var(--lx-ink)]">
                  Evidence Purpose
                  <select
                    value={evidencePurpose}
                    onChange={(e) => setEvidencePurpose(e.target.value as StudioKnowledgeObjectV2["evidencePurpose"])}
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-2 text-xs text-[var(--lx-ink)]"
                  >
                    <option value="diagnostic">Diagnostic</option>
                    <option value="practice">Practice</option>
                    <option value="mastery_check">Mastery Check</option>
                    <option value="remediation">Remediation</option>
                  </select>
                </label>
              </div>

              <Input
                label="Learner Instructions"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="text-xs"
              />

              <div>
                <label htmlFor="prompt-text" className="text-xs font-bold text-[var(--lx-ink)]">Prompt / Input Text (Live CEFR Linted) *</label>
                <textarea
                  id="prompt-text"
                  rows={3}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]"
                />
              </div>

              {activityType !== "short_response" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="options-text" className="text-xs font-bold text-[var(--lx-ink)]">Options / Items (one per line)</label>
                    <textarea
                      id="options-text"
                      rows={3}
                      value={optionsText}
                      onChange={(e) => setOptionsText(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="correct-answers-text" className="text-xs font-bold text-[var(--lx-ink)]">Expected Correct Answer(s) (one per line)</label>
                    <textarea
                      id="correct-answers-text"
                      rows={3}
                      value={correctAnswersText}
                      onChange={(e) => setCorrectAnswersText(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]"
                    />
                  </div>
                </div>
              ) : null}

              <Input
                label="Pedagogical Objective (AGENTS.md Declaration) *"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="text-xs"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Expected Learner Action *"
                  value={expectedLearnerAction}
                  onChange={(e) => setExpectedLearnerAction(e.target.value)}
                  className="text-xs"
                />
                <Input
                  label="Feedback Behavior *"
                  value={feedbackBehavior}
                  onChange={(e) => setFeedbackBehavior(e.target.value)}
                  className="text-xs"
                />
              </div>
              <Input
                label="Formative Explanation & L1 Transfer Notes"
                value={l1TransferNotes}
                onChange={(e) => setL1TransferNotes(e.target.value)}
                className="text-xs"
              />

              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  type="submit"
                  variant="unstyled"
                  disabled={saving}
                  className="rounded-xl bg-[var(--lx-primary)] px-6 text-xs font-black text-white hover:opacity-95"
                >
                  {saving ? "Saving to Core…" : "Save Governed Draft to Core"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={(e) => void handleSaveDraft(e, true)}
                  className="rounded-xl text-xs font-black"
                >
                  Save &amp; Submit for Peer Review →
                </Button>
              </div>
            </Card>
          </div>

          {/* Right Column: Live CEFR Linter + Learner Preview */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-6 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-3">
                <h2 className="text-sm font-black text-[var(--lx-ink)]">Real-Time CEFR A1–C2 Linter</h2>
                <Badge variant={lintReport.isApproved ? "success" : "warning"}>
                  {lintReport.isApproved ? "Aligned ✓" : "Revision Needed ⚠"}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3">
                  <p className="text-[10px] font-bold text-[var(--lx-muted)]">TARGET</p>
                  <p className="text-lg font-black text-[var(--lx-primary)]">{lintReport.targetCefr}</p>
                </div>
                <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3">
                  <p className="text-[10px] font-bold text-[var(--lx-muted)]">MEASURED</p>
                  <p className="text-lg font-black text-[var(--lx-ink)]">{lintReport.calculatedCefrScore}</p>
                </div>
                <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3">
                  <p className="text-[10px] font-bold text-[var(--lx-muted)]">WORDS / SENT</p>
                  <p className="text-lg font-black text-[var(--lx-ink)]">{lintReport.averageWordsPerSentence ?? 0}</p>
                </div>
              </div>

              {lintReport.accentErasureFlags && lintReport.accentErasureFlags.length > 0 ? (
                <div className="rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-3 text-xs font-bold text-[var(--lx-destructive)]">
                  ✕ {lintReport.accentErasureFlags[0]}
                </div>
              ) : null}

              {lintReport.outOfLevelWords.length > 0 ? (
                <div className="rounded-xl border border-amber-300 bg-[var(--lx-warning-surface)] p-3 space-y-1.5 text-xs">
                  <p className="font-bold text-[var(--lx-warning)]">Out-of-Level Lexis:</p>
                  <div className="flex flex-wrap gap-1">
                    {lintReport.outOfLevelWords.map((w) => (
                      <span key={w} className="rounded bg-white/80 dark:bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold">
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5 text-xs">
                <p className="font-bold text-[var(--lx-ink)]">Multi-L1 Transfer Notes</p>
                {(lintReport.detectedL1Risks ?? []).map((risk) => (
                  <p key={risk} className="text-[11px] text-[var(--lx-muted)]">• {risk}</p>
                ))}
              </div>

              <div className="space-y-1.5 text-xs border-t border-[var(--lx-border)] pt-3">
                <p className="font-bold text-[var(--lx-ink)]">Recommendations</p>
                {lintReport.recommendations.map((rec) => (
                  <p key={rec} className="text-[11px] text-[var(--lx-muted)]">→ {rec}</p>
                ))}
              </div>
            </Card>

            {/* Live Learner Preview */}
            <Card className="p-6 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                LIVE LEARNER PREVIEW ({activityType.replaceAll("_", " ")})
              </p>
              <h3 className="text-base font-black text-[var(--lx-ink)]">{name || "Untitled Learning Object"}</h3>
              <p className="text-xs text-[var(--lx-muted)]">{instructions}</p>
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-sm font-semibold text-[var(--lx-ink)]">
                {promptText}
              </div>
              {activityType !== "short_response" ? (
                <div className="space-y-1.5">
                  {optionsText
                    .split("\n")
                    .map((o) => o.trim())
                    .filter(Boolean)
                    .map((opt) => (
                      <div
                        key={opt}
                        className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs font-medium text-[var(--lx-ink)]"
                      >
                        ○ {opt}
                      </div>
                    ))}
                </div>
              ) : null}
              <p className="text-[11px] text-[var(--lx-muted)]">
                Can-Do: {canDoStatement}
              </p>
            </Card>
          </div>
        </form>
      </div>
    </StudioShell>
  );
}
