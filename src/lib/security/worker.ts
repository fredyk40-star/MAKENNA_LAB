import "server-only";

import { safeEqual } from "@/lib/security/password";

/**
 * Constant-time authorization for Vercel Cron and internal worker jobs.
 *
 * Vercel Cron sends `Bearer $CRON_SECRET` while manual/internal jobs may use
 * `AI_WORKER_SECRET`. Accept either secret so configuring one cannot silently
 * break the other. Every configured secret is compared to avoid leaking which
 * one matched.
 */
export function hasWorkerSecret(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;
  const candidate = header.slice(prefix.length);
  const secrets = [process.env.AI_WORKER_SECRET, process.env.CRON_SECRET].filter(
    (value): value is string => Boolean(value),
  );
  if (secrets.length === 0) return false;

  let matched = false;
  for (const secret of secrets) {
    if (safeEqual(candidate, secret)) matched = true;
  }
  return matched;
}
