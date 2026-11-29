import "server-only";

import { createHash } from "node:crypto";

import { and, eq, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { rateLimitBuckets } from "@/lib/db/schema";

/**
 * Shared fixed-window rate limiter backed by TiDB.
 *
 * Counters live in `rate_limit_buckets` so every serverless instance enforces
 * the same limit. The increment is a single conditional upsert: expired rows
 * restart at one, and a bucket is capped at `limit + 1` so the request that
 * exceeds the limit is rejected while the `limit`th request is still allowed.
 * All failures throw so callers fail closed instead of silently allowing traffic.
 */

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<RateLimitResult> {
  if (key.length > 255) {
    key = `${key.slice(0, 200)}:${Buffer.from(key).toString("hex").slice(0, 54)}`;
  }
  const expiresAtMs = now + windowMs;

  // Expired buckets are removed so the table does not grow without bound.
  await db
    .delete(rateLimitBuckets)
    .where(and(eq(rateLimitBuckets.bucketKey, key), lte(rateLimitBuckets.expiresAtMs, now)));

  await db.insert(rateLimitBuckets).values({
    bucketKey: key,
    count: 1,
    expiresAtMs,
    updatedAt: new Date(now),
  }).onDuplicateKeyUpdate({
    set: {
      count: sql<number>`case
        when ${rateLimitBuckets.expiresAtMs} <= ${now} then 1
        when ${rateLimitBuckets.count} < ${limit + 1} then ${rateLimitBuckets.count} + 1
        else ${rateLimitBuckets.count} end`,
      expiresAtMs: sql<number>`case
        when ${rateLimitBuckets.expiresAtMs} <= ${now} then ${expiresAtMs}
        else ${rateLimitBuckets.expiresAtMs} end`,
      updatedAt: new Date(now),
    },
  });

  const [row] = await db
    .select({ count: rateLimitBuckets.count, expiresAtMs: rateLimitBuckets.expiresAtMs })
    .from(rateLimitBuckets)
    .where(eq(rateLimitBuckets.bucketKey, key))
    .limit(1);

  if (!row) {
    throw new Error("Rate limit state could not be read.");
  }

  const allowed = row.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - row.count),
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((row.expiresAtMs - now) / 1000)),
  };
}

/** Clears persisted rate-limit buckets. Intended for local/test use only. */
export async function resetRateLimits(): Promise<void> {
  await db.delete(rateLimitBuckets);
}

function looksLikeIp(value: string): boolean {
  return value.length >= 3 && value.length <= 45 && /^[a-z0-9:.[\]%_-]+$/i.test(value);
}

/**
 * Vercel overwrites forwarding headers at the edge. They are only trusted when
 * the deployment explicitly opts in (or is identified as a Vercel production
 * deployment); otherwise all requests share a non-routable local bucket and
 * are separated by the authenticated subject where applicable.
 */
export function clientIp(request: Request): string {
  const trustForwarded =
    process.env.TRUST_PROXY_HEADERS === "1" ||
    (process.env.NODE_ENV === "production" && process.env.VERCEL === "1");
  if (!trustForwarded) {
    // Best-effort separation when proxy headers cannot be trusted. This is
    // spoofable, so production should set TRUST_PROXY_HEADERS or run on Vercel.
    // It prevents one client from consuming a single global anonymous bucket.
    const userAgent = request.headers.get("user-agent") ?? "";
    return `direct:${createHash("sha256").update(userAgent).digest("hex").slice(0, 16)}`;
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  const candidate = forwarded || real;
  return candidate && looksLikeIp(candidate) ? candidate : "unknown";
}
