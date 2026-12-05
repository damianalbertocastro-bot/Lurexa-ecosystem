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
  backend?: "cloudflare_binding" | "cloudflare_kv" | "upstash_rest" | "memory";
}

export interface CloudflareRateLimiterBinding {
  limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

export interface CloudflareKvNamespaceBinding {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
}

export interface DistributedRateLimitOptions {
  nowMs?: number;
  cloudflareLimiter?: CloudflareRateLimiterBinding;
  cloudflareKv?: CloudflareKvNamespaceBinding;
  upstashUrl?: string;
  upstashToken?: string;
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

const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

function resolveCloudflareRuntimeEnv(): Record<string, unknown> | undefined {
  const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>)[
    CLOUDFLARE_CONTEXT_SYMBOL
  ];
  return ctx?.env;
}

/**
 * Evaluates a distributed rate limit using, in priority order:
 * 1. Explicit or auto-discovered Cloudflare Workers Rate Limiter binding (`RATE_LIMITER`)
 * 2. Upstash Redis REST pipeline (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`)
 * 3. Explicit or auto-discovered Cloudflare KV sliding-window bucket (`RATE_LIMIT_KV`)
 * 4. Bounded isolate-local sliding-window fallback (`checkRateLimit`)
 */
export async function checkDistributedRateLimit(
  config: RateLimitConfig,
  subjectKey: string,
  options: DistributedRateLimitOptions = {},
): Promise<RateLimitDecision> {
  const nowMs = options.nowMs ?? Date.now();
  const limit = Math.max(1, Math.floor(config.limit));
  const windowMs = Math.max(1_000, Math.floor(config.windowMs));
  const compositeKey = `${config.namespace}:${subjectKey}`;
  const cfEnv = resolveCloudflareRuntimeEnv();

const DEFAULT_CF_BINDING_LIMIT = 60;
const DEFAULT_CF_BINDING_WINDOW_MS = 60_000;

  const autoDiscoveredCloudflareLimiter =
    !options.cloudflareLimiter &&
    cfEnv?.RATE_LIMITER &&
    typeof (cfEnv.RATE_LIMITER as CloudflareRateLimiterBinding).limit === "function"
      ? (cfEnv.RATE_LIMITER as CloudflareRateLimiterBinding)
      : undefined;

  const cloudflareLimiter = options.cloudflareLimiter ?? autoDiscoveredCloudflareLimiter;

  const cloudflareKv =
    options.cloudflareKv ??
    (cfEnv?.RATE_LIMIT_KV &&
    typeof (cfEnv.RATE_LIMIT_KV as CloudflareKvNamespaceBinding).get === "function" &&
    typeof (cfEnv.RATE_LIMIT_KV as CloudflareKvNamespaceBinding).put === "function"
      ? (cfEnv.RATE_LIMIT_KV as CloudflareKvNamespaceBinding)
      : undefined);

  // 1. Cloudflare Workers Rate Limiting binding (zero-latency native edge limiter)
  // Note: the shared wrangler.toml RATE_LIMITER binding enforces 60 req / 60s.
  // When auto-discovered for a stricter route policy (e.g. 5 req / 15m), treat it as an
  // outer edge cap (fail fast on deny) and still enforce the stricter route policy below.
  if (cloudflareLimiter) {
    try {
      const outcome = await cloudflareLimiter.limit({ key: compositeKey });
      const resetAtMs = nowMs + windowMs;
      const isStricterThanSharedBinding =
        Boolean(autoDiscoveredCloudflareLimiter) &&
        (limit < DEFAULT_CF_BINDING_LIMIT || windowMs > DEFAULT_CF_BINDING_WINDOW_MS);

      if (!outcome.success || !isStricterThanSharedBinding) {
        return {
          allowed: outcome.success,
          limit,
          remaining: outcome.success ? Math.max(0, limit - 1) : 0,
          resetAtMs,
          retryAfterSeconds: outcome.success ? 0 : Math.max(1, Math.ceil(windowMs / 1_000)),
          backend: "cloudflare_binding",
        };
      }
    } catch {
      // Fall through to next available backend
    }
  }

  // 2. Upstash Redis REST atomic pipeline (works across all Cloudflare edge isolates)
  const cfUpstashUrl = typeof cfEnv?.UPSTASH_REDIS_REST_URL === "string" ? cfEnv.UPSTASH_REDIS_REST_URL : undefined;
  const cfUpstashToken = typeof cfEnv?.UPSTASH_REDIS_REST_TOKEN === "string" ? cfEnv.UPSTASH_REDIS_REST_TOKEN : undefined;
  const upstashUrl = (options.upstashUrl ?? cfUpstashUrl ?? process.env.UPSTASH_REDIS_REST_URL)?.trim().replace(/\/+$/, "");
  const upstashToken = (options.upstashToken ?? cfUpstashToken ?? process.env.UPSTASH_REDIS_REST_TOKEN)?.trim();
  if (upstashUrl && upstashToken) {
    try {
      const windowBucket = Math.floor(nowMs / windowMs);
      const redisKey = `lx:rl:${compositeKey}:${windowBucket}`;
      const resetAtMs = (windowBucket + 1) * windowMs;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1_500);
      try {
        const res = await fetch(`${upstashUrl}/pipeline`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${upstashToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify([
            ["INCR", redisKey],
            ["PEXPIRE", redisKey, String(windowMs + 5_000), "NX"],
          ]),
          signal: controller.signal,
        });
        if (res.ok) {
          const payload = (await res.json()) as Array<{ result?: number }>;
          const count = Number(payload?.[0]?.result ?? 1);
          const allowed = count <= limit;
          return {
            allowed,
            limit,
            remaining: allowed ? Math.max(0, limit - count) : 0,
            resetAtMs,
            retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1_000)),
            backend: "upstash_rest",
          };
        }
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // Fall through to KV or isolate-local fallback
    }
  }

  // 3. Cloudflare KV bucket (when bound)
  if (cloudflareKv) {
    try {
      const windowBucket = Math.floor(nowMs / windowMs);
      const kvKey = `lx:rl:${compositeKey}:${windowBucket}`;
      const resetAtMs = (windowBucket + 1) * windowMs;
      const existing = await cloudflareKv.get(kvKey);
      const count = (existing ? Number.parseInt(existing, 10) || 0 : 0) + 1;
      const ttlSeconds = Math.max(60, Math.ceil(windowMs / 1_000) + 10);
      await cloudflareKv.put(kvKey, String(count), { expirationTtl: ttlSeconds });
      const allowed = count <= limit;
      return {
        allowed,
        limit,
        remaining: allowed ? Math.max(0, limit - count) : 0,
        resetAtMs,
        retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1_000)),
        backend: "cloudflare_kv",
      };
    } catch {
      // Fall through to isolate-local fallback
    }
  }

  // 4. Bounded in-memory sliding-window fallback
  const localDecision = checkRateLimit(config, subjectKey, nowMs);
  return {
    ...localDecision,
    backend: "memory",
  };
}

/**
 * Produces a sanitized JSON error response that never exposes raw stack traces
 * or internal provider/Firestore details for 5xx errors.
 */
export function createSanitizedErrorResponse(
  error: unknown,
  options: {
    status?: number;
    fallbackMessage?: string;
    requestId?: string;
    exposeClientMessage?: boolean;
  } = {},
): Response {
  const status = options.status ?? 500;
  const fallbackMessage = options.fallbackMessage ?? "An unexpected error occurred. Please try again later.";
  const isClientError = status >= 400 && status < 500;
  const safeMessage =
    (options.exposeClientMessage ?? isClientError) && error instanceof Error && error.message.trim().length > 0
      ? error.message.slice(0, 240)
      : fallbackMessage;

  const headers: Record<string, string> = {
    "Cache-Control": "private, no-store, max-age=0",
  };
  if (options.requestId) {
    headers["X-Request-Id"] = options.requestId;
  }

  return Response.json(
    options.requestId
      ? { error: safeMessage, requestId: options.requestId }
      : { error: safeMessage },
    { status, headers },
  );
}

/**
 * Clears in-memory rate-limit buckets (intended for automated tests).
 */
export function resetRateLimitStore(): void {
  rateLimitStore.clear();
  checksSinceSweep = 0;
}

