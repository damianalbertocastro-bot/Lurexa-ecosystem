import { createSign } from "node:crypto";
import { getRawServiceAccountJson } from "./firebase-admin.server";
import { BusinessUsageService } from "./business-usage.server";
import { UsageLedgerService } from "./usage-ledger.server";
import { CAPABILITY_REGISTRY, type DialogueSpeakerTurn, type LessonCefrLevel } from "@lurexa/types";
import { QuotaEnforcementServerService } from "./core/quota-enforcement.server";
import { resolveAuthorizedCapability } from "./capability-enforcement.server";
import { resolveCefrSpeakingRate } from "./curriculum/curriculum-utils";
import { buildTtsCacheKey, getMediaCacheHeaders } from "./media-edge-cache.server";
import {
  getCachedObjectFromR2,
  putCachedObjectToR2,
  type CloudflareR2BucketBinding,
} from "./r2-storage.server";

export type SpeechProvider = "google_chirp3_hd" | "google_neural2";

export type SpeechCachePolicy = "shared_curriculum" | "none";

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
  cachePolicy?: SpeechCachePolicy;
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

const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
const GOOGLE_TTS_SYNTHESIZE_URL = "https://texttospeech.googleapis.com/v1/text:synthesize";
const TTS_REQUEST_TIMEOUT_MS = 10_000;
const TTS_RETRY_DELAY_MS = 300;
const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);

interface GoogleTtsServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cachedTtsToken: { clientEmail: string; accessToken: string; expiresAtMs: number } | null = null;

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

export function estimateTtsCostUsd(
  provider: SpeechProvider,
  characterCount: number,
  cacheHit: boolean,
): number {
  if (cacheHit || characterCount <= 0) return 0;
  const ratePerChar = provider === "google_chirp3_hd" ? 0.00003 : 0.000016;
  return Number((characterCount * ratePerChar).toFixed(6));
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

function parseGoogleTtsCredentials(raw?: string | null): GoogleTtsServiceAccount | null {
  if (!raw?.trim()) return null;
  try {
    const account = JSON.parse(raw) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (!account.project_id || !account.client_email || !account.private_key) {
      return null;
    }
    return {
      project_id: account.project_id,
      client_email: account.client_email,
      private_key: account.private_key.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
}

function createSignedJwt(credentials: GoogleTtsServiceAccount, nowSec: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: credentials.client_email,
      scope: GOOGLE_CLOUD_PLATFORM_SCOPE,
      aud: GOOGLE_OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  ).toString("base64url");

  const signingInput = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(credentials.private_key, "base64url");
  return `${signingInput}.${signature}`;
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function defaultSleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function getGoogleTtsAccessToken(
  credentials: GoogleTtsServiceAccount,
  fetchImpl: typeof fetch,
  useTokenCache: boolean,
): Promise<string> {
  const nowMs = Date.now();
  if (
    useTokenCache
    && cachedTtsToken
    && cachedTtsToken.clientEmail === credentials.client_email
    && cachedTtsToken.expiresAtMs - 60_000 > nowMs
  ) {
    return cachedTtsToken.accessToken;
  }

  const assertion = createSignedJwt(credentials, Math.floor(nowMs / 1000));
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });

  const response = await fetchWithTimeout(
    fetchImpl,
    GOOGLE_OAUTH_TOKEN_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    },
    TTS_REQUEST_TIMEOUT_MS,
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(`Google OAuth2 token exchange failed (${response.status}): ${errorText.slice(0, 240)}`);
  }

  const json = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new Error("Google OAuth2 token response omitted access_token.");
  }

  const expiresInSec = typeof json.expires_in === "number" && json.expires_in > 0 ? json.expires_in : 3600;
  if (useTokenCache) {
    cachedTtsToken = {
      clientEmail: credentials.client_email,
      accessToken: json.access_token,
      expiresAtMs: nowMs + expiresInSec * 1000,
    };
  }
  return json.access_token;
}

function toExactArrayBuffer(source: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(source.byteLength);
  copy.set(source);
  return copy.buffer;
}

export interface SynthesizeGoogleTtsRestOptions {
  provider: SpeechProvider;
  languageCode: string;
  voiceName: string;
  synthesisInput: { text: string } | { ssml: string };
  speakingRate: number;
  cachePolicy: SpeechCachePolicy;
  rawServiceAccountJson?: string | null;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  getCached?: (key: string) => Promise<{ bytes: Uint8Array; contentType?: string } | null>;
  putCached?: (key: string, bytes: Uint8Array, contentType: string, cacheControl: string) => Promise<boolean>;
  r2Bucket?: CloudflareR2BucketBinding;
}

export interface SynthesizeGoogleTtsRestResult {
  bytes: ArrayBuffer;
  contentType: string;
  provider: SpeechProvider;
  cacheHit: boolean;
  cacheKey?: string;
  latencyMs: number;
  estimatedCostUsd: number;
}

/**
 * Edge-safe Google Cloud Text-to-Speech synthesis using RS256 JWT OAuth2 + REST `fetch`,
 * with bounded timeout, single retry for transient 429/5xx/network failures, and optional
 * shared R2 curriculum audio caching.
 */
export async function synthesizeGoogleTtsRestWithCache(
  options: SynthesizeGoogleTtsRestOptions,
): Promise<SynthesizeGoogleTtsRestResult> {
  const startedAt = Date.now();
  const textOrSsml = "ssml" in options.synthesisInput ? options.synthesisInput.ssml : options.synthesisInput.text;
  const cacheKey =
    options.cachePolicy === "shared_curriculum"
      ? buildTtsCacheKey({
          provider: options.provider,
          voiceName: options.voiceName,
          languageCode: options.languageCode,
          speakingRate: options.speakingRate,
          textOrSsml,
        })
      : undefined;

  if (cacheKey) {
    const cached = options.getCached
      ? await options.getCached(cacheKey)
      : await getCachedObjectFromR2(cacheKey, { r2Bucket: options.r2Bucket });
    if (cached && cached.bytes.byteLength > 0) {
      return {
        bytes: toExactArrayBuffer(cached.bytes),
        contentType: cached.contentType || "audio/mpeg",
        provider: options.provider,
        cacheHit: true,
        cacheKey,
        latencyMs: Date.now() - startedAt,
        estimatedCostUsd: 0,
      };
    }
  }

  const credentials = parseGoogleTtsCredentials(
    options.rawServiceAccountJson === undefined ? getRawServiceAccountJson() : options.rawServiceAccountJson,
  );
  if (!credentials) {
    throw new Error("Google Cloud TTS provider is not configured for this runtime.");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;
  const timeoutMs = options.timeoutMs ?? TTS_REQUEST_TIMEOUT_MS;
  const useTokenCache = !options.fetchImpl;
  const accessToken = await getGoogleTtsAccessToken(credentials, fetchImpl, useTokenCache);

  const requestBody = JSON.stringify({
    input: options.synthesisInput,
    voice: { languageCode: options.languageCode, name: options.voiceName },
    audioConfig: { audioEncoding: "MP3", speakingRate: options.speakingRate },
  });

  let response: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const candidate = await fetchWithTimeout(
        fetchImpl,
        GOOGLE_TTS_SYNTHESIZE_URL,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            "x-goog-user-project": credentials.project_id,
          },
          body: requestBody,
        },
        timeoutMs,
      );

      if (candidate.ok) {
        response = candidate;
        break;
      }

      if (RETRYABLE_HTTP_STATUSES.has(candidate.status) && attempt === 0) {
        await sleepImpl(TTS_RETRY_DELAY_MS);
        continue;
      }

      const errorText = await candidate.text().catch(() => "");
      throw new Error(`Google Cloud TTS request failed (${candidate.status}): ${errorText.slice(0, 240)}`);
    } catch (caught) {
      lastError = caught;
      const isNonRetryableHttp =
        caught instanceof Error && caught.message.startsWith("Google Cloud TTS request failed (");
      if (isNonRetryableHttp || attempt === 1) {
        throw caught;
      }
      await sleepImpl(TTS_RETRY_DELAY_MS);
    }
  }

  if (!response) {
    throw lastError instanceof Error ? lastError : new Error("Google Cloud TTS request failed.");
  }

  const json = (await response.json()) as { audioContent?: string };
  if (!json.audioContent) {
    throw new Error("Google Cloud TTS provider returned no audio.");
  }

  const decoded = Buffer.from(json.audioContent, "base64");
  const bytes = new Uint8Array(decoded.byteLength);
  bytes.set(decoded);
  if (bytes.byteLength === 0) {
    throw new Error("Google Cloud TTS provider returned no audio.");
  }

  if (cacheKey) {
    const cacheControl = getMediaCacheHeaders("tts_synthesized").cacheControl;
    if (options.putCached) {
      await options.putCached(cacheKey, bytes, "audio/mpeg", cacheControl).catch(() => false);
    } else {
      await putCachedObjectToR2(cacheKey, bytes, "audio/mpeg", {
        cacheControl,
        metadata: { provider: options.provider, voice: options.voiceName },
        r2Bucket: options.r2Bucket,
      }).catch(() => false);
    }
  }

  return {
    bytes: bytes.buffer,
    contentType: "audio/mpeg",
    provider: options.provider,
    cacheHit: false,
    cacheKey,
    latencyMs: Date.now() - startedAt,
    estimatedCostUsd: estimateTtsCostUsd(options.provider, textOrSsml.length, false),
  };
}

function resolveVoiceAndSynthesisInput(input: {
  provider: SpeechProvider;
  text: string;
  locale?: string;
  voice?: string;
  speakers?: DialogueSpeakerTurn[];
  isMultiSpeakerSsml: boolean;
}): {
  apiLanguageCode: string;
  voiceName: string;
  synthesisInput: { text: string } | { ssml: string };
} {
  const languageCode = input.locale?.trim() || "en-US";
  const apiLanguageCode = languageCode === "es-DO" ? "es-US" : languageCode;

  if (input.provider === "google_chirp3_hd") {
    const chirpVoices = CHIRP3_HD_DEFAULT_VOICES[languageCode] ?? CHIRP3_HD_DEFAULT_VOICES["en-US"]!;
    const voiceName =
      input.voice?.trim()
      || (languageCode === "en-US" ? process.env.LUREXA_COACH_CHIRP3_VOICE?.trim() : undefined)
      || chirpVoices.primary;
    return {
      apiLanguageCode,
      voiceName,
      synthesisInput: { text: input.text.trim() },
    };
  }

  const requestedVoice = input.voice?.trim();
  if (requestedVoice && /chirp3/i.test(requestedVoice)) {
    throw new Error("Requested Chirp 3: HD voice is not permitted by the resolved speech provider.");
  }
  const neuralVoices = NEURAL2_DEFAULT_VOICES[languageCode] ?? NEURAL2_DEFAULT_VOICES["en-US"]!;
  const voiceName =
    requestedVoice
    || (languageCode === "en-US" ? process.env.LUREXA_LEARN_TTS_VOICE?.trim() : undefined)
    || neuralVoices.primary;
  const synthesisInput = input.isMultiSpeakerSsml
    ? {
        ssml: buildMultiSpeakerSsml(
          input.speakers!,
          languageCode,
          voiceName,
          neuralVoices.secondary,
        ),
      }
    : { text: input.text.trim() };
  return { apiLanguageCode, voiceName, synthesisInput };
}

export const SpeechGateway = {
  async synthesize(
    input: SpeechRequest,
  ): Promise<{ bytes: ArrayBuffer; contentType: string; provider: SpeechProvider; cacheHit?: boolean }> {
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

    const isMultiSpeakerSsml = Boolean(input.speakers && input.speakers.length > 1);
    const cachePolicy: SpeechCachePolicy =
      input.cachePolicy ?? (input.capabilityId === "learn.curriculum_audio" ? "shared_curriculum" : "none");
    const resolvedSpeakingRate = clampSpeakingRate(
      typeof input.speakingRate === "number" && Number.isFinite(input.speakingRate)
        ? input.speakingRate
        : resolveCefrSpeakingRate(input.cefrLevel),
    );

    // Check shared curriculum R2 cache before deducting voice quota so replays incur zero cost and zero quota charge.
    if (cachePolicy === "shared_curriculum" && capability.speechProvider !== "google_chirp3_hd") {
      if (input.provider && input.provider !== "google_neural2") {
        throw new Error("Requested speech provider is not permitted by the resolved entitlement.");
      }
      const { apiLanguageCode, voiceName, synthesisInput } = resolveVoiceAndSynthesisInput({
        provider: "google_neural2",
        text: input.text,
        locale: input.locale,
        voice: input.voice,
        speakers: input.speakers,
        isMultiSpeakerSsml,
      });
      const textOrSsml = "ssml" in synthesisInput ? synthesisInput.ssml : synthesisInput.text;
      const cacheKey = buildTtsCacheKey({
        provider: "google_neural2",
        voiceName,
        languageCode: apiLanguageCode,
        speakingRate: resolvedSpeakingRate,
        textOrSsml,
      });
      const startedAt = Date.now();
      const cached = await getCachedObjectFromR2(cacheKey);
      if (cached && cached.bytes.byteLength > 0) {
        await UsageLedgerService.record({
          product: input.product,
          capabilityId: input.capabilityId,
          provider: "google_neural2",
          organizationId: input.organizationId,
          userId: input.learnerId,
          entitlementSource: "shared_r2_cache",
          usage: { voiceMinutes: 0 },
          providerModel: voiceName,
          latencyMs: Date.now() - startedAt,
          outcome: "success",
          estimatedCostUsd: 0,
        }).catch(() => undefined);
        return {
          bytes: toExactArrayBuffer(cached.bytes),
          contentType: cached.contentType || "audio/mpeg",
          provider: "google_neural2",
          cacheHit: true,
        };
      }
    }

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

    const provider = selectSpeechProvider({
      chirp3HdVoiceMinutes: chirp3HdAllowance,
      voiceMinutesUsedBefore,
      isMultiSpeakerSsml,
    });

    if (input.provider && input.provider !== provider) {
      throw new Error("Requested speech provider is not permitted by the resolved entitlement.");
    }

    const { apiLanguageCode, voiceName, synthesisInput } = resolveVoiceAndSynthesisInput({
      provider,
      text: input.text,
      locale: input.locale,
      voice: input.voice,
      speakers: input.speakers,
      isMultiSpeakerSsml,
    });

    const attemptStart = Date.now();
    try {
      const result = await synthesizeGoogleTtsRestWithCache({
        provider,
        languageCode: apiLanguageCode,
        voiceName,
        synthesisInput,
        speakingRate: resolvedSpeakingRate,
        cachePolicy,
      });

      await UsageLedgerService.record({
        product: input.product,
        capabilityId: input.capabilityId,
        provider,
        organizationId: input.organizationId,
        userId: input.learnerId,
        entitlementSource: result.cacheHit
          ? "shared_r2_cache"
          : businessApplied
            ? "business_contract"
            : "individual_or_explicit",
        usage: { voiceMinutes: result.cacheHit ? 0 : durationMinutes },
        providerModel: voiceName,
        latencyMs: result.latencyMs,
        outcome: "success",
        estimatedCostUsd: result.estimatedCostUsd,
      });

      return {
        bytes: result.bytes,
        contentType: result.contentType,
        provider: result.provider,
        cacheHit: result.cacheHit,
      };
    } catch (caught) {
      await UsageLedgerService.record({
        product: input.product,
        capabilityId: input.capabilityId,
        provider,
        organizationId: input.organizationId,
        userId: input.learnerId,
        entitlementSource: businessApplied ? "business_contract" : "individual_or_explicit",
        usage: { voiceMinutes: 0 },
        providerModel: voiceName,
        latencyMs: Date.now() - attemptStart,
        outcome: "provider_failure",
        estimatedCostUsd: 0,
      }).catch(() => undefined);
      throw caught;
    }
  },
};
