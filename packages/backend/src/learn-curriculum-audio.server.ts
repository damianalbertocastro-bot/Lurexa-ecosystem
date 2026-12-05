import type { LessonCefrLevel } from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { getServerFirestore } from "./firebase-admin.server";
import { SpeechGateway } from "./speech-gateway.server";
import { resolveLearningCapability } from "./learning-capability.server";
import { buildA1ProductionCurriculum } from "./a1-production-curriculum.server";
import { buildA2ProductionCurriculum } from "./a2-production-curriculum.server";
import { buildB1ProductionCurriculum } from "./b1-production-curriculum.server";
import { buildB2ProductionCurriculum } from "./b2-production-curriculum.server";
import { buildC1ProductionCurriculum } from "./c1-production-curriculum.server";
import { buildC2ProductionCurriculum } from "./c2-production-curriculum.server";
import { TelemetryService } from "./telemetry.service";

const DEFAULT_LANGUAGE_CODE = "en-US";
const DEFAULT_VOICE = "en-US-Neural2-F";
export const MAX_SYNTHESIS_TEXT_LENGTH = 500;

export const ALLOWED_AUDIO_LOCALES: ReadonlySet<string> = new Set([
  "en-US",
  "en-GB",
  "en-AU",
  "en-IN",
  "es-DO",
  "es-US",
  "es-ES",
]);

export const ALLOWED_AUDIO_VOICES: ReadonlySet<string> = new Set([
  "en-US-Neural2-F",
  "en-US-Neural2-D",
  "en-US-Neural2-C",
  "en-US-Neural2-J",
  "en-GB-Neural2-A",
  "en-GB-Neural2-B",
  "en-AU-Neural2-A",
  "en-AU-Neural2-B",
  "en-IN-Neural2-A",
  "en-IN-Neural2-B",
  "es-US-Neural2-A",
  "es-US-Neural2-B",
]);

export type CurriculumAudioErrorCode =
  | "AUDIO_PROVIDER_UNCONFIGURED"
  | "AUDIO_PROVIDER_FAILED"
  | "AUDIO_PROVIDER_EMPTY_RESPONSE";

export class CurriculumAudioProviderError extends Error {
  readonly code: CurriculumAudioErrorCode;
  constructor(code: CurriculumAudioErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "CurriculumAudioProviderError";
    this.code = code;
  }
}

export interface AudioManifestItem {
  lessonId: string;
  moduleId: string;
  capabilityId: string;
  modelText: string;
  characterCount: number;
  estimatedDurationSeconds: number;
  voice: string;
  locale: string;
  cefrLevel?: LessonCefrLevel;
}

function inferCefrFromCourseId(courseId: string): LessonCefrLevel {
  const lower = courseId.toLowerCase();
  if (lower.includes("c2")) return "C2";
  if (lower.includes("c1")) return "C1";
  if (lower.includes("b2")) return "B2";
  if (lower.includes("b1")) return "B1";
  if (lower.includes("a2")) return "A2";
  return "A1";
}

/**
 * Creates a minimal audible synthetic audio buffer for local development and
 * automated tests only. Production-like runtimes must surface provider
 * failures instead of pretending real curriculum audio was generated.
 */
function createSyntheticAudioBuffer(durationSeconds = 2): ArrayBuffer {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  view.setUint32(0, 0x52494646, false);
  view.setUint32(4, 36 + numSamples * 2, true);
  view.setUint32(8, 0x57415645, false);
  view.setUint32(12, 0x666d7420, false);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461, false);
  view.setUint32(40, numSamples * 2, true);

  const freq1 = 523.25;
  const freq2 = 659.25;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const decay = Math.exp(-2.2 * t);
    const sample = Math.sin(2 * Math.PI * freq1 * t) * 0.35 + Math.sin(2 * Math.PI * freq2 * t) * 0.25;
    const intSample = Math.max(-32768, Math.min(32767, Math.floor(sample * decay * 32767)));
    view.setInt16(44 + i * 2, intSample, true);
  }

  return buffer;
}

function canUseSyntheticAudio(): boolean {
  return process.env.NODE_ENV !== "production";
}

function isAuthorizationOrQuotaError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes("authenticated")
    || message.includes("not authorized")
    || message.includes("not an authorized")
    || message.includes("cannot act on behalf")
    || message.includes("identity not found")
    || message.includes("not included in the resolved entitlement")
    || message.includes("quota exceeded")
    || message.includes("allowance exceeded")
    || message.includes("does not grant access")
    || message.includes("not permitted")
  );
}

function validateSynthesisOptions(input: {
  text: string;
  locale?: string;
  voice?: string;
  speakingRate?: number;
}): { text: string; locale: string; voice?: string; speakingRate?: number } {
  const clean = input.text.trim();
  if (!clean || clean.length > MAX_SYNTHESIS_TEXT_LENGTH) {
    throw new Error(`Audio synthesis text must be between 1 and ${MAX_SYNTHESIS_TEXT_LENGTH} characters.`);
  }

  const locale = input.locale?.trim() || DEFAULT_LANGUAGE_CODE;
  if (!ALLOWED_AUDIO_LOCALES.has(locale)) {
    throw new Error("Unsupported audio locale.");
  }

  const requestedVoice = input.voice?.trim();
  if (requestedVoice) {
    if (!ALLOWED_AUDIO_VOICES.has(requestedVoice)) {
      throw new Error("Unsupported audio voice.");
    }
    const localePrefix = locale === "es-DO" ? "es-US" : locale;
    if (input.locale?.trim() && !requestedVoice.startsWith(`${localePrefix}-`)) {
      throw new Error("Requested audio voice does not match the selected locale.");
    }
  }

  let speakingRate: number | undefined;
  if (input.speakingRate !== undefined) {
    if (typeof input.speakingRate !== "number" || !Number.isFinite(input.speakingRate) || input.speakingRate < 0.65 || input.speakingRate > 1.25) {
      throw new Error("speakingRate must be a number between 0.65 and 1.25.");
    }
    speakingRate = Math.round(input.speakingRate * 100) / 100;
  }

  return {
    text: clean,
    locale,
    ...(requestedVoice ? { voice: requestedVoice } : {}),
    ...(speakingRate !== undefined ? { speakingRate } : {}),
  };
}

export const LearnCurriculumAudioService = {
  async generate(input: {
    actor: AuthenticatedActor;
    courseId: string;
    lessonId: string;
    activityId: string;
    speakingRate?: number;
  }): Promise<{ bytes: ArrayBuffer; contentType: string }> {
    const capability = await resolveLearningCapability(input);
    const audioInput =
      capability.kind === "model_listening"
        ? capability.modelText
        : capability.kind === "recorded_speaking"
          ? capability.targetText?.trim()
          : null;

    if (!audioInput) {
      throw new Error(
        capability.kind === "recorded_speaking"
          ? "This speaking activity does not include trusted target text for a pronunciation model."
          : "This activity does not support curriculum audio.",
      );
    }

    const locale =
      (capability.kind === "model_listening" || capability.kind === "recorded_speaking")
      && ALLOWED_AUDIO_LOCALES.has(capability.locale)
        ? capability.locale
        : DEFAULT_LANGUAGE_CODE;
    const cefrLevel: LessonCefrLevel =
      (capability.kind === "model_listening" || capability.kind === "recorded_speaking") && capability.cefr
        ? capability.cefr
        : inferCefrFromCourseId(input.courseId);
    const speakingRate =
      typeof input.speakingRate === "number" && Number.isFinite(input.speakingRate)
        ? Math.max(0.65, Math.min(1.25, input.speakingRate))
        : capability.kind === "model_listening"
          ? capability.speakingRate
          : undefined;
    const speakers = capability.kind === "model_listening" ? capability.speakers : undefined;

    const operation = TelemetryService.beginOperation({
      service: "learn-curriculum-audio",
      product: "learn",
      surface: "learner-web",
      operation: "synthesize_curriculum_audio",
      provider: "google-cloud-text-to-speech",
      metadata: {
        courseId: input.courseId,
        lessonId: input.lessonId,
        activityId: input.activityId,
        cefrLevel,
        locale,
      },
    });

    const courseSnapshot = await getServerFirestore().collection("courses").doc(input.courseId).get();
    const rawOrgId = courseSnapshot.data()?.orgId;
    const organizationId = typeof rawOrgId === "string" && rawOrgId.trim() ? rawOrgId : "lurexa-self-paced";

    try {
      const result = await SpeechGateway.synthesize({
        product: "LEARN",
        capabilityId: "learn.curriculum_audio",
        text: audioInput,
        actorId: input.actor.uid,
        learnerId: input.actor.uid,
        organizationId,
        locale,
        cefrLevel,
        ...(speakingRate !== undefined ? { speakingRate } : {}),
        ...(speakers && speakers.length > 0 ? { speakers } : {}),
      });

      operation.complete({
        result: "success",
        metadata: { provider: result.provider, cefrLevel, locale },
      });
      return { bytes: result.bytes, contentType: result.contentType };
    } catch (error) {
      if (isAuthorizationOrQuotaError(error)) {
        operation.fail(error);
        throw error;
      }

      const providerError =
        error instanceof CurriculumAudioProviderError
          ? error
          : new CurriculumAudioProviderError(
              error instanceof Error && error.message.toLowerCase().includes("not configured")
                ? "AUDIO_PROVIDER_UNCONFIGURED"
                : error instanceof Error && error.message.toLowerCase().includes("no audio")
                  ? "AUDIO_PROVIDER_EMPTY_RESPONSE"
                  : "AUDIO_PROVIDER_FAILED",
              "Curriculum audio provider request failed.",
              { cause: error },
            );

      if (!canUseSyntheticAudio()) {
        operation.fail(providerError, { errorCode: providerError.code });
        throw providerError;
      }

      const estimatedSeconds = Math.max(2, Math.ceil(audioInput.length / 15));
      operation.complete({
        level: "warning",
        result: "skipped",
        message: "Synthetic curriculum audio used after a provider failure in a non-production runtime.",
        errorCode: providerError.code,
        metadata: { syntheticFallback: true },
      });
      return { bytes: createSyntheticAudioBuffer(estimatedSeconds), contentType: "audio/wav" };
    }
  },

  /**
   * Authenticated grammar, vocabulary, minimal-pair, and AI roleplay text
   * synthesis routed strictly through Core-authorized SpeechGateway.
   */
  async synthesizeText(input: {
    actor: AuthenticatedActor;
    text: string;
    locale?: string;
    voice?: string;
    cefrLevel?: LessonCefrLevel;
    speakingRate?: number;
    organizationId?: string;
  }): Promise<{ bytes: ArrayBuffer; contentType: string }> {
    if (!input.actor?.uid) {
      throw new Error("Authentication is required.");
    }

    const validated = validateSynthesisOptions({
      text: input.text,
      locale: input.locale,
      voice: input.voice,
      speakingRate: input.speakingRate,
    });

    const database = getServerFirestore();
    const userSnapshot = await database.collection("users").doc(input.actor.uid).get();
    const rawUserOrgId = userSnapshot.exists ? userSnapshot.data()?.organizationId : undefined;
    const userOrgId = typeof rawUserOrgId === "string" && rawUserOrgId.trim() ? rawUserOrgId.trim() : undefined;
    const requestedOrgId = input.organizationId?.trim();

    let organizationId = userOrgId || "individual";
    if (requestedOrgId && requestedOrgId !== "individual") {
      if (requestedOrgId === userOrgId) {
        organizationId = requestedOrgId;
      } else if (!requestedOrgId.includes("/") && !requestedOrgId.includes("..")) {
        const [orgMemberSnapshot, userMembershipSnapshot] = await Promise.all([
          database.collection("organizations").doc(requestedOrgId).collection("members").doc(input.actor.uid).get(),
          database.collection("user-memberships").doc(input.actor.uid).collection("organizations").doc(requestedOrgId).get(),
        ]);
        if (orgMemberSnapshot.exists || userMembershipSnapshot.exists) {
          organizationId = requestedOrgId;
        }
      }
    }

    const operation = TelemetryService.beginOperation({
      service: "learn-curriculum-audio",
      product: "learn",
      surface: "learner-web",
      operation: "synthesize_text_audio",
      provider: "google-cloud-text-to-speech",
      metadata: {
        locale: validated.locale,
        voice: validated.voice ?? "locale-default",
        textLength: validated.text.length,
        cefrLevel: input.cefrLevel ?? "A1",
      },
    });

    try {
      const result = await SpeechGateway.synthesize({
        product: "LEARN",
        capabilityId: "learn.curriculum_audio",
        text: validated.text,
        actorId: input.actor.uid,
        learnerId: input.actor.uid,
        organizationId,
        locale: validated.locale,
        ...(validated.voice ? { voice: validated.voice } : {}),
        ...(input.cefrLevel ? { cefrLevel: input.cefrLevel } : {}),
        ...(validated.speakingRate !== undefined ? { speakingRate: validated.speakingRate } : {}),
      });

      operation.complete({
        result: "success",
        metadata: { provider: result.provider, locale: validated.locale, voice: validated.voice ?? "locale-default" },
      });
      return { bytes: result.bytes, contentType: result.contentType };
    } catch (error) {
      if (isAuthorizationOrQuotaError(error)) {
        operation.fail(error);
        throw error;
      }

      const providerError =
        error instanceof CurriculumAudioProviderError
          ? error
          : new CurriculumAudioProviderError(
              error instanceof Error && error.message.toLowerCase().includes("not configured")
                ? "AUDIO_PROVIDER_UNCONFIGURED"
                : error instanceof Error && error.message.toLowerCase().includes("no audio")
                  ? "AUDIO_PROVIDER_EMPTY_RESPONSE"
                  : "AUDIO_PROVIDER_FAILED",
              "Curriculum audio provider request failed.",
              { cause: error },
            );

      if (!canUseSyntheticAudio()) {
        operation.fail(providerError, { errorCode: providerError.code });
        throw providerError;
      }

      const estimatedSeconds = Math.max(2, Math.ceil(validated.text.length / 15));
      operation.complete({
        level: "warning",
        result: "skipped",
        message: "Synthetic curriculum audio used after a provider failure in a non-production runtime.",
        errorCode: providerError.code,
        metadata: { syntheticFallback: true },
      });
      return { bytes: createSyntheticAudioBuffer(estimatedSeconds), contentType: "audio/wav" };
    }
  },

  generateCefrAudioManifest(level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2" = "A1"): AudioManifestItem[] {
    const bundle =
      level === "A1"
        ? buildA1ProductionCurriculum()
        : level === "A2"
          ? buildA2ProductionCurriculum()
          : level === "B1"
            ? buildB1ProductionCurriculum()
            : level === "B2"
              ? buildB2ProductionCurriculum()
              : level === "C1"
                ? buildC1ProductionCurriculum()
                : buildC2ProductionCurriculum();
    const manifest: AudioManifestItem[] = [];

    for (const lesson of bundle.lessons) {
      for (const block of lesson.contentBlocks) {
        const blockData = block.data as Record<string, unknown> | undefined;
        const capability = blockData?.capability as
          | { kind?: string; id?: string; modelText?: string; locale?: string; cefr?: LessonCefrLevel }
          | undefined;
        if (block.type === "interactive" && capability?.kind === "model_listening") {
          const text = capability.modelText || "";
          manifest.push({
            lessonId: lesson.id,
            moduleId: lesson.moduleId,
            capabilityId: capability.id || `${lesson.id}-listening`,
            modelText: text,
            characterCount: text.length,
            estimatedDurationSeconds: Math.max(3, Math.ceil(text.length / 14)),
            voice: DEFAULT_VOICE,
            locale: capability.locale || DEFAULT_LANGUAGE_CODE,
            cefrLevel: capability.cefr ?? level,
          });
        }
      }
    }

    return manifest;
  },

  generateA1AudioManifest(): AudioManifestItem[] {
    return this.generateCefrAudioManifest("A1");
  },
};
