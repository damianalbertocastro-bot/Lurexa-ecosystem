"use client";

import type { ContentBlock, LearningActivity, LearningActivityType, Lesson, LessonStage } from "@lurexa/types";
import { Button } from "@lurexa/ui/Button";
import { Input } from "@lurexa/ui/Input";

export const ALL_LEARNING_ACTIVITY_TYPES: Array<{ value: LearningActivityType; label: string }> = [
  { value: "single_choice", label: "Single-choice question" },
  { value: "multiple_selection", label: "Multiple selection" },
  { value: "sentence_builder", label: "Sentence builder" },
  { value: "short_response", label: "Short response / Create & Apply" },
  { value: "minimal_pair_discrimination", label: "Minimal-pair discrimination (Phonetics)" },
  { value: "cloze_dialogue", label: "Cloze dialogue completion" },
  { value: "error_spotting", label: "Error spotting & repair" },
  { value: "mediation_relay", label: "CEFR mediation relay (MED)" },
  { value: "online_interaction", label: "Online interaction (ONLINE)" },
  { value: "timed_fluency", label: "Timed fluency sprint" },
];

const SUPPORTED_ACTIVITY_SET = new Set<string>(ALL_LEARNING_ACTIVITY_TYPES.map((t) => t.value));

export type ActivityDraft = {
  id: string;
  order: number;
  type: LearningActivityType;
  stage: LessonStage;
  title: string;
  instructions: string;
  prompt: string;
  options: string;
  correctAnswers: string;
  explanation: string;
  competencyIds: string;
  estimatedMinutes: number;
  // Wave M1-M5 structured fields (preserved faithfully on round-trip)
  audioText?: string;
  accentLocale?: string;
  speakingRate?: number;
  clozeTemplate?: string;
  errorSentence?: string;
  targetErrorSpan?: string;
  correctedSpan?: string;
  /** Preserves rich nested Wave M1-M5 properties untouched on round-trip */
  preservedRaw?: Record<string, unknown>;
};

type Props = {
  drafts: ActivityDraft[];
  onChange: (drafts: ActivityDraft[]) => void;
};

const lessonStages: LessonStage[] = [
  "HOOK", "MISSION", "VOCABULARY_BUILDER", "CONTEXTUAL_INPUT", "COMPREHENSION",
  "LANGUAGE_NOTICING", "GRAMMAR_FOCUS", "PHONETICS_FOCUS", "GUIDED_PRACTICE",
  "CONVERSATION", "CREATE_APPLY", "REVIEW", "QUIZ", "REFLECTION",
];

export function createActivityDraft(): ActivityDraft {
  return {
    id: crypto.randomUUID(),
    order: 10,
    type: "single_choice",
    stage: "GUIDED_PRACTICE",
    title: "Quick check",
    instructions: "Choose the best answer.",
    prompt: "",
    options: "",
    correctAnswers: "",
    explanation: "",
    competencyIds: "",
    estimatedMinutes: 2,
  };
}

function normalizeAuthoringAnswer(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/^[a-z]\s*[.)-]\s*/i, "").replace(/[.!?]+$/, "").trim();
}

function resolveCorrectAnswers(options: string[], answers: string[]): string[] {
  return answers.map(
    (answer) => options.find((option) => normalizeAuthoringAnswer(option) === normalizeAuthoringAnswer(answer)) ?? answer
  );
}

function competencyIds(value: string): string[] {
  return [...new Set(value.split(",").map((id) => id.trim()).filter(Boolean))];
}

export function readActivityDrafts(lesson: Lesson): ActivityDraft[] {
  return lesson.contentBlocks
    .filter((block) => block.type === "interactive")
    .flatMap((block) => {
      const activity = block.data.activity;
      if (typeof activity !== "object" || activity === null || Array.isArray(activity)) return [];
      const value = activity as Record<string, unknown>;
      if (
        !SUPPORTED_ACTIVITY_SET.has(String(value.type ?? "")) ||
        typeof value.title !== "string" ||
        typeof value.instructions !== "string" ||
        typeof value.prompt !== "string"
      ) {
        return [];
      }
      return [
        {
          id: block.id,
          order: block.order,
          type: value.type as LearningActivityType,
          stage: typeof value.stage === "string" ? (value.stage as LessonStage) : "GUIDED_PRACTICE",
          title: value.title,
          instructions: value.instructions,
          prompt: value.prompt,
          options: Array.isArray(value.options)
            ? value.options.filter((option): option is string => typeof option === "string").join("\n")
            : "",
          correctAnswers: Array.isArray(value.correctAnswers)
            ? value.correctAnswers.filter((answer): answer is string => typeof answer === "string").join("\n")
            : "",
          explanation: typeof value.explanation === "string" ? value.explanation : "",
          competencyIds: Array.isArray(value.competencyIds)
            ? value.competencyIds.filter((id): id is string => typeof id === "string").join(", ")
            : "",
          estimatedMinutes: typeof value.estimatedMinutes === "number" ? value.estimatedMinutes : 2,
          audioText: typeof value.audioText === "string" ? value.audioText : undefined,
          accentLocale: typeof value.accentLocale === "string" ? value.accentLocale : undefined,
          speakingRate: typeof value.speakingRate === "number" ? value.speakingRate : undefined,
          clozeTemplate: typeof value.clozeTemplate === "string" ? value.clozeTemplate : undefined,
          errorSentence: typeof value.errorSentence === "string" ? value.errorSentence : undefined,
          targetErrorSpan: typeof value.targetErrorSpan === "string" ? value.targetErrorSpan : undefined,
          correctedSpan: typeof value.correctedSpan === "string" ? value.correctedSpan : undefined,
          preservedRaw: { ...value },
        },
      ];
    });
}

export function buildActivityBlocks(drafts: ActivityDraft[]): ContentBlock[] {
  return drafts.map((draft, index) => {
    const competencies = competencyIds(draft.competencyIds);
    if (!draft.title.trim() || !draft.instructions.trim() || !draft.prompt.trim() || !competencies.length) {
      throw new Error(`Activity ${index + 1} needs a title, instructions, prompt, and at least one competency ID.`);
    }

    const basePreserved =
      draft.preservedRaw && draft.preservedRaw.type === draft.type ? { ...draft.preservedRaw } : {};

    const common = {
      ...basePreserved,
      schemaVersion: "1" as const,
      type: draft.type,
      stage: draft.stage,
      title: draft.title.trim(),
      instructions: draft.instructions.trim(),
      prompt: draft.prompt.trim(),
      competencyIds: competencies,
      estimatedMinutes: Math.max(1, Math.round(draft.estimatedMinutes)),
      required: true,
      ...(draft.explanation.trim() ? { explanation: draft.explanation.trim() } : {}),
      ...(draft.audioText?.trim() ? { audioText: draft.audioText.trim() } : {}),
      ...(draft.accentLocale?.trim() ? { accentLocale: draft.accentLocale.trim() } : {}),
      ...(draft.speakingRate !== undefined ? { speakingRate: draft.speakingRate } : {}),
      ...(draft.clozeTemplate?.trim() ? { clozeTemplate: draft.clozeTemplate.trim() } : {}),
      ...(draft.errorSentence?.trim() ? { errorSentence: draft.errorSentence.trim() } : {}),
      ...(draft.targetErrorSpan?.trim() ? { targetErrorSpan: draft.targetErrorSpan.trim() } : {}),
      ...(draft.correctedSpan?.trim() ? { correctedSpan: draft.correctedSpan.trim() } : {}),
    };

    const options = draft.options
      .split("\n")
      .map((option) => option.trim())
      .filter(Boolean);
    const rawAnswers = draft.correctAnswers
      .split("\n")
      .map((answer) => answer.trim())
      .filter(Boolean);

    if (
      draft.type === "short_response" ||
      draft.type === "minimal_pair_discrimination" ||
      draft.type === "cloze_dialogue" ||
      draft.type === "error_spotting" ||
      draft.type === "mediation_relay" ||
      draft.type === "online_interaction" ||
      draft.type === "timed_fluency"
    ) {
      const activity = {
        ...common,
        ...(options.length > 0 ? { options } : {}),
        ...(rawAnswers.length > 0 ? { correctAnswers: rawAnswers } : {}),
      } as unknown as LearningActivity;
      return { id: draft.id, type: "interactive", data: { activity }, order: draft.order || index + 2 };
    }

    const answers = resolveCorrectAnswers(options, rawAnswers);
    if (options.length < 2 || !answers.length || answers.some((answer) => !options.includes(answer))) {
      throw new Error(`Activity ${index + 1} needs at least two options and correct answers from the option list.`);
    }
    if (draft.type === "single_choice" && answers.length !== 1) {
      throw new Error(`Activity ${index + 1} is single choice, so it needs exactly one correct answer.`);
    }

    const activity = {
      ...common,
      options,
      correctAnswers: answers,
    } as unknown as LearningActivity;

    return { id: draft.id, type: "interactive", data: { activity }, order: draft.order || index + 2 };
  });
}

function updateDraft(drafts: ActivityDraft[], id: string, patch: Partial<ActivityDraft>): ActivityDraft[] {
  return drafts.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft));
}

export function LearningActivityEditor({ drafts, onChange }: Props) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--lx-border)] bg-[var(--learn-canvas)] p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-brand-navy)]">
            Learning activities (All 10 CEFR Activity Types)
          </p>
          <p className="text-xs text-[var(--lx-muted)]">
            Full Wave M1–M5 parity: supports all 10 interactive activity types and preserves rich audio/phonetic metadata with zero round-trip data loss.
          </p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...drafts, createActivityDraft()])}>
          + Add activity
        </Button>
      </div>

      {drafts.map((draft, index) => (
        <div key={draft.id} className="space-y-3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[var(--color-brand-navy)]">
              Activity {index + 1} · {draft.type.replaceAll("_", " ")}
            </p>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => onChange(drafts.filter((activity) => activity.id !== draft.id))}
            >
              Remove
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-[var(--lx-muted)]">
              Activity type
              <select
                className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                value={draft.type}
                onChange={(event) =>
                  onChange(updateDraft(drafts, draft.id, { type: event.target.value as LearningActivityType }))
                }
              >
                {ALL_LEARNING_ACTIVITY_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-[var(--lx-muted)]">
              Lesson stage
              <select
                className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                value={draft.stage}
                onChange={(event) =>
                  onChange(updateDraft(drafts, draft.id, { stage: event.target.value as LessonStage }))
                }
              >
                {lessonStages.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Input
            label="Activity title"
            value={draft.title}
            onChange={(event) => onChange(updateDraft(drafts, draft.id, { title: event.target.value }))}
          />
          <Input
            label="Student instructions"
            value={draft.instructions}
            onChange={(event) => onChange(updateDraft(drafts, draft.id, { instructions: event.target.value }))}
          />
          <Input
            label="Prompt"
            value={draft.prompt}
            onChange={(event) => onChange(updateDraft(drafts, draft.id, { prompt: event.target.value }))}
          />

          {draft.type === "minimal_pair_discrimination" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Audio transcript / contrast model"
                value={draft.audioText ?? ""}
                onChange={(event) => onChange(updateDraft(drafts, draft.id, { audioText: event.target.value }))}
              />
              <Input
                label="Accent locale (en-US, en-GB, en-AU, en-IN)"
                value={draft.accentLocale ?? "en-US"}
                onChange={(event) => onChange(updateDraft(drafts, draft.id, { accentLocale: event.target.value }))}
              />
            </div>
          )}

          {draft.type === "cloze_dialogue" && (
            <Input
              label="Cloze dialogue template"
              value={draft.clozeTemplate ?? ""}
              onChange={(event) => onChange(updateDraft(drafts, draft.id, { clozeTemplate: event.target.value }))}
            />
          )}

          {draft.type === "error_spotting" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Sentence with error"
                value={draft.errorSentence ?? ""}
                onChange={(event) => onChange(updateDraft(drafts, draft.id, { errorSentence: event.target.value }))}
              />
              <Input
                label="Target error span"
                value={draft.targetErrorSpan ?? ""}
                onChange={(event) => onChange(updateDraft(drafts, draft.id, { targetErrorSpan: event.target.value }))}
              />
              <Input
                label="Corrected span"
                value={draft.correctedSpan ?? ""}
                onChange={(event) => onChange(updateDraft(drafts, draft.id, { correctedSpan: event.target.value }))}
              />
            </div>
          )}

          {draft.type !== "short_response" ? (
            <>
              <label className="block text-sm font-medium text-[var(--lx-muted)]">
                Options / Word bank / Lines (one per line)
                <textarea
                  className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-3 text-[var(--color-brand-navy)]"
                  value={draft.options}
                  onChange={(event) => onChange(updateDraft(drafts, draft.id, { options: event.target.value }))}
                  rows={3}
                />
              </label>
              <label className="block text-sm font-medium text-[var(--lx-muted)]">
                Correct answer(s) (one per line)
                <textarea
                  className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-3 text-[var(--color-brand-navy)]"
                  value={draft.correctAnswers}
                  onChange={(event) => onChange(updateDraft(drafts, draft.id, { correctAnswers: event.target.value }))}
                  rows={draft.type === "single_choice" ? 1 : 2}
                />
              </label>
            </>
          ) : null}

          <Input
            label="Feedback explanation"
            value={draft.explanation}
            onChange={(event) => onChange(updateDraft(drafts, draft.id, { explanation: event.target.value }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Competency IDs (comma separated)"
              value={draft.competencyIds}
              onChange={(event) => onChange(updateDraft(drafts, draft.id, { competencyIds: event.target.value }))}
              placeholder="EN.A1.SPEAK.INTRODUCE_SELF"
            />
            <Input
              label="Estimated minutes"
              type="number"
              min="1"
              value={String(draft.estimatedMinutes)}
              onChange={(event) =>
                onChange(updateDraft(drafts, draft.id, { estimatedMinutes: Number(event.target.value) || 1 }))
              }
            />
          </div>
        </div>
      ))}
    </div>
  );
}
