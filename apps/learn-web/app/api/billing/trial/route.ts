import {
  getUserTrialStatus,
  startSevenDayPlusTrial,
  TrialLifecycleError,
} from "@lurexa/backend/billing/trial-lifecycle.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { CoursePlatformService } from "@lurexa/backend/course-platform.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

const startTrialSchema = z.object({
  planKey: z.enum(["learn_plus", "coach_plus"]),
});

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

  try {
    const status = await getUserTrialStatus({ userId: actor.uid });
    return Response.json(status, { status: 200, headers: privateNoStoreHeaders });
  } catch (error) {
    if (error instanceof TrialLifecycleError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: privateNoStoreHeaders },
      );
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to load 7-day trial status." },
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

  const parsed = await parseJsonBodyWithSchema(request, startTrialSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const result = await startSevenDayPlusTrial({
      userId: actor.uid,
      planKey: parsed.data.planKey,
    });
    return Response.json(
      {
        trial: result.trial,
        entitlement: result.entitlement,
      },
      { status: 201, headers: privateNoStoreHeaders },
    );
  } catch (error) {
    if (error instanceof TrialLifecycleError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode, headers: privateNoStoreHeaders },
      );
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to start 7-day Plus trial." },
      { status: 500, headers: privateNoStoreHeaders },
    );
  }
}
