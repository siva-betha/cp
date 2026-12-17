interface Bucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

/**
 * Per-IP rate limiter: uses Upstash Redis REST API when configured, with an
 * in-memory fallback for local development.
 */
export async function checkRateLimit(
  ip: string,
  limit = 10,
  windowSeconds = 60,
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    try {
      const key = `ct:rl:extract:${ip}`;
      const res = await fetch(`${url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, windowSeconds, "NX"],
        ]),
      });
      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = data[0]?.result ?? 1;
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
        };
      }
    } catch {
      // Fall through to in-memory limiter if Upstash is unreachable.
    }
  }

  const now = Date.now();
  const existing = memoryBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(ip, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1 };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
  };
}
