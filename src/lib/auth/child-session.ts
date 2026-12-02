import "server-only";

import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { cookies } from "next/headers";

import { db } from "@/lib/db";
import { childSessions, children, parentConsents, parentProfiles, roles, userRoles, users } from "@/lib/db/schema";
import { hasCurrentParentConsent, PARENT_CONSENT_VERSION } from "@/lib/parent/consent";
import { generateToken, hashToken } from "@/lib/security/password";
import type { SessionContext } from "@/lib/auth/session";

/**
 * Database-backed student sessions.
 *
 * This is intentionally independent of the parent session table: a parent and
 * a child can be signed in simultaneously, and revoking one never affects the
 * other. Full account, consent, permission and age checks are repeated by the
 * student service on every request.
 */
export const CHILD_SESSION_COOKIE = "makenna_child_session";
export const CHILD_SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export const childSessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(CHILD_SESSION_MAX_AGE_MS / 1000),
};

export async function createChildSession(
  childId: string,
  context: SessionContext = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + CHILD_SESSION_MAX_AGE_MS);

  await db.insert(childSessions).values({
    childId,
    tokenHash: hashToken(token),
    expiresAt,
    ipAddress: context.ipAddress?.slice(0, 45),
    userAgent: context.userAgent?.slice(0, 2000),
    lastSeenAt: new Date(),
  });

  return { token, expiresAt };
}

/**
 * Validates the opaque token and returns only the child id.
 *
 * This runs in the root child layout, so a transient database error must not
 * take down the whole child portal. Fail closed (treat the request as signed
 * out) and log the failure for monitoring instead.
 */
export async function getChildSessionChildId(token: string): Promise<string | null> {
  try {
    return await lookupChildSession(token);
  } catch (error) {
    console.error("[child-session] session lookup failed", error);
    return null;
  }
}

async function lookupChildSession(token: string): Promise<string | null> {
  const tokenHash = hashToken(token);
  const [session] = await db
    .select()
    .from(childSessions)
    .where(and(eq(childSessions.tokenHash, tokenHash), gt(childSessions.expiresAt, new Date())))
    .limit(1);

  // Inactivity timeout – 8 hours of no activity logs the child out
  const INACTIVITY_LIMIT_MS = 8 * 60 * 60 * 1000;
  if (session?.lastSeenAt && Date.now() - session.lastSeenAt.getTime() > INACTIVITY_LIMIT_MS) {
    // Session considered stale; revoke it and reject authentication
    await revokeChildSession(token);
    return null;
  }

  if (!session) return null;

  const [access] = await db
    .select({
      childId: children.id,
      childStatus: children.status,
      parentUserId: parentProfiles.userId,
      parentStatus: users.status,
      parentVerifiedAt: users.emailVerifiedAt,
      consentStatus: parentConsents.status,
      consentVersion: parentConsents.consentVersion,
      consentPurposes: parentConsents.purposes,
      consentPolicyHash: parentConsents.policyHash,
      consentGrantedAt: parentConsents.grantedAt,
      consentRevokedAt: parentConsents.revokedAt,
    })
    .from(children)
    .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .leftJoin(
      parentConsents,
      and(
        eq(parentConsents.childId, children.id),
        eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
      ),
    )
    .where(eq(children.id, session.childId))
    .limit(1);

  const [parentRole] = access
    ? await db
        .select({ userId: userRoles.userId })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(and(eq(userRoles.userId, access.parentUserId), eq(roles.code, "parent")))
        .limit(1)
    : [];

  if (
    !access ||
    access.childStatus !== "active" ||
    access.parentStatus !== "active" ||
    !access.parentVerifiedAt ||
    !parentRole ||
    !hasCurrentParentConsent({
      status: access.consentStatus,
      version: access.consentVersion,
      purposes: access.consentPurposes,
      policyHash: access.consentPolicyHash,
      grantedAt: access.consentGrantedAt,
      revokedAt: access.consentRevokedAt,
    })
  ) {
    await revokeChildSession(token);
    return null;
  }

  await db
    .update(childSessions)
    .set({ lastSeenAt: new Date() })
    .where(eq(childSessions.id, session.id));

  return access.childId;
}

export async function revokeChildSession(token: string): Promise<void> {
  await db.delete(childSessions).where(eq(childSessions.tokenHash, hashToken(token)));
}

export async function revokeAllChildSessions(childId: string): Promise<void> {
  await db.delete(childSessions).where(eq(childSessions.childId, childId));
}

/** Revokes learner sessions for every child owned by a parent account. */
export async function revokeChildSessionsForParent(userId: string): Promise<void> {
  const owned = await db
    .select({ childId: children.id })
    .from(children)
    .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .where(eq(parentProfiles.userId, userId));
  if (owned.length === 0) return;
  await db
    .delete(childSessions)
    .where(
      inArray(
        childSessions.childId,
        owned.map((row) => row.childId),
      ),
    );
}

export async function deleteExpiredChildSessions(): Promise<void> {
  await db.delete(childSessions).where(lt(childSessions.expiresAt, new Date()));
}

export async function getChildSessionTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  return store.get(CHILD_SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentChildId(): Promise<string | null> {
  const token = await getChildSessionTokenFromCookies();
  if (!token) return null;
  return getChildSessionChildId(token);
}
