import "server-only";

import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";

import { toPublicUser, type PublicUser } from "@/lib/auth/dto";
import { db } from "@/lib/db";
import { sessions, users } from "@/lib/db/schema";
import { generateToken, hashToken } from "@/lib/security/password";

/**
 * Database-backed session service.
 *
 * The browser receives only an opaque random token in an HttpOnly cookie; the
 * database stores its SHA-256 hash. Sessions expire server-side and can be
 * revoked individually (logout) or for all devices (password reset).
 */

export const SESSION_COOKIE = "makenna_session";
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(SESSION_MAX_AGE_MS / 1000),
};

export type SessionContext = {
  ipAddress?: string;
  userAgent?: string;
};

export type SessionOptions = {
  mfaVerified?: boolean;
};

export async function createSession(
  userId: string,
  context: SessionContext = {},
  options: SessionOptions = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS);
  const [user] = await db
    .select({ tokenVersion: users.tokenVersion })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) {
    throw new Error("Cannot create a session for an unknown user.");
  }

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
    ipAddress: context.ipAddress?.slice(0, 45),
    userAgent: context.userAgent?.slice(0, 2000),
    lastSeenAt: new Date(),
    mfaVerifiedAt: options.mfaVerified ? new Date() : null,
    tokenVersion: user.tokenVersion,
  });

  return { token, expiresAt };
}

/** Validates a raw session token and returns a safe user DTO, or null. */
export async function getSessionUser(token: string): Promise<PublicUser | null> {
  const tokenHash = hashToken(token);
  const [session] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (!session) {
    return null;
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user || user.status !== "active" || session.tokenVersion !== user.tokenVersion) {
    await revokeSession(token);
    return null;
  }

  await db
    .update(sessions)
    .set({ lastSeenAt: new Date() })
    .where(eq(sessions.id, session.id));

  return toPublicUser(user);
}

export async function revokeSession(token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

/**
 * Revokes every session and advances the user's token version so a stolen
 * session token cannot be reused even if a delete somehow fails.
 */
export async function revokeAllSessions(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx
      .update(users)
      .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
      .where(eq(users.id, userId));
  });
}

export async function deleteExpiredSessions(): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

/** Server-side auth check for pages, layouts and route handlers. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const token = await getSessionTokenFromCookies();
  if (!token) {
    return null;
  }
  return getSessionUser(token);
}
