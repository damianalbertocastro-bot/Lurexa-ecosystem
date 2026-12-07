export const dynamic = "force-dynamic";

const ALLOWED_METRICS = new Set(["LCP", "CLS", "FCP", "TTFB", "INP"]);
const ALLOWED_RATINGS = new Set(["good", "needs-improvement", "poor"]);
const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

export async function POST(request: Request): Promise<Response> {
  const cfEnv = (
    globalThis as Record<symbol, { env?: { RATE_LIMITER?: { limit: (o: { key: string }) => Promise<{ success: boolean }> } } } | undefined>
  )[CLOUDFLARE_CONTEXT_SYMBOL]?.env;

  if (cfEnv?.RATE_LIMITER && typeof cfEnv.RATE_LIMITER.limit === "function") {
    const ip = request.headers.get("cf-connecting-ip")?.trim() || "unknown";
    const result = await cfEnv.RATE_LIMITER.limit({ key: `web-vitals-rum:docs:ip:${ip}` }).catch(() => ({ success: true }));
    if (!result.success) {
      return Response.json({ error: "Rate limit exceeded." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
    }
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 4_096) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name : "";
  const rating = typeof body.rating === "string" ? body.rating : "";
  const value = typeof body.value === "number" ? body.value : Number.NaN;
  const rawPath = typeof body.path === "string" ? body.path : "/";

  if (!ALLOWED_METRICS.has(name) || !ALLOWED_RATINGS.has(rating) || !Number.isFinite(value) || value < 0 || value > 600_000) {
    return Response.json({ error: "Invalid Web Vital payload." }, { status: 400 });
  }

  const safePath = (rawPath.split("?")[0]?.split("#")[0] || "/").slice(0, 160);
  console.log(
    JSON.stringify({
      type: "lurexa.telemetry",
      service: "web-vitals-rum",
      surface: "docs",
      level: rating === "poor" ? "warning" : "info",
      metric: name,
      value,
      rating,
      path: safePath,
      timestamp: new Date().toISOString(),
    }),
  );

  return Response.json({ accepted: true }, { status: 202, headers: { "Cache-Control": "private, no-store" } });
}
