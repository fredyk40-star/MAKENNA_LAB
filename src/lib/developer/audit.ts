import "server-only";

import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import type { DeveloperContext } from "@/lib/developer/dto";

const SENSITIVE_KEY = /password|pin|secret|token|hash|apikey|api_key|authorization/i;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? "[redacted]" : redact(item),
      ]),
    );
  }
  return value;
}

/** Records every sensitive developer action with a sanitised detail payload. */
export async function recordAdminAudit(
  context: DeveloperContext,
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown> = {},
): Promise<void> {
  await db.insert(auditLogs).values({
    actorType: "super_admin",
    actorId: context.user.id,
    action,
    entityType,
    entityId,
    details: redact(details) as Record<string, unknown>,
    ipAddress: context.ipAddress ?? null,
  });
}
