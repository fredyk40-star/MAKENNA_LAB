import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { parentProfiles, roles, userRoles } from "@/lib/db/schema";

export async function hasParentPortalAccess(userId: string): Promise<boolean> {
  const [access] = await db
    .select({ profileId: parentProfiles.id })
    .from(parentProfiles)
    .innerJoin(userRoles, eq(userRoles.userId, parentProfiles.userId))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(parentProfiles.userId, userId), eq(roles.code, "parent")))
    .limit(1);

  return Boolean(access);
}
