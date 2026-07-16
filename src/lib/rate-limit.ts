/**
 * Naive in-memory rate limiter — one bucket per key, refills at a fixed rate.
 * Persists only within a single edge worker instance, which is fine for a
 * portfolio demo but would need Upstash / Redis for a real deployment.
 */

interface Bucket {
  tokens: number;
  updatedAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitOptions {
  /** Max requests allowed within `windowMs`. */
  capacity: number;
  /** Rolling window in ms. */
  windowMs: number;
}

export function rateLimit(
  key: string,
  { capacity, windowMs }: RateLimitOptions,
): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { tokens: capacity, updatedAt: now };

  const elapsed = now - bucket.updatedAt;
  const refillRatePerMs = capacity / windowMs;
  bucket.tokens = Math.min(capacity, bucket.tokens + elapsed * refillRatePerMs);
  bucket.updatedAt = now;

  if (bucket.tokens < 1) {
    buckets.set(key, bucket);
    const retryAfterMs = Math.ceil((1 - bucket.tokens) / refillRatePerMs);
    return { ok: false, retryAfterMs };
  }

  bucket.tokens -= 1;
  buckets.set(key, bucket);
  return { ok: true, retryAfterMs: 0 };
}
