"use client";

import type {
  AIRoleplayCapability,
  ContentBlock,
  LearningCapability,
  LearningCapabilityKind,
  Lesson,
  ModelListeningCapability,
  RecordedSpeakingCapability,
} from "@lurexa/types";
import { Button } from "@lurexa/ui/Button";
import { Input } from "@lurexa/ui/Input";

export type CapabilityDraft = {
  blockId: string;
  capabilityId: string;
  order: number;
  kind: LearningCapabilityKind;
  title: string;
  instructions: string;
  competencyIds: string;
  estimatedMinutes: number;
  required: boolean;
  // Model Listening (including Wave M1-M5 fields)
  modelText: string;
  audioUrl: string;
  locale: string;
  speakingRate?: number;
  preListeningPrompt?: string;
  gistQuestion?: string;
  playbackGoal: ModelListeningCapability["playbackGoal"];
  // Recorded Speaking (including Wave M1-M5 fields)
  prompt: string;
  targetText: string;
  ipaHint?: string;
  l1TransferFocus?: string;
  shadowingMode?: boolean;
  minimumSeconds: number;
  maximumSeconds: number;
  evidencePurpose: RecordedSpeakingCapability["evidencePurpose"];
  // AI Roleplay (including Wave M1-M5 bidirectional voice fields)
  cefr: AIRoleplayCapability["cefr"];
  language: string;
  role: string;
  situation: string;
  learnerGoal: string;
  openingLine: string;
  twistPrompt?: string;
  scaffoldingChips?: string;
  autoPlayPartnerAudio?: boolean;
  voiceLocale?: string;
  minimumTurns: number;
  maximumTurns: number;
  correctionPolicy: AIRoleplayCapability["correctionPolicy"];
  /** Preserves rich Wave M1-M5 nested capability fields (e.g. speakers[], goalCriteria[]) untouched */
  preservedRaw?: Record<string, unknown>;
};

type Props = {
  drafts: CapabilityDraft[];
  onChange: (drafts: CapabilityDraft[]) => void;
};

const kindDefaults: Record<LearningCapabilityKind, Pick<CapabilityDraft, "title" | "instructions" | "order">> = {
  model_listening: {
    title: "Listen to a model",
    instructions: "Listen for meaning first, then notice useful language and pronunciation.",
    order: 20,
  },
  recorded_speaking: {
    title: "Record your response",
    instructions: "Record a short response and save it as learning evidence.",
    order: 60,
  },
  ai_roleplay: {
    title: "Practice the conversation",
    instructions: "Continue the scenario using the language from this lesson.",
    order: 70,
  },
};

export function createCapabilityDraft(kind: LearningCapabilityKind = "model_listening"): CapabilityDraft {
  const defaults = kindDefaults[kind];
  return {
    blockId: crypto.randomUUID(),
    capabilityId: crypto.randomUUID(),
    order: defaults.order,
    kind,
    title: defaults.title,
    instructions: defaults.instructions,
    competencyIds: "",
    estimatedMinutes: kind === "ai_roleplay" ? 4 : 3,
    required: true,
    modelText: "",
    audioUrl: "",
    locale: "en-US",
    playbackGoal: "noticing",
    prompt: "",
    targetText: "",
    minimumSeconds: 3,
    maximumSeconds: 45,
    evidencePurpose: "performance",
    cefr: "A1",
    language: "English",
    role: "a friendly conversation partner",
    situation: "",
    learnerGoal: "",
    openingLine: "",
    autoPlayPartnerAudio: true,
    voiceLocale: "en-US",
    minimumTurns: 2,
    maximumTurns: 5,
    correctionPolicy: "post_turn_salient",
  };
}

function parseCompetencyIds(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}

function baseCapability(draft: CapabilityDraft) {
  const competencyIds = parseCompetencyIds(draft.competencyIds);
  if (!draft.title.trim() || !draft.instructions.trim() || !competencyIds.length) {
    throw new Error(`${draft.title || "Learning capability"} needs a title, instructions, and at least one competency ID.`);
  }
  const preserved =
    draft.preservedRaw && draft.preservedRaw.kind === draft.kind ? { ...draft.preservedRaw } : {};
  return {
    ...preserved,
    schemaVersion: "1" as const,
    id: draft.capabilityId,
    kind: draft.kind,
    stage:
      draft.kind === "model_listening"
        ? ("CONTEXTUAL_INPUT" as const)
        : draft.kind === "recorded_speaking"
          ? ("PHONETICS_FOCUS" as const)
          : ("CONVERSATION" as const),
    title: draft.title.trim(),
    instructions: draft.instructions.trim(),
    competencyIds,
    estimatedMinutes: Math.max(1, Math.min(120, Number(draft.estimatedMinutes) || 1)),
    required: draft.required,
  };
}

export function buildLearningCapabilityBlocks(drafts: CapabilityDraft[]): ContentBlock[] {
  const capabilityIds = new Set<string>();
  return drafts.map((draft) => {
    if (capabilityIds.has(draft.capabilityId)) throw new Error("Each advanced learning capability needs a unique ID.");
    capabilityIds.add(draft.capabilityId);
    const base = baseCapability(draft);
    let capability: LearningCapability;

    if (draft.kind === "model_listening") {
      if (!draft.modelText.trim()) throw new Error(`${draft.title} needs approved model text.`);
      capability = {
        ...base,
        kind: "model_listening",
        stage: "CONTEXTUAL_INPUT",
        modelText: draft.modelText.trim(),
        ...(draft.audioUrl.trim() ? { audioUrl: draft.audioUrl.trim() } : {}),
        locale: draft.locale.trim() || "en-US",
        ...(draft.speakingRate !== undefined ? { speakingRate: draft.speakingRate } : {}),
        ...(draft.preListeningPrompt?.trim() ? { preListeningPrompt: draft.preListeningPrompt.trim() } : {}),
        ...(draft.gistQuestion?.trim() ? { gistQuestion: draft.gistQuestion.trim() } : {}),
        playbackGoal: draft.playbackGoal,
      } as ModelListeningCapability;
    } else if (draft.kind === "recorded_speaking") {
      if (!draft.prompt.trim()) throw new Error(`${draft.title} needs a speaking prompt.`);
      capability = {
        ...base,
        kind: "recorded_speaking",
        stage: "PHONETICS_FOCUS",
        prompt: draft.prompt.trim(),
        ...(draft.targetText.trim() ? { targetText: draft.targetText.trim() } : {}),
        ...(draft.ipaHint?.trim() ? { ipaHint: draft.ipaHint.trim() } : {}),
        ...(draft.l1TransferFocus?.trim() ? { l1TransferFocus: draft.l1TransferFocus.trim() } : {}),
        ...(draft.shadowingMode !== undefined ? { shadowingMode: draft.shadowingMode } : {}),
        locale: draft.locale.trim() || "en-US",
        minimumSeconds: Math.max(1, Math.round(draft.minimumSeconds)),
        maximumSeconds: Math.max(1, Math.round(draft.maximumSeconds)),
        evidencePurpose: draft.evidencePurpose,
      } as RecordedSpeakingCapability;
      if (capability.minimumSeconds > capability.maximumSeconds) {
        throw new Error(`${draft.title} minimum recording time cannot exceed its maximum.`);
      }
    } else {
      if (!draft.situation.trim() || !draft.learnerGoal.trim() || !draft.openingLine.trim()) {
        throw new Error(`${draft.title} needs a situation, learner goal, and opening line.`);
      }
      const preservedScenario =
        typeof (base as Record<string, unknown>).scenario === "object" && (base as Record<string, unknown>).scenario !== null
          ? ((base as Record<string, unknown>).scenario as Record<string, unknown>)
          : {};
      const chips = (draft.scaffoldingChips ?? "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      capability = {
        ...base,
        kind: "ai_roleplay",
        stage: "CONVERSATION",
        cefr: draft.cefr,
        language: draft.language.trim() || "English",
        ...(draft.autoPlayPartnerAudio !== undefined ? { autoPlayPartnerAudio: draft.autoPlayPartnerAudio } : {}),
        ...(draft.voiceLocale?.trim() ? { voiceLocale: draft.voiceLocale.trim() } : {}),
        scenario: {
          ...preservedScenario,
          role: draft.role.trim() || "a friendly conversation partner",
          situation: draft.situation.trim(),
          learnerGoal: draft.learnerGoal.trim(),
          openingLine: draft.openingLine.trim(),
          ...(draft.twistPrompt?.trim() ? { twistPrompt: draft.twistPrompt.trim() } : {}),
          ...(chips.length > 0 ? { scaffoldingChips: chips } : {}),
          minimumTurns: Math.max(1, Math.round(draft.minimumTurns)),
          maximumTurns: Math.max(1, Math.round(draft.maximumTurns)),
        },
        correctionPolicy: draft.correctionPolicy,
      } as AIRoleplayCapability;
      if (capability.scenario.minimumTurns > capability.scenario.maximumTurns) {
        throw new Error(`${draft.title} minimum turns cannot exceed maximum turns.`);
      }
    }

    return {
      id: draft.blockId,
      type: "interactive",
      order: Math.max(2, Math.round(draft.order)),
      data: { capability },
    };
  });
}

export function readLearningCapabilityDrafts(lesson: Lesson): CapabilityDraft[] {
  return lesson.contentBlocks.flatMap<CapabilityDraft>((block) => {
    if (
      block.type !== "interactive" ||
      typeof block.data.capability !== "object" ||
      block.data.capability === null ||
      Array.isArray(block.data.capability)
    ) {
      return [];
    }
    const value = block.data.capability as Partial<LearningCapability> & Record<string, unknown>;
    if (!["model_listening", "recorded_speaking", "ai_roleplay"].includes(value.kind ?? "")) return [];
    const draft = createCapabilityDraft(value.kind as LearningCapabilityKind);
    const common: CapabilityDraft = {
      ...draft,
      blockId: block.id,
      capabilityId: typeof value.id === "string" ? value.id : draft.capabilityId,
      order: block.order,
      title: typeof value.title === "string" ? value.title : draft.title,
      instructions: typeof value.instructions === "string" ? value.instructions : draft.instructions,
      competencyIds: Array.isArray(value.competencyIds)
        ? value.competencyIds.filter((item): item is string => typeof item === "string").join(", ")
        : "",
      estimatedMinutes: typeof value.estimatedMinutes === "number" ? value.estimatedMinutes : draft.estimatedMinutes,
      required: typeof value.required === "boolean" ? value.required : true,
      preservedRaw: { ...value },
    };

    if (value.kind === "model_listening") {
      const cap = value as Partial<ModelListeningCapability> & Record<string, unknown>;
      return [
        {
          ...common,
          modelText: cap.modelText ?? "",
          audioUrl: cap.audioUrl ?? "",
          locale: cap.locale ?? "en-US",
          speakingRate: typeof cap.speakingRate === "number" ? cap.speakingRate : undefined,
          preListeningPrompt: typeof cap.preListeningPrompt === "string" ? cap.preListeningPrompt : undefined,
          gistQuestion: typeof cap.gistQuestion === "string" ? cap.gistQuestion : undefined,
          playbackGoal: cap.playbackGoal ?? "noticing",
        },
      ];
    }
    if (value.kind === "recorded_speaking") {
      const cap = value as Partial<RecordedSpeakingCapability> & Record<string, unknown>;
      return [
        {
          ...common,
          prompt: cap.prompt ?? "",
          targetText: cap.targetText ?? "",
          ipaHint: typeof cap.ipaHint === "string" ? cap.ipaHint : undefined,
          l1TransferFocus: typeof cap.l1TransferFocus === "string" ? cap.l1TransferFocus : undefined,
          shadowingMode: typeof cap.shadowingMode === "boolean" ? cap.shadowingMode : undefined,
          locale: cap.locale ?? "en-US",
          minimumSeconds: cap.minimumSeconds ?? 3,
          maximumSeconds: cap.maximumSeconds ?? 45,
          evidencePurpose: cap.evidencePurpose ?? "performance",
        },
      ];
    }
    const cap = value as Partial<AIRoleplayCapability> & Record<string, unknown>;
    const scenario = (cap.scenario ?? {}) as Record<string, unknown>;
    return [
      {
        ...common,
        cefr: cap.cefr ?? "A1",
        language: cap.language ?? "English",
        role: typeof scenario.role === "string" ? scenario.role : "a friendly conversation partner",
        situation: typeof scenario.situation === "string" ? scenario.situation : "",
        learnerGoal: typeof scenario.learnerGoal === "string" ? scenario.learnerGoal : "",
        openingLine: typeof scenario.openingLine === "string" ? scenario.openingLine : "",
        twistPrompt: typeof scenario.twistPrompt === "string" ? scenario.twistPrompt : undefined,
        scaffoldingChips: Array.isArray(scenario.scaffoldingChips)
          ? scenario.scaffoldingChips.filter((c): c is string => typeof c === "string").join(", ")
          : undefined,
        autoPlayPartnerAudio: typeof cap.autoPlayPartnerAudio === "boolean" ? cap.autoPlayPartnerAudio : true,
        voiceLocale: typeof cap.voiceLocale === "string" ? cap.voiceLocale : "en-US",
        minimumTurns: typeof scenario.minimumTurns === "number" ? scenario.minimumTurns : 2,
        maximumTurns: typeof scenario.maximumTurns === "number" ? scenario.maximumTurns : 5,
        correctionPolicy: cap.correctionPolicy ?? "post_turn_salient",
      },
    ];
  });
}

function updateDraft(drafts: CapabilityDraft[], id: string, patch: Partial<CapabilityDraft>): CapabilityDraft[] {
  return drafts.map((draft) => (draft.blockId === id ? { ...draft, ...patch } : draft));
}

export function LearningCapabilityEditor({ drafts, onChange }: Props) {
  return (
    <div className="space-y-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-brand-navy)]">
            Advanced learning capabilities (Wave M1–M5 Parity)
          </p>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[var(--lx-muted)]">
            Author CEFR-calibrated listening (US/UK/AU/IN accents), shadowing speaking prompts, and bidirectional voice AI roleplays with zero round-trip field loss.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...drafts, createCapabilityDraft("model_listening")])}>
            + Listening
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...drafts, createCapabilityDraft("recorded_speaking")])}>
            + Speaking
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...drafts, createCapabilityDraft("ai_roleplay")])}>
            + AI roleplay
          </Button>
        </div>
      </div>

      {drafts.map((draft, index) => (
        <div key={draft.blockId} className="space-y-3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--color-brand-navy)]">Capability {index + 1}</p>
              <p className="text-xs text-[var(--lx-muted)]">{draft.kind.replaceAll("_", " ")}</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => onChange(drafts.filter((item) => item.blockId !== draft.blockId))}
            >
              Remove
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium text-[var(--lx-muted)]">
              Type
              <select
                className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                value={draft.kind}
                onChange={(event) => {
                  const kind = event.target.value as LearningCapabilityKind;
                  const next = createCapabilityDraft(kind);
                  onChange(updateDraft(drafts, draft.blockId, { ...next, blockId: draft.blockId, capabilityId: draft.capabilityId, order: draft.order }));
                }}
              >
                <option value="model_listening">Model listening</option>
                <option value="recorded_speaking">Recorded speaking</option>
                <option value="ai_roleplay">AI roleplay</option>
              </select>
            </label>
            <Input
              label="Lesson order"
              type="number"
              min="2"
              value={String(draft.order)}
              onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { order: Number(event.target.value) || 2 }))}
            />
            <Input
              label="Estimated minutes"
              type="number"
              min="1"
              max="120"
              value={String(draft.estimatedMinutes)}
              onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { estimatedMinutes: Number(event.target.value) || 1 }))}
            />
          </div>
          <Input label="Capability title" value={draft.title} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { title: event.target.value }))} />
          <Input label="Student instructions" value={draft.instructions} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { instructions: event.target.value }))} />
          <Input label="Competency IDs (comma separated)" value={draft.competencyIds} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { competencyIds: event.target.value }))} placeholder="EN.A1.LISTEN.BASIC_SOCIAL_EXCHANGES" />
          <label className="flex items-center gap-2 text-sm font-medium text-[var(--lx-muted)]">
            <input type="checkbox" checked={draft.required} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { required: event.target.checked }))} />
            Required in this lesson
          </label>

          {draft.kind === "model_listening" ? (
            <>
              <label className="block text-sm font-medium text-[var(--lx-muted)]">
                Approved model text
                <textarea
                  className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-3 text-[var(--color-brand-navy)]"
                  rows={4}
                  value={draft.modelText}
                  onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { modelText: event.target.value }))}
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-sm font-medium text-[var(--lx-muted)]">
                  Accent Locale
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                    value={draft.locale}
                    onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { locale: event.target.value }))}
                  >
                    <option value="en-US">en-US (US)</option>
                    <option value="en-GB">en-GB (UK)</option>
                    <option value="en-AU">en-AU (Australia)</option>
                    <option value="en-IN">en-IN (India)</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-[var(--lx-muted)]">
                  Playback goal
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                    value={draft.playbackGoal}
                    onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { playbackGoal: event.target.value as ModelListeningCapability["playbackGoal"] }))}
                  >
                    <option value="meaning">Meaning</option>
                    <option value="noticing">Noticing</option>
                    <option value="pronunciation_model">Pronunciation model</option>
                  </select>
                </label>
                <Input label="Optional approved audio URL" value={draft.audioUrl} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { audioUrl: event.target.value }))} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Pre-listening prompt (optional)" value={draft.preListeningPrompt ?? ""} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { preListeningPrompt: event.target.value }))} />
                <Input label="Gist question (optional)" value={draft.gistQuestion ?? ""} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { gistQuestion: event.target.value }))} />
              </div>
            </>
          ) : null}

          {draft.kind === "recorded_speaking" ? (
            <>
              <Input label="Speaking prompt" value={draft.prompt} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { prompt: event.target.value }))} />
              <Input label="Optional model/target text" value={draft.targetText} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { targetText: event.target.value }))} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="IPA hint (optional)" value={draft.ipaHint ?? ""} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { ipaHint: event.target.value }))} />
                <Input label="L1 transfer focus (optional)" value={draft.l1TransferFocus ?? ""} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { l1TransferFocus: event.target.value }))} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <Input label="Locale" value={draft.locale} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { locale: event.target.value }))} />
                <Input label="Minimum seconds" type="number" min="1" max="180" value={String(draft.minimumSeconds)} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { minimumSeconds: Number(event.target.value) || 1 }))} />
                <Input label="Maximum seconds" type="number" min="1" max="180" value={String(draft.maximumSeconds)} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { maximumSeconds: Number(event.target.value) || 1 }))} />
                <label className="text-sm font-medium text-[var(--lx-muted)]">
                  Evidence purpose
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                    value={draft.evidencePurpose}
                    onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { evidencePurpose: event.target.value as RecordedSpeakingCapability["evidencePurpose"] }))}
                  >
                    <option value="rehearsal">Rehearsal</option>
                    <option value="performance">Performance</option>
                  </select>
                </label>
              </div>
            </>
          ) : null}

          {draft.kind === "ai_roleplay" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-sm font-medium text-[var(--lx-muted)]">
                  CEFR level
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                    value={draft.cefr}
                    onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { cefr: event.target.value as AIRoleplayCapability["cefr"] }))}
                  >
                    {["A1", "A2", "B1", "B2", "C1", "C2"].map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </label>
                <Input label="Partner Voice Locale" value={draft.voiceLocale ?? "en-US"} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { voiceLocale: event.target.value }))} />
                <label className="text-sm font-medium text-[var(--lx-muted)]">
                  Correction policy
                  <select
                    className="mt-1 w-full rounded-xl border border-[var(--lx-border)] p-2 text-[var(--color-brand-navy)]"
                    value={draft.correctionPolicy}
                    onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { correctionPolicy: event.target.value as AIRoleplayCapability["correctionPolicy"] }))}
                  >
                    <option value="post_turn_salient">Post-turn salient</option>
                    <option value="balanced">Balanced</option>
                    <option value="direct_precision">Direct precision</option>
                  </select>
                </label>
              </div>
              <Input label="AI role" value={draft.role} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { role: event.target.value }))} />
              <Input label="Situation" value={draft.situation} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { situation: event.target.value }))} />
              <Input label="Learner goal" value={draft.learnerGoal} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { learnerGoal: event.target.value }))} />
              <Input label="Opening line" value={draft.openingLine} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { openingLine: event.target.value }))} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Mid-conversation twist prompt (optional)" value={draft.twistPrompt ?? ""} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { twistPrompt: event.target.value }))} />
                <Input label="Scaffolding chips (comma separated)" value={draft.scaffoldingChips ?? ""} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { scaffoldingChips: event.target.value }))} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Minimum learner turns" type="number" min="1" max="12" value={String(draft.minimumTurns)} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { minimumTurns: Number(event.target.value) || 1 }))} />
                <Input label="Maximum learner turns" type="number" min="1" max="12" value={String(draft.maximumTurns)} onChange={(event) => onChange(updateDraft(drafts, draft.blockId, { maximumTurns: Number(event.target.value) || 1 }))} />
              </div>
            </>
          ) : null}
        </div>
      ))}
    </div>
  );
}
