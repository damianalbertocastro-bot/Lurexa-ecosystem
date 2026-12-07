import { TelemetryService } from "../telemetry.service";
import {
  checkDistributedRateLimit,
  createRateLimitExceededResponse,
  extractClientIp,
  rateLimitHeaders,
} from "./rate-limit.server";
import { parseJsonBodyWithSchema, z } from "./request-validation.server";

const WEB_VITALS_RATE_LIMIT = {
  namespace: "web-vitals-rum",
  limit: 60,
  windowMs: 60_000,
};

const webVitalSchema = z.object({
  name: z.enum(["LCP", "CLS", "FCP", "TTFB", "INP"]),
  value: z.number().min(0).max(600_000),
  rating: z.enum(["good", "needs-improvement", "poor"]),
  surface: z.string().trim().min(1).max(64),
  path: z.string().trim().min(1).max(256),
  timestamp: z.string().trim().max(64).optional(),
});

/**
 * Strips query strings and fragments so RUM telemetry never retains tokens or PII in URLs.
 */
function sanitizeMetricPath(rawPath: string): string {
  const withoutQuery = rawPath.split("?")[0]?.split("#")[0] ?? "/";
  const normalized = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  return normalized.slice(0, 160);
}

/**
 * Shared POST handler for `/api/telemetry/web-vitals` across Lurexa web surfaces.
 * Enforces distributed rate limiting, Zod validation, 4 KiB payload cap, and zero-PII telemetry logging.
 */
export async function handleWebVitalsIngestion(
  request: Request,
  expectedSurface: string,
): Promise<Response> {
  const clientIp = extractClientIp(request);
  const limitDecision = await checkDistributedRateLimit(WEB_VITALS_RATE_LIMIT, `ip:${clientIp}`);
  if (!limitDecision.allowed) {
    return createRateLimitExceededResponse(limitDecision, "Web Vitals ingestion rate limit exceeded.");
  }

  const parsed = await parseJsonBodyWithSchema(request, webVitalSchema, {
    maxBytes: 4_096,
  });
  if (!parsed.ok) {
    return parsed.response;
  }

  const metric = parsed.data;
  const safePath = sanitizeMetricPath(metric.path);

  TelemetryService.logEvent({
    level: metric.rating === "poor" ? "warning" : "info",
    service: "web-vitals-rum",
    message: `web_vital.${metric.name.toLowerCase()}`,
    metadata: {
      surface: expectedSurface,
      reportedSurface: metric.surface,
      metric: metric.name,
      value: metric.value,
      rating: metric.rating,
      path: safePath,
    },
  });

  return Response.json(
    { accepted: true },
    {
      status: 202,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        ...rateLimitHeaders(limitDecision),
      },
    },
  );
}
