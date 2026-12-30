import { handleOfflineEvidencePost } from "@lurexa/backend/core/offline-evidence-ingestion.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleOfflineEvidencePost(request, "learn");
}
