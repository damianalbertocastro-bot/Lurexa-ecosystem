import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { ChallengeCheckpointService } from "@lurexa/backend/challenge-checkpoint.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const milestones = await ChallengeCheckpointService.getCanDoPortfolio(actor);
    return Response.json({ milestones }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Can-Do portfolio.";
    const status = message === "Authentication is required." ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
