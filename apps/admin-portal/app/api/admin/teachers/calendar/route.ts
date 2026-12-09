import {
  listTeacherPayouts,
  settleMonthlyPayouts,
} from "@lurexa/backend/billing/teacher-payout-ledger.server";
import {
  listTeacherCalendarProfiles,
  upsertTeacherCalendarProfile,
} from "@lurexa/backend/calendar-sync.service";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { getServerFirebaseAuth } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const PAYOUT_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const safeIdentifierSchema = (fieldLabel: string) =>
  z
    .string()
    .trim()
    .min(1, `${fieldLabel} is required.`)
    .max(160)
    .refine(
      (value) => !value.includes("/") && !value.includes(".."),
      `Invalid ${fieldLabel}.`,
    );

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

const UpsertProfileActionSchema = z.object({
  action: z.literal("upsert_profile"),
  teacherId: safeIdentifierSchema("teacherId"),
  displayName: z.string().trim().min(1, "displayName is required.").max(160),
  availabilityCalendarId: z
    .string()
    .trim()
    .min(1, "availabilityCalendarId is required.")
    .max(255),
  primaryCalendarEmail: z
    .string()
    .trim()
    .email("primaryCalendarEmail must be a valid email address.")
    .max(255),
  staticMeetingUrl: z
    .string()
    .trim()
    .url("staticMeetingUrl must be a valid URL.")
    .max(500)
    .refine(
      (value) => value.startsWith("https://"),
      "staticMeetingUrl must start with https://",
    ),
  timezone: z.string().trim().min(1).max(100).optional(),
  minNoticeHours: z.coerce.number().int().min(0).max(168).optional(),
  bufferMinutes: z.coerce.number().int().min(0).max(120).optional(),
  maxPodSeats: z.coerce.number().int().min(1).max(50).optional(),
  active: z.boolean().optional(),
});

const SettleMonthlyPayoutsActionSchema = z.object({
  action: z.literal("settle_monthly_payouts"),
  teacherId: safeIdentifierSchema("teacherId"),
  payoutMonth: z
    .string()
    .trim()
    .regex(PAYOUT_MONTH_REGEX, "payoutMonth must be formatted as YYYY-MM."),
  notes: optionalTrimmedString(1000),
});

const TeacherCalendarPostSchema = z.discriminatedUnion("action", [
  UpsertProfileActionSchema,
  SettleMonthlyPayoutsActionSchema,
]);

async function requireSuperAdminActor(
  authorization: string | null,
): Promise<{ uid: string; email?: string }> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Authentication is required.");
  }

  let token: Awaited<ReturnType<ReturnType<typeof getServerFirebaseAuth>["verifyIdToken"]>>;
  try {
    token = await getServerFirebaseAuth().verifyIdToken(authorization.slice(7));
  } catch {
    throw new Error("Authentication is required.");
  }

  if (token.role !== "super_admin") {
    throw new Error("Superadmin access is required.");
  }

  return {
    uid: token.uid,
    ...(typeof token.email === "string" ? { email: token.email } : {}),
  };
}

function failure(error: unknown): Response {
  const message =
    error instanceof Error
      ? error.message
      : "Unable to process teacher calendar and payout request.";
  const normalized = message.toLowerCase();
  const status =
    message === "Authentication is required."
      ? 401
      : message === "Superadmin access is required."
        ? 403
        : normalized.includes("not found")
          ? 404
          : 400;
  return Response.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
}

export async function GET(request: Request): Promise<Response> {
  try {
    await requireSuperAdminActor(request.headers.get("authorization"));

    const url = new URL(request.url);
    const rawTeacherId = url.searchParams.get("teacherId")?.trim() || undefined;
    const rawPayoutMonth = url.searchParams.get("payoutMonth")?.trim() || undefined;

    if (rawTeacherId && (rawTeacherId.includes("/") || rawTeacherId.includes("..") || rawTeacherId.length > 160)) {
      return Response.json(
        { error: "Invalid teacherId parameter." },
        { status: 400, headers: PRIVATE_NO_STORE },
      );
    }

    if (rawPayoutMonth && !PAYOUT_MONTH_REGEX.test(rawPayoutMonth)) {
      return Response.json(
        { error: "payoutMonth must be formatted as YYYY-MM." },
        { status: 400, headers: PRIVATE_NO_STORE },
      );
    }

    const [allProfiles, payouts] = await Promise.all([
      listTeacherCalendarProfiles(),
      listTeacherPayouts({
        ...(rawTeacherId ? { teacherId: rawTeacherId } : {}),
        ...(rawPayoutMonth ? { payoutMonth: rawPayoutMonth } : {}),
        limit: 500,
      }),
    ]);

    const profiles = rawTeacherId
      ? allProfiles.filter((profile) => profile.teacherId === rawTeacherId)
      : allProfiles;

    return Response.json(
      {
        profiles,
        payouts,
        serviceAccountEmail: process.env.GOOGLE_CALENDAR_SERVICE_ACCOUNT_EMAIL || "",
      },
      { status: 200, headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await requireSuperAdminActor(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, TeacherCalendarPostSchema, {
      maxBytes: 16 * 1024,
    });
    if (!parsed.ok) {
      return parsed.response;
    }

    const body = parsed.data;
    if (body.action === "upsert_profile") {
      const profile = await upsertTeacherCalendarProfile({
        teacherId: body.teacherId,
        displayName: body.displayName,
        availabilityCalendarId: body.availabilityCalendarId,
        primaryCalendarEmail: body.primaryCalendarEmail,
        staticMeetingUrl: body.staticMeetingUrl,
        timezone: body.timezone ?? "America/Santo_Domingo",
        minNoticeHours: body.minNoticeHours ?? 12,
        bufferMinutes: body.bufferMinutes ?? 10,
        maxPodSeats: body.maxPodSeats ?? 6,
        active: body.active ?? true,
      });

      return Response.json(
        { ok: true, profile },
        { status: 200, headers: PRIVATE_NO_STORE },
      );
    }

    const settlement = await settleMonthlyPayouts({
      teacherId: body.teacherId,
      payoutMonth: body.payoutMonth,
      adminActorId: actor.uid,
      notes: body.notes,
    });

    return Response.json(
      { ok: true, settlement },
      { status: 200, headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    return failure(error);
  }
}
