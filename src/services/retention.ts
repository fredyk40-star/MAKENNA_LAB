import "server-only";

import { lte } from "drizzle-orm";

import { deleteExpiredChildSessions } from "@/lib/auth/child-session";
import { deleteExpiredSessions } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { rateLimitBuckets } from "@/lib/db/schema";
import { pruneClientEvents } from "@/lib/telemetry/store";
import { purgeExpiredTutorConversations } from "@/services/ai-tutor";

/**
 * Scheduled retention sweep. Child-facing tutor conversations retain only the
 * configured window; sessions and rate-limit counters are removed once expired.
 */
export async function runRetentionSweep(): Promise<{
  expiredTutorConversations: number;
  prunedClientEvents: number;
}> {
  await deleteExpiredSessions();
  await deleteExpiredChildSessions();
  await db.delete(rateLimitBuckets).where(lte(rateLimitBuckets.expiresAtMs, Date.now()));
  const expiredTutorConversations = await purgeExpiredTutorConversations();
  const prunedClientEvents = await pruneClientEvents(30);

  return { expiredTutorConversations, prunedClientEvents };
}
