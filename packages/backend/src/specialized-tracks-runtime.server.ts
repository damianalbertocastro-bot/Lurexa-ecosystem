import type { ContentBlock, Course, Lesson, LessonCefrLevel, Module } from "@lurexa/types";
import {
  SPECIALIZED_INDUSTRY_TRACKS,
  resolveSpecializedTrack,
  type SpecializedIndustryTrack,
  type SpecializedModule,
} from "./curriculum/specialized-tracks";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
} from "./curriculum/curriculum-utils";
import { getServerFirestore } from "./firebase-admin.server";

const ORGANIZATION_ID = "lurexa-self-paced";
export const SPECIALIZED_TRACK_BUNDLE_VERSION = "career-tracks-v4";

const materializedTrackVersions = new Set<string>();

export interface SpecializedTrackCourseBundle {
  track: SpecializedIndustryTrack;
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

function mapAsyncChannelToOnlineActivityChannel(
  channel: SpecializedModule["asyncTask"]["channel"],
): "email" | "chat" {
  return channel === "email" || channel === "ticket" ? "email" : "chat";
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
  const roleplay = mod.rolePlayScenarios[0]!;

  const modelDialogueTurns = mod.dialogueTurns.map((turn, idx) => ({
    name: turn.speaker,
    text: turn.text,
    locale: accent.locale,
    voice: idx % 2 === 0 ? accent.voice : accent.secondaryVoice,
  }));
  const modelText = modelDialogueTurns.map((t) => `${t.name}: ${t.text}`).join(" ");

  const vocabEntries = mod.vocabularyItems.map((item) => ({
    term: item.term,
    meaning: item.falseFriendNote ? `${item.meaning} (Tip: ${item.falseFriendNote})` : item.meaning,
    example: item.example,
  }));

  const falseFriendNotes = mod.vocabularyItems
    .filter((item) => Boolean(item.falseFriendNote))
    .map((item) => `• ${item.term}: ${item.falseFriendNote}`)
    .join("\n");

  const phonCompetencyId = `EN.${cefr}.PHON.${track.industryCode}_M${mod.order}`;
  const readingCompetencyId = `EN.${cefr}.READ.${track.industryCode}_M${mod.order}`;
  const onlineCompetencyId = `EN.${cefr}.ONLINE.${track.industryCode}_M${mod.order}`;

  const readingOptions = shuffleOptionsDeterministically(
    [...mod.workplaceReading.options],
    `${lessonId}-reading`,
  );
  const minimalPairOptions = shuffleOptionsDeterministically(
    [mod.minimalPair.wordA, mod.minimalPair.wordB],
    `${lessonId}-mp`,
  );

  const blocks: ContentBlock[] = [
    {
      id: `${lessonId}-mission`,
      type: "text",
      order: 1,
      data: {
        text: [
          `${track.title} — Module ${mod.order}: ${mod.title}`,
          "",
          `Mission: ${mod.mission}`,
          `Intelligibility Focus: ${mod.phoneticTargets[0] ?? "Clear workplace intelligibility"}`,
          ...(falseFriendNotes ? ["", "L1 False-Friend Watch:", falseFriendNotes] : []),
        ].join("\n"),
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
          title: `Workplace Model Dialogue: ${mod.title}`,
          instructions:
            "Listen to this realistic workplace exchange via SpeechGateway, notice professional pacing and register, then tap lines in the transcript to rehearse.",
          competencyIds: mod.competencyIds,
          estimatedMinutes: 2,
          required: true,
          modelText,
          speakers: modelDialogueTurns,
          locale: accent.locale,
          cefr,
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Before pressing play, predict two expressions you expect in "${mod.title}".`,
          gistQuestion: `How does ${mod.dialogueTurns[0]?.speaker ?? "the specialist"} build trust and move the workflow forward?`,
          playbackGoal: "meaning",
          transcriptVisibility: "hidden",
        },
      },
    },
    {
      id: `${lessonId}-reading`,
      type: "interactive",
      order: 3,
      data: {
        activity: {
          schemaVersion: "1",
          type: "single_choice",
          stage: "GUIDED_PRACTICE",
          title: `Workplace Decision Check (${mod.workplaceReading.channel.toUpperCase()}): ${mod.workplaceReading.subject}`,
          instructions: `Read this realistic workplace artifact from ${mod.workplaceReading.sender} and select the best professional decision.`,
          prompt: `From: ${mod.workplaceReading.sender}\nSubject: ${mod.workplaceReading.subject}\n\n"${mod.workplaceReading.body}"\n\n${mod.workplaceReading.question}`,
          options: readingOptions,
          correctAnswers: [mod.workplaceReading.correctAnswer],
          explanation: mod.workplaceReading.explanation,
          competencyIds: [...mod.competencyIds.slice(0, 2), readingCompetencyId],
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
    {
      id: `${lessonId}-minimal-pair`,
      type: "interactive",
      order: 4,
      data: {
        activity: {
          schemaVersion: "1",
          type: "minimal_pair_discrimination",
          stage: "PHONETICS_FOCUS",
          title: `Workplace Intelligibility (${l1Code}): "${mod.minimalPair.wordA}" vs. "${mod.minimalPair.wordB}"`,
          instructions: `Train crisp intelligibility on ${mod.minimalPair.contrastFeature}.`,
          prompt: `Listen carefully and select the target word you hear in this workplace sentence: "${mod.minimalPair.wordA}" or "${mod.minimalPair.wordB}"?`,
          audioPromptText: mod.minimalPair.audioSentence,
          audioLocale: accent.locale,
          minimalPairContrast: {
            targetWord: mod.minimalPair.wordA,
            contrastWord: mod.minimalPair.wordB,
            ipaTarget: mod.minimalPair.ipaA,
            ipaContrast: mod.minimalPair.ipaB,
            l1ProfileId: l1Code,
            articulatoryTip: mod.minimalPair.tip,
          },
          options: minimalPairOptions,
          correctAnswers: [mod.minimalPair.wordA],
          explanation: mod.minimalPair.tip,
          competencyIds: [...mod.competencyIds.slice(0, 2), phonCompetencyId],
          estimatedMinutes: 2,
          required: true,
        },
      },
    },
    {
      id: `${lessonId}-online-ticket`,
      type: "interactive",
      order: 5,
      data: {
        activity: {
          schemaVersion: "1",
          type: "online_interaction",
          stage: "CONVERSATION",
          title: `${track.targetIndustry} Async Response (${mod.asyncTask.channel.toUpperCase()})`,
          instructions: mod.asyncTask.instructions,
          prompt: mod.asyncTask.prompt,
          channel: mapAsyncChannelToOnlineActivityChannel(mod.asyncTask.channel),
          dialogueLines: [
            {
              speaker: mod.asyncTask.incomingSender,
              text: mod.asyncTask.incomingMessage,
            },
          ],
          explanation:
            "Saved as verified workplace Online Interaction (ONLINE) evidence in your Core Learner Model.",
          competencyIds: [...mod.competencyIds, onlineCompetencyId],
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
    {
      id: `${lessonId}-roleplay`,
      type: "interactive",
      order: 6,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lessonId}-roleplay-cap`,
          kind: "ai_roleplay",
          stage: "CONVERSATION",
          title: `Live ${track.targetIndustry} Simulation: ${roleplay.title}`,
          instructions:
            "Practice this realistic workplace scenario by voice or text. Listen to your partner's replies, adapt to the twist, and achieve every objective.",
          cefr,
          language: "English",
          voiceLocale: accent.locale,
          autoPlayPartnerAudio: true,
          scenario: {
            role: roleplay.roles[1] ?? "Client / Stakeholder",
            situation: roleplay.setting,
            learnerGoal: roleplay.objectives.join("; "),
            openingLine: roleplay.openingLine,
            minimumTurns: 3,
            maximumTurns: 6,
            scaffoldingChips: mod.grammarStructures.slice(0, 3),
            goalCriteria: roleplay.objectives,
            twistPrompt: roleplay.twistPrompt,
          },
          correctionPolicy: "balanced",
          competencyIds: mod.competencyIds,
          estimatedMinutes: 4,
          required: true,
        },
      },
    },
    {
      id: `${lessonId}-create-apply`,
      type: "interactive",
      order: 7,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lessonId}-speaking-cap`,
          kind: "recorded_speaking",
          stage: "CREATE_APPLY",
          title: `Workplace Portfolio Artifact: ${mod.createApplyTask.title}`,
          instructions:
            "Record a workplace-ready spoken artifact demonstrating intelligible delivery and professional phrasing.",
          prompt: mod.createApplyTask.prompt,
          targetText: mod.dialogueTurns[0]?.text ?? mod.grammarStructures[0] ?? mod.mission,
          locale: accent.locale,
          cefr,
          shadowingMode: true,
          l1TransferFocus: mod.phoneticTargets[0],
          minimumSeconds: 5,
          maximumSeconds: 90,
          evidencePurpose: "performance",
          competencyIds: mod.competencyIds,
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
  ];

  const allCompetencyIds = Array.from(
    new Set([...mod.competencyIds, readingCompetencyId, phonCompetencyId, onlineCompetencyId]),
  );

  return {
    id: lessonId,
    moduleId: mod.id,
    title: `${track.targetIndustry} M${mod.order}: ${mod.title}`,
    summary: mod.mission,
    contentBlocks: blocks,
    order: 1,
    estimatedMinutes: 17,
    cefrLevel: cefr,
    curriculumVersion: SPECIALIZED_TRACK_BUNDLE_VERSION,
    competencyIds: allCompetencyIds,
    canDoStatement: `I can ${mod.mission.charAt(0).toLowerCase()}${mod.mission.slice(1)}`,
    pacingMode: "hybrid_micro",
    coreEstimatedMinutes: 10,
    extensionBlockIds: [],
  };
}

export function isSpecializedTrackCourseId(courseIdOrSlug: string): boolean {
  return Boolean(resolveSpecializedTrack(courseIdOrSlug));
}

export function buildSpecializedTrackCourseBundle(
  trackIdOrSlug: string,
  l1Code: string = "es-DO",
  now: string = new Date().toISOString(),
): SpecializedTrackCourseBundle | null {
  const track = resolveSpecializedTrack(trackIdOrSlug);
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
    curriculumVersion: SPECIALIZED_TRACK_BUNDLE_VERSION,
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

/**
 * Ensures a Career & Industry Track course, its modules, and all 6 deeply authored
 * lessons are atomically materialized in Core Firestore under `lurexa-self-paced`.
 * Uses a canonical L1-neutral lesson payload so server-side activity grading is
 * always 1:1 deterministic regardless of the learner's selected dialect.
 */
export async function ensureSpecializedTrackInFirestore(
  courseIdOrSlug: string,
): Promise<SpecializedTrackCourseBundle | null> {
  const bundle = buildSpecializedTrackCourseBundle(courseIdOrSlug, "es-DO");
  if (!bundle) return null;

  const cacheKey = `${bundle.track.id}@${SPECIALIZED_TRACK_BUNDLE_VERSION}`;
  if (materializedTrackVersions.has(cacheKey)) {
    return bundle;
  }

  try {
    const database = getServerFirestore();
    const courseRef = database.collection("courses").doc(bundle.course.id);
    const existing = await courseRef.get();
    if (
      existing.exists
      && existing.data()?.bundleVersion === SPECIALIZED_TRACK_BUNDLE_VERSION
      && existing.data()?.status === "published"
    ) {
      materializedTrackVersions.add(cacheKey);
      return bundle;
    }

    const now = new Date().toISOString();
    const batch = database.batch();

    batch.set(
      database.collection("organizations").doc(ORGANIZATION_ID),
      {
        id: ORGANIZATION_ID,
        name: "Lurexa Self-Paced Learning",
        slug: "lurexa-self-paced",
        ownerId: "lurexa-system",
        plan: "platform",
        updatedAt: now,
      },
      { merge: true },
    );

    batch.set(
      courseRef,
      {
        ...bundle.course,
        bundleVersion: SPECIALIZED_TRACK_BUNDLE_VERSION,
        isSpecializedTrack: true,
        trackSlug: bundle.track.slug,
        industryCode: bundle.track.industryCode,
        updatedAt: now,
      },
      { merge: true },
    );

    for (const mod of bundle.modules) {
      batch.set(database.collection("modules").doc(mod.id), mod, { merge: true });
    }

    for (const lesson of bundle.lessons) {
      batch.set(database.collection("lessons").doc(lesson.id), lesson, { merge: true });
    }

    await batch.commit();
    materializedTrackVersions.add(cacheKey);
  } catch (error) {
    console.warn(`Career track Firestore materialization warning for ${bundle.track.id}:`, error);
  }

  return bundle;
}
