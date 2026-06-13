/**
 * Tiny in-memory, per-key sliding-window rate limiter.
 *
 * This is deliberately dependency-free — good enough to stop a public demo's
 * AI endpoint from being hammered (and draining the API quota). It is *not*
 * distributed: each serverless instance keeps its own counters and they reset
 * on cold start, so the real ceiling is `limit × (number of warm instances)`.
 * For a personal portfolio that's an acceptable trade-off; if you ever need a
 * hard global cap, swap the Map for Upstash Redis (`@upstash/ratelimit`).
 */

type Timestamps = number[];

const hits = new Map<string, Timestamps>();

export interface RateLimitResult {
  allowed: boolean;
  /** Requests still available in the current window. */
  remaining: number;
  /** Seconds until the window frees up (only meaningful when blocked). */
  retryAfterSeconds: number;
}

export interface RateLimitOptions {
  /** Max requests allowed per window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

/**
 * Records a hit for `key` and reports whether it is within the allowed rate.
 * Call once per request.
 */
export function rateLimit(
  key: string,
  { limit, windowMs }: RateLimitOptions,
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Drop timestamps that have aged out of the window.
  const recent = (hits.get(key) ?? []).filter((t) => t > windowStart);

  if (recent.length >= limit) {
    hits.set(key, recent);
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  hits.set(key, recent);

  // Opportunistic sweep so the Map can't grow unbounded across many IPs.
  if (hits.size > 5000) {
    for (const [k, ts] of hits) {
      if (ts.every((t) => t <= windowStart)) hits.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: limit - recent.length,
    retryAfterSeconds: 0,
  };
}

/**
 * Best-effort client IP from the proxy headers Vercel (and most hosts) set.
 * Falls back to a shared bucket when no IP is available, which fails closed
 * (everyone shares one limit) rather than open.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
