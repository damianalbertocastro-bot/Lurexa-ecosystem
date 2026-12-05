import type { ContentBlock, Course, Lesson, LessonCefrLevel, Module } from "@lurexa/types";
import { SPECIALIZED_INDUSTRY_TRACKS, type SpecializedIndustryTrack, type SpecializedModule } from "./curriculum/specialized-tracks";
import { L1_CONTRASTIVE_PROFILES, getProfileByL1Code } from "./curriculum/multi-l1-profiles";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
} from "./curriculum/curriculum-utils";

const ORGANIZATION_ID = "lurexa-self-paced";

export interface SpecializedTrackCourseBundle {
  track: SpecializedIndustryTrack;
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

function buildLessonForTrackModule(
  track: SpecializedIndustryTrack,
  mod: SpecializedModule,
  l1Code: string = "es-DO",
): Lesson {
  const cefr: LessonCefrLevel = track.minimumCefrLevel;
  const lessonId = `${mod.id}-lesson`;
  const accent = resolveAccentPresetForCefr(cefr, mod.order - 1);
  const speakingRate = resolveCefrSpeakingRate(cefr);
  const roleplay = mod.rolePlayScenarios[0];

  const profile = getProfileByL1Code(l1Code) ?? L1_CONTRASTIVE_PROFILES[0]!;
  const allDrills = profile.remediationStrategies.flatMap((strat) =>
    strat.minimalPairDrills.map((drill) => ({
      ...drill,
      tip: strat.articulatoryInstructions,
    })),
  );
  const drill = allDrills[(mod.order - 1) % Math.max(1, allDrills.length)] ?? {
    wordA: "most",
    wordB: "moss",
    ipaA: "/moʊst/",
    ipaB: "/mɒs/",
    contrastFeature: "Final consonant cluster retention",
    tip: "Hold the final consonant cluster cleanly for clear professional intelligibility.",
  };

  const modelDialogueTurns = [
    {
      name: roleplay?.roles[1] ?? "Client",
      text: `Hi, I'm reaching out regarding ${mod.title.toLowerCase()}. Could you help me verify the next steps?`,
      locale: accent.locale,
      voice: accent.voice,
    },
    {
      name: roleplay?.roles[0] ?? "Specialist",
      text: `${mod.grammarStructures[0] ?? "Thank you for reaching out."} ${mod.grammarStructures[1] ?? "I'd be happy to clarify the exact details for you right away."}`,
      locale: accent.locale,
      voice: accent.secondaryVoice,
    },
  ];
  const modelText = modelDialogueTurns.map((t) => `${t.name}: ${t.text}`).join(" ");

  const vocabEntries = mod.vocabulary.slice(0, 6).map((term) => ({
    term,
    meaning: `${track.targetIndustry} industry term for ${mod.title}`,
    example: mod.grammarStructures[0] ?? `We use "${term}" regularly in ${track.targetIndustry} workflows.`,
  }));

  const blocks: ContentBlock[] = [
    {
      id: `${lessonId}-mission`,
      type: "text",
      order: 1,
      data: {
        text: `${track.title} — Module ${mod.order}\n\nMission: ${mod.mission}\nKey Terminology: ${mod.vocabulary.slice(0, 6).join(", ")}\nPhonetics Focus: ${mod.phoneticTargets[0] ?? "Clear workplace intelligibility"}`,
        vocabulary: vocabEntries,
      },
    },
    {
      id: `${lessonId}-listening`,
      type: "interactive",
      order: 2,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lessonId}-listening-cap`,
          kind: "model_listening",
          stage: "CONTEXTUAL_INPUT",
          title: `Workplace Model Exchange: ${mod.title}`,
          instructions: "Listen to this industry dialogue via SpeechGateway, notice professional tone and key phrases, then tap lines in the interactive transcript to rehearse.",
          competencyIds: mod.competencyIds,
          estimatedMinutes: 2,
          required: true,
          modelText,
          speakers: modelDialogueTurns,
          locale: accent.locale,
          cefr,
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Predict two ${track.targetIndustry} phrases you expect in "${mod.title}".`,
          gistQuestion: `How does the ${roleplay?.roles[0] ?? "specialist"} establish trust and move the conversation forward?`,
          playbackGoal: "meaning",
          transcriptVisibility: "hidden",
        },
      },
    },
    {
      id: `${lessonId}-minimal-pair`,
      type: "interactive",
      order: 3,
      data: {
        activity: {
          schemaVersion: "1",
          type: "minimal_pair_discrimination",
          stage: "PHONETICS_FOCUS",
          title: `Workplace Phonetics (${profile.l1Code}): "${drill.wordA}" vs. "${drill.wordB}"`,
          instructions: `Train crisp intelligibility on ${drill.contrastFeature}. Target focus: ${mod.phoneticTargets[0] ?? drill.tip}`,
          prompt: `Listen carefully and choose the word you hear: "${drill.wordA}" or "${drill.wordB}"?`,
          audioPromptText: `Please confirm the word ${drill.wordA} during our ${track.targetIndustry} call.`,
          audioLocale: accent.locale,
          minimalPairContrast: {
            targetWord: drill.wordA,
            contrastWord: drill.wordB,
            ipaTarget: drill.ipaA,
            ipaContrast: drill.ipaB,
            l1ProfileId: profile.l1Code,
            articulatoryTip: drill.tip,
          },
          options: shuffleOptionsDeterministically([drill.wordA, drill.wordB], `${lessonId}-mp`),
          correctAnswers: [drill.wordA],
          explanation: drill.tip,
          competencyIds: [...mod.competencyIds.slice(0, 2), `EN.${cefr}.PHON.${profile.l1Code.toUpperCase()}_CONTRAST`],
          estimatedMinutes: 2,
          required: true,
        },
      },
    },
    {
      id: `${lessonId}-online-ticket`,
      type: "interactive",
      order: 4,
      data: {
        activity: {
          schemaVersion: "1",
          type: "online_interaction",
          stage: "CONVERSATION",
          title: `${track.targetIndustry} Online Interaction: Client / Team Message`,
          instructions: "Draft a clear, professional response applying at least two key terms from this module.",
          prompt: mod.spokenPrompts[0] ?? `Respond professionally to handle ${mod.title.toLowerCase()}.`,
          channel: "email",
          dialogueLines: [
            {
              speaker: roleplay?.roles[1] ?? "International Client",
              text: `Hello! We need a quick update regarding ${mod.title.toLowerCase()}. Could you confirm our status and next step?`,
            },
          ],
          explanation: "Saved as verified workplace Online Interaction (ONLINE) evidence in your Core Learner Model.",
          competencyIds: [...mod.competencyIds, `EN.${cefr}.ONLINE.TRACK_${track.targetIndustry.toUpperCase()}`],
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
    {
      id: `${lessonId}-roleplay`,
      type: "interactive",
      order: 5,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lessonId}-roleplay-cap`,
          kind: "ai_roleplay",
          stage: "CONVERSATION",
          title: `Live ${track.targetIndustry} Simulation: ${roleplay?.title ?? mod.title}`,
          instructions: "Practice this authentic workplace scenario using voice or text. Listen to your partner's voice replies and complete every objective.",
          cefr,
          language: "English",
          voiceLocale: accent.locale,
          autoPlayPartnerAudio: true,
          scenario: {
            role: roleplay?.roles[1] ?? "Client / Stakeholder",
            situation: roleplay?.setting ?? mod.mission,
            learnerGoal: roleplay?.objectives.join("; ") ?? mod.mission,
            openingLine: `Hello! Thanks for connecting regarding ${roleplay?.title ?? mod.title}. How can we get started?`,
            minimumTurns: 3,
            maximumTurns: 6,
            scaffoldingChips: mod.grammarStructures.slice(0, 3),
            goalCriteria: roleplay?.objectives ?? [mod.mission],
            twistPrompt: `Ask an unexpected follow-up detail related to ${mod.vocabulary[0] ?? "service policy"} to verify calm professional adaptability.`,
          },
          correctionPolicy: "balanced",
          competencyIds: mod.competencyIds,
          estimatedMinutes: 4,
          required: false,
        },
      },
    },
    {
      id: `${lessonId}-create-apply`,
      type: "interactive",
      order: 6,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lessonId}-speaking-cap`,
          kind: "recorded_speaking",
          stage: "CREATE_APPLY",
          title: `Workplace Portfolio Artifact: ${mod.createApplyTask.title}`,
          instructions: "Optional Deep Dive Extension: record a workplace-ready spoken artifact demonstrating clear intelligibility and domain fluency.",
          prompt: mod.createApplyTask.prompt,
          targetText: mod.grammarStructures[0] ?? mod.spokenPrompts[0],
          locale: accent.locale,
          cefr,
          shadowingMode: true,
          l1TransferFocus: mod.phoneticTargets[0],
          minimumSeconds: 5,
          maximumSeconds: 90,
          evidencePurpose: "performance",
          competencyIds: mod.competencyIds,
          estimatedMinutes: 3,
          required: false,
        },
      },
    },
  ];

  return {
    id: lessonId,
    moduleId: mod.id,
    title: `${track.targetIndustry} M${mod.order}: ${mod.title}`,
    summary: mod.mission,
    contentBlocks: blocks,
    order: 1,
    estimatedMinutes: 14,
    cefrLevel: cefr,
    competencyIds: mod.competencyIds,
    canDoStatement: `I can ${mod.mission.charAt(0).toLowerCase()}${mod.mission.slice(1)}`,
    pacingMode: "hybrid_micro",
    coreEstimatedMinutes: 7,
    extensionBlockIds: [`${lessonId}-roleplay`, `${lessonId}-create-apply`],
  };
}

export function buildSpecializedTrackCourseBundle(
  trackIdOrSlug: string,
  l1Code: string = "es-DO",
  now: string = new Date().toISOString(),
): SpecializedTrackCourseBundle | null {
  const normalized = trackIdOrSlug.toLowerCase();
  const track = SPECIALIZED_INDUSTRY_TRACKS.find(
    (entry) =>
      entry.id.toLowerCase() === normalized
      || entry.slug.toLowerCase() === normalized
      || `track-${entry.slug.toLowerCase()}` === normalized,
  );
  if (!track) return null;

  const lessons = track.modules.map((mod) => buildLessonForTrackModule(track, mod, l1Code));
  const modules: Module[] = track.modules.map((mod) => ({
    id: mod.id,
    courseId: track.id,
    title: `Module ${mod.order}: ${mod.title}`,
    description: mod.mission,
    order: mod.order,
    lessonIds: [`${mod.id}-lesson`],
  }));

  const course: Course = {
    id: track.id,
    orgId: ORGANIZATION_ID,
    authorId: "lurexa-curriculum-architect",
    title: track.title,
    description: track.description,
    subject: "english",
    level: track.minimumCefrLevel,
    status: "published",
    isTemplate: true,
    moduleIds: modules.map((m) => m.id),
    createdAt: now,
    updatedAt: now,
  };

  return { track, course, modules, lessons };
}

export function buildAllSpecializedTrackBundles(l1Code: string = "es-DO"): SpecializedTrackCourseBundle[] {
  return SPECIALIZED_INDUSTRY_TRACKS.map((track) => buildSpecializedTrackCourseBundle(track.id, l1Code)!);
}
