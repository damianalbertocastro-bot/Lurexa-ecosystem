/**
 * Edge-compatible sliding-window rate limiter keyed by IP or actorId.
 * Maintains a bounded Map with automatic stale-entry pruning to prevent
 * unbounded memory growth across long-lived Node.js or edge isolates.
 */

export interface RateLimitConfig {
  /** Logical namespace isolating rate-limit buckets (e.g., "coach-guest"). */
  namespace: string;
  /** Maximum requests allowed within the sliding window. */
  limit: number;
  /** Sliding window duration in milliseconds. */
  windowMs: number;
  /** Maximum entries retained in the store (default: 10,000). */
  maxEntries?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
  windowMs: number;
  lastSeenMs: number;
}

const DEFAULT_MAX_ENTRIES = 10_000;
const SWEEP_INTERVAL_CHECKS = 250;

const rateLimitStore = new Map<string, BucketEntry>();
let checksSinceSweep = 0;

function pruneStaleEntries(nowMs: number, maxEntries: number): void {
  for (const [key, entry] of rateLimitStore.entries()) {
    const cutoff = nowMs - entry.windowMs;
    if (entry.lastSeenMs <= cutoff || entry.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }

  // Enforce strict upper bound by evicting oldest-touched entries (Map maintains insertion order).
  while (rateLimitStore.size > maxEntries) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey === undefined) break;
    rateLimitStore.delete(oldestKey);
  }
}

/**
 * Extracts the best available client IP address from standard edge/proxy headers.
 */
export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

/**
 * Builds a normalized rate-limit subject key preferring actorId over client IP.
 */
export function buildRateLimitKey(input: {
  actorId?: string | null;
  request?: Request;
  ip?: string | null;
}): string {
  const actorId = input.actorId?.trim();
  if (actorId) {
    return `actor:${actorId}`;
  }
  const ip = input.ip?.trim() || (input.request ? extractClientIp(input.request) : "unknown");
  return `ip:${ip}`;
}

/**
 * Evaluates and records a request against a sliding-window rate limit.
 */
export function checkRateLimit(
  config: RateLimitConfig,
  subjectKey: string,
  nowMs: number = Date.now(),
): RateLimitDecision {
  const limit = Math.max(1, Math.floor(config.limit));
  const windowMs = Math.max(1_000, Math.floor(config.windowMs));
  const maxEntries = Math.max(100, Math.floor(config.maxEntries ?? DEFAULT_MAX_ENTRIES));
  const compositeKey = `${config.namespace}:${subjectKey}`;

  checksSinceSweep += 1;
  if (checksSinceSweep >= SWEEP_INTERVAL_CHECKS || rateLimitStore.size >= maxEntries) {
    checksSinceSweep = 0;
    pruneStaleEntries(nowMs, maxEntries - 1);
  }

  const cutoff = nowMs - windowMs;
  const existing = rateLimitStore.get(compositeKey);
  const activeTimestamps = existing
    ? existing.timestamps.filter((timestamp) => timestamp > cutoff)
    : [];

  if (activeTimestamps.length >= limit) {
    const oldest = activeTimestamps[0] ?? nowMs;
    const resetAtMs = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1_000));

    // Refresh recency while preserving pruned timestamps.
    rateLimitStore.delete(compositeKey);
    rateLimitStore.set(compositeKey, {
      timestamps: activeTimestamps,
      windowMs,
      lastSeenMs: nowMs,
    });

    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtMs,
      retryAfterSeconds,
    };
  }

  activeTimestamps.push(nowMs);
  rateLimitStore.delete(compositeKey);
  rateLimitStore.set(compositeKey, {
    timestamps: activeTimestamps,
    windowMs,
    lastSeenMs: nowMs,
  });

  if (rateLimitStore.size > maxEntries) {
    pruneStaleEntries(nowMs, maxEntries);
  }

  const oldest = activeTimestamps[0] ?? nowMs;
  const resetAtMs = oldest + windowMs;

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - activeTimestamps.length),
    resetAtMs,
    retryAfterSeconds: 0,
  };
}

/**
 * Generates standard rate-limit response headers including Retry-After when throttled.
 */
export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(decision.limit),
    "X-RateLimit-Remaining": String(decision.remaining),
    "X-RateLimit-Reset": String(Math.ceil(decision.resetAtMs / 1_000)),
  };
  if (!decision.allowed) {
    headers["Retry-After"] = String(Math.max(1, decision.retryAfterSeconds));
  }
  return headers;
}

/**
 * Builds a standardized HTTP 429 Too Many Requests response with Retry-After headers.
 */
export function createRateLimitExceededResponse(
  decision: RateLimitDecision,
  message: string = "Too many requests. Please try again later.",
): Response {
  return Response.json(
    {
      error: message,
      retryAfterSeconds: decision.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        ...rateLimitHeaders(decision),
      },
    },
  );
}

/**
 * Clears in-memory rate-limit buckets (intended for automated tests).
 */
export function resetRateLimitStore(): void {
  rateLimitStore.clear();
  checksSinceSweep = 0;
}
