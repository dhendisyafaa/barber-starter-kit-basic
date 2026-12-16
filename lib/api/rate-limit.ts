import { rateLimited } from './errors';

/**
 * Best-effort in-process rate limiter.
 *
 * This protects single-instance/self-hosted deployments and adds a cheap local
 * guard in serverless instances. Production multi-instance deployments should
 * also enforce a shared limit at the edge (reverse proxy/CDN/WAF) because
 * in-memory counters are per process and reset on cold starts.
 */
export type RateLimitRule = {
  limit: number;
  windowMs: number;
};

export const RATE_LIMITS = {
  publicBookingCreate: { limit: 20, windowMs: 60_000 },
  publicAvailability: { limit: 120, windowMs: 60_000 },
  paymentProofUpload: { limit: 10, windowMs: 60_000 },
  cashPaymentConfirm: { limit: 10, windowMs: 60_000 },
} as const satisfies Record<string, RateLimitRule>;

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const store = new Map<string, RateLimitEntry>();
const MAX_TRACKED_KEYS = 5_000;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export function resetRateLimitStore(): void {
  store.clear();
}

export function checkRateLimit(
  key: string,
  rule: RateLimitRule,
  now: number = Date.now(),
): RateLimitResult {
  if (store.size >= MAX_TRACKED_KEYS && !store.has(key)) {
    // Drop expired entries first; if the table is still full, evict oldest.
    for (const [entryKey, entry] of store) {
      if (entry.resetAt <= now) store.delete(entryKey);
    }
    if (store.size >= MAX_TRACKED_KEYS) {
      const oldest = store.keys().next().value;
      if (oldest !== undefined) store.delete(oldest);
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + rule.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - 1),
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= rule.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, rule.limit - existing.count),
    retryAfterSeconds: 0,
  };
}

/**
 * Extracts a best-effort client identifier for rate limiting. Proxy headers are
 * only trustworthy behind a proxy that overwrites them.
 */
export function getClientIdentifier(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',', 1)[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function enforceRateLimit(
  request: Request,
  scope: string,
  rule: RateLimitRule,
  options: { identity?: string; now?: number } = {},
): RateLimitResult {
  const identity = options.identity ?? getClientIdentifier(request);
  const key = `${scope}:${identity}`;
  const result = checkRateLimit(key, rule, options.now);
  if (!result.allowed) {
    throw rateLimited(result.retryAfterSeconds);
  }
  return result;
}
