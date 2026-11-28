import "server-only";

import { and, eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { getSessionTokenFromCookies, getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { roles, userRoles } from "@/lib/db/schema";
import type { PublicUser } from "@/lib/auth/dto";

/**
 * Verified parent gate for the student sign-in flow.
 *
 * `getCurrentUser()` alone is not enough here: developer MFA sessions share the
 * same cookie and return no roles. A valid parent must have an active,
 * verified user record and the `parent` role in the database.
 */
export async function getVerifiedParentUser(): Promise<PublicUser | null> {
  const token = await getSessionTokenFromCookies();
  if (!token) return null;

  const user = await getSessionUser(token);
  if (!user || !user.emailVerified) return null;

  const [role] = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(and(eq(userRoles.userId, user.id), eq(roles.code, "parent")))
    .limit(1);

  if (!role) return null;

  return { ...user, roles: [...new Set([...user.roles, "parent"])] };
}

/** Route-handler variant: throws the standard auth error for a 401 response. */
export async function requireVerifiedParentUser(): Promise<PublicUser> {
  const user = await getVerifiedParentUser();
  if (!user) {
    throw new AuthError("unauthorized", "Sign in as a parent before opening the student portal.");
  }
  return user;
}
