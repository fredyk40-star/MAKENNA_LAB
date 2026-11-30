import "server-only";

import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { redactAuditDetails } from "@/lib/developer/audit-redaction";
import type { DeveloperContext } from "@/lib/developer/dto";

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
    details: redactAuditDetails(details) as Record<string, unknown>,
    ipAddress: context.ipAddress ?? null,
  });
}
