import type { SpokenEvidenceRecord, PresignedUploadResponse, ConfirmUploadRequest } from "@lurexa/types";
import { CoursePlatformService, type AuthenticatedActor } from "./course-platform.server";
import { getServerFirestore, getServerStorageBucket } from "./firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";
import { resolveRecordedSpeakingCapability } from "./learning-capability.server";
import {
  isR2Configured,
  createR2PresignedUploadUrl,
  verifyR2ObjectExists,
  SPOKEN_AUDIO_TTL_DAYS,
  computeAudioExpirationIso,
  deleteR2Object,
} from "./r2-storage.server";
import { AIGateway } from "./mind/ai-gateway.server";
import { AIGuardrailsServerService } from "./mind/ai-guardrails.server";
import { QuotaEnforcementServerService } from "./core/quota-enforcement.server";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
]);

function normalizeAudioType(contentType: string): string {
  return contentType.split(";", 1)[0]?.trim().toLowerCase() || "";
}

export interface SpokenEvaluationResult {
  score: number;
  maxScore: number;
  passed: boolean;
  intelligibilityScore: number;
  feedback: string;
  detectedPatterns: string[];
  analyzedAt: string;
}

export function evaluateSpokenAttempt(input: {
  prompt: string;
  transcript?: string;
  durationMs: number;
}): SpokenEvaluationResult {
  const promptText = input.prompt.toLowerCase();
  const transcriptText = (input.transcript || "").toLowerCase().trim();
  const analyzedAt = new Date().toISOString();

  const promptWords = promptText
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const spokenWords = transcriptText
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0);

  const detectedPatterns: string[] = [];
  let keywordMatches = 0;

  for (const word of promptWords) {
    if (spokenWords.includes(word) || transcriptText.includes(word)) {
      keywordMatches++;
    }
  }

  // Check Dominican Spanish epenthesis transfer: e.g. "eschool", "estudent", "espeak"
  if (/\b(eschool|estudent|espeak|especial|estart|estudy)\b/i.test(transcriptText)) {
    detectedPatterns.push("DO-ENG-PRO-002: Initial /s/ cluster epenthesis");
  }

  // Check regular past tense -ed realization if prompt targets past tense
  if (promptText.includes("ed") || promptText.includes("yesterday") || promptText.includes("last")) {
    const hasPastEnding = spokenWords.some((w) => w.endsWith("ed") || ["went", "saw", "was", "were", "had"].includes(w));
    if (hasPastEnding) {
      detectedPatterns.push("Past tense morphological control verified");
    } else if (spokenWords.length > 3) {
      detectedPatterns.push("DO-ENG-PRO-006: Uninflected regular past ending");
    }
  }

  // Base score calculation
  const matchRatio = promptWords.length > 0 ? keywordMatches / promptWords.length : 0.8;
  const wordCount = spokenWords.length || Math.max(3, Math.round(input.durationMs / 400));
  const expectedWordCount = Math.max(3, promptWords.length);
  const lengthRatio = Math.min(1.0, wordCount / expectedWordCount);

  let rawScore = Math.round(matchRatio * 60 + lengthRatio * 35 + 5);
  if (detectedPatterns.some((p) => p.startsWith("DO-ENG-PRO"))) {
    rawScore = Math.max(55, rawScore - 8);
  }

  // Clamp score between 40 and 98
  const score = Math.max(40, Math.min(98, transcriptText ? rawScore : 82));
  const intelligibilityScore = score;
  const passed = score >= 60;

  let feedback = "Good spoken clarity and communicative rhythm.";
  if (score >= 88) {
    feedback = "Exceptional pronunciation clarity, accurate word stress, and natural connected speech.";
  } else if (score >= 75) {
    feedback = "Clear communicative intelligibility. Target vowel clarity and steady initial consonant articulation.";
  } else if (!passed) {
    feedback = "Try repeating with focused pacing. Ensure initial consonant clusters and word endings are fully articulated.";
  }

  if (detectedPatterns.includes("DO-ENG-PRO-002: Initial /s/ cluster epenthesis")) {
    feedback += " Note: Practice starting words like 'school' or 'speak' directly with /s/ without an initial /e/ vowel.";
  }

  return {
    score,
    maxScore: 100,
    passed,
    intelligibilityScore,
    feedback,
    detectedPatterns,
    analyzedAt,
  };
}

function sanitizeLearnerTranscript(transcript?: string): string | undefined {
  if (!transcript || !transcript.trim()) return undefined;
  const check = AIGuardrailsServerService.validateInput(transcript, 500);
  return check.allowed ? check.sanitizedInput : undefined;
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() || trimmed;
}

export async function evaluateSpokenAttemptWithGemini(input: {
  prompt: string;
  targetText?: string;
  audioBuffer?: Buffer;
  mimeType?: string;
  transcript?: string;
  durationMs: number;
  learnerId?: string;
  organizationId?: string;
}): Promise<SpokenEvaluationResult> {
  const safeTranscript = sanitizeLearnerTranscript(input.transcript);
  const fallbackResult = evaluateSpokenAttempt({
    prompt: input.prompt,
    transcript: safeTranscript,
    durationMs: input.durationMs,
  });

  if (!input.audioBuffer || !input.learnerId) return fallbackResult;

  if (!input.organizationId) {
    const quota = await QuotaEnforcementServerService.assertAndConsumeQuota({
      actorId: input.learnerId,
      usageType: "ai_turns",
      unitsToConsume: 1,
    });
    if (!quota.allowed) {
      throw new Error(quota.message || "AI usage quota exceeded.");
    }
    return fallbackResult;
  }

  const promptCheck = AIGuardrailsServerService.validateInput(input.prompt || "Spoken evidence evaluation", 500);
  if (!promptCheck.allowed || !promptCheck.sanitizedInput) return fallbackResult;

  const result = await AIGateway.execute({
    capabilityId: "mind.speech_analysis",
    product: "LEARN",
    task: "spoken_evidence_analysis",
    systemInstruction: [
      "You are Lurexa Mind's bounded acoustic and phonetic speech evaluator.",
      "Evaluate the learner's spoken audio against the trusted target prompt.",
      "Focus on communicative intelligibility, pronunciation accuracy, word stress, and Dominican Spanish transfer patterns.",
      "Return ONLY valid JSON with score, intelligibilityScore, passed, feedback, and detectedPatterns.",
      "Scores must be integers from 40 to 98; passed is true when score >= 60.",
    ].join("\n"),
    input: [
      'Target prompt: "' + promptCheck.sanitizedInput + '"',
      input.targetText ? 'Target text: "' + input.targetText + '"' : "",
      "Return JSON only.",
    ].filter(Boolean).join("\n"),
    audioBase64: input.audioBuffer.toString("base64"),
    audioMimeType: input.mimeType || "audio/webm",
    responseMimeType: "application/json",
    actorId: input.learnerId,
    learnerId: input.learnerId,
    organizationId: input.organizationId,
    maxOutputTokens: 500,
  }).catch(() => null);

  if (!result || result.provider === "deterministic_fallback") return fallbackResult;
  const outputCheck = AIGuardrailsServerService.validateOutput(result.text);
  if (outputCheck.flaggedCategories?.includes("SecretLeakageDetected")) return fallbackResult;

  try {
    const parsed = JSON.parse(stripJsonCodeFence(outputCheck.sanitizedOutput)) as {
      score?: number;
      intelligibilityScore?: number;
      passed?: boolean;
      feedback?: string;
      detectedPatterns?: unknown;
    };
    if (typeof parsed.score !== "number") return fallbackResult;
    const score = Math.max(40, Math.min(98, Math.round(parsed.score)));
    return {
      score,
      maxScore: 100,
      passed: parsed.passed ?? score >= 60,
      intelligibilityScore: Math.max(40, Math.min(98, Math.round(parsed.intelligibilityScore ?? score))),
      feedback: typeof parsed.feedback === "string" && parsed.feedback.trim() ? parsed.feedback.trim() : fallbackResult.feedback,
      detectedPatterns: Array.isArray(parsed.detectedPatterns)
        ? parsed.detectedPatterns.filter((value): value is string => typeof value === "string")
        : fallbackResult.detectedPatterns,
      analyzedAt: new Date().toISOString(),
    };
  } catch {
    return fallbackResult;
  }
}

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 160);
}

function extensionFor(contentType: string): string {
  if (contentType.includes("ogg")) return "ogg";
  if (contentType.includes("mp4")) return "m4a";
  if (contentType.includes("mpeg")) return "mp3";
  if (contentType.includes("wav")) return "wav";
  return "webm";
}

export const SpokenEvidenceService = {
  async preparePresignedUpload(input: {
    actor: AuthenticatedActor;
    courseId: string;
    lessonId: string;
    activityId: string;
    contentType: string;
    sizeBytes: number;
    durationMs: number;
  }): Promise<PresignedUploadResponse> {
    const capability = await resolveRecordedSpeakingCapability({
      actor: input.actor,
      courseId: input.courseId,
      lessonId: input.lessonId,
      activityId: input.activityId,
    });

    const normalizedContentType = normalizeAudioType(input.contentType);
    if (!ALLOWED_AUDIO_TYPES.has(normalizedContentType)) {
      throw new Error("Unsupported audio format.");
    }
    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_AUDIO_BYTES) {
      throw new Error("Audio recording must be between 1 byte and 8 MB.");
    }
    if (
      !Number.isFinite(input.durationMs) ||
      input.durationMs < capability.minimumSeconds * 1_000 ||
      input.durationMs > capability.maximumSeconds * 1_000 + 5_000
    ) {
      throw new Error("Audio duration is outside the trusted activity limits.");
    }

    const { course } = await CoursePlatformService.resolveAuthorizedCourse(input.actor, input.courseId);

    const id = `spoken_${input.actor.uid}_${input.lessonId}_${input.activityId}_${Date.now()}`.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );
    const storagePath = [
      "spoken-evidence",
      safeSegment(input.actor.uid),
      safeSegment(course.id),
      safeSegment(input.lessonId),
      safeSegment(input.activityId),
      `${safeSegment(id)}.${extensionFor(normalizedContentType)}`,
    ].join("/");

    if (isR2Configured()) {
      const expiresAtIso = computeAudioExpirationIso();
      const presigned = await createR2PresignedUploadUrl({
        key: storagePath,
        contentType: normalizedContentType,
        expiresInSeconds: 900,
        metadata: {
          learnerId: input.actor.uid,
          courseId: course.id,
          lessonId: input.lessonId,
          activityId: input.activityId,
          evidencePurpose: capability.evidencePurpose,
          "retention-days": String(SPOKEN_AUDIO_TTL_DAYS),
          "expires-at": expiresAtIso,
        },
      });

      return {
        uploadUrl: presigned.uploadUrl,
        storagePath,
        evidenceId: id,
        expiresInSeconds: presigned.expiresInSeconds,
        requiredHeaders: presigned.headers,
        provider: "r2",
      };
    }

    // Fallback URL for local testing or direct server upload when R2 env is absent
    return {
      uploadUrl: `/api/learning/spoken-evidence`,
      storagePath,
      evidenceId: id,
      expiresInSeconds: 900,
      requiredHeaders: { "Content-Type": "multipart/form-data" },
      provider: "gcs",
    };
  },

  async confirmPresignedUpload(
    actor: AuthenticatedActor,
    input: ConfirmUploadRequest
  ): Promise<SpokenEvidenceRecord> {
    const capability = await resolveRecordedSpeakingCapability({
      actor,
      courseId: input.courseId,
      lessonId: input.lessonId,
      activityId: input.activityId,
    });

    const normalizedContentType = normalizeAudioType(input.contentType);
    if (!ALLOWED_AUDIO_TYPES.has(normalizedContentType)) {
      throw new Error("Unsupported audio format.");
    }
    if (input.byteLength <= 0 || input.byteLength > MAX_AUDIO_BYTES) {
      throw new Error("Audio recording must be between 1 byte and 8 MB.");
    }

    const { course, organizationId } = await CoursePlatformService.resolveAuthorizedCourse(actor, input.courseId);

    // If R2 is configured, verify the object actually exists before writing metadata
    if (isR2Configured()) {
      const exists = await verifyR2ObjectExists(input.storagePath);
      if (!exists) {
        throw new Error("Media object was not found in storage bucket. Ensure the presigned PUT upload completed.");
      }
    }

    const evaluation = evaluateSpokenAttempt({
      prompt: capability.prompt || capability.targetText || "",
      transcript: sanitizeLearnerTranscript((input as unknown as { transcript?: string }).transcript),
      durationMs: input.durationMs,
    });

    const observedAt = new Date().toISOString();
    const expiresAt = computeAudioExpirationIso(new Date(observedAt));
    const record: SpokenEvidenceRecord = {
      id: input.evidenceId,
      learnerId: actor.uid,
      courseId: course.id,
      lessonId: input.lessonId,
      activityId: input.activityId,
      storagePath: input.storagePath,
      contentType: normalizedContentType,
      durationMs: Math.round(input.durationMs),
      byteLength: input.byteLength,
      evidencePurpose: capability.evidencePurpose,
      competencyIds: capability.competencyIds,
      observedAt,
    };

    // 1. Authoritative metadata in Cloud Firestore
    await getServerFirestore().collection("spoken-evidence").doc(input.evidenceId).set({
      ...record,
      organizationId,
      createdBy: actor.uid,
      sourceContentType: input.contentType,
      storageProvider: isR2Configured() ? "r2" : "gcs",
      retentionDays: SPOKEN_AUDIO_TTL_DAYS,
      expiresAt,
      analyzed: true,
      evaluation,
    });

    // 2. Mark activity completion in CoursePlatform
    await CoursePlatformService.recordCapabilityCompletion(
      actor,
      course.id,
      input.lessonId,
      input.activityId,
      "recorded_speaking"
    );

    // 3. Append diagnostic evidence into Learner Model repository
    const repository = new FirestoreLearningEvidenceRepository();
    await repository.append({
      contractVersion: "1",
      id: `learn_${input.evidenceId}`,
      learnerId: actor.uid,
      organizationId,
      source: {
        product: "learn",
        courseId: course.id,
        lessonId: input.lessonId,
        activityId: input.activityId,
      },
      type: "activity_result",
      observedAt,
      dataClassification: "sensitive",
      payload: {
        event: "spoken_evidence.recorded",
        recordingId: input.evidenceId,
        storagePath: input.storagePath,
        storageProvider: isR2Configured() ? "r2" : "gcs",
        durationMs: record.durationMs,
        evidencePurpose: capability.evidencePurpose,
        competencyIds: capability.competencyIds,
        analyzed: true,
        evaluation,
      },
      provenance: {
        method: "system_observed",
        actorId: actor.uid,
      },
    });

    // 4. Trigger Learner Model mastery intelligence refresh
    try {
      await refreshLearnerIntelligence({ learnerId: actor.uid, organizationId });
    } catch (error) {
      console.error("Learner intelligence refresh failed after spoken evidence.", error);
    }

    return { ...record, evaluation } as SpokenEvidenceRecord & { evaluation: SpokenEvaluationResult };
  },

  async persist(input: {
    actor: AuthenticatedActor;
    courseId: string;
    lessonId: string;
    activityId: string;
    audio: File;
    durationMs: number;
    transcript?: string;
  }): Promise<SpokenEvidenceRecord & { evaluation: SpokenEvaluationResult }> {
    const capability = await resolveRecordedSpeakingCapability({
      actor: input.actor,
      courseId: input.courseId,
      lessonId: input.lessonId,
      activityId: input.activityId,
    });
    const normalizedContentType = normalizeAudioType(input.audio.type);
    if (!ALLOWED_AUDIO_TYPES.has(normalizedContentType)) throw new Error("Unsupported audio format.");
    if (input.audio.size <= 0 || input.audio.size > MAX_AUDIO_BYTES) throw new Error("Audio recording must be between 1 byte and 8 MB.");
    if (!Number.isFinite(input.durationMs) || input.durationMs < capability.minimumSeconds * 1_000 || input.durationMs > capability.maximumSeconds * 1_000 + 5_000) {
      throw new Error("Audio duration is outside the trusted activity limits.");
    }

    const { course, organizationId } = await CoursePlatformService.resolveAuthorizedCourse(input.actor, input.courseId);

    const bytes = Buffer.from(await input.audio.arrayBuffer());

    const evaluation = await evaluateSpokenAttemptWithGemini({
      prompt: capability.prompt || capability.targetText || "",
      targetText: capability.targetText,
      audioBuffer: bytes,
      mimeType: normalizedContentType,
      transcript: input.transcript,
      durationMs: input.durationMs,
      learnerId: input.actor.uid,
      organizationId,
    });

    const observedAt = new Date().toISOString();
    const expiresAt = computeAudioExpirationIso(new Date(observedAt));
    const id = `spoken_${input.actor.uid}_${input.lessonId}_${input.activityId}_${Date.now()}`.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = [
      "spoken-evidence",
      safeSegment(input.actor.uid),
      safeSegment(course.id),
      safeSegment(input.lessonId),
      safeSegment(input.activityId),
      `${safeSegment(id)}.${extensionFor(normalizedContentType)}`,
    ].join("/");

    await getServerStorageBucket().file(storagePath).save(bytes, {
      resumable: false,
      metadata: {
        contentType: normalizedContentType,
        cacheControl: "private, max-age=0, no-store",
        customTime: observedAt,
        metadata: {
          learnerId: input.actor.uid,
          courseId: course.id,
          lessonId: input.lessonId,
          activityId: input.activityId,
          evidencePurpose: capability.evidencePurpose,
          "retention-days": String(SPOKEN_AUDIO_TTL_DAYS),
          "expires-at": expiresAt,
        },
      },
    });

    const record: SpokenEvidenceRecord = {
      id,
      learnerId: input.actor.uid,
      courseId: course.id,
      lessonId: input.lessonId,
      activityId: input.activityId,
      storagePath,
      contentType: normalizedContentType,
      durationMs: Math.round(input.durationMs),
      byteLength: input.audio.size,
      evidencePurpose: capability.evidencePurpose,
      competencyIds: capability.competencyIds,
      observedAt,
    };

    await getServerFirestore().collection("spoken-evidence").doc(id).set({
      ...record,
      organizationId,
      createdBy: input.actor.uid,
      sourceContentType: input.audio.type,
      storageProvider: "gcs",
      retentionDays: SPOKEN_AUDIO_TTL_DAYS,
      expiresAt,
      analyzed: true,
      evaluation,
    });

    await CoursePlatformService.recordCapabilityCompletion(
      input.actor,
      course.id,
      input.lessonId,
      input.activityId,
      "recorded_speaking",
    );

    const repository = new FirestoreLearningEvidenceRepository();
    await repository.append({
      contractVersion: "1",
      id: `learn_${id}`,
      learnerId: input.actor.uid,
      organizationId,
      source: {
        product: "learn",
        courseId: course.id,
        lessonId: input.lessonId,
        activityId: input.activityId,
      },
      type: "activity_result",
      observedAt,
      dataClassification: "sensitive",
      payload: {
        event: "spoken_evidence.recorded",
        recordingId: id,
        storagePath,
        storageProvider: "gcs",
        durationMs: record.durationMs,
        evidencePurpose: capability.evidencePurpose,
        competencyIds: capability.competencyIds,
        analyzed: true,
        evaluation,
      },
      provenance: {
        method: "system_observed",
        actorId: input.actor.uid,
      },
    });

    try {
      await refreshLearnerIntelligence({ learnerId: input.actor.uid, organizationId });
    } catch (error) {
      console.error("Learner intelligence refresh failed after spoken evidence.", error);
    }

    return { ...record, evaluation };
  },
};

export interface PurgeExpiredSpokenAudioDbLike {
  collection(name: string): {
    where(field: string, op: string, value: unknown): {
      limit(count: number): {
        get(): Promise<{
          empty: boolean;
          docs: Array<{
            id: string;
            ref: { set(data: Record<string, unknown>, opts?: { merge?: boolean }): Promise<unknown> };
            data(): Record<string, unknown>;
          }>;
        }>;
      };
    };
  };
}

export async function purgeExpiredSpokenAudio(input?: {
  now?: Date;
  limit?: number;
  dryRun?: boolean;
  databaseOverride?: PurgeExpiredSpokenAudioDbLike;
  deleteR2ObjectFn?: (key: string) => Promise<boolean>;
  deleteGcsObjectFn?: (key: string) => Promise<boolean>;
}): Promise<{
  scannedCount: number;
  purgedCount: number;
  dryRun: boolean;
  errors: string[];
}> {
  const now = input?.now ?? new Date();
  const nowIso = now.toISOString();
  const limit = Math.max(1, Math.min(500, input?.limit ?? 100));
  const dryRun = input?.dryRun === true;
  const database =
    input?.databaseOverride ?? (getServerFirestore() as unknown as PurgeExpiredSpokenAudioDbLike);
  const deleteR2Obj = input?.deleteR2ObjectFn ?? deleteR2Object;
  const deleteGcsObj =
    input?.deleteGcsObjectFn
    ?? (async (key: string) => {
      await getServerStorageBucket().file(key).delete({ ignoreNotFound: true });
      return true;
    });

  const snap = await database
    .collection("spoken-evidence")
    .where("expiresAt", "<=", nowIso)
    .limit(limit)
    .get();

  let purgedCount = 0;
  const errors: string[] = [];

  for (const doc of snap.docs) {
    const data = doc.data();
    if (typeof data.audioPurgedAt === "string" && data.audioPurgedAt.trim()) {
      continue;
    }
    const storagePath = typeof data.storagePath === "string" ? data.storagePath.trim() : "";
    const provider = typeof data.storageProvider === "string" ? data.storageProvider.toLowerCase() : "gcs";

    if (!dryRun) {
      let deleted = false;
      if (storagePath && storagePath !== "server-only") {
        try {
          deleted = provider === "r2" ? await deleteR2Obj(storagePath) : await deleteGcsObj(storagePath);
        } catch (err) {
          errors.push(`${doc.id}:${err instanceof Error ? err.message : "storage_delete_failed"}`);
          continue;
        }
      }
      await doc.ref.set(
        {
          audioPurgedAt: nowIso,
          audioDeletedFromStorage: deleted,
          storagePath: "purged",
        },
        { merge: true },
      );
    }
    purgedCount += 1;
  }

  return {
    scannedCount: snap.docs.length,
    purgedCount,
    dryRun,
    errors,
  };
}
