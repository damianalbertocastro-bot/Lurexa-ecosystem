import { createHash, createSign, randomUUID } from "node:crypto";
import type {
  AvailabilitySlot,
  CalendarSchedulingAdapter,
  CalendarTimeWindow,
  HumanCreditBalances,
  HumanCreditLedgerEntry,
  HumanCreditType,
  ScheduledSession,
  ScheduledSessionStatus,
  ScheduledSessionType,
  TeacherCalendarProfile,
  TeacherPayoutEntry,
  TeacherPayoutWorkType,
} from "@lurexa/types";
import { getRawServiceAccountJson, getServerFirestore } from "./firebase-admin.server";
import { getDrBankTransferConfig } from "./billing/dr-bank-transfer";
import {
  buildDeterministicCreditLedgerId,
  normalizeHumanCreditBalances,
} from "./billing/human-credits.server";
import {
  calculateTeacherPayout,
  formatPayoutMonth,
} from "./billing/teacher-payout-ledger.server";

export interface CalendarSyncDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface CalendarSyncTransactionLike {
  get(ref: unknown): Promise<CalendarSyncDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface CalendarSyncQueryLike {
  where?(field: string, op: string, value: unknown): CalendarSyncQueryLike;
  limit?(count: number): CalendarSyncQueryLike;
  get(): Promise<{
    empty: boolean;
    docs: Array<{ id: string; data(): Record<string, unknown> }>;
  }>;
}

export interface CalendarSyncFirestoreLike {
  collection(name: string): CalendarSyncQueryLike & {
    doc(id: string): {
      id?: string;
      get(): Promise<CalendarSyncDocSnapshot>;
    };
  };
  runTransaction<T>(fn: (tx: CalendarSyncTransactionLike) => Promise<T>): Promise<T>;
}

export interface SessionTypePolicy {
  sessionType: ScheduledSessionType;
  durationMinutes: 25 | 50;
  creditType: HumanCreditType;
  payoutWorkType: TeacherPayoutWorkType;
}

const SESSION_TYPE_POLICIES: Record<ScheduledSessionType, SessionTypePolicy> = {
  guided_pod: {
    sessionType: "guided_pod",
    durationMinutes: 50,
    creditType: "guided_pod",
    payoutWorkType: "guided_pod_50m",
  },
  guided_1on1_tactical: {
    sessionType: "guided_1on1_tactical",
    durationMinutes: 25,
    creditType: "live_25m",
    payoutWorkType: "guided_1on1_tactical_25m",
  },
  guided_1on1_intensive: {
    sessionType: "guided_1on1_intensive",
    durationMinutes: 50,
    creditType: "live_50m",
    payoutWorkType: "guided_1on1_intensive_50m",
  },
  live_pack_25m: {
    sessionType: "live_pack_25m",
    durationMinutes: 25,
    creditType: "live_25m",
    payoutWorkType: "guided_1on1_tactical_25m",
  },
  live_pack_50m: {
    sessionType: "live_pack_50m",
    durationMinutes: 50,
    creditType: "live_50m",
    payoutWorkType: "guided_1on1_intensive_50m",
  },
};

export function resolveSessionTypePolicy(sessionType: ScheduledSessionType): SessionTypePolicy {
  const policy = SESSION_TYPE_POLICIES[sessionType];
  if (!policy) {
    throw new Error(`Unsupported scheduled session type: ${String(sessionType)}`);
  }
  return policy;
}

function assertSafeIdentifier(value: string, label: string): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || trimmed.includes("/") || trimmed.includes("..")) {
    throw new Error(`Invalid ${label}.`);
  }
  return trimmed;
}

function parseUtcIso(iso: string, label: string): Date {
  const trimmed = typeof iso === "string" ? iso.trim() : "";
  const ms = Date.parse(trimmed);
  if (!trimmed || !Number.isFinite(ms)) {
    throw new Error(`Invalid UTC ISO timestamp for ${label}: ${String(iso)}`);
  }
  return new Date(ms);
}

/**
 * Builds a deterministic, Firestore-safe slot lock ID (`slot_${teacherId}_${normalizedUtcIso}`)
 * free of `/` or `..` segments to atomically prevent double-booking.
 */
export function buildDeterministicSlotLockId(teacherId: string, startsAtUtcIso: string): string {
  const safeTeacher = assertSafeIdentifier(teacherId, "teacherId").replace(/[^a-zA-Z0-9_-]/g, "_");
  const date = parseUtcIso(startsAtUtcIso, "startsAtUtcIso");
  const normalizedUtc = date
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replace(/:/g, "-");
  return `slot_${safeTeacher}_${normalizedUtc}`;
}

/**
 * Builds an idempotent Google Calendar API v3 event ID (`bk` + 28 lowercase hex chars from SHA-256).
 * Strictly compliant with Google Calendar event ID rules (5–1024 chars, `[a-v0-9]`).
 */
export function buildIdempotentCalendarEventId(slotLockId: string): string {
  const cleanLockId = assertSafeIdentifier(slotLockId, "slotLockId");
  const digest = createHash("sha256").update(cleanLockId).digest("hex").slice(0, 28);
  return `bk${digest}`;
}

export interface ComputeBookableAvailabilitySlotsInput {
  teacherId: string;
  teacherDisplayName?: string;
  availableBlocks: CalendarTimeWindow[];
  busyBlocks: CalendarTimeWindow[];
  bookedSlotLockIds: Set<string>;
  durationMinutes: 25 | 50;
  sessionType: ScheduledSessionType;
  bufferMinutes?: number;
  minNoticeHours?: number;
  now?: Date;
  staticMeetingUrl?: string;
}

/**
 * Slices teacher `AVAILABLE` calendar windows into bookable slots respecting minimum notice,
 * inter-session buffer, free/busy overlaps, and existing Core Firestore booking locks.
 */
export function computeBookableAvailabilitySlots(
  input: ComputeBookableAvailabilitySlotsInput,
): AvailabilitySlot[] {
  const teacherId = assertSafeIdentifier(input.teacherId, "teacherId");
  const bufferMinutes = input.bufferMinutes ?? 10;
  const minNoticeHours = input.minNoticeHours ?? 12;
  const now = input.now ?? new Date();

  if (!Number.isFinite(bufferMinutes) || bufferMinutes < 0) {
    throw new Error("bufferMinutes must be a non-negative finite number.");
  }
  if (!Number.isFinite(minNoticeHours) || minNoticeHours < 0) {
    throw new Error("minNoticeHours must be a non-negative finite number.");
  }

  const minStartMs = now.getTime() + minNoticeHours * 60 * 60 * 1000;
  const durationMs = input.durationMinutes * 60 * 1000;
  const stepMs = (input.durationMinutes + bufferMinutes) * 60 * 1000;

  const parsedBusy: Array<{ startMs: number; endMs: number }> = [];
  for (const busy of input.busyBlocks) {
    const startMs = Date.parse(busy.startUtcIso);
    const endMs = Date.parse(busy.endUtcIso);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      parsedBusy.push({ startMs, endMs });
    }
  }

  const seenLockIds = new Set<string>();
  const slots: AvailabilitySlot[] = [];

  for (const block of input.availableBlocks) {
    const blockStartMs = Date.parse(block.startUtcIso);
    const blockEndMs = Date.parse(block.endUtcIso);
    if (!Number.isFinite(blockStartMs) || !Number.isFinite(blockEndMs) || blockEndMs <= blockStartMs) {
      continue;
    }

    for (let cursor = blockStartMs; cursor + durationMs <= blockEndMs; cursor += stepMs) {
      const slotStartMs = cursor;
      const slotEndMs = cursor + durationMs;

      if (slotStartMs < minStartMs) {
        continue;
      }

      const overlapsBusy = parsedBusy.some(
        (busy) => slotStartMs < busy.endMs && slotEndMs > busy.startMs,
      );
      if (overlapsBusy) {
        continue;
      }

      const startsAtUtcIso = new Date(slotStartMs).toISOString();
      const endsAtUtcIso = new Date(slotEndMs).toISOString();
      const slotLockId = buildDeterministicSlotLockId(teacherId, startsAtUtcIso);

      if (input.bookedSlotLockIds.has(slotLockId) || seenLockIds.has(slotLockId)) {
        continue;
      }
      seenLockIds.add(slotLockId);

      slots.push({
        slotId: slotLockId,
        slotLockId,
        teacherId,
        ...(input.teacherDisplayName ? { teacherDisplayName: input.teacherDisplayName } : {}),
        startsAtUtcIso,
        endsAtUtcIso,
        durationMinutes: input.durationMinutes,
        sessionType: input.sessionType,
        ...(input.staticMeetingUrl ? { staticMeetingUrl: input.staticMeetingUrl } : {}),
      });
    }
  }

  return slots.sort((a, b) => a.startsAtUtcIso.localeCompare(b.startsAtUtcIso));
}

export interface EvaluateCancellationPolicyInput {
  startsAtUtcIso: string;
  canceledAtUtcIso: string;
  canceledBy: "student" | "teacher";
  isNoShow?: boolean;
}

export type CancellationPayoutAction =
  | "void_early_cancel"
  | "void_teacher_cancel"
  | "mark_payable";

export interface CancellationPolicyDecision {
  status: Exclude<ScheduledSessionStatus, "scheduled" | "completed">;
  refundCredit: boolean;
  payoutAction: CancellationPayoutAction;
  deleteCalendarEvent: boolean;
  triggerWhatsAppReschedule: boolean;
}

/**
 * Evaluates Commercial v2.0 cancellation, no-show, credit-refund, and teacher-payroll rules.
 */
export function evaluateCancellationPolicy(
  input: EvaluateCancellationPolicyInput,
): CancellationPolicyDecision {
  const startsAtMs = parseUtcIso(input.startsAtUtcIso, "startsAtUtcIso").getTime();
  const canceledAtMs = parseUtcIso(input.canceledAtUtcIso, "canceledAtUtcIso").getTime();

  if (input.isNoShow) {
    return {
      status: "student_no_show",
      refundCredit: false,
      payoutAction: "mark_payable",
      deleteCalendarEvent: false,
      triggerWhatsAppReschedule: false,
    };
  }

  if (input.canceledBy === "teacher") {
    return {
      status: "canceled_by_teacher",
      refundCredit: true,
      payoutAction: "void_teacher_cancel",
      deleteCalendarEvent: true,
      triggerWhatsAppReschedule: true,
    };
  }

  const hoursUntilStart = (startsAtMs - canceledAtMs) / (60 * 60 * 1000);
  if (hoursUntilStart >= 24) {
    return {
      status: "canceled_by_student_early",
      refundCredit: true,
      payoutAction: "void_early_cancel",
      deleteCalendarEvent: true,
      triggerWhatsAppReschedule: false,
    };
  }

  return {
    status: "canceled_by_student_late",
    refundCredit: false,
    payoutAction: "mark_payable",
    deleteCalendarEvent: true,
    triggerWhatsAppReschedule: false,
  };
}

interface GoogleServiceAccountCredentials {
  client_email: string;
  private_key: string;
}

function parseServiceAccountCredentials(rawJson: string | null): GoogleServiceAccountCredentials | null {
  if (!rawJson) return null;
  try {
    const cleaned = rawJson.replace(/^\uFEFF/, "").trim();
    const parsed = JSON.parse(cleaned) as Partial<GoogleServiceAccountCredentials>;
    if (
      typeof parsed.client_email === "string"
      && parsed.client_email.trim()
      && typeof parsed.private_key === "string"
      && parsed.private_key.trim()
    ) {
      return {
        client_email: parsed.client_email.trim(),
        private_key: parsed.private_key.replace(/\\n/g, "\n"),
      };
    }
  } catch {
    return null;
  }
  return null;
}

const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";
const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";

export interface ServiceAccountGoogleCalendarAdapterOptions {
  serviceAccountJson?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Zero-OAuth Google Calendar Bridge using a shared Google Service Account with RS256 JWT signing
 * via Node built-in `node:crypto` (zero additional npm packages). Future OAuth upgrades after
 * >10 teachers swap only this `CalendarSchedulingAdapter` implementation.
 */
export class ServiceAccountGoogleCalendarAdapter implements CalendarSchedulingAdapter {
  private readonly explicitJson?: string;
  private readonly fetchImpl: typeof fetch;
  private cachedToken: { accessToken: string; expiresAtMs: number } | null = null;

  constructor(options?: ServiceAccountGoogleCalendarAdapterOptions) {
    this.explicitJson = options?.serviceAccountJson;
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  private resolveCredentials(): GoogleServiceAccountCredentials | null {
    const schedulerEnvKey = "LUREXA_SCHEDULER_SERVICE_ACCOUNT_JSON";
    const raw =
      this.explicitJson?.trim()
      || process.env[schedulerEnvKey]?.trim()
      || getRawServiceAccountJson();
    return parseServiceAccountCredentials(raw);
  }

  isConfigured(): boolean {
    return this.resolveCredentials() !== null;
  }

  private createSignedJwt(credentials: GoogleServiceAccountCredentials, nowSec: number): string {
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: credentials.client_email,
        scope: GOOGLE_CALENDAR_SCOPE,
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

  private async getAccessToken(): Promise<string> {
    const nowMs = Date.now();
    if (this.cachedToken && this.cachedToken.expiresAtMs - 60_000 > nowMs) {
      return this.cachedToken.accessToken;
    }

    const credentials = this.resolveCredentials();
    if (!credentials) {
      throw new Error(
        "Google Calendar service account credentials are not configured (set LUREXA_SCHEDULER_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_JSON).",
      );
    }

    const assertion = this.createSignedJwt(credentials, Math.floor(nowMs / 1000));
    const body = new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    });

    const response = await this.fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(
        `Google OAuth2 token exchange failed (${response.status}): ${errorText.slice(0, 300)}`,
      );
    }

    const json = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) {
      throw new Error("Google OAuth2 token response omitted access_token.");
    }

    const expiresInSec = typeof json.expires_in === "number" && json.expires_in > 0 ? json.expires_in : 3600;
    this.cachedToken = {
      accessToken: json.access_token,
      expiresAtMs: nowMs + expiresInSec * 1000,
    };
    return json.access_token;
  }

  async listAvailableBlocks(input: {
    availabilityCalendarId: string;
    timeMinUtcIso: string;
    timeMaxUtcIso: string;
  }): Promise<CalendarTimeWindow[]> {
    const token = await this.getAccessToken();
    const params = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      timeMin: input.timeMinUtcIso,
      timeMax: input.timeMaxUtcIso,
      maxResults: "250",
    });

    const url = `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(input.availabilityCalendarId)}/events?${params.toString()}`;
    const response = await this.fetchImpl(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(
        `Google Calendar listAvailableBlocks failed (${response.status}): ${errorText.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as {
      items?: Array<{
        status?: string;
        summary?: string;
        start?: { dateTime?: string };
        end?: { dateTime?: string };
      }>;
    };

    const blocks: CalendarTimeWindow[] = [];
    for (const item of payload.items ?? []) {
      if (item.status === "cancelled") continue;
      const summary = item.summary ?? "";
      if (!summary.toUpperCase().includes("AVAILABLE")) continue;
      const startUtcIso = item.start?.dateTime;
      const endUtcIso = item.end?.dateTime;
      if (!startUtcIso || !endUtcIso) continue;
      blocks.push({
        startUtcIso,
        endUtcIso,
        summary,
      });
    }
    return blocks;
  }

  async queryBusyBlocks(input: {
    calendarEmails: string[];
    timeMinUtcIso: string;
    timeMaxUtcIso: string;
  }): Promise<CalendarTimeWindow[]> {
    const uniqueEmails = Array.from(
      new Set(input.calendarEmails.map((email) => email.trim()).filter(Boolean)),
    );
    if (uniqueEmails.length === 0) {
      return [];
    }

    const token = await this.getAccessToken();
    const response = await this.fetchImpl(`${GOOGLE_CALENDAR_API_BASE}/freeBusy`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        timeMin: input.timeMinUtcIso,
        timeMax: input.timeMaxUtcIso,
        items: uniqueEmails.map((id) => ({ id })),
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(
        `Google Calendar freeBusy query failed (${response.status}): ${errorText.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as {
      calendars?: Record<
        string,
        {
          busy?: Array<{ start?: string; end?: string }>;
        }
      >;
    };

    const busyWindows: CalendarTimeWindow[] = [];
    for (const cal of Object.values(payload.calendars ?? {})) {
      for (const window of cal.busy ?? []) {
        if (window.start && window.end) {
          busyWindows.push({
            startUtcIso: window.start,
            endUtcIso: window.end,
          });
        }
      }
    }
    return busyWindows;
  }

  async upsertBookedEvent(input: {
    availabilityCalendarId: string;
    eventId: string;
    summary: string;
    description: string;
    startsAtUtcIso: string;
    endsAtUtcIso: string;
    meetingUrl: string;
  }): Promise<{ eventId: string; htmlLink?: string }> {
    const token = await this.getAccessToken();
    const formattedSummary = input.summary.includes("[BOOKED]")
      ? input.summary
      : `[BOOKED] ${input.summary}`;

    const eventBody = {
      id: input.eventId,
      summary: formattedSummary,
      description: `${input.description}\n\nMeeting URL: ${input.meetingUrl}`.trim(),
      location: input.meetingUrl,
      start: { dateTime: input.startsAtUtcIso },
      end: { dateTime: input.endsAtUtcIso },
    };

    const calendarPath = `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(input.availabilityCalendarId)}/events`;
    let response = await this.fetchImpl(calendarPath, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(eventBody),
    });

    if (response.status === 409) {
      response = await this.fetchImpl(`${calendarPath}/${encodeURIComponent(input.eventId)}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      });
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(
        `Google Calendar upsertBookedEvent failed (${response.status}): ${errorText.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as { id?: string; htmlLink?: string };
    return {
      eventId: payload.id ?? input.eventId,
      ...(payload.htmlLink ? { htmlLink: payload.htmlLink } : {}),
    };
  }

  async deleteBookedEvent(input: {
    availabilityCalendarId: string;
    eventId: string;
  }): Promise<void> {
    const token = await this.getAccessToken();
    const url = `${GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(input.availabilityCalendarId)}/events/${encodeURIComponent(input.eventId)}`;
    const response = await this.fetchImpl(url, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 404 || response.status === 410 || response.ok) {
      return;
    }

    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Google Calendar deleteBookedEvent failed (${response.status}): ${errorText.slice(0, 300)}`,
    );
  }
}

const defaultCalendarAdapter = new ServiceAccountGoogleCalendarAdapter();

function resolveDatabase(databaseOverride?: CalendarSyncFirestoreLike): CalendarSyncFirestoreLike {
  return databaseOverride ?? (getServerFirestore() as unknown as CalendarSyncFirestoreLike);
}

export interface UpsertTeacherCalendarProfileInput {
  teacherId: string;
  displayName: string;
  availabilityCalendarId: string;
  primaryCalendarEmail: string;
  staticMeetingUrl: string;
  timezone: string;
  minNoticeHours?: number;
  bufferMinutes?: number;
  maxPodSeats?: number;
  active?: boolean;
  now?: Date;
}

export async function upsertTeacherCalendarProfile(
  profile: UpsertTeacherCalendarProfileInput,
  databaseOverride?: CalendarSyncFirestoreLike,
): Promise<TeacherCalendarProfile> {
  const teacherId = assertSafeIdentifier(profile.teacherId, "teacherId");
  const displayName = profile.displayName?.trim();
  const availabilityCalendarId = profile.availabilityCalendarId?.trim();
  const primaryCalendarEmail = profile.primaryCalendarEmail?.trim();
  const staticMeetingUrl = profile.staticMeetingUrl?.trim();
  const timezone = profile.timezone?.trim() || "America/Santo_Domingo";

  if (!displayName) throw new Error("displayName is required.");
  if (!availabilityCalendarId) throw new Error("availabilityCalendarId is required.");
  if (!primaryCalendarEmail) throw new Error("primaryCalendarEmail is required.");
  if (!staticMeetingUrl || !staticMeetingUrl.startsWith("https://")) {
    throw new Error("staticMeetingUrl must be a valid https:// URL.");
  }

  const minNoticeHours = profile.minNoticeHours ?? 12;
  const bufferMinutes = profile.bufferMinutes ?? 10;
  const maxPodSeats = profile.maxPodSeats ?? 6;
  if (!Number.isFinite(minNoticeHours) || minNoticeHours < 0) {
    throw new Error("minNoticeHours must be a non-negative number.");
  }
  if (!Number.isFinite(bufferMinutes) || bufferMinutes < 0) {
    throw new Error("bufferMinutes must be a non-negative number.");
  }
  if (!Number.isFinite(maxPodSeats) || maxPodSeats < 1) {
    throw new Error("maxPodSeats must be at least 1.");
  }

  const record: TeacherCalendarProfile = {
    teacherId,
    displayName,
    availabilityCalendarId,
    primaryCalendarEmail,
    staticMeetingUrl,
    timezone,
    minNoticeHours,
    bufferMinutes,
    maxPodSeats: Math.floor(maxPodSeats),
    active: profile.active ?? true,
    updatedAt: (profile.now ?? new Date()).toISOString(),
  };

  const database = resolveDatabase(databaseOverride);
  const docRef = database.collection("teacher_calendar_profiles").doc(teacherId);
  await database.runTransaction(async (tx) => {
    await tx.get(docRef);
    tx.set(docRef, record as unknown as Record<string, unknown>, { merge: true });
  });

  return record;
}

export async function listTeacherCalendarProfiles(
  databaseOverride?: CalendarSyncFirestoreLike,
): Promise<TeacherCalendarProfile[]> {
  const database = resolveDatabase(databaseOverride);
  const snap = await database.collection("teacher_calendar_profiles").get();
  if (snap.empty) return [];
  return snap.docs
    .map((doc) => ({
      ...(doc.data() as unknown as TeacherCalendarProfile),
      teacherId: (doc.data()?.teacherId as string | undefined) ?? doc.id,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export interface GetTeacherAvailableSlotsInput {
  teacherId: string;
  sessionType: ScheduledSessionType;
  rangeStartUtcIso: string;
  rangeEndUtcIso: string;
  now?: Date;
  databaseOverride?: CalendarSyncFirestoreLike;
  calendarAdapterOverride?: CalendarSchedulingAdapter;
}

export async function getTeacherAvailableSlots(
  input: GetTeacherAvailableSlotsInput,
): Promise<AvailabilitySlot[]> {
  const teacherId = assertSafeIdentifier(input.teacherId, "teacherId");
  const policy = resolveSessionTypePolicy(input.sessionType);
  const rangeStart = parseUtcIso(input.rangeStartUtcIso, "rangeStartUtcIso");
  const rangeEnd = parseUtcIso(input.rangeEndUtcIso, "rangeEndUtcIso");
  if (rangeEnd.getTime() <= rangeStart.getTime()) {
    throw new Error("rangeEndUtcIso must be after rangeStartUtcIso.");
  }

  const database = resolveDatabase(input.databaseOverride);
  const profileSnap = await database.collection("teacher_calendar_profiles").doc(teacherId).get();
  if (!profileSnap.exists) {
    throw new Error(`Teacher calendar profile not found: ${teacherId}`);
  }
  const profile = profileSnap.data() as unknown as TeacherCalendarProfile;
  if (!profile.active) {
    return [];
  }

  let locksQuery: CalendarSyncQueryLike = database.collection("scheduling");
  if (locksQuery.where) {
    locksQuery = locksQuery.where("teacherId", "==", teacherId);
  }
  const locksSnap = await locksQuery.get();
  const bookedSlotLockIds = new Set<string>();
  for (const doc of locksSnap.docs) {
    const data = doc.data();
    if (data.teacherId !== teacherId) continue;
    if (data.status === "released") continue;
    const lockId = (typeof data.slotLockId === "string" && data.slotLockId) || doc.id;
    bookedSlotLockIds.add(lockId);
  }

  const adapter = input.calendarAdapterOverride ?? defaultCalendarAdapter;
  const [availableBlocks, busyBlocks] = await Promise.all([
    adapter.listAvailableBlocks({
      availabilityCalendarId: profile.availabilityCalendarId,
      timeMinUtcIso: rangeStart.toISOString(),
      timeMaxUtcIso: rangeEnd.toISOString(),
    }),
    adapter.queryBusyBlocks({
      calendarEmails: [profile.primaryCalendarEmail],
      timeMinUtcIso: rangeStart.toISOString(),
      timeMaxUtcIso: rangeEnd.toISOString(),
    }),
  ]);

  return computeBookableAvailabilitySlots({
    teacherId,
    teacherDisplayName: profile.displayName,
    availableBlocks,
    busyBlocks,
    bookedSlotLockIds,
    durationMinutes: policy.durationMinutes,
    sessionType: input.sessionType,
    bufferMinutes: profile.bufferMinutes,
    minNoticeHours: profile.minNoticeHours,
    now: input.now,
  });
}

export interface BookScheduledSessionInput {
  teacherId: string;
  learnerId: string;
  sessionType: ScheduledSessionType;
  startsAtUtcIso: string;
  preClassMindBriefId?: string;
  now?: Date;
  databaseOverride?: CalendarSyncFirestoreLike;
  calendarAdapterOverride?: CalendarSchedulingAdapter;
}

export interface BookScheduledSessionResult {
  session: ScheduledSession;
  payout: TeacherPayoutEntry;
  calendarSynced: boolean;
  calendarHtmlLink?: string;
  calendarSyncWarning?: string;
}

/**
 * Atomically books a live human session inside ONE Firestore transaction:
 * 1) verifies deterministic slot lock `scheduling/${slotLockId}` is free,
 * 2) verifies & deducts 1 matching human credit + writes `human_credit_ledger`,
 * 3) creates `scheduling/${slotLockId}` + `scheduled_sessions/${sessionId}`,
 * 4) queues `teacher_payout_ledger/${payoutId}` (`pending_completion`).
 * After commit, idempotently writes the `[BOOKED]` Google Calendar event (`bk<sha256>`).
 */
export async function bookScheduledSession(
  input: BookScheduledSessionInput,
): Promise<BookScheduledSessionResult> {
  const teacherId = assertSafeIdentifier(input.teacherId, "teacherId");
  const learnerId = assertSafeIdentifier(input.learnerId, "learnerId");
  if (teacherId === learnerId) {
    throw new Error("Teachers cannot book a live session with themselves.");
  }
  const policy = resolveSessionTypePolicy(input.sessionType);
  const startsAtDate = parseUtcIso(input.startsAtUtcIso, "startsAtUtcIso");
  const startsAtUtcIso = startsAtDate.toISOString();
  const endsAtUtcIso = new Date(
    startsAtDate.getTime() + policy.durationMinutes * 60 * 1000,
  ).toISOString();

  const slotLockId = buildDeterministicSlotLockId(teacherId, startsAtUtcIso);
  const calendarEventId = buildIdempotentCalendarEventId(slotLockId);
  const now = input.now ?? new Date();
  if (startsAtDate.getTime() <= now.getTime()) {
    throw new Error("Cannot book a session in the past.");
  }
  const nowIso = now.toISOString();

  const sessionId = `sess_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 10)}`;
  const payoutId = `payout_session_${sessionId}`;
  const creditLedgerId = buildDeterministicCreditLedgerId(
    "consume",
    learnerId,
    policy.creditType,
    sessionId,
  );

  const database = resolveDatabase(input.databaseOverride);
  const profileRef = database.collection("teacher_calendar_profiles").doc(teacherId);
  const lockRef = database.collection("scheduling").doc(slotLockId);
  const creditAccountRef = database.collection("human_credits").doc(learnerId);
  const creditLedgerRef = database.collection("human_credit_ledger").doc(creditLedgerId);
  const sessionRef = database.collection("scheduled_sessions").doc(sessionId);
  const payoutRef = database.collection("teacher_payout_ledger").doc(payoutId);

  const txResult = await database.runTransaction(async (tx) => {
    // Firestore invariant: all reads before any writes.
    const [profileSnap, lockSnap, creditSnap] = await Promise.all([
      tx.get(profileRef),
      tx.get(lockRef),
      tx.get(creditAccountRef),
    ]);

    if (!profileSnap.exists) {
      throw new Error(`Teacher calendar profile not found: ${teacherId}`);
    }
    const profile = profileSnap.data() as unknown as TeacherCalendarProfile;
    if (!profile.active) {
      throw new Error(`Teacher calendar profile is inactive: ${teacherId}`);
    }

    if (lockSnap.exists) {
      const lockData = lockSnap.data() ?? {};
      if (lockData.status !== "released") {
        throw new Error("This time slot is already booked.");
      }
    }

    const currentBalances: HumanCreditBalances = normalizeHumanCreditBalances(
      creditSnap.exists ? creditSnap.data()?.balances : undefined,
    );
    const availableCredits = currentBalances[policy.creditType];
    if (availableCredits < 1) {
      throw new Error(
        `Insufficient ${policy.creditType} human credits to book ${input.sessionType}.`,
      );
    }

    const nextBalances: HumanCreditBalances = {
      ...currentBalances,
      [policy.creditType]: availableCredits - 1,
    };

    const creditLedgerEntry: HumanCreditLedgerEntry = {
      id: creditLedgerId,
      userId: learnerId,
      creditType: policy.creditType,
      delta: -1,
      reason: `Booked ${input.sessionType} session (${startsAtUtcIso})`,
      source: "session_booking",
      referenceId: sessionId,
      createdAt: nowIso,
    };

    const session: ScheduledSession = {
      id: sessionId,
      slotLockId,
      teacherId,
      learnerIds: [learnerId],
      sessionType: input.sessionType,
      startsAtUtcIso,
      endsAtUtcIso,
      durationMinutes: policy.durationMinutes,
      meetingUrl: profile.staticMeetingUrl,
      calendarEventId,
      ...(input.preClassMindBriefId?.trim()
        ? { preClassMindBriefId: input.preClassMindBriefId.trim() }
        : {}),
      status: "scheduled",
      creditTypeUsed: policy.creditType,
      payoutLedgerEntryId: payoutId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const calc = calculateTeacherPayout({
      workType: policy.payoutWorkType,
      learnerCount: 1,
    });
    const payout: TeacherPayoutEntry = {
      id: payoutId,
      teacherId,
      sessionId,
      workType: calc.workType,
      learnerCount: calc.learnerCount,
      baseAmountDop: calc.baseAmountDop,
      seatBonusDop: calc.seatBonusDop,
      totalAmountDop: calc.totalAmountDop,
      fxRateDopPerUsd: calc.fxRateDopPerUsd,
      amountUsd: calc.amountUsd,
      status: "pending_completion",
      payoutMonth: formatPayoutMonth(startsAtDate),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    tx.set(
      creditAccountRef,
      {
        userId: learnerId,
        balances: nextBalances,
        updatedAt: nowIso,
      },
      { merge: true },
    );
    tx.set(creditLedgerRef, creditLedgerEntry as unknown as Record<string, unknown>, {
      merge: false,
    });
    tx.set(
      lockRef,
      {
        slotLockId,
        teacherId,
        sessionId,
        learnerIds: [learnerId],
        startsAtUtcIso,
        endsAtUtcIso,
        status: "booked",
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: false },
    );
    tx.set(sessionRef, session as unknown as Record<string, unknown>, { merge: false });
    tx.set(payoutRef, payout as unknown as Record<string, unknown>, { merge: false });

    return { session, payout, profile };
  });

  const adapter = input.calendarAdapterOverride ?? defaultCalendarAdapter;
  const shouldSyncCalendar =
    Boolean(input.calendarAdapterOverride) || defaultCalendarAdapter.isConfigured();

  if (!shouldSyncCalendar) {
    return {
      session: txResult.session,
      payout: txResult.payout,
      calendarSynced: false,
      calendarSyncWarning:
        "Google Calendar service account is not configured; Core booking lock persisted.",
    };
  }

  try {
    const calResult = await adapter.upsertBookedEvent({
      availabilityCalendarId: txResult.profile.availabilityCalendarId,
      eventId: calendarEventId,
      summary: `[BOOKED] Lurexa ${input.sessionType} (${learnerId})`,
      description: `Lurexa Session ID: ${sessionId}\nTeacher: ${txResult.profile.displayName}\nLearner: ${learnerId}${txResult.session.preClassMindBriefId ? `\nMind Brief: ${txResult.session.preClassMindBriefId}` : ""}`,
      startsAtUtcIso,
      endsAtUtcIso,
      meetingUrl: txResult.profile.staticMeetingUrl,
    });
    return {
      session: txResult.session,
      payout: txResult.payout,
      calendarSynced: true,
      ...(calResult.htmlLink ? { calendarHtmlLink: calResult.htmlLink } : {}),
    };
  } catch (error) {
    return {
      session: txResult.session,
      payout: txResult.payout,
      calendarSynced: false,
      calendarSyncWarning: error instanceof Error ? error.message : String(error),
    };
  }
}

export interface CancelScheduledSessionInput {
  sessionId: string;
  actorId: string;
  canceledBy: "student" | "teacher";
  isNoShow?: boolean;
  reason?: string;
  now?: Date;
  databaseOverride?: CalendarSyncFirestoreLike;
  calendarAdapterOverride?: CalendarSchedulingAdapter;
}

export interface CancelScheduledSessionResult {
  session: ScheduledSession;
  decision: CancellationPolicyDecision;
  refundedCredit: boolean;
  payout?: TeacherPayoutEntry;
  calendarEventDeleted: boolean;
  calendarSyncWarning?: string;
  whatsAppRescheduleUrl?: string;
}

function buildTeacherCancelWhatsAppRescheduleUrl(input: {
  session: ScheduledSession;
  reason?: string;
}): string {
  const config = getDrBankTransferConfig();
  const lines = [
    "Hola! Tu educador de Lurexa tuvo que reprogramar tu sesión en vivo.",
    `• Sesión: ${input.session.id} (${input.session.startsAtUtcIso})`,
    `• Crédito devuelto automáticamente: 1x ${input.session.creditTypeUsed}`,
    ...(input.reason?.trim() ? [`• Motivo: ${input.reason.trim()}`] : []),
    "Responde este mensaje o abre Lurexa para elegir tu nuevo horario sin costo adicional.",
  ];
  return `https://wa.me/${config.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Cancels or marks no-show on a scheduled session with strict actor authorization,
 * policy-driven credit refunds, payout transitions, slot-lock release, and calendar cleanup.
 */
export async function cancelScheduledSession(
  input: CancelScheduledSessionInput,
): Promise<CancelScheduledSessionResult> {
  const sessionId = assertSafeIdentifier(input.sessionId, "sessionId");
  const actorId = assertSafeIdentifier(input.actorId, "actorId");
  if (input.canceledBy !== "student" && input.canceledBy !== "teacher") {
    throw new Error(`Invalid canceledBy value: ${String(input.canceledBy)}`);
  }

  const database = resolveDatabase(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const sessionRef = database.collection("scheduled_sessions").doc(sessionId);

  const txResult = await database.runTransaction(async (tx) => {
    const sessionSnap = await tx.get(sessionRef);
    if (!sessionSnap.exists) {
      throw new Error(`Scheduled session not found: ${sessionId}`);
    }
    const existing = sessionSnap.data() as unknown as ScheduledSession;

    if (existing.status !== "scheduled") {
      throw new Error(
        `Cannot cancel session ${sessionId} because its status is "${existing.status}".`,
      );
    }

    if (input.isNoShow && input.canceledBy !== "teacher") {
      throw new Error("Unauthorized: only the assigned teacher may mark a session as student no-show.");
    }

    if (input.canceledBy === "student") {
      if (!Array.isArray(existing.learnerIds) || !existing.learnerIds.includes(actorId)) {
        throw new Error("Unauthorized: students may only cancel their own scheduled sessions.");
      }
    } else if (existing.teacherId !== actorId) {
      throw new Error("Unauthorized: teachers may only cancel their own scheduled sessions.");
    }

    const decision = evaluateCancellationPolicy({
      startsAtUtcIso: existing.startsAtUtcIso,
      canceledAtUtcIso: nowIso,
      canceledBy: input.canceledBy,
      isNoShow: input.isNoShow,
    });

    const profileRef = database.collection("teacher_calendar_profiles").doc(existing.teacherId);
    const payoutRef = database.collection("teacher_payout_ledger").doc(existing.payoutLedgerEntryId);
    const lockRef = database.collection("scheduling").doc(existing.slotLockId);

    const learnerIdsToRefund = decision.refundCredit ? existing.learnerIds : [];
    const creditAccountRefs = learnerIdsToRefund.map((learnerId) => ({
      learnerId,
      accountRef: database.collection("human_credits").doc(learnerId),
      ledgerId: buildDeterministicCreditLedgerId(
        "refund",
        learnerId,
        existing.creditTypeUsed,
        sessionId,
      ),
    }));

    // Firestore invariant: finish all reads before writes.
    const [profileSnap, payoutSnap, ...creditSnaps] = await Promise.all([
      tx.get(profileRef),
      tx.get(payoutRef),
      ...creditAccountRefs.map((item) => tx.get(item.accountRef)),
    ]);

    const updatedSession: ScheduledSession = {
      ...existing,
      status: decision.status,
      canceledAt: nowIso,
      ...(input.reason?.trim() ? { cancelReason: input.reason.trim() } : {}),
      updatedAt: nowIso,
    };
    tx.set(sessionRef, updatedSession as unknown as Record<string, unknown>, { merge: true });

    if (
      decision.status === "canceled_by_student_early"
      || decision.status === "canceled_by_teacher"
    ) {
      tx.set(
        lockRef,
        {
          slotLockId: existing.slotLockId,
          teacherId: existing.teacherId,
          sessionId,
          status: "released",
          releasedAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true },
      );
    }

    if (decision.refundCredit) {
      for (let i = 0; i < creditAccountRefs.length; i += 1) {
        const refInfo = creditAccountRefs[i]!;
        const snap = creditSnaps[i]!;
        const currentBalances = normalizeHumanCreditBalances(
          snap.exists ? snap.data()?.balances : undefined,
        );
        const nextBalances: HumanCreditBalances = {
          ...currentBalances,
          [existing.creditTypeUsed]: currentBalances[existing.creditTypeUsed] + 1,
        };
        const refundLedger: HumanCreditLedgerEntry = {
          id: refInfo.ledgerId,
          userId: refInfo.learnerId,
          creditType: existing.creditTypeUsed,
          delta: 1,
          reason: `Refund for ${decision.status} (${sessionId})`,
          source: "session_cancellation_refund",
          referenceId: sessionId,
          createdAt: nowIso,
        };
        tx.set(
          refInfo.accountRef,
          {
            userId: refInfo.learnerId,
            balances: nextBalances,
            updatedAt: nowIso,
          },
          { merge: true },
        );
        tx.set(
          database.collection("human_credit_ledger").doc(refInfo.ledgerId),
          refundLedger as unknown as Record<string, unknown>,
          { merge: false },
        );
      }
    }

    let updatedPayout: TeacherPayoutEntry | undefined;
    if (payoutSnap.exists) {
      const existingPayout = payoutSnap.data() as unknown as TeacherPayoutEntry;
      if (decision.payoutAction === "mark_payable") {
        updatedPayout = {
          ...existingPayout,
          status: "payable",
          ...(input.reason?.trim() ? { notes: input.reason.trim() } : {}),
          updatedAt: nowIso,
        };
      } else {
        updatedPayout = {
          ...existingPayout,
          totalAmountDop: 0,
          amountUsd: 0,
          status:
            decision.payoutAction === "void_teacher_cancel"
              ? "voided_teacher_cancel"
              : "voided_early_cancel",
          ...(input.reason?.trim() ? { notes: input.reason.trim() } : {}),
          updatedAt: nowIso,
        };
      }
      tx.set(payoutRef, updatedPayout as unknown as Record<string, unknown>, { merge: true });
    }

    const availabilityCalendarId = profileSnap.exists
      ? (profileSnap.data()?.availabilityCalendarId as string | undefined)
      : undefined;

    return {
      updatedSession,
      decision,
      updatedPayout,
      availabilityCalendarId,
    };
  });

  let calendarEventDeleted = false;
  let calendarSyncWarning: string | undefined;

  if (txResult.decision.deleteCalendarEvent && txResult.availabilityCalendarId) {
    const adapter = input.calendarAdapterOverride ?? defaultCalendarAdapter;
    const shouldSync =
      Boolean(input.calendarAdapterOverride) || defaultCalendarAdapter.isConfigured();
    if (shouldSync) {
      try {
        await adapter.deleteBookedEvent({
          availabilityCalendarId: txResult.availabilityCalendarId,
          eventId: txResult.updatedSession.calendarEventId,
        });
        calendarEventDeleted = true;
      } catch (error) {
        calendarSyncWarning = error instanceof Error ? error.message : String(error);
      }
    }
  }

  const whatsAppRescheduleUrl = txResult.decision.triggerWhatsAppReschedule
    ? buildTeacherCancelWhatsAppRescheduleUrl({
        session: txResult.updatedSession,
        reason: input.reason,
      })
    : undefined;

  return {
    session: txResult.updatedSession,
    decision: txResult.decision,
    refundedCredit: txResult.decision.refundCredit,
    ...(txResult.updatedPayout ? { payout: txResult.updatedPayout } : {}),
    calendarEventDeleted,
    ...(calendarSyncWarning ? { calendarSyncWarning } : {}),
    ...(whatsAppRescheduleUrl ? { whatsAppRescheduleUrl } : {}),
  };
}

export interface CompleteScheduledSessionInput {
  sessionId: string;
  teacherActorId: string;
  now?: Date;
  databaseOverride?: CalendarSyncFirestoreLike;
}

export interface CompleteScheduledSessionResult {
  session: ScheduledSession;
  payout?: TeacherPayoutEntry;
}

/**
 * Marks a scheduled session as `completed` (enforcing `session.teacherId === teacherActorId`)
 * and atomically promotes its `teacher_payout_ledger` entry to `payable`.
 */
export async function completeScheduledSession(
  input: CompleteScheduledSessionInput,
): Promise<CompleteScheduledSessionResult> {
  const sessionId = assertSafeIdentifier(input.sessionId, "sessionId");
  const teacherActorId = assertSafeIdentifier(input.teacherActorId, "teacherActorId");
  const database = resolveDatabase(input.databaseOverride);
  const nowIso = (input.now ?? new Date()).toISOString();

  const sessionRef = database.collection("scheduled_sessions").doc(sessionId);

  return database.runTransaction(async (tx) => {
    const sessionSnap = await tx.get(sessionRef);
    if (!sessionSnap.exists) {
      throw new Error(`Scheduled session not found: ${sessionId}`);
    }
    const existing = sessionSnap.data() as unknown as ScheduledSession;
    if (existing.teacherId !== teacherActorId) {
      throw new Error("Unauthorized: only the assigned teacher may complete this session.");
    }
    if (existing.status !== "scheduled") {
      throw new Error(
        `Cannot complete session ${sessionId} from status "${existing.status}".`,
      );
    }

    const payoutRef = database.collection("teacher_payout_ledger").doc(existing.payoutLedgerEntryId);
    const payoutSnap = await tx.get(payoutRef);

    const updatedSession: ScheduledSession = {
      ...existing,
      status: "completed",
      completedAt: nowIso,
      updatedAt: nowIso,
    };
    tx.set(sessionRef, updatedSession as unknown as Record<string, unknown>, { merge: true });

    let updatedPayout: TeacherPayoutEntry | undefined;
    if (payoutSnap.exists) {
      const existingPayout = payoutSnap.data() as unknown as TeacherPayoutEntry;
      if (existingPayout.status === "pending_completion") {
        updatedPayout = {
          ...existingPayout,
          status: "payable",
          updatedAt: nowIso,
        };
        tx.set(payoutRef, updatedPayout as unknown as Record<string, unknown>, { merge: true });
      } else {
        updatedPayout = existingPayout;
      }
    }

    return {
      session: updatedSession,
      ...(updatedPayout ? { payout: updatedPayout } : {}),
    };
  });
}

export interface ListScheduledSessionsInput {
  learnerId?: string;
  teacherId?: string;
  limit?: number;
  databaseOverride?: CalendarSyncFirestoreLike;
}

export async function listScheduledSessions(
  input?: ListScheduledSessionsInput,
): Promise<ScheduledSession[]> {
  const database = resolveDatabase(input?.databaseOverride);
  const learnerId = input?.learnerId?.trim();
  const teacherId = input?.teacherId?.trim();
  const maxItems = Math.max(1, Math.min(200, input?.limit ?? 50));

  let query: CalendarSyncQueryLike = database.collection("scheduled_sessions");
  if (teacherId && query.where) {
    query = query.where("teacherId", "==", teacherId);
  } else if (learnerId && query.where) {
    query = query.where("learnerIds", "array-contains", learnerId);
  }
  if (query.limit) {
    query = query.limit(Math.max(maxItems * 2, 100));
  }

  const snap = await query.get();
  if (snap.empty) return [];

  return snap.docs
    .map((doc) => ({
      ...(doc.data() as unknown as ScheduledSession),
      id: (doc.data()?.id as string | undefined) ?? doc.id,
    }))
    .filter((session) => {
      if (teacherId && session.teacherId !== teacherId) return false;
      if (
        learnerId
        && (!Array.isArray(session.learnerIds) || !session.learnerIds.includes(learnerId))
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => String(b.startsAtUtcIso ?? "").localeCompare(String(a.startsAtUtcIso ?? "")))
    .slice(0, maxItems);
}

export const CalendarSyncService = {
  buildDeterministicSlotLockId,
  buildIdempotentCalendarEventId,
  resolveSessionTypePolicy,
  computeBookableAvailabilitySlots,
  evaluateCancellationPolicy,
  upsertTeacherCalendarProfile,
  listTeacherCalendarProfiles,
  getTeacherAvailableSlots,
  bookScheduledSession,
  cancelScheduledSession,
  completeScheduledSession,
  listScheduledSessions,
};
