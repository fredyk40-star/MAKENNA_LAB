import "server-only";

import { safeEqual } from "@/lib/security/password";

/** Constant-time authorization for Vercel Cron and internal worker jobs. */
export function hasWorkerSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET ?? process.env.AI_WORKER_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;
  return safeEqual(header.slice(prefix.length), secret);
}
