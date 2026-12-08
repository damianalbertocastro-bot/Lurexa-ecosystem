import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import { getRawServiceAccountJson } from "./firebase-admin.server";
import { BusinessUsageService } from "./business-usage.server";
import { UsageLedgerService } from "./usage-ledger.server";
import { CAPABILITY_REGISTRY, type DialogueSpeakerTurn, type LessonCefrLevel } from "@lurexa/types";
import { QuotaEnforcementServerService } from "./core/quota-enforcement.server";
import { resolveAuthorizedCapability } from "./capability-enforcement.server";
import { resolveCefrSpeakingRate } from "./curriculum/curriculum-utils";

export type SpeechProvider = "google_chirp3_hd" | "google_neural2";

export interface SpeechGatewayInput {
  product: "LEARN" | "COACH" | "TEACH" | "ADMIN" | "STUDIO" | "INSIGHT";
  capabilityId: string;
  text: string;
  actorId: string;
  learnerId: string;
  organizationId: string;
  provider?: SpeechProvider;
  locale?: string;
  voice?: string;
  cefrLevel?: LessonCefrLevel;
  speakingRate?: number;
  speakers?: DialogueSpeakerTurn[];
}

type SpeechRequest = SpeechGatewayInput;

export const NEURAL2_DEFAULT_VOICES: Record<string, { primary: string; secondary: string }> = {
  "en-US": { primary: "en-US-Neural2-F", secondary: "en-US-Neural2-D" },
  "en-GB": { primary: "en-GB-Neural2-A", secondary: "en-GB-Neural2-B" },
  "en-AU": { primary: "en-AU-Neural2-A", secondary: "en-AU-Neural2-B" },
  "en-IN": { primary: "en-IN-Neural2-A", secondary: "en-IN-Neural2-B" },
  "es-US": { primary: "es-US-Neural2-A", secondary: "es-US-Neural2-B" },
  "es-DO": { primary: "es-US-Neural2-A", secondary: "es-US-Neural2-B" },
  "es-ES": { primary: "es-ES-Neural2-A", secondary: "es-ES-Neural2-B" },
};

export const CHIRP3_HD_DEFAULT_VOICES: Record<string, { primary: string; secondary: string }> = {
  "en-US": { primary: "en-US-Chirp3-HD-Aoede", secondary: "en-US-Chirp3-HD-Charon" },
  "en-GB": { primary: "en-GB-Chirp3-HD-Aoede", secondary: "en-GB-Chirp3-HD-Charon" },
  "en-AU": { primary: "en-AU-Chirp3-HD-Aoede", secondary: "en-AU-Chirp3-HD-Charon" },
  "en-IN": { primary: "en-IN-Chirp3-HD-Aoede", secondary: "en-IN-Chirp3-HD-Charon" },
  "es-US": { primary: "es-US-Chirp3-HD-Aoede", secondary: "es-US-Chirp3-HD-Charon" },
  "es-DO": { primary: "es-US-Chirp3-HD-Aoede", secondary: "es-US-Chirp3-HD-Charon" },
  "es-ES": { primary: "es-ES-Chirp3-HD-Aoede", secondary: "es-ES-Chirp3-HD-Charon" },
};

/**
 * Pure speech provider selector for Commercial v2.0:
 * - Single-speaker synthesis within a plan's Chirp 3: HD monthly allowance (Coach Plus mins 1–180,
 *   Ultra/Guided mins 1–180) uses `google_chirp3_hd`.
 * - Ultra/Guided mins 181–360 automatically step down to `google_neural2`.
 * - Multi-speaker SSML, Basic, Learn Plus, School Student Upgrade, and Teach Pro always use `google_neural2`.
 */
export function selectSpeechProvider(input: {
  chirp3HdVoiceMinutes: number;
  voiceMinutesUsedBefore: number;
  isMultiSpeakerSsml: boolean;
}): SpeechProvider {
  if (
    !input.isMultiSpeakerSsml
    && Number.isFinite(input.chirp3HdVoiceMinutes)
    && input.chirp3HdVoiceMinutes > 0
    && input.voiceMinutesUsedBefore < input.chirp3HdVoiceMinutes
  ) {
    return "google_chirp3_hd";
  }
  return "google_neural2";
}

function escapeXmlForSsml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clampSpeakingRate(rate: number): number {
  return Math.round(Math.max(0.65, Math.min(1.25, rate)) * 100) / 100;
}

function buildMultiSpeakerSsml(
  speakers: DialogueSpeakerTurn[],
  fallbackLocale: string,
  fallbackPrimaryVoice: string,
  fallbackSecondaryVoice: string,
): string {
  const speakerVoiceMap = new Map<string, string>();
  const fragments: string[] = [];

  for (const turn of speakers) {
    const cleanTurnText = turn.text.trim();
    if (!cleanTurnText) continue;
    let voiceName = turn.voice?.trim();
    if (!voiceName) {
      const existing = speakerVoiceMap.get(turn.name);
      if (existing) {
        voiceName = existing;
      } else {
        const turnLocale = turn.locale?.trim() || fallbackLocale;
        const pool = NEURAL2_DEFAULT_VOICES[turnLocale] ?? {
          primary: fallbackPrimaryVoice,
          secondary: fallbackSecondaryVoice,
        };
        voiceName = speakerVoiceMap.size % 2 === 0 ? pool.primary : pool.secondary;
        speakerVoiceMap.set(turn.name, voiceName);
      }
    }
    fragments.push(`<voice name="${escapeXmlForSsml(voiceName)}">${escapeXmlForSsml(cleanTurnText)}</voice>`);
  }

  return `<speak>${fragments.join('<break time="350ms"/>')}</speak>`;
}

function googleTtsClient(): TextToSpeechClient | null {
  const raw = getRawServiceAccountJson();
  if (!raw) return null;
  try {
    const account = JSON.parse(raw) as { project_id?: string; client_email?: string; private_key?: string };
    if (!account.project_id || !account.client_email || !account.private_key) return null;
    return new TextToSpeechClient({
      projectId: account.project_id,
      credentials: { client_email: account.client_email, private_key: account.private_key.replace(/\\n/g, "\n") },
    });
  } catch {
    return null;
  }
}

export const SpeechGateway = {
  async synthesize(input: SpeechRequest): Promise<{ bytes: ArrayBuffer; contentType: string; provider: SpeechProvider }> {
    if (!input.text.trim()) throw new Error("Speech text is required.");
    const capability = CAPABILITY_REGISTRY.find((entry) => entry.id === input.capabilityId);
    if (!capability || !capability.enabled || capability.product !== input.product) {
      throw new Error("Speech capability is not registered for this product.");
    }
    const entitlements = await resolveAuthorizedCapability({
      actorId: input.actorId,
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      product: input.product,
      capability,
    });

    const durationMinutes = Math.max(0.01, input.text.trim().length / 900);
    const businessApplied = await BusinessUsageService.consumeIfBusiness({
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      voiceMinutes: durationMinutes,
      product: input.product,
    });

    let voiceMinutesUsedBefore = 0;
    let chirp3HdAllowance =
      capability.speechProvider === "google_chirp3_hd"
        ? (entitlements.chirp3HdVoiceMinutes ?? 0)
        : 0;

    if (!businessApplied) {
      const quota = await QuotaEnforcementServerService.assertAndConsumeQuota({
        actorId: input.learnerId,
        product: input.product,
        organizationId: input.organizationId,
        usageType: "voice_minutes",
        unitsToConsume: durationMinutes,
      });
      if (!quota.allowed) throw new Error(quota.message || "Voice usage quota exceeded.");
      voiceMinutesUsedBefore = quota.voiceMinutesUsedBefore ?? Math.max(0, quota.currentUsage - durationMinutes);
      if (capability.speechProvider === "google_chirp3_hd" && typeof quota.chirp3HdVoiceMinutes === "number") {
        chirp3HdAllowance = quota.chirp3HdVoiceMinutes;
      }
    }

    const isMultiSpeakerSsml = Boolean(input.speakers && input.speakers.length > 1);
    const provider = selectSpeechProvider({
      chirp3HdVoiceMinutes: chirp3HdAllowance,
      voiceMinutesUsedBefore,
      isMultiSpeakerSsml,
    });

    if (input.provider && input.provider !== provider) {
      throw new Error("Requested speech provider is not permitted by the resolved entitlement.");
    }

    const resolvedSpeakingRate = clampSpeakingRate(
      typeof input.speakingRate === "number" && Number.isFinite(input.speakingRate)
        ? input.speakingRate
        : resolveCefrSpeakingRate(input.cefrLevel),
    );

    const client = googleTtsClient();
    if (!client) throw new Error("Google Cloud TTS provider is not configured for this runtime.");

    const languageCode = input.locale?.trim() || "en-US";
    const apiLanguageCode = languageCode === "es-DO" ? "es-US" : languageCode;

    let voiceName: string;
    let synthesisInput: { text: string } | { ssml: string };

    if (provider === "google_chirp3_hd") {
      const chirpVoices = CHIRP3_HD_DEFAULT_VOICES[languageCode] ?? CHIRP3_HD_DEFAULT_VOICES["en-US"]!;
      voiceName =
        input.voice?.trim()
        || (languageCode === "en-US" ? process.env.LUREXA_COACH_CHIRP3_VOICE?.trim() : undefined)
        || chirpVoices.primary;
      synthesisInput = { text: input.text.trim() };
    } else {
      const requestedVoice = input.voice?.trim();
      if (requestedVoice && /chirp3/i.test(requestedVoice)) {
        throw new Error("Requested Chirp 3: HD voice is not permitted by the resolved speech provider.");
      }
      const neuralVoices = NEURAL2_DEFAULT_VOICES[languageCode] ?? NEURAL2_DEFAULT_VOICES["en-US"]!;
      voiceName =
        requestedVoice
        || (languageCode === "en-US" ? process.env.LUREXA_LEARN_TTS_VOICE?.trim() : undefined)
        || neuralVoices.primary;
      synthesisInput = isMultiSpeakerSsml
        ? {
            ssml: buildMultiSpeakerSsml(
              input.speakers!,
              languageCode,
              voiceName,
              neuralVoices.secondary,
            ),
          }
        : { text: input.text.trim() };
    }

    const [response] = await client.synthesizeSpeech({
      input: synthesisInput,
      voice: { languageCode: apiLanguageCode, name: voiceName },
      audioConfig: { audioEncoding: "MP3", speakingRate: resolvedSpeakingRate },
    });
    if (!response.audioContent) throw new Error("Google Cloud TTS provider returned no audio.");

    const bytes = typeof response.audioContent === "string"
      ? Uint8Array.from(Buffer.from(response.audioContent, "base64"))
      : Uint8Array.from(response.audioContent);

    await UsageLedgerService.record({
      product: input.product,
      capabilityId: input.capabilityId,
      provider,
      organizationId: input.organizationId,
      userId: input.learnerId,
      entitlementSource: businessApplied ? "business_contract" : "individual_or_explicit",
      usage: { voiceMinutes: durationMinutes },
      providerModel: voiceName,
    });

    return { bytes: bytes.buffer, contentType: "audio/mpeg", provider };
  },
};
