import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import { getRawServiceAccountJson } from "./firebase-admin.server";
import { BusinessUsageService } from "./business-usage.server";
import { UsageLedgerService } from "./usage-ledger.server";
import { CAPABILITY_REGISTRY, type DialogueSpeakerTurn, type LessonCefrLevel } from "@lurexa/types";
import { QuotaEnforcementServerService } from "./core/quota-enforcement.server";
import { resolveAuthorizedCapability } from "./capability-enforcement.server";
import { resolveCefrSpeakingRate } from "./curriculum/curriculum-utils";

type SpeechProvider = "standard" | "elevenlabs";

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

const LOCALE_DEFAULT_VOICES: Record<string, { primary: string; secondary: string }> = {
  "en-US": { primary: "en-US-Neural2-F", secondary: "en-US-Neural2-D" },
  "en-GB": { primary: "en-GB-Neural2-A", secondary: "en-GB-Neural2-B" },
  "en-AU": { primary: "en-AU-Neural2-A", secondary: "en-AU-Neural2-B" },
  "en-IN": { primary: "en-IN-Neural2-A", secondary: "en-IN-Neural2-B" },
  "es-US": { primary: "es-US-Neural2-A", secondary: "es-US-Neural2-B" },
  "es-DO": { primary: "es-US-Neural2-A", secondary: "es-US-Neural2-B" },
  "es-ES": { primary: "es-ES-Neural2-A", secondary: "es-ES-Neural2-B" },
};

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
        const pool = LOCALE_DEFAULT_VOICES[turnLocale] ?? {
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

function standardClient(): TextToSpeechClient | null {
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
    const premiumVoiceAllowed =
      entitlements.capabilities.includes("premium_voice")
      && (input.capabilityId === "coach.premium_voice" || input.capabilityId === "learn.curriculum_audio");
    const provider: SpeechProvider = premiumVoiceAllowed ? "elevenlabs" : "standard";

    if (input.provider && input.provider !== provider) {
      throw new Error("Requested speech provider is not permitted by the resolved entitlement.");
    }

    const durationMinutes = Math.max(0.01, input.text.trim().length / 900);
    const businessApplied = await BusinessUsageService.consumeIfBusiness({
      learnerId: input.learnerId,
      organizationId: input.organizationId,
      voiceMinutes: durationMinutes,
      product: input.product,
    });
    if (!businessApplied) {
      const quota = await QuotaEnforcementServerService.assertAndConsumeQuota({
        actorId: input.learnerId,
        usageType: "voice_minutes",
        unitsToConsume: durationMinutes,
      });
      if (!quota.allowed) throw new Error(quota.message || "Voice usage quota exceeded.");
    }

    const resolvedSpeakingRate = clampSpeakingRate(
      typeof input.speakingRate === "number" && Number.isFinite(input.speakingRate)
        ? input.speakingRate
        : resolveCefrSpeakingRate(input.cefrLevel),
    );

    if (provider === "elevenlabs") {
      const key = process.env.ELEVENLABS_API_KEY?.trim();
      const voiceId = process.env.LUREXA_ELEVENLABS_VOICE_ID?.trim();
      if (!key || !voiceId) throw new Error("ElevenLabs is entitled but not configured for this runtime.");

      const elevenText = input.speakers && input.speakers.length > 0
        ? input.speakers.map((turn) => turn.text.trim()).filter(Boolean).join(" ... ")
        : input.text.trim();

      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "xi-api-key": key },
        body: JSON.stringify({
          text: elevenText,
          model_id: process.env.LUREXA_ELEVENLABS_MODEL_ID?.trim() || "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.78,
            speed: resolvedSpeakingRate,
          },
        }),
      });
      if (!response.ok) throw new Error(`ElevenLabs request failed (${response.status}).`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      await UsageLedgerService.record({
        product: input.product,
        capabilityId: input.capabilityId,
        provider,
        organizationId: input.organizationId,
        userId: input.learnerId,
        entitlementSource: businessApplied ? "business_contract" : "individual_or_explicit",
        usage: { voiceMinutes: durationMinutes },
        providerModel: process.env.LUREXA_ELEVENLABS_MODEL_ID?.trim() || "eleven_multilingual_v2",
      });
      return { bytes: bytes.buffer, contentType: "audio/mpeg", provider };
    }

    const client = standardClient();
    if (!client) throw new Error("Standard speech provider is not configured for this runtime.");
    const languageCode = input.locale?.trim() || "en-US";
    const localeVoices = LOCALE_DEFAULT_VOICES[languageCode] ?? LOCALE_DEFAULT_VOICES["en-US"]!;
    const voiceName = input.voice?.trim()
      || (languageCode === "en-US" ? process.env.LUREXA_LEARN_TTS_VOICE?.trim() : undefined)
      || localeVoices.primary;
    const synthesisInput = input.speakers && input.speakers.length > 1
      ? {
          ssml: buildMultiSpeakerSsml(
            input.speakers,
            languageCode,
            voiceName,
            localeVoices.secondary,
          ),
        }
      : { text: input.text.trim() };

    const [response] = await client.synthesizeSpeech({
      input: synthesisInput,
      voice: { languageCode: languageCode === "es-DO" ? "es-US" : languageCode, name: voiceName },
      audioConfig: { audioEncoding: "MP3", speakingRate: resolvedSpeakingRate },
    });
    if (!response.audioContent) throw new Error("Standard speech provider returned no audio.");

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
    });
    return { bytes: bytes.buffer, contentType: "audio/mpeg", provider };
  },
};
