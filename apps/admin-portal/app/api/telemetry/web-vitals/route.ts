import { handleWebVitalsIngestion } from "@lurexa/backend/core/web-vitals-ingestion.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleWebVitalsIngestion(request, "admin-portal");
}
