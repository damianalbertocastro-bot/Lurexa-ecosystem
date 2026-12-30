import { FieldValue } from "firebase-admin/firestore";
import { getRawServiceAccountJson, getServerFirebaseAuth, getServerFirestore } from "./firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "./learner-firestore.server";
import { refreshLearnerIntelligence } from "./learner-intelligence-pipeline.server";
import { parseLearningCapability, readLearningCapability } from "./learning-capability-validation";
import { buildA1ProductionCurriculum } from "./a1-production-curriculum.server";
import { buildA2ProductionCurriculum } from "./a2-production-curriculum.server";
import { buildB1ProductionCurriculum } from "./b1-production-curriculum.server";
import { buildB2ProductionCurriculum } from "./b2-production-curriculum.server";
import { buildC1ProductionCurriculum } from "./c1-production-curriculum.server";
import { buildC2ProductionCurriculum } from "./c2-production-curriculum.server";
import {
  buildSpecializedTrackCourseBundle,
  ensureSpecializedTrackInFirestore,
  isSpecializedTrackCourseId,
} from "./specialized-tracks-runtime.server";
import { assertSpecializedTrackAccess } from "./specialized-tracks-access.server";
import { a1StarterCourse } from "./self-paced-onboarding.server";
import type {
  CefrLevel,
  ContentBlock,
  Course,
  LearnerLearningActivity,
  LearnerLearningActivityContentBlockData,
  LearnerQuizContentBlockData,
  LearningActivity,
  LearningEvidenceType,
  Lesson,
  LessonStage,
  Module,
  QuizContentBlockData,
  StudentProgress,
} from "@lurexa/types";

type TeacherRole = "owner" | "admin" | "teacher";

export interface AuthenticatedActor {
  uid: string;
  email: string | null;
  role?: string | null;
  teachReviewer?: boolean;
  teachAssessor?: boolean;
  educatorQualificationReviewer?: boolean;
}

export interface SandboxedGuestTokenPayload {
  uid: string;
  scope: "coach_preview";
  iat: number;
  exp: number;
  maxTurns: number;
}

const GOOGLE_SECURETOKEN_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const SANDBOXED_PREVIEW_PREFIX = "lurexa_preview";
const DEFAULT_PREVIEW_TTL_SECONDS = 15 * 60;
const DEFAULT_PREVIEW_MAX_TURNS = 6;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

interface CachedFirebaseJwks {
  keys: Map<string, CryptoKey>;
  fetchedAtMs: number;
  expiresAtMs: number;
}

let cachedFirebaseJwks: CachedFirebaseJwks | null = null;
let ephemeralPreviewSecret: Uint8Array<ArrayBuffer> | null = null;
let cachedPreviewHmacKey: { fingerprint: string; key: CryptoKey } | null = null;

function utf8ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const view = new Uint8Array(buffer);
  view.set(encoded);
  return view;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  if (!input || !BASE64URL_PATTERN.test(input)) {
    throw new Error("Invalid base64url encoding.");
  }
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const bytes = base64UrlToBytes(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

function resolveFirebaseProjectId(): string {
  const rawServiceAccount = getRawServiceAccountJson();
  if (rawServiceAccount) {
    try {
      const parsed = JSON.parse(rawServiceAccount) as { project_id?: unknown };
      if (typeof parsed.project_id === "string" && parsed.project_id.trim()) {
        return parsed.project_id.trim();
      }
    } catch {
      // Fall through to discrete project ID environment variables
    }
  }
  return (
    process.env.FIREBASE_PROJECT_ID?.trim()
    || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()
    || process.env.GCLOUD_PROJECT?.trim()
    || "lurexa-app"
  );
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 300;
  const match = cacheControl.match(/max-age\s*=\s*(\d+)/i);
  if (!match || !match[1]) return 300;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 300;
  return Math.max(60, Math.min(parsed, 86_400));
}

async function loadFirebaseJwks(forceRefresh: boolean = false): Promise<Map<string, CryptoKey>> {
  const nowMs = Date.now();
  if (!forceRefresh && cachedFirebaseJwks && cachedFirebaseJwks.expiresAtMs > nowMs) {
    return cachedFirebaseJwks.keys;
  }

  const response = await fetch(GOOGLE_SECURETOKEN_JWKS_URL, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Unable to fetch Firebase public JWK set (HTTP ${response.status}).`);
  }

  const body = (await response.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error("Firebase public JWK set did not contain signing keys.");
  }

  const importedKeys = new Map<string, CryptoKey>();
  for (const jwk of body.keys) {
    if (jwk.kty !== "RSA" || typeof jwk.kid !== "string" || !jwk.kid) continue;
    const cryptoKey = await globalThis.crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    importedKeys.set(jwk.kid, cryptoKey);
  }

  if (importedKeys.size === 0) {
    throw new Error("Firebase public JWK set contained no usable RSA keys.");
  }

  const maxAgeSeconds = parseMaxAgeSeconds(response.headers.get("cache-control"));
  cachedFirebaseJwks = {
    keys: importedKeys,
    fetchedAtMs: nowMs,
    expiresAtMs: nowMs + maxAgeSeconds * 1_000,
  };
  return importedKeys;
}

function isEdgeAdminCompatibilityError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes("unenv")
    || message.includes("https.request")
    || message.includes("not implemented")
    || message.includes("not extensible")
    || message.includes("default credentials")
  );
}

/**
 * Cryptographically verifies a Firebase ID token (RS256) against Google's
 * SecureToken JWKS endpoint using WebCrypto. Never decodes unverified tokens.
 */
async function verifyFirebaseIdTokenWithWebCrypto(rawToken: string): Promise<AuthenticatedActor> {
  const parts = rawToken.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error("Authentication is required.");
  }
  const [headerSegment, payloadSegment, signatureSegment] = parts;

  let header: { alg?: unknown; kid?: unknown };
  let payload: {
    aud?: unknown;
    iss?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    sub?: unknown;
    user_id?: unknown;
    email?: unknown;
    role?: unknown;
    teachReviewer?: unknown;
    teachAssessor?: unknown;
    educatorQualificationReviewer?: unknown;
  };
  try {
    header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerSegment);
    payload = decodeBase64UrlJson<typeof payload>(payloadSegment);
  } catch {
    throw new Error("Authentication is required.");
  }

  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid.trim()) {
    throw new Error("Authentication is required.");
  }

  const projectId = resolveFirebaseProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSeconds = Math.floor(Date.now() / 1_000);

  if (
    payload.aud !== projectId
    || payload.iss !== expectedIssuer
    || typeof payload.exp !== "number"
    || !Number.isFinite(payload.exp)
    || payload.exp <= nowSeconds
    || typeof payload.iat !== "number"
    || !Number.isFinite(payload.iat)
    || payload.iat > nowSeconds + 300
    || typeof payload.sub !== "string"
    || payload.sub.trim().length === 0
    || payload.sub.length > 128
  ) {
    throw new Error("Authentication is required.");
  }

  if (payload.auth_time !== undefined) {
    if (
      typeof payload.auth_time !== "number"
      || !Number.isFinite(payload.auth_time)
      || payload.auth_time > nowSeconds + 300
    ) {
      throw new Error("Authentication is required.");
    }
  }

  if (payload.user_id !== undefined && payload.user_id !== payload.sub) {
    throw new Error("Authentication is required.");
  }

  let keys = await loadFirebaseJwks(false);
  let publicKey = keys.get(header.kid);
  if (!publicKey && (!cachedFirebaseJwks || Date.now() - cachedFirebaseJwks.fetchedAtMs > 60_000)) {
    keys = await loadFirebaseJwks(true);
    publicKey = keys.get(header.kid);
  }
  if (!publicKey) {
    throw new Error("Authentication is required.");
  }

  let signatureBytes: Uint8Array<ArrayBuffer>;
  try {
    signatureBytes = base64UrlToBytes(signatureSegment);
  } catch {
    throw new Error("Authentication is required.");
  }

  const signingInput = utf8ToBytes(`${headerSegment}.${payloadSegment}`);
  const signatureValid = await globalThis.crypto.subtle.verify(
    { name: "RSASSA-PKCS1-v1_5" },
    publicKey,
    signatureBytes,
    signingInput,
  );
  if (!signatureValid) {
    throw new Error("Authentication is required.");
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
    role: typeof payload.role === "string" ? payload.role : null,
    teachReviewer: payload.teachReviewer === true,
    teachAssessor: payload.teachAssessor === true,
    educatorQualificationReviewer: payload.educatorQualificationReviewer === true,
  };
}

async function getSandboxedPreviewHmacKey(): Promise<CryptoKey> {
  const configuredMaterial =
    getRawServiceAccountJson()
    || process.env.FIREBASE_PRIVATE_KEY?.trim()
    || null;

  let rawMaterial: Uint8Array<ArrayBuffer>;
  let fingerprint: string;

  if (configuredMaterial) {
    fingerprint = `env:${configuredMaterial.length}:${configuredMaterial.slice(0, 16)}`;
    rawMaterial = utf8ToBytes(`lurexa:coach-preview-hmac-v1:${configuredMaterial}`);
  } else {
    if (!ephemeralPreviewSecret) {
      const buffer = new ArrayBuffer(32);
      const randomBytes = new Uint8Array(buffer);
      globalThis.crypto.getRandomValues(randomBytes);
      ephemeralPreviewSecret = randomBytes;
    }
    fingerprint = "ephemeral";
    const prefix = utf8ToBytes("lurexa:coach-preview-hmac-v1:");
    const combinedBuffer = new ArrayBuffer(prefix.byteLength + ephemeralPreviewSecret.byteLength);
    const combined = new Uint8Array(combinedBuffer);
    combined.set(prefix, 0);
    combined.set(ephemeralPreviewSecret, prefix.byteLength);
    rawMaterial = combined;
  }

  if (cachedPreviewHmacKey && cachedPreviewHmacKey.fingerprint === fingerprint) {
    return cachedPreviewHmacKey.key;
  }

  const derivedKeyMaterial = await globalThis.crypto.subtle.digest("SHA-256", rawMaterial);
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    derivedKeyMaterial,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  cachedPreviewHmacKey = { fingerprint, key };
  return key;
}

/**
 * Mints a short-lived HMAC-SHA256 signed sandboxed preview token exclusively
 * for anonymous Lurexa Coach preview sessions. This token is NEVER accepted
 * by `CoursePlatformService.authenticate` and grants zero Firebase/Firestore access.
 */
export async function mintSandboxedGuestToken(options?: {
  ttlSeconds?: number;
  maxTurns?: number;
}): Promise<{ token: string; payload: SandboxedGuestTokenPayload; expiresAt: string }> {
  const ttlSeconds = Math.max(60, Math.min(Math.floor(options?.ttlSeconds ?? DEFAULT_PREVIEW_TTL_SECONDS), 3_600));
  const maxTurns = Math.max(1, Math.min(Math.floor(options?.maxTurns ?? DEFAULT_PREVIEW_MAX_TURNS), 12));

  const randomBuffer = new ArrayBuffer(12);
  const randomBytes = new Uint8Array(randomBuffer);
  globalThis.crypto.getRandomValues(randomBytes);
  const randomId = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  const iat = Math.floor(Date.now() / 1_000);
  const exp = iat + ttlSeconds;
  const payload: SandboxedGuestTokenPayload = {
    uid: `preview_${randomId}`,
    scope: "coach_preview",
    iat,
    exp,
    maxTurns,
  };

  const payloadSegment = bytesToBase64Url(utf8ToBytes(JSON.stringify(payload)));
  const signingInput = `${SANDBOXED_PREVIEW_PREFIX}.${payloadSegment}`;
  const hmacKey = await getSandboxedPreviewHmacKey();
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    hmacKey,
    utf8ToBytes(signingInput),
  );
  const signatureSegment = bytesToBase64Url(new Uint8Array(signatureBuffer));

  return {
    token: `${signingInput}.${signatureSegment}`,
    payload,
    expiresAt: new Date(exp * 1_000).toISOString(),
  };
}

/**
 * Verifies an HMAC-SHA256 signed Coach preview token (`lurexa_preview.<payload>.<sig>`).
 * Returns null if the token is missing, malformed, tampered, or expired.
 */
export async function verifySandboxedGuestToken(
  authorizationOrToken: string | null,
): Promise<SandboxedGuestTokenPayload | null> {
  if (!authorizationOrToken) return null;
  const rawToken = authorizationOrToken.startsWith("Bearer ")
    ? authorizationOrToken.slice(7).trim()
    : authorizationOrToken.trim();

  const parts = rawToken.split(".");
  if (parts.length !== 3 || parts[0] !== SANDBOXED_PREVIEW_PREFIX || !parts[1] || !parts[2]) {
    return null;
  }

  const [, payloadSegment, signatureSegment] = parts;
  let signatureBytes: Uint8Array<ArrayBuffer>;
  try {
    signatureBytes = base64UrlToBytes(signatureSegment);
  } catch {
    return null;
  }

  const hmacKey = await getSandboxedPreviewHmacKey();
  const validSignature = await globalThis.crypto.subtle.verify(
    "HMAC",
    hmacKey,
    signatureBytes,
    utf8ToBytes(`${SANDBOXED_PREVIEW_PREFIX}.${payloadSegment}`),
  );
  if (!validSignature) {
    return null;
  }

  let payload: Partial<SandboxedGuestTokenPayload>;
  try {
    payload = decodeBase64UrlJson<Partial<SandboxedGuestTokenPayload>>(payloadSegment);
  } catch {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1_000);
  if (
    payload.scope !== "coach_preview"
    || typeof payload.uid !== "string"
    || !payload.uid.startsWith("preview_")
    || typeof payload.iat !== "number"
    || !Number.isFinite(payload.iat)
    || payload.iat > nowSeconds + 60
    || typeof payload.exp !== "number"
    || !Number.isFinite(payload.exp)
    || payload.exp <= nowSeconds
    || typeof payload.maxTurns !== "number"
    || !Number.isInteger(payload.maxTurns)
    || payload.maxTurns < 1
  ) {
    return null;
  }

  return {
    uid: payload.uid,
    scope: "coach_preview",
    iat: payload.iat,
    exp: payload.exp,
    maxTurns: payload.maxTurns,
  };
}

export interface LearnerCourseSummary {
  course: Course;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
  nextLesson: Lesson | null;
}

export interface TeacherCourseSummary {
  course: Course;
  lessons: Array<{ moduleTitle: string; lesson: Lesson }>;
}

export interface LearnerGamificationSummary {
  streakDays: number;
  totalPoints: number;
  lastActivityAt: string | null;
}

export interface LearnerPlacementSummary {
  completed: boolean;
  estimatedLevel?: CefrLevel;
  overallScorePercent?: number;
  completedAt?: string;
  recommendedCourseId?: string;
  recommendedStartingPoint?: string;
}

export interface LearnerDashboardSummary {
  courses: LearnerCourseSummary[];
  gamification: LearnerGamificationSummary;
  placement?: LearnerPlacementSummary | null;
  cefrLevel?: CefrLevel;
}

function asCourse(value: FirebaseFirestore.DocumentData): Course {
  return { id: value.id as string, ...value } as Course;
}

function asLesson(value: FirebaseFirestore.DocumentData): Lesson {
  return { id: value.id as string, ...value } as Lesson;
}

function asModule(value: FirebaseFirestore.DocumentData): Module {
  return { id: value.id as string, ...value } as Module;
}

function calculateStreak(progress: StudentProgress[]): number {
  const activeDays = new Set(progress.filter((entry) => entry.completed).map((entry) => entry.lastAccessedAt.slice(0, 10)));
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1);
  let streakDays = 0;
  while (activeDays.has(cursor.toISOString().slice(0, 10))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streakDays;
}

async function getMembership(actorId: string, orgId: string): Promise<{ role: string } | null> {
  const database = getServerFirestore();
  const inactive = new Set(["suspended", "revoked", "inactive", "removed", "disabled"]);
  const memberSnapshot = await database
    .collection("organizations")
    .doc(orgId)
    .collection("members")
    .doc(actorId)
    .get();
  if (memberSnapshot.exists) {
    const data = memberSnapshot.data() as { role?: string; status?: string };
    const status = typeof data.status === "string" ? data.status.trim().toLowerCase() : "active";
    if (inactive.has(status)) return null;
    return { role: typeof data.role === "string" ? data.role : "student" };
  }
  const indexSnapshot = await database
    .collection("user-memberships")
    .doc(actorId)
    .collection("organizations")
    .doc(orgId)
    .get();
  if (!indexSnapshot.exists) return null;
  const idxData = indexSnapshot.data() as { status?: string };
  const idxStatus = typeof idxData?.status === "string" ? idxData.status.trim().toLowerCase() : "active";
  if (inactive.has(idxStatus)) return null;
  // Never trust an uncorroborated index document for elevated roles; treat as student-only fallback for legacy self-paced enrollments.
  return { role: "student" };
}

async function requireMembership(actorId: string, orgId: string): Promise<void> {
  if (!await getMembership(actorId, orgId)) throw new Error("You do not have access to this course.");
}

async function requireTeacher(actorId: string, orgId: string): Promise<void> {
  const membership = await getMembership(actorId, orgId);
  if (!membership || !(["owner", "admin", "teacher"] as TeacherRole[]).includes(membership.role as TeacherRole)) {
    throw new Error("A teacher organization membership is required.");
  }
}

async function getCourseOrThrow(courseId: string): Promise<Course> {
  let canonicalCourseId = courseId;
  if (isSpecializedTrackCourseId(courseId)) {
    const bundle = await ensureSpecializedTrackInFirestore(courseId);
    if (bundle) {
      canonicalCourseId = bundle.course.id;
    }
  }
  const snapshot = await getServerFirestore().collection("courses").doc(canonicalCourseId).get();
  if (!snapshot.exists) throw new Error("Course not found.");
  return asCourse(snapshot.data()!);
}

async function getCourseLessons(course: Course): Promise<Array<{ module: Module; lesson: Lesson }>> {
  const database = getServerFirestore();
  const modules = (await Promise.all(course.moduleIds.map(async (moduleId) => {
    const snapshot = await database.collection("modules").doc(moduleId).get();
    return snapshot.exists ? asModule(snapshot.data()!) : null;
  }))).filter((module): module is Module => module !== null && module.courseId === course.id)
    .sort((first, second) => first.order - second.order);

  const entries = await Promise.all(modules.flatMap((module) => module.lessonIds.map(async (lessonId) => {
    const snapshot = await database.collection("lessons").doc(lessonId).get();
    return snapshot.exists ? { module, lesson: asLesson(snapshot.data()!) } : null;
  })));
  return entries.filter((entry): entry is { module: Module; lesson: Lesson } => entry !== null)
    .sort((first, second) => first.module.order - second.module.order || first.lesson.order - second.lesson.order);
}

function readQuizData(value: Record<string, unknown>): QuizContentBlockData | null {
  if (typeof value.prompt !== "string" || typeof value.correctAnswer !== "string" || !Array.isArray(value.options) || !value.options.every((option) => typeof option === "string")) return null;
  return { prompt: value.prompt, options: value.options, correctAnswer: value.correctAnswer, ...(typeof value.explanation === "string" ? { explanation: value.explanation } : {}) };
}

const lessonStages: LessonStage[] = ["HOOK", "MISSION", "VOCABULARY_BUILDER", "CONTEXTUAL_INPUT", "COMPREHENSION", "LANGUAGE_NOTICING", "GRAMMAR_FOCUS", "PHONETICS_FOCUS", "GUIDED_PRACTICE", "CONVERSATION", "CREATE_APPLY", "REVIEW", "QUIZ", "REFLECTION"];
const activityTypes = [
  "single_choice",
  "multiple_selection",
  "sentence_builder",
  "short_response",
  "minimal_pair_discrimination",
  "cloze_dialogue",
  "error_spotting",
  "mediation_relay",
  "online_interaction",
  "timed_fluency",
] as const;

const openResponseActivityTypes = new Set<string>([
  "short_response",
  "mediation_relay",
  "online_interaction",
  "timed_fluency",
]);

function readLearningActivityData(value: Record<string, unknown>): LearningActivity | null {
  const activity = value.activity;
  if (typeof activity !== "object" || activity === null || Array.isArray(activity)) return null;
  const candidate = activity as Record<string, unknown>;
  if (candidate.schemaVersion !== "1" || !activityTypes.includes(candidate.type as (typeof activityTypes)[number]) || !lessonStages.includes(candidate.stage as LessonStage) || typeof candidate.title !== "string" || typeof candidate.instructions !== "string" || typeof candidate.prompt !== "string" || !Array.isArray(candidate.competencyIds) || !candidate.competencyIds.every((competencyId) => typeof competencyId === "string") || typeof candidate.estimatedMinutes !== "number" || typeof candidate.required !== "boolean") return null;
  const isScored = !openResponseActivityTypes.has(candidate.type as string);
  if (isScored && (!Array.isArray(candidate.options) || !candidate.options.every((option) => typeof option === "string") || !Array.isArray(candidate.correctAnswers) || !candidate.correctAnswers.every((answer) => typeof answer === "string"))) return null;
  return {
    schemaVersion: "1",
    type: candidate.type as LearningActivity["type"],
    stage: candidate.stage as LessonStage,
    title: candidate.title,
    instructions: candidate.instructions,
    prompt: candidate.prompt,
    ...(Array.isArray(candidate.options) ? { options: candidate.options as string[] } : {}),
    ...(Array.isArray(candidate.correctAnswers) ? { correctAnswers: candidate.correctAnswers as string[] } : {}),
    competencyIds: candidate.competencyIds,
    estimatedMinutes: candidate.estimatedMinutes,
    required: candidate.required,
    ...(typeof candidate.explanation === "string" ? { explanation: candidate.explanation } : {}),
    ...(typeof candidate.hint === "string" ? { hint: candidate.hint } : {}),
    ...(typeof candidate.isExtension === "boolean" ? { isExtension: candidate.isExtension } : {}),
    ...(typeof candidate.audioPromptText === "string" ? { audioPromptText: candidate.audioPromptText } : {}),
    ...(typeof candidate.audioLocale === "string" ? { audioLocale: candidate.audioLocale } : {}),
    ...(typeof candidate.minimalPairContrast === "object" && candidate.minimalPairContrast !== null ? { minimalPairContrast: candidate.minimalPairContrast as LearningActivity["minimalPairContrast"] } : {}),
    ...(Array.isArray(candidate.dialogueLines) ? { dialogueLines: candidate.dialogueLines as LearningActivity["dialogueLines"] } : {}),
    ...(typeof candidate.flawedText === "string" ? { flawedText: candidate.flawedText } : {}),
    ...(typeof candidate.sourceLanguageText === "string" ? { sourceLanguageText: candidate.sourceLanguageText } : {}),
    ...(typeof candidate.targetAudience === "string" ? { targetAudience: candidate.targetAudience } : {}),
    ...(typeof candidate.channel === "string" ? { channel: candidate.channel as LearningActivity["channel"] } : {}),
    ...(typeof candidate.timeLimitSeconds === "number" ? { timeLimitSeconds: candidate.timeLimitSeconds } : {}),
    ...(typeof candidate.minimumWordCount === "number" ? { minimumWordCount: candidate.minimumWordCount } : {}),
  };
}

function sanitizeLearningActivity(activity: LearningActivity): LearnerLearningActivity {
  return {
    schemaVersion: activity.schemaVersion,
    type: activity.type,
    stage: activity.stage,
    title: activity.title,
    instructions: activity.instructions,
    prompt: activity.prompt,
    ...(activity.options ? { options: activity.options } : {}),
    ...(activity.explanation ? { explanation: activity.explanation } : {}),
    ...(activity.hint ? { hint: activity.hint } : {}),
    competencyIds: activity.competencyIds,
    estimatedMinutes: activity.estimatedMinutes,
    required: activity.required,
    ...(typeof activity.isExtension === "boolean" ? { isExtension: activity.isExtension } : {}),
    ...(activity.audioPromptText ? { audioPromptText: activity.audioPromptText } : {}),
    ...(activity.audioLocale ? { audioLocale: activity.audioLocale } : {}),
    ...(activity.minimalPairContrast ? { minimalPairContrast: activity.minimalPairContrast } : {}),
    ...(activity.dialogueLines ? { dialogueLines: activity.dialogueLines } : {}),
    ...(activity.flawedText ? { flawedText: activity.flawedText } : {}),
    ...(activity.sourceLanguageText ? { sourceLanguageText: activity.sourceLanguageText } : {}),
    ...(activity.targetAudience ? { targetAudience: activity.targetAudience } : {}),
    ...(activity.channel ? { channel: activity.channel } : {}),
    ...(typeof activity.timeLimitSeconds === "number" ? { timeLimitSeconds: activity.timeLimitSeconds } : {}),
    ...(typeof activity.minimumWordCount === "number" ? { minimumWordCount: activity.minimumWordCount } : {}),
  };
}

function sanitizeLessonForLearner(lesson: Lesson): Lesson {
  return {
    ...lesson,
    contentBlocks: lesson.contentBlocks.map((block) => {
      if (block.type === "quiz_embed") {
        const quiz = readQuizData(block.data);
        if (!quiz) return { ...block, data: {} };
        const learnerQuiz: LearnerQuizContentBlockData = { prompt: quiz.prompt, options: quiz.options };
        return { ...block, data: learnerQuiz };
      }
      if (block.type === "interactive") {
        const capability = readLearningCapability(block.data);
        if (capability) return { ...block, data: { capability } };
        const activity = readLearningActivityData(block.data);
        if (!activity) return { ...block, data: {} };
        const learnerActivity: LearnerLearningActivityContentBlockData = { activity: sanitizeLearningActivity(activity) };
        return { ...block, data: learnerActivity };
      }
      return block;
    }),
  };
}

function normalizeLessonContentBlocks(contentBlocks: ContentBlock[]): ContentBlock[] {
  if (!contentBlocks.length) throw new Error("A lesson needs at least one content block.");
  const blockIds = new Set<string>();
  const capabilityIds = new Set<string>();

  return contentBlocks.map((block) => {
    if (!block.id || blockIds.has(block.id) || !Number.isFinite(block.order)) throw new Error("Lesson content contains an invalid block.");
    blockIds.add(block.id);

    if (block.type === "text") {
      if (typeof block.data.text !== "string") throw new Error("Text blocks require text content.");
      return { ...block, data: { text: block.data.text } };
    }

    if (block.type === "quiz_embed") {
      const quiz = readQuizData(block.data);
      if (!quiz) throw new Error("Quiz blocks need valid answer data.");
      return { ...block, data: quiz };
    }

    if (block.type === "interactive") {
      const hasActivity = Object.prototype.hasOwnProperty.call(block.data, "activity");
      const hasCapability = Object.prototype.hasOwnProperty.call(block.data, "capability");
      if (hasActivity === hasCapability) {
        throw new Error("Interactive blocks must contain exactly one activity or learning capability.");
      }

      if (hasCapability) {
        const capability = parseLearningCapability(block.data.capability);
        if (capabilityIds.has(capability.id)) throw new Error("Learning capability IDs must be unique within a lesson.");
        capabilityIds.add(capability.id);
        return { ...block, data: { capability } };
      }

      const activity = readLearningActivityData(block.data);
      if (!activity) throw new Error("Interactive activities need valid stage, options, answers, and competency metadata.");
      return { ...block, data: { activity } };
    }

    return block;
  });
}

function evidenceIdFromKey(idempotencyKey: string): string {
  return `learn_${idempotencyKey.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
}

async function appendPlatformEvidence(input: {
  learnerId: string;
  organizationId: string;
  type: LearningEvidenceType;
  source: {
    courseId?: string;
    lessonId?: string;
    activityId?: string;
  };
  payload: Record<string, unknown>;
  observedAt: string;
  idempotencyKey: string;
}): Promise<void> {
  const repository = new FirestoreLearningEvidenceRepository();
  await repository.append({
    contractVersion: "1",
    id: evidenceIdFromKey(input.idempotencyKey),
    learnerId: input.learnerId,
    organizationId: input.organizationId,
    source: { product: "learn", ...input.source },
    type: input.type,
    observedAt: input.observedAt,
    dataClassification: input.type === "activity_result" && "response" in input.payload ? "sensitive" : "standard",
    payload: input.payload,
    provenance: {
      method: "system_observed",
      actorId: input.learnerId,
    },
  });

  try {
    await refreshLearnerIntelligence({
      learnerId: input.learnerId,
      organizationId: input.organizationId,
    });
  } catch (error) {
    console.error("Learner intelligence refresh failed after evidence capture.", error);
  }
}

const LEGACY_LESSON_ID_ALIASES: Record<string, string> = {
  "a2-make-a-plan": "a2-m1-lesson-1",
};

export function resolveLessonAlias(lessonId: string): string {
  return LEGACY_LESSON_ID_ALIASES[lessonId] ?? lessonId;
}

function getBundledLessonForCourse(courseId: string, lessonId: string): { lesson: Lesson; nextLesson: Lesson | null } | null {
  try {
    const normalizedCourse = courseId.toLowerCase();
    const targetId = resolveLessonAlias(lessonId);
    let allLessons: Lesson[] = [];

    if (isSpecializedTrackCourseId(courseId)) {
      const trackBundle = buildSpecializedTrackCourseBundle(courseId);
      if (trackBundle) {
        allLessons = trackBundle.lessons;
      }
    } else if (normalizedCourse === "english-a1-foundations" || normalizedCourse.includes("a1")) {
      const starter = a1StarterCourse(new Date().toISOString());
      const production = buildA1ProductionCurriculum();
      allLessons = [
        starter.entryLesson,
        ...starter.lessons,
        ...production.lessons.filter(
          (l) => l.id !== starter.entryLesson.id && !starter.lessons.some((sl: Lesson) => sl.id === l.id),
        ),
      ];
    } else if (normalizedCourse === "english-a2-everyday-conversations" || normalizedCourse.includes("a2")) {
      allLessons = buildA2ProductionCurriculum().lessons;
    } else if (normalizedCourse === "english-b1-independent-speaker" || normalizedCourse.includes("b1")) {
      allLessons = buildB1ProductionCurriculum().lessons;
    } else if (normalizedCourse === "english-b2-fluency-communication" || normalizedCourse.includes("b2")) {
      allLessons = buildB2ProductionCurriculum().lessons;
    } else if (normalizedCourse === "english-c1-advanced-fluency" || normalizedCourse.includes("c1")) {
      allLessons = buildC1ProductionCurriculum().lessons;
    } else if (normalizedCourse === "english-c2-mastery" || normalizedCourse.includes("c2")) {
      allLessons = buildC2ProductionCurriculum().lessons;
    }

    const index = allLessons.findIndex((l) => l.id === lessonId || l.id === targetId);
    if (index >= 0) {
      return {
        lesson: allLessons[index]!,
        nextLesson: allLessons[index + 1] ?? null,
      };
    }
  } catch (error) {
    console.warn("Unable to load in-memory bundled curriculum:", error);
  }
  return null;
}

export const CoursePlatformService = {
  getFallbackLesson(courseId: string, lessonId: string): { lesson: Lesson; progress: StudentProgress | null; nextLesson: Lesson | null } | null {
    const fallback = getBundledLessonForCourse(courseId, lessonId);
    if (fallback) {
      return {
        lesson: sanitizeLessonForLearner(fallback.lesson),
        progress: null,
        nextLesson: fallback.nextLesson ? sanitizeLessonForLearner(fallback.nextLesson) : null,
      };
    }
    return null;
  },
  async authenticate(authorization: string | null): Promise<AuthenticatedActor> {
    if (!authorization?.startsWith("Bearer ")) throw new Error("Authentication is required.");
    const rawToken = authorization.slice(7).trim();
    if (
      !rawToken
      || rawToken.startsWith("guest_")
      || rawToken.startsWith("guest-")
      || rawToken.startsWith(`${SANDBOXED_PREVIEW_PREFIX}.`)
    ) {
      throw new Error("Authentication is required.");
    }
    try {
      const token = await getServerFirebaseAuth().verifyIdToken(rawToken);
      return {
        uid: token.uid,
        email: token.email ?? null,
        role: typeof token.role === "string" ? token.role : null,
        teachReviewer: token.teachReviewer === true,
        teachAssessor: token.teachAssessor === true,
        educatorQualificationReviewer: token.educatorQualificationReviewer === true,
      };
    } catch (error) {
      if (isEdgeAdminCompatibilityError(error)) {
        return verifyFirebaseIdTokenWithWebCrypto(rawToken);
      }
      throw new Error("Authentication is required.");
    }
  },

  async getLearnerCourses(actor: AuthenticatedActor): Promise<LearnerCourseSummary[]> {
    const database = getServerFirestore();
    const [memberships, profileSnapshot] = await Promise.all([
      database.collection("user-memberships").doc(actor.uid).collection("organizations").get(),
      database.collection("learner-profiles").doc(actor.uid).get(),
    ]);
    const recommendedCourseId = profileSnapshot.exists
      ? (profileSnapshot.data()?.onboarding as { recommendedCourseId?: unknown } | undefined)?.recommendedCourseId
      : undefined;
    const organizationIds = memberships.docs.map((membership) => membership.id);
    const courses = (await Promise.all(organizationIds.map(async (orgId) => {
      const snapshots = await database.collection("courses").where("orgId", "==", orgId).get();
      return snapshots.docs.map((snapshot) => asCourse(snapshot.data())).filter((course) => course.status === "published" && !course.id.startsWith("track-"));
    }))).flat().filter((course) => course.orgId !== "lurexa-self-paced" || typeof recommendedCourseId !== "string" || course.id === recommendedCourseId);

    const progressSnapshots = await database.collection("progress").where("studentId", "==", actor.uid).get();
    const allProgress = progressSnapshots.docs.map((snapshot) => snapshot.data() as StudentProgress);

    return Promise.all(courses.map(async (course) => {
      const lessons = await getCourseLessons(course);
      const activeLessonIds = new Set(lessons.map(({ lesson }) => lesson.id));
      const completed = new Set<string>();
      for (const progress of allProgress) {
        if (!progress.completed) continue;
        const canonicalLessonId = resolveLessonAlias(progress.lessonId);
        if (progress.courseId === course.id && activeLessonIds.has(canonicalLessonId)) {
          completed.add(canonicalLessonId);
        } else if (activeLessonIds.has(progress.lessonId) && progress.courseId === course.id) {
          completed.add(progress.lessonId);
        }
      }
      const totalLessons = lessons.length;
      const completedLessons = Math.min(completed.size, totalLessons);
      const progressPercent =
        totalLessons === 0 ? 0 : Math.min(100, Math.max(0, Math.round((completedLessons / totalLessons) * 100)));
      const next = lessons.find(({ lesson }) => !completed.has(lesson.id))?.lesson ?? null;
      return {
        course,
        completedLessons,
        totalLessons,
        progressPercent,
        nextLesson: next,
      };
    }));
  },

  async getTeacherCourses(actor: AuthenticatedActor): Promise<TeacherCourseSummary[]> {
    const database = getServerFirestore();
    const memberships = await database.collection("user-memberships").doc(actor.uid).collection("organizations").get();
    const verifiedOrgIds = (
      await Promise.all(
        memberships.docs.map(async (membership) => {
          const authMembership = await getMembership(actor.uid, membership.id);
          return authMembership && (["owner", "admin", "teacher"] as TeacherRole[]).includes(authMembership.role as TeacherRole)
            ? membership.id
            : null;
        }),
      )
    ).filter((orgId): orgId is string => orgId !== null);
    const courses = (await Promise.all(verifiedOrgIds.map(async (orgId) => {
      const snapshots = await database.collection("courses").where("orgId", "==", orgId).get();
      return snapshots.docs.map((snapshot) => asCourse(snapshot.data()));
    }))).flat().sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));

    return Promise.all(courses.map(async (course) => ({
      course,
      lessons: (await getCourseLessons(course)).map(({ module, lesson }) => ({ moduleTitle: module.title, lesson })),
    })));
  },

  async getLearnerDashboard(actor: AuthenticatedActor): Promise<LearnerDashboardSummary> {
    const [courses, progressSnapshots, learnerDoc] = await Promise.all([
      this.getLearnerCourses(actor),
      getServerFirestore().collection("progress").where("studentId", "==", actor.uid).get(),
      getServerFirestore().collection("learners").doc(actor.uid).get(),
    ]);
    const progress = progressSnapshots.docs.map((snapshot) => snapshot.data() as StudentProgress);
    const completed = progress.filter((entry) => entry.completed);
    const learnerData = learnerDoc.exists ? (learnerDoc.data() as {
      placement?: {
        estimatedLevel?: CefrLevel;
        overallScorePercent?: number;
        completedAt?: string;
        recommendedCourseId?: string;
        recommendedStartingPoint?: string;
      };
      proficiency?: { cefr?: CefrLevel };
    }) : null;
    const placementData = learnerData?.placement;
    const placement: LearnerPlacementSummary | null = placementData ? {
      completed: true,
      estimatedLevel: placementData.estimatedLevel,
      overallScorePercent: placementData.overallScorePercent,
      completedAt: placementData.completedAt,
      recommendedCourseId: placementData.recommendedCourseId,
      recommendedStartingPoint: placementData.recommendedStartingPoint,
    } : null;
    const cefrLevel: CefrLevel = learnerData?.proficiency?.cefr || placementData?.estimatedLevel || "A1";

    return {
      courses,
      gamification: {
        streakDays: calculateStreak(progress),
        totalPoints: completed.length * 25,
        lastActivityAt: completed.sort((first, second) => second.lastAccessedAt.localeCompare(first.lastAccessedAt))[0]?.lastAccessedAt ?? null,
      },
      placement,
      cefrLevel,
    };
  },

  async resolveAuthorizedCourse(
    actor: AuthenticatedActor,
    courseId: string,
  ): Promise<{ course: Course; organizationId: string }> {
    if (isSpecializedTrackCourseId(courseId)) {
      await assertSpecializedTrackAccess(actor, courseId);
    }
    const course = await getCourseOrThrow(courseId);
    if (course.status !== "published") throw new Error("This course is not published.");
    await requireMembership(actor.uid, course.orgId);
    return { course, organizationId: course.orgId };
  },

  async getLesson(actor: AuthenticatedActor, courseId: string, lessonId: string): Promise<{ lesson: Lesson; progress: StudentProgress | null; nextLesson: Lesson | null }> {
    const resolvedLessonId = resolveLessonAlias(lessonId);
    if (isSpecializedTrackCourseId(courseId)) {
      await assertSpecializedTrackAccess(actor, courseId);
    }
    try {
      const course = await getCourseOrThrow(courseId);
      if (course.status !== "published") throw new Error("This course is not published.");
      await requireMembership(actor.uid, course.orgId);
      const lessons = await getCourseLessons(course);
      const lessonIndex = lessons.findIndex(({ lesson }) => lesson.id === lessonId || lesson.id === resolvedLessonId);
      if (lessonIndex < 0) throw new Error("Lesson not found in this course.");
      const entry = lessons[lessonIndex]!;
      let progressData: StudentProgress | null = null;
      try {
        const progress = await getServerFirestore().collection("progress").doc(`${actor.uid}_${entry.lesson.id}`).get();
        if (progress.exists) progressData = progress.data() as StudentProgress;
      } catch {
        // Safe read fallback for edge/unenv environments
      }
      return {
        lesson: sanitizeLessonForLearner(entry.lesson),
        progress: progressData,
        nextLesson: lessons[lessonIndex + 1]?.lesson ?? null,
      };
    } catch (primaryError) {
      const message = primaryError instanceof Error ? primaryError.message : String(primaryError);
      if (message.includes("do not have access") || message.includes("not published")) {
        throw primaryError;
      }
      const fallback = getBundledLessonForCourse(courseId, lessonId);
      if (fallback) {
        return {
          lesson: sanitizeLessonForLearner(fallback.lesson),
          progress: null,
          nextLesson: fallback.nextLesson ? sanitizeLessonForLearner(fallback.nextLesson) : null,
        };
      }
      throw primaryError;
    }
  },

  async completeLesson(actor: AuthenticatedActor, courseId: string, lessonId: string, timeSpentSeconds: number): Promise<StudentProgress> {
    const { course } = await this.resolveAuthorizedCourse(actor, courseId);
    const { lesson } = await this.getLesson(actor, course.id, lessonId);
    const canonicalLessonId = lesson.id;
    const existing = await getServerFirestore().collection("progress").doc(`${actor.uid}_${canonicalLessonId}`).get();
    const previous = existing.exists ? (existing.data() as StudentProgress) : null;
    const extensionIds = new Set(lesson.extensionBlockIds ?? []);
    const requiredActivityIds = lesson.contentBlocks
      .filter((block) => block.type === "interactive" && !extensionIds.has(block.id))
      .flatMap((block) => {
        const activity = block.data.activity as { required?: unknown; isExtension?: unknown } | undefined;
        const capability = readLearningCapability(block.data);
        if (activity?.isExtension === true) return [];
        return (typeof activity === "object" && activity !== null && activity.required === true)
          || (capability?.required === true && capability.kind !== "model_listening")
          ? [block.id]
          : [];
      });
    const quizIds = lesson.contentBlocks
      .filter((block) => block.type === "quiz_embed" && !extensionIds.has(block.id))
      .map((block) => block.id);
    const totalRequiredIds = Array.from(new Set([...requiredActivityIds, ...quizIds]));
    const submittedIds = new Set(previous?.attempts.map((attempt) => attempt.quizId) ?? []);
    const completedCount = totalRequiredIds.filter((id) => submittedIds.has(id)).length;
    const completionPercent = totalRequiredIds.length === 0 ? 100 : Math.round((completedCount / totalRequiredIds.length) * 100);
    if (completionPercent < 70) {
      throw new Error(`Complete at least 70% of required core activities and the quick check before finishing this lesson (current: ${completionPercent}%).`);
    }
    const record: StudentProgress = {
      id: `${actor.uid}_${canonicalLessonId}`, studentId: actor.uid, lessonId: canonicalLessonId, moduleId: lesson.moduleId, courseId: course.id,
      completed: true, timeSpentSeconds: Math.max(0, Math.min(Math.round(timeSpentSeconds), 86_400)), attempts: previous?.attempts ?? [],
      lastAccessedAt: new Date().toISOString(),
    };
    await getServerFirestore().collection("progress").doc(record.id).set({ ...record, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await appendPlatformEvidence({
      learnerId: actor.uid,
      organizationId: course.orgId,
      type: "curriculum_progress",
      source: { courseId: course.id, lessonId: canonicalLessonId },
      payload: {
        event: "lesson.completed",
        timeSpentSeconds: record.timeSpentSeconds,
        ...(lesson.cefrLevel ? { cefrLevel: lesson.cefrLevel } : {}),
        ...(lesson.competencyIds?.length ? { competencyIds: lesson.competencyIds } : {}),
      },
      observedAt: record.lastAccessedAt,
      idempotencyKey: `${actor.uid}:${canonicalLessonId}:lesson.completed`,
    });
    return record;
  },

  async recordCapabilityCompletion(
    actor: AuthenticatedActor,
    courseId: string,
    lessonId: string,
    capabilityId: string,
    activityType: "model_listening" | "recorded_speaking" | "ai_roleplay",
  ): Promise<void> {
    const resolvedLessonId = resolveLessonAlias(lessonId);
    const { course } = await this.resolveAuthorizedCourse(actor, courseId);
    const entry = (await getCourseLessons(course)).find(({ lesson }) => lesson.id === lessonId || lesson.id === resolvedLessonId);
    if (!entry) throw new Error("Lesson not found in this course.");
    const canonicalLessonId = entry.lesson.id;
    const block = entry.lesson.contentBlocks.find((item) => {
      if (item.type !== "interactive") return false;
      const capability = readLearningCapability(item.data);
      return capability?.id === capabilityId && capability.kind === activityType;
    });
    if (!block) throw new Error("Learning capability not found.");

    const completedAt = new Date().toISOString();
    const reference = getServerFirestore().collection("progress").doc(`${actor.uid}_${canonicalLessonId}`);
    const existing = await reference.get();
    const previous = existing.exists ? (existing.data() as StudentProgress) : null;
    if (previous?.attempts.some((attempt) => attempt.quizId === block.id)) return;

    const capability = readLearningCapability(block.data)!;
    const attempt = {
      quizId: block.id,
      activityId: capability.id,
      score: 0,
      maxScore: 0,
      passed: true,
      completedAt,
      activityType,
      attemptNumber: 1,
      firstAttempt: true,
      competencyIds: capability.competencyIds,
    };
    await reference.set({
      id: reference.id,
      studentId: actor.uid,
      lessonId: canonicalLessonId,
      moduleId: entry.lesson.moduleId,
      courseId: course.id,
      completed: previous?.completed ?? false,
      timeSpentSeconds: previous?.timeSpentSeconds ?? 0,
      attempts: [...(previous?.attempts ?? []), attempt],
      bestScore: previous?.bestScore ?? 0,
      lastAccessedAt: completedAt,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  },

  async submitQuizAttempt(actor: AuthenticatedActor, courseId: string, lessonId: string, quizId: string, answer: string): Promise<{ attempt: StudentProgress["attempts"][number]; explanation: string | null }> {
    const resolvedLessonId = resolveLessonAlias(lessonId);
    const { course } = await this.resolveAuthorizedCourse(actor, courseId);
    const entry = (await getCourseLessons(course)).find(({ lesson }) => lesson.id === lessonId || lesson.id === resolvedLessonId);
    if (!entry) throw new Error("Lesson not found in this course.");
    const canonicalLessonId = entry.lesson.id;
    const block = entry.lesson.contentBlocks.find((item) => item.id === quizId && item.type === "quiz_embed");
    const quiz = block ? readQuizData(block.data) : null;
    if (!quiz) throw new Error("Activity not found.");
    const passed = answer.trim().toLocaleLowerCase() === quiz.correctAnswer.trim().toLocaleLowerCase();
    const attempt = { quizId, score: passed ? 1 : 0, maxScore: 1, passed, completedAt: new Date().toISOString() };
    const reference = getServerFirestore().collection("progress").doc(`${actor.uid}_${canonicalLessonId}`);
    const existing = await reference.get();
    const previous = existing.exists ? (existing.data() as StudentProgress) : null;
    const attempts = [...(previous?.attempts ?? []), { ...attempt, activityType: "single_choice", attemptNumber: (previous?.attempts.filter((item) => item.quizId === quizId).length ?? 0) + 1, firstAttempt: !previous?.attempts.some((item) => item.quizId === quizId) }];
    const latestAttempt = attempts[attempts.length - 1]!;
    await reference.set({ id: reference.id, studentId: actor.uid, lessonId: canonicalLessonId, moduleId: entry.lesson.moduleId, courseId: course.id, completed: previous?.completed ?? false, timeSpentSeconds: previous?.timeSpentSeconds ?? 0, attempts, bestScore: Math.max(previous?.bestScore ?? 0, attempt.score), lastAccessedAt: attempt.completedAt, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await appendPlatformEvidence({
      learnerId: actor.uid,
      organizationId: course.orgId,
      type: "assessment_result",
      source: { courseId: course.id, lessonId: canonicalLessonId, activityId: quizId },
      payload: {
        correct: passed,
        firstAttempt: latestAttempt.firstAttempt ?? true,
        attemptNumber: latestAttempt.attemptNumber ?? 1,
      },
      observedAt: attempt.completedAt,
      idempotencyKey: `${actor.uid}:${canonicalLessonId}:${quizId}:${latestAttempt.attemptNumber ?? 1}`,
    });
    return { attempt, explanation: quiz.explanation ?? null };
  },

  async submitActivityAttempt(actor: AuthenticatedActor, courseId: string, lessonId: string, activityId: string, answers: string[]): Promise<{ attempt: StudentProgress["attempts"][number]; explanation: string | null }> {
    const resolvedLessonId = resolveLessonAlias(lessonId);
    const { course } = await this.resolveAuthorizedCourse(actor, courseId);
    const entry = (await getCourseLessons(course)).find(({ lesson }) => lesson.id === lessonId || lesson.id === resolvedLessonId);
    if (!entry) throw new Error("Lesson not found in this course.");
    const canonicalLessonId = entry.lesson.id;
    const block = entry.lesson.contentBlocks.find((item) => item.id === activityId && item.type === "interactive");
    const activity = block ? readLearningActivityData(block.data) : null;
    if (!activity || !activity.options || !activity.correctAnswers) throw new Error("Activity not found.");
    const submitted = answers.map((answer) => answer.trim()).filter(Boolean);
    if (!submitted.length || submitted.some((answer) => !activity.options!.includes(answer))) throw new Error("Select one of the available answers.");
    if (
      (activity.type === "single_choice" || activity.type === "minimal_pair_discrimination" || activity.type === "error_spotting")
      && submitted.length !== 1
    ) {
      throw new Error("Select one answer.");
    }
    const isOrderedMatch = activity.type === "sentence_builder" || activity.type === "cloze_dialogue";
    const passed = isOrderedMatch
      ? submitted.length === activity.correctAnswers.length && submitted.every((answer, index) => answer === activity.correctAnswers![index])
      : submitted.length === activity.correctAnswers.length && submitted.every((answer) => activity.correctAnswers!.includes(answer));
    const completedAt = new Date().toISOString();
    const reference = getServerFirestore().collection("progress").doc(`${actor.uid}_${canonicalLessonId}`);
    const existing = await reference.get();
    const previous = existing.exists ? (existing.data() as StudentProgress) : null;
    const previousAttempts = previous?.attempts.filter((item) => item.quizId === activityId) ?? [];
    const attempt = { quizId: activityId, score: passed ? 1 : 0, maxScore: 1, passed, completedAt, activityType: activity.type, attemptNumber: previousAttempts.length + 1, firstAttempt: previousAttempts.length === 0, competencyIds: activity.competencyIds };
    await reference.set({ id: reference.id, studentId: actor.uid, lessonId: canonicalLessonId, moduleId: entry.lesson.moduleId, courseId: course.id, completed: previous?.completed ?? false, timeSpentSeconds: previous?.timeSpentSeconds ?? 0, attempts: [...(previous?.attempts ?? []), attempt], bestScore: Math.max(previous?.bestScore ?? 0, attempt.score), lastAccessedAt: completedAt, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await appendPlatformEvidence({
      learnerId: actor.uid,
      organizationId: course.orgId,
      type: "activity_result",
      source: { courseId: course.id, lessonId: canonicalLessonId, activityId },
      payload: {
        selectedAnswerCount: submitted.length,
        correct: passed,
        firstAttempt: attempt.firstAttempt,
        attemptNumber: attempt.attemptNumber,
        competencyIds: activity.competencyIds,
        activityType: activity.type,
      },
      observedAt: completedAt,
      idempotencyKey: `${actor.uid}:${canonicalLessonId}:${activityId}:${attempt.attemptNumber}`,
    });
    return { attempt, explanation: activity.explanation ?? null };
  },

  async submitShortResponse(actor: AuthenticatedActor, courseId: string, lessonId: string, activityId: string, response: string): Promise<{ attempt: StudentProgress["attempts"][number]; explanation: string | null }> {
    const resolvedLessonId = resolveLessonAlias(lessonId);
    const { course } = await this.resolveAuthorizedCourse(actor, courseId);
    const entry = (await getCourseLessons(course)).find(({ lesson }) => lesson.id === lessonId || lesson.id === resolvedLessonId);
    if (!entry) throw new Error("Lesson not found in this course.");
    const canonicalLessonId = entry.lesson.id;
    const block = entry.lesson.contentBlocks.find((item) => item.id === activityId && item.type === "interactive");
    const activity = block ? readLearningActivityData(block.data) : null;
    const submitted = response.trim();
    if (!activity || !openResponseActivityTypes.has(activity.type)) throw new Error("Writing activity not found.");
    if (submitted.length < 8 || submitted.length > 2_000) throw new Error("Write a response between 8 and 2,000 characters.");
    const wordCount = submitted.split(/\s+/).filter(Boolean).length;
    if (activity.type === "timed_fluency" && activity.minimumWordCount && wordCount < activity.minimumWordCount) {
      throw new Error(`Aim for at least ${activity.minimumWordCount} words to complete this fluency sprint (current: ${wordCount}).`);
    }
    const completedAt = new Date().toISOString();
    const reference = getServerFirestore().collection("progress").doc(`${actor.uid}_${canonicalLessonId}`);
    const existing = await reference.get();
    const previous = existing.exists ? (existing.data() as StudentProgress) : null;
    const previousAttempts = previous?.attempts.filter((item) => item.quizId === activityId) ?? [];
    const attempt = { quizId: activityId, score: 1, maxScore: 1, passed: true, completedAt, activityType: activity.type, attemptNumber: previousAttempts.length + 1, firstAttempt: previousAttempts.length === 0, competencyIds: activity.competencyIds };
    await reference.set({ id: reference.id, studentId: actor.uid, lessonId: canonicalLessonId, moduleId: entry.lesson.moduleId, courseId: course.id, completed: previous?.completed ?? false, timeSpentSeconds: previous?.timeSpentSeconds ?? 0, attempts: [...(previous?.attempts ?? []), attempt], bestScore: Math.max(previous?.bestScore ?? 0, attempt.score), lastAccessedAt: completedAt, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await appendPlatformEvidence({
      learnerId: actor.uid,
      organizationId: course.orgId,
      type: "activity_result",
      source: { courseId: course.id, lessonId: canonicalLessonId, activityId },
      payload: {
        response: submitted,
        wordCount,
        submitted: true,
        firstAttempt: attempt.firstAttempt,
        attemptNumber: attempt.attemptNumber,
        competencyIds: activity.competencyIds,
        activityType: activity.type,
      },
      observedAt: completedAt,
      idempotencyKey: `${actor.uid}:${canonicalLessonId}:${activityId}:${attempt.attemptNumber}`,
    });
    return { attempt, explanation: activity.explanation ?? null };
  },

  async createCourse(actor: AuthenticatedActor, title: string, description: string, subject: Course["subject"]): Promise<Course> {
    const memberships = await getServerFirestore().collection("user-memberships").doc(actor.uid).collection("organizations").get();
    let authorizedOrgId: string | null = null;
    for (const snapshot of memberships.docs) {
      const corroborated = await getMembership(actor.uid, snapshot.id);
      if (corroborated && (["owner", "admin", "teacher"] as TeacherRole[]).includes(corroborated.role as TeacherRole)) {
        authorizedOrgId = snapshot.id;
        break;
      }
    }
    if (!authorizedOrgId) throw new Error("A teacher organization membership is required.");
    const reference = getServerFirestore().collection("courses").doc();
    const now = new Date().toISOString();
    const course: Course = { id: reference.id, orgId: authorizedOrgId, authorId: actor.uid, title, description, subject, status: "draft", isTemplate: false, moduleIds: [], createdAt: now, updatedAt: now };
    await reference.set(course);
    return course;
  },

  async updateCourse(actor: AuthenticatedActor, courseId: string, title: string, description: string): Promise<Course> {
    const course = await getCourseOrThrow(courseId);
    await requireTeacher(actor.uid, course.orgId);
    if (course.status === "pending_approval" || course.status === "published") {
      throw new Error("Cannot edit a course while it is pending approval or already published.");
    }
    const updatedCourse: Course = { ...course, title, description, updatedAt: new Date().toISOString() };
    await getServerFirestore().collection("courses").doc(courseId).set(updatedCourse);
    return updatedCourse;
  },

  async addModule(actor: AuthenticatedActor, courseId: string, title: string, order: number): Promise<Module> {
    const course = await getCourseOrThrow(courseId);
    await requireTeacher(actor.uid, course.orgId);
    if (course.status === "pending_approval" || course.status === "published") {
      throw new Error("Cannot add modules while this course is pending approval or already published.");
    }
    const reference = getServerFirestore().collection("modules").doc();
    const module: Module = { id: reference.id, courseId, title, order, lessonIds: [] };
    await getServerFirestore().runTransaction(async (transaction) => {
      transaction.set(reference, module);
      transaction.update(getServerFirestore().collection("courses").doc(courseId), { moduleIds: FieldValue.arrayUnion(reference.id), updatedAt: new Date().toISOString() });
    });
    return module;
  },

  async saveLesson(actor: AuthenticatedActor, moduleId: string, title: string, contentBlocks: ContentBlock[], order: number, estimatedMinutes: number): Promise<Lesson> {
    const moduleSnapshot = await getServerFirestore().collection("modules").doc(moduleId).get();
    if (!moduleSnapshot.exists) throw new Error("Module not found.");
    const module = asModule(moduleSnapshot.data()!);
    const course = await getCourseOrThrow(module.courseId);
    await requireTeacher(actor.uid, course.orgId);
    if (course.status === "pending_approval" || course.status === "published") {
      throw new Error("Cannot modify lessons while this course is pending approval or already published.");
    }
    const normalizedContentBlocks = normalizeLessonContentBlocks(contentBlocks);
    const reference = getServerFirestore().collection("lessons").doc();
    const lesson: Lesson = { id: reference.id, moduleId, title, contentBlocks: normalizedContentBlocks, order, estimatedMinutes };
    await getServerFirestore().runTransaction(async (transaction) => {
      transaction.set(reference, lesson);
      transaction.update(moduleSnapshot.ref, { lessonIds: FieldValue.arrayUnion(reference.id) });
    });
    return lesson;
  },

  async updateLesson(actor: AuthenticatedActor, lessonId: string, title: string, contentBlocks: ContentBlock[]): Promise<Lesson> {
    const lessonSnapshot = await getServerFirestore().collection("lessons").doc(lessonId).get();
    if (!lessonSnapshot.exists) throw new Error("Lesson not found.");
    const lesson = asLesson(lessonSnapshot.data()!);
    const moduleSnapshot = await getServerFirestore().collection("modules").doc(lesson.moduleId).get();
    if (!moduleSnapshot.exists) throw new Error("Module not found.");
    const module = asModule(moduleSnapshot.data()!);
    const course = await getCourseOrThrow(module.courseId);
    await requireTeacher(actor.uid, course.orgId);
    if (course.status === "pending_approval" || course.status === "published") {
      throw new Error("Cannot edit lessons while this course is pending approval or already published.");
    }
    const normalizedContentBlocks = normalizeLessonContentBlocks(contentBlocks);
    const updatedLesson: Lesson = { ...lesson, title, contentBlocks: normalizedContentBlocks };
    await getServerFirestore().runTransaction(async (transaction) => {
      transaction.set(lessonSnapshot.ref, updatedLesson);
      transaction.update(getServerFirestore().collection("courses").doc(course.id), { updatedAt: new Date().toISOString() });
    });
    return updatedLesson;
  },

  async deleteLesson(actor: AuthenticatedActor, lessonId: string): Promise<void> {
    const lessonSnapshot = await getServerFirestore().collection("lessons").doc(lessonId).get();
    if (!lessonSnapshot.exists) throw new Error("Lesson not found.");
    const lesson = asLesson(lessonSnapshot.data()!);
    const moduleSnapshot = await getServerFirestore().collection("modules").doc(lesson.moduleId).get();
    if (!moduleSnapshot.exists) throw new Error("Module not found.");
    const module = asModule(moduleSnapshot.data()!);
    const course = await getCourseOrThrow(module.courseId);
    await requireTeacher(actor.uid, course.orgId);
    if (course.status === "pending_approval" || course.status === "published") {
      throw new Error("Cannot delete lessons while this course is pending approval or already published.");
    }
    await getServerFirestore().runTransaction(async (transaction) => {
      transaction.delete(lessonSnapshot.ref);
      transaction.update(moduleSnapshot.ref, { lessonIds: FieldValue.arrayRemove(lessonId) });
      transaction.update(getServerFirestore().collection("courses").doc(course.id), { updatedAt: new Date().toISOString() });
    });
  },

  async publishCourse(actor: AuthenticatedActor, courseId: string): Promise<void> {
    const { CourseApprovalService } = await import("./core/course-approval.server");
    await CourseApprovalService.reviewCourse(actor, courseId, "approve");
  },
};
