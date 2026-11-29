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

export async function requireDeveloperPage(
  requiredPermission = "developer.dashboard.read",
): Promise<DeveloperContext> {
  const context = await getDeveloperContext();
  if (!context || !context.user.permissions.includes(requiredPermission)) {
    redirect("/developer/login?next=/developer/dashboard");
  }
  return context;
}

/**
 * Verifies the MFA-backed developer session and the specific permission for
 * the endpoint. `super_admin` alone is no longer sufficient.
 */
export async function requireDeveloperApi(
  request: Request,
  requiredPermission = "developer.dashboard.read",
): Promise<DeveloperContext> {
  const context = await getDeveloperContext(request);
  if (!context || !context.user.permissions.includes(requiredPermission)) {
    throw new AuthError("unauthorized", "This developer permission is required.");
  }
  return context;
}

/** Maps generic CRUD resources to their seeded developer permission. */
export function permissionForResource(resource: string, write: boolean): string {
  if (/^(users|admin_users|deletion_requests)$/.test(resource)) {
    return write ? "developer.users.write" : "developer.users.read";
  }
  if (/^(children|student_|child_)/.test(resource)) {
    return write ? "developer.students.write" : "developer.students.read";
  }
  if (/^(ai_|prompt|model|generation|safety)/.test(resource)) {
    return write ? "developer.ai.write" : "developer.ai.read";
  }
  if (/^(roles|permissions|admin_permissions)$/.test(resource)) {
    return write ? "developer.roles.write" : "developer.roles.write";
  }
  if (/^(feature_flags|system_settings|notifications)$/.test(resource)) {
    return write ? "developer.settings.write" : "developer.settings.write";
  }
  return write ? "developer.content.write" : "developer.content.read";
}
