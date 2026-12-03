import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "HTTP superadmin bootstrap is disabled. Use the authenticated CLI: pnpm admin:grant-superadmin",
    },
    { status: 410 },
  );
}
