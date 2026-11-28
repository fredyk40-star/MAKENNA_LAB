import "server-only";

import { and, eq, gt, isNotNull } from "drizzle-orm";
import { redirect } from "next/navigation";

import { AuthError } from "@/lib/auth/errors";
import { getSessionTokenFromCookies, getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  adminPermissions,
  rolePermissions,
  roles,
  sessions,
  userRoles,
} from "@/lib/db/schema";
import type { DeveloperContext, DeveloperUser } from "@/lib/developer/dto";
import { hashToken } from "@/lib/security/password";

function requestContext(request: Request) {
  return {
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

/** Returns a verified super-admin context, or null. */
export async function getDeveloperContext(request?: Request): Promise<DeveloperContext | null> {
  const token = await getSessionTokenFromCookies();
  if (!token) {
    return null;
  }

  const user = await getSessionUser(token);
  if (!user) {
    return null;
  }

  const [session] = await db
    .select({ mfaVerifiedAt: sessions.mfaVerifiedAt })
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date()),
        isNotNull(sessions.mfaVerifiedAt),
      ),
    )
    .limit(1);
  if (!session) {
    return null;
  }

  const roleRows = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id));
  const codes = roleRows.map((row) => row.code);
  if (!codes.includes("super_admin")) {
    return null;
  }

  const [rolePermissionsRows, directPermissions] = await Promise.all([
    db
      .select({ code: rolePermissions.permissionCode })
      .from(rolePermissions)
      .innerJoin(roles, eq(roles.id, rolePermissions.roleId))
      .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id)),
    db
      .select({ code: adminPermissions.permissionCode })
      .from(adminPermissions)
      .where(eq(adminPermissions.adminUserId, user.id)),
  ]);

  const developerUser: DeveloperUser = {
    ...user,
    roles: codes,
    permissions: [
      ...new Set([...rolePermissionsRows, ...directPermissions].map((row) => row.code)),
    ],
  };

  return {
    user: developerUser,
    ...(request ? requestContext(request) : {}),
  };
}

export async function requireDeveloperPage(): Promise<DeveloperContext> {
  const context = await getDeveloperContext();
  if (!context) {
    redirect("/developer/login?next=/developer/dashboard");
  }
  return context;
}

export async function requireDeveloperApi(request: Request): Promise<DeveloperContext> {
  const context = await getDeveloperContext(request);
  if (!context) {
    throw new AuthError("unauthorized", "Super administrator access with MFA is required.");
  }
  return context;
}
