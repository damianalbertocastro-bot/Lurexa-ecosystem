import { listDueBankRenewalReminders } from "@lurexa/backend/billing/whatsapp-retention.server";
import { getServerFirebaseAuth } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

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
      : "Unable to load due bank renewal reminders.";
  const status =
    message === "Authentication is required."
      ? 401
      : message === "Superadmin access is required."
        ? 403
        : 500;
  return Response.json(
    { error: status === 500 ? "Unable to load due bank renewal reminders." : message },
    { status, headers: PRIVATE_NO_STORE },
  );
}

export async function GET(request: Request): Promise<Response> {
  try {
    await requireSuperAdminActor(request.headers.get("authorization"));

    const url = new URL(request.url);
    const rawLimit = url.searchParams.get("limit");
    let limit: number | undefined;
    if (rawLimit !== null && rawLimit.trim() !== "") {
      const parsed = Number.parseInt(rawLimit, 10);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return Response.json(
          { error: "limit must be a positive integer." },
          { status: 400, headers: PRIVATE_NO_STORE },
        );
      }
      limit = Math.min(200, parsed);
    }

    const rawExpiredDays = url.searchParams.get("includeRecentlyExpiredDays");
    let includeRecentlyExpiredDays: number | undefined;
    if (rawExpiredDays !== null && rawExpiredDays.trim() !== "") {
      const parsed = Number.parseInt(rawExpiredDays, 10);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 90) {
        return Response.json(
          { error: "includeRecentlyExpiredDays must be an integer between 0 and 90." },
          { status: 400, headers: PRIVATE_NO_STORE },
        );
      }
      includeRecentlyExpiredDays = parsed;
    }

    const dueReminders = await listDueBankRenewalReminders({
      ...(limit !== undefined ? { limit } : {}),
      ...(includeRecentlyExpiredDays !== undefined ? { includeRecentlyExpiredDays } : {}),
    });

    const reminders = dueReminders.map((reminder) => ({
      ...reminder,
      expiresAt: reminder.expiresAtIso,
    }));

    return Response.json(
      {
        reminders,
        generatedAt: new Date().toISOString(),
      },
      { status: 200, headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    return failure(error);
  }
}
