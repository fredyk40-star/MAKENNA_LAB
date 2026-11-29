import "server-only";

import { eq } from "drizzle-orm";

import { toPublicUser, type PublicUser } from "@/lib/auth/dto";
import { AuthError } from "@/lib/auth/errors";
import { createSession, revokeSession, type SessionContext } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { loginAttempts, roles, userRoles, users } from "@/lib/db/schema";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/security/password";

/**
 * Teacher sign-in.
 *
 * Teachers are normal `users` rows holding the seeded `teacher` role. They use
 * the same opaque session cookie as parents, but every teacher page and API
 * re-checks the role against the database and their class links, so the cookie
 * alone never grants classroom access.
 */
const GENERIC_LOGIN_ERROR = "Invalid email or password.";

async function recordLoginAttempt(input: {
  email: string;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
}): Promise<void> {
  await db.insert(loginAttempts).values({
    email: input.email,
    ipAddress: input.ipAddress?.slice(0, 45) ?? "unknown",
    userAgent: input.userAgent?.slice(0, 2000),
    success: input.success,
  });
}

export type TeacherLoginResult = {
  user: PublicUser;
  token: string;
  expiresAt: Date;
};

export async function loginTeacher(
  input: { email: string; password: string },
  context: SessionContext = {},
): Promise<TeacherLoginResult> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  const valid = await verifyPassword(user?.passwordHash ?? DUMMY_PASSWORD_HASH, input.password);
  if (!user || !valid || user.status !== "active") {
    await recordLoginAttempt({ email: input.email, ...context, success: false });
    throw new AuthError("invalid_credentials", GENERIC_LOGIN_ERROR);
  }

  const roleRows = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id));
  if (!roleRows.some((row) => row.code === "teacher")) {
    await recordLoginAttempt({ email: input.email, ...context, success: false });
    throw new AuthError("invalid_credentials", GENERIC_LOGIN_ERROR);
  }

  const session = await createSession(user.id, context);
  await db.update(users).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));
  await recordLoginAttempt({ email: input.email, ...context, success: true });

  return {
    user: toPublicUser({ ...user, lastLoginAt: new Date() }, roleRows.map((row) => row.code)),
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export async function logoutTeacher(token: string): Promise<void> {
  await revokeSession(token);
}
