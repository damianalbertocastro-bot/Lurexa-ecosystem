import { getHumanCreditAccount } from "@lurexa/backend/billing/human-credits.server";
import {
  formatPayoutMonth,
  listTeacherPayouts,
} from "@lurexa/backend/billing/teacher-payout-ledger.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import type {
  AvailabilitySlot,
  ScheduledSession,
  ScheduledSessionType,
  TeacherCalendarProfile,
  TeacherPayoutEntry,
} from "@lurexa/types";
import {
  bookScheduledSession,
  cancelScheduledSession,
  completeScheduledSession,
  getTeacherAvailableSlots,
  listScheduledSessions,
  listTeacherCalendarProfiles,
  upsertTeacherCalendarProfile,
} from "@lurexa/backend/calendar-sync.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

const SESSION_TYPES = [
  "guided_pod",
  "guided_1on1_tactical",
  "guided_1on1_intensive",
  "live_pack_25m",
  "live_pack_50m",
] as const;

const safeDocIdSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLength)
    .refine((value) => !value.includes("/") && !value.includes(".."), {
      message: "Identifier must not contain path separators.",
    });

const schedulingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_calendar_profile"),
    displayName: z.string().trim().min(1).max(120).optional(),
    availabilityCalendarId: z.string().trim().min(1).max(256),
    primaryCalendarEmail: z.string().trim().email().max(254),
    staticMeetingUrl: z
      .string()
      .trim()
      .url()
      .max(1024)
      .refine((value) => value.startsWith("https://"), {
        message: "staticMeetingUrl must start with https://",
      }),
    timezone: z.string().trim().min(1).max(100),
    minNoticeHours: z.number().int().min(12).max(72).optional(),
    bufferMinutes: z.number().int().min(0).max(30).optional(),
    maxPodSeats: z.number().int().min(2).max(6).optional(),
    active: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("book"),
    teacherId: safeDocIdSchema(160),
    sessionType: z.enum(SESSION_TYPES),
    startsAtUtcIso: z.string().trim().min(1).max(64),
    preClassMindBriefId: safeDocIdSchema(200).optional(),
  }),
  z.object({
    action: z.literal("cancel"),
    sessionId: safeDocIdSchema(200),
    canceledBy: z.enum(["student", "teacher"]).optional(),
    isNoShow: z.boolean().optional(),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("complete"),
    sessionId: safeDocIdSchema(200),
  }),
]);

interface TeacherAccessResult {
  allowed: boolean;
  displayName: string;
}

const VERIFIED_CORE_TEACHER_ROLES = new Set([
  "teacher",
  "educator",
  "admin",
  "super_admin",
  "superadmin",
]);

function isVerifiedCoreTeacherRole(role: unknown): boolean {
  return typeof role === "string" && VERIFIED_CORE_TEACHER_ROLES.has(role.trim().toLowerCase());
}

async function resolveTeacherAccess(actor: {
  uid: string;
  email: string | null;
  role?: string | null;
}): Promise<TeacherAccessResult> {
  const fallbackName = actor.email?.split("@")[0]?.trim() || "Lurexa Educator";

  if (typeof actor.role === "string" && actor.role.trim().toLowerCase() === "student") {
    return { allowed: false, displayName: fallbackName };
  }

  let userData: Record<string, unknown> | undefined;
  try {
    const userSnap = await getServerFirestore().collection("users").doc(actor.uid).get();
    if (userSnap.exists) {
      userData = userSnap.data() as Record<string, unknown> | undefined;
    }
  } catch {
    // Continue with token role check if user doc is transiently unreadable
  }

  const displayName =
    (typeof userData?.displayName === "string" && userData.displayName.trim())
    || (typeof userData?.name === "string" && userData.name.trim())
    || fallbackName;

  if (typeof userData?.role === "string" && userData.role.trim().toLowerCase() === "student") {
    return { allowed: false, displayName };
  }

  if (
    isVerifiedCoreTeacherRole(actor.role)
    || isVerifiedCoreTeacherRole(userData?.role)
    || userData?.isTeacher === true
    || userData?.isEducator === true
  ) {
    return { allowed: true, displayName };
  }

  return { allowed: false, displayName };
}

function summarizePayouts(payouts: TeacherPayoutEntry[]): {
  pendingCompletionDop: number;
  payableThisMonthDop: number;
  paidDop: number;
  monthLabel: string;
} {
  const currentMonth = formatPayoutMonth(new Date());
  let pendingCompletionDop = 0;
  let payableThisMonthDop = 0;
  let paidDop = 0;

  for (const entry of payouts) {
    if (entry.status === "pending_completion") {
      pendingCompletionDop += entry.totalAmountDop;
    } else if (entry.status === "payable" && entry.payoutMonth === currentMonth) {
      payableThisMonthDop += entry.totalAmountDop;
    } else if (entry.status === "paid") {
      paidDop += entry.totalAmountDop;
    }
  }

  return {
    pendingCompletionDop,
    payableThisMonthDop,
    paidDop,
    monthLabel: currentMonth,
  };
}

function toPublicTeacherDirectoryItem(profile: TeacherCalendarProfile) {
  return {
    teacherId: profile.teacherId,
    displayName: profile.displayName,
    timezone: profile.timezone,
    minNoticeHours: profile.minNoticeHours,
    bufferMinutes: profile.bufferMinutes,
    maxPodSeats: profile.maxPodSeats,
    active: profile.active,
  };
}

function isValidSessionType(value: string | null): value is ScheduledSessionType {
  return Boolean(value && (SESSION_TYPES as readonly string[]).includes(value));
}

export async function GET(request: Request): Promise<Response> {
  let actor: Awaited<ReturnType<typeof CoursePlatformService.authenticate>>;
  try {
    actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
  } catch {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: privateNoStoreHeaders },
    );
  }

  const url = new URL(request.url);
  const roleParam = url.searchParams.get("role")?.trim().toLowerCase();

  if (roleParam === "teacher") {
    const teacherAccess = await resolveTeacherAccess(actor);
    if (!teacherAccess.allowed) {
      return Response.json(
        { error: "Forbidden: teacher or educator role is required to access teacher scheduling." },
        { status: 403, headers: privateNoStoreHeaders },
      );
    }

    try {
      const [profiles, sessions, payouts] = await Promise.all([
        listTeacherCalendarProfiles(),
        listScheduledSessions({ teacherId: actor.uid }),
        listTeacherPayouts({ teacherId: actor.uid }),
      ]);

      const profile = profiles.find((entry) => entry.teacherId === actor.uid) ?? null;
      const serviceAccountEmail = process.env.GOOGLE_CALENDAR_SERVICE_ACCOUNT_EMAIL?.trim() || "";
      const payoutSummary = summarizePayouts(payouts);

      return Response.json(
        {
          profile,
          sessions,
          payouts,
          payoutLedger: payouts,
          payoutSummary,
          serviceAccountEmail,
        },
        { status: 200, headers: privateNoStoreHeaders },
      );
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Unable to load teacher scheduling data." },
        { status: 500, headers: privateNoStoreHeaders },
      );
    }
  }

  // Learner scheduling mode (default)
  const teacherIdParam = url.searchParams.get("teacherId")?.trim() || undefined;
  const sessionTypeParam = url.searchParams.get("sessionType")?.trim() || null;

  if (sessionTypeParam && !isValidSessionType(sessionTypeParam)) {
    return Response.json(
      { error: `Invalid sessionType parameter: ${sessionTypeParam}` },
      { status: 400, headers: privateNoStoreHeaders },
    );
  }

  try {
    const [allProfiles, sessions, credits] = await Promise.all([
      listTeacherCalendarProfiles(),
      listScheduledSessions({ learnerId: actor.uid }),
      getHumanCreditAccount({ userId: actor.uid }),
    ]);

    const teachers = allProfiles
      .filter((profile) => profile.active)
      .map(toPublicTeacherDirectoryItem);

    let slots: AvailabilitySlot[] = [];
    let slotsWarning: string | undefined;

    if (teacherIdParam && sessionTypeParam && isValidSessionType(sessionTypeParam)) {
      const now = new Date();
      const rangeStartParam = url.searchParams.get("rangeStartUtcIso")?.trim();
      const rangeEndParam = url.searchParams.get("rangeEndUtcIso")?.trim();

      const parsedStart = rangeStartParam ? Date.parse(rangeStartParam) : Number.NaN;
      const parsedEnd = rangeEndParam ? Date.parse(rangeEndParam) : Number.NaN;

      const rangeStartDate = Number.isFinite(parsedStart) ? new Date(parsedStart) : now;
      const maxEndMs = rangeStartDate.getTime() + 30 * 24 * 60 * 60 * 1000;
      const defaultEndMs = rangeStartDate.getTime() + 14 * 24 * 60 * 60 * 1000;
      const rangeEndDate = Number.isFinite(parsedEnd)
        ? new Date(Math.min(parsedEnd, maxEndMs))
        : new Date(defaultEndMs);

      try {
        slots = await getTeacherAvailableSlots({
          teacherId: teacherIdParam,
          sessionType: sessionTypeParam,
          rangeStartUtcIso: rangeStartDate.toISOString(),
          rangeEndUtcIso: rangeEndDate.toISOString(),
          now,
        });
      } catch (slotError) {
        slots = [];
        slotsWarning =
          slotError instanceof Error
            ? slotError.message
            : "Live calendar availability could not be retrieved right now.";
      }
    }

    return Response.json(
      {
        teachers,
        slots,
        ...(slotsWarning ? { slotsWarning } : {}),
        sessions,
        credits,
      },
      { status: 200, headers: privateNoStoreHeaders },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to load learner scheduling data." },
      { status: 500, headers: privateNoStoreHeaders },
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  let actor: Awaited<ReturnType<typeof CoursePlatformService.authenticate>>;
  try {
    actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
  } catch {
    return Response.json(
      { error: "Authentication is required." },
      { status: 401, headers: privateNoStoreHeaders },
    );
  }

  const parsed = await parseJsonBodyWithSchema(request, schedulingActionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const payload = parsed.data;

  // 1. save_calendar_profile (teacher-only)
  if (payload.action === "save_calendar_profile") {
    const teacherAccess = await resolveTeacherAccess(actor);
    if (!teacherAccess.allowed) {
      return Response.json(
        { error: "Forbidden: students cannot configure teacher calendar profiles." },
        { status: 403, headers: privateNoStoreHeaders },
      );
    }

    try {
      const profile = await upsertTeacherCalendarProfile({
        teacherId: actor.uid,
        displayName: payload.displayName ?? teacherAccess.displayName,
        availabilityCalendarId: payload.availabilityCalendarId,
        primaryCalendarEmail: payload.primaryCalendarEmail,
        staticMeetingUrl: payload.staticMeetingUrl,
        timezone: payload.timezone,
        minNoticeHours: payload.minNoticeHours ?? 12,
        bufferMinutes: payload.bufferMinutes ?? 10,
        maxPodSeats: payload.maxPodSeats ?? 6,
        active: payload.active ?? true,
      });

      return Response.json(
        {
          profile,
          message: "Zero-OAuth Google Calendar bridge profile saved successfully.",
        },
        { status: 200, headers: privateNoStoreHeaders },
      );
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Unable to save calendar profile." },
        { status: 400, headers: privateNoStoreHeaders },
      );
    }
  }

  // 2. book (authenticated learner)
  if (payload.action === "book") {
    try {
      const result = await bookScheduledSession({
        teacherId: payload.teacherId,
        learnerId: actor.uid,
        sessionType: payload.sessionType,
        startsAtUtcIso: payload.startsAtUtcIso,
        preClassMindBriefId: payload.preClassMindBriefId,
      });

      return Response.json(
        {
          session: result.session,
          calendarSynced: result.calendarSynced,
          ...(result.calendarHtmlLink ? { calendarHtmlLink: result.calendarHtmlLink } : {}),
          ...(result.calendarSyncWarning ? { calendarSyncWarning: result.calendarSyncWarning } : {}),
        },
        { status: 201, headers: privateNoStoreHeaders },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to book live session.";
      const lower = message.toLowerCase();
      const status = lower.includes("already booked")
        ? 409
        : lower.includes("insufficient")
          ? 402
          : lower.includes("not found")
            ? 404
            : 400;
      return Response.json({ error: message }, { status, headers: privateNoStoreHeaders });
    }
  }

  // 3. cancel (learner or teacher, strict ownership enforced)
  if (payload.action === "cancel") {
    let resolvedCanceledBy: "student" | "teacher" | undefined = payload.canceledBy;

    // Inspect session record to infer caller role when omitted (e.g. teacher workspace UI)
    // and enforce that only the assigned teacher may mark student no-show.
    let sessionData: Partial<ScheduledSession> | undefined;
    try {
      const snap = await getServerFirestore()
        .collection("scheduled_sessions")
        .doc(payload.sessionId)
        .get();
      if (snap.exists) {
        sessionData = snap.data() as Partial<ScheduledSession> | undefined;
      }
    } catch {
      // Backend transaction will validate existence and ownership
    }

    if (!resolvedCanceledBy && sessionData) {
      if (sessionData.teacherId === actor.uid) {
        resolvedCanceledBy = "teacher";
      } else if (Array.isArray(sessionData.learnerIds) && sessionData.learnerIds.includes(actor.uid)) {
        resolvedCanceledBy = "student";
      }
    }

    if (!resolvedCanceledBy) {
      return Response.json(
        { error: "Unable to verify session participant role for cancellation." },
        { status: 403, headers: privateNoStoreHeaders },
      );
    }

    if (payload.isNoShow && resolvedCanceledBy !== "teacher") {
      return Response.json(
        { error: "Forbidden: only the assigned teacher may mark a session as student no-show." },
        { status: 403, headers: privateNoStoreHeaders },
      );
    }

    if (resolvedCanceledBy === "teacher") {
      const teacherAccess = await resolveTeacherAccess(actor);
      if (!teacherAccess.allowed) {
        return Response.json(
          { error: "Forbidden: teacher or educator role is required to cancel as teacher." },
          { status: 403, headers: privateNoStoreHeaders },
        );
      }
    }

    try {
      const result = await cancelScheduledSession({
        sessionId: payload.sessionId,
        actorId: actor.uid,
        canceledBy: resolvedCanceledBy,
        isNoShow: payload.isNoShow,
        reason: payload.reason,
      });

      return Response.json(
        {
          session: result.session,
          decision: result.decision,
          refundedCredit: result.refundedCredit,
          calendarEventDeleted: result.calendarEventDeleted,
          ...(result.calendarSyncWarning ? { calendarSyncWarning: result.calendarSyncWarning } : {}),
          ...(result.whatsAppRescheduleUrl ? { whatsAppRescheduleUrl: result.whatsAppRescheduleUrl } : {}),
        },
        { status: 200, headers: privateNoStoreHeaders },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to cancel scheduled session.";
      const lower = message.toLowerCase();
      const status = lower.includes("unauthorized")
        ? 403
        : lower.includes("not found")
          ? 404
          : lower.includes("cannot cancel")
            ? 409
            : 400;
      return Response.json({ error: message }, { status, headers: privateNoStoreHeaders });
    }
  }

  // 4. complete (teacher-only)
  const teacherAccess = await resolveTeacherAccess(actor);
  if (!teacherAccess.allowed) {
    return Response.json(
      { error: "Forbidden: only teachers may mark live sessions completed." },
      { status: 403, headers: privateNoStoreHeaders },
    );
  }

  try {
    const result = await completeScheduledSession({
      sessionId: payload.sessionId,
      teacherActorId: actor.uid,
    });

    return Response.json(
      {
        session: result.session,
        ...(result.payout ? { payout: result.payout } : {}),
        message: "Session marked completed and payout promoted to payable.",
      },
      { status: 200, headers: privateNoStoreHeaders },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete scheduled session.";
    const lower = message.toLowerCase();
    const status = lower.includes("unauthorized")
      ? 403
      : lower.includes("not found")
        ? 404
        : lower.includes("cannot complete")
          ? 409
          : 400;
    return Response.json({ error: message }, { status, headers: privateNoStoreHeaders });
  }
}
