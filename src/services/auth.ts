import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import { revokeChildSessionsForParent } from "@/lib/auth/child-session";
import { AuthError } from "@/lib/auth/errors";
import { toPublicUser, type PublicUser } from "@/lib/auth/dto";
import { createSession, revokeAllSessions, revokeSession, type SessionContext } from "@/lib/auth/session";
import {
  createEmailVerification,
  createPasswordReset,
  findValidPasswordReset,
  findValidVerification,
} from "@/lib/auth/tokens";
import { db } from "@/lib/db";
import {
  dataDeletionRequests,
  emailVerifications,
  loginAttempts,
  parentProfiles,
  passwordResets,
  roles,
  userRoles,
  users,
} from "@/lib/db/schema";
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  isCompromisedPassword,
  verifyPassword,
} from "@/lib/security/password";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/services/email";
import type { LoginInput, RegistrationInput } from "@/lib/validation/auth";

/** Core authentication and account-management business logic. */

const GENERIC_LOGIN_ERROR = "Invalid email or password.";

async function requireParentRoleId(): Promise<string> {
  const [role] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, "parent"))
    .limit(1);

  if (!role) {
    throw new AuthError("not_configured", "Parent role has not been seeded. Run npm run db:seed.");
  }
  return role.id;
}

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

export type RegistrationResult = {
  user: PublicUser;
  emailDelivered: boolean;
};

/**
 * Creates a parent account only. Administrators can never be created here —
 * the single assigned role is the seeded `parent` role.
 */
export async function registerParent(input: RegistrationInput): Promise<RegistrationResult> {
  if (await isCompromisedPassword(input.password)) {
    throw new AuthError(
      "compromised_password",
      "This password appears in known data breaches. Choose a different password.",
    );
  }

  const passwordHash = await hashPassword(input.password);
  const parentRoleId = await requireParentRoleId();

  let created: typeof users.$inferSelect;
  try {
    created = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          status: "pending",
        })
        .$returningId();

      await tx.insert(parentProfiles).values({
        userId: inserted.id,
        fullName: input.fullName,
        relationshipCode: "parent",
      });

      await tx.insert(userRoles).values({ userId: inserted.id, roleId: parentRoleId });

      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, inserted.id))
        .limit(1);
      return user!;
    });
  } catch (error) {
    // Drizzle wraps driver errors in DrizzleQueryError; the SQLSTATE code lives
    // on the underlying mysql2 error (`cause`).
    const code =
      (error as { code?: string }).code ??
      (error as { cause?: { code?: string } }).cause?.code;
    if (code === "ER_DUP_ENTRY") {
      throw new AuthError(
        "email_taken",
        "This email cannot be used for a new account. Try signing in or resetting your password.",
      );
    }
    throw error;
  }

  const publicUser = toPublicUser(created, ["parent"]);

  let emailDelivered = false;
  try {
    const token = await createEmailVerification(created.id, input.email);
    const email = await sendVerificationEmail(input.email, input.fullName, token);
    emailDelivered = email.delivered;
  } catch (error) {
    console.error(
      "[MAKENNA LAB email] Verification token/delivery failed after account creation.",
      error instanceof Error ? error.message : "Unknown email delivery error.",
    );
  }

  return { user: publicUser, emailDelivered };
}

export async function resendVerification(emailAddress: string): Promise<void> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, emailAddress))
    .limit(1);

  // Always succeed to the caller to avoid account enumeration.
  if (!user || user.emailVerifiedAt) {
    return;
  }

  try {
    const token = await createEmailVerification(user.id, user.email);
    await sendVerificationEmail(user.email, user.fullName ?? "there", token);
  } catch (error) {
    console.error(
      "[MAKENNA LAB email] Verification resend failed.",
      error instanceof Error ? error.message : "Unknown email delivery error.",
    );
  }
}

export async function verifyEmail(token: string): Promise<PublicUser> {
  const record = await findValidVerification(token);
  if (!record) {
    throw new AuthError("invalid_token", "This verification link is invalid or has expired.");
  }

  const [user] = await db.select().from(users).where(eq(users.id, record.userId)).limit(1);
  if (!user) {
    throw new AuthError("invalid_token", "This verification link is invalid or has expired.");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ emailVerifiedAt: now, status: "active", updatedAt: now })
      .where(eq(users.id, user.id));
    await tx
      .update(emailVerifications)
      .set({ verifiedAt: now })
      .where(eq(emailVerifications.id, record.id));
    await tx
      .update(emailVerifications)
      .set({ verifiedAt: now })
      .where(
        and(
          eq(emailVerifications.userId, user.id),
          isNull(emailVerifications.verifiedAt),
        ),
      );
  });

  return toPublicUser({ ...user, emailVerifiedAt: new Date(), status: "active" });
}

export type LoginResult = {
  user: PublicUser;
  token: string;
  expiresAt: Date;
};

/**
 * Authenticates a parent. Failures deliberately share one generic error and
 * always perform one Argon2 verification to avoid timing-based enumeration.
 */
export async function loginParent(
  input: LoginInput,
  context: SessionContext = {},
): Promise<LoginResult> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const passwordValid = await verifyPassword(hash, input.password);

  const fail = async (): Promise<never> => {
    await recordLoginAttempt({
      email: input.email,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      success: false,
    });
    throw new AuthError("invalid_credentials", GENERIC_LOGIN_ERROR);
  };

  if (!user || !passwordValid || user.status !== "active") {
    return fail();
  }

  // Only the parent role may authenticate through the public login flow.
  const roleRows = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id));
  const codes = roleRows.map((row) => row.code);
  if (!codes.includes("parent")) {
    return fail();
  }

  const session = await createSession(user.id, context);
  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await recordLoginAttempt({
    email: input.email,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    success: true,
  });

  return {
    user: toPublicUser({ ...user, lastLoginAt: new Date() }, codes),
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export async function logout(token: string): Promise<void> {
  await revokeSession(token);
}

export async function requestPasswordReset(emailAddress: string): Promise<void> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, emailAddress))
    .limit(1);

  if (!user || user.status !== "active") {
    return;
  }

  const token = await createPasswordReset(user.id);
  await sendPasswordResetEmail(user.email, user.fullName ?? "there", token);
}

export async function resetPassword(token: string, newPassword: string): Promise<PublicUser> {
  if (await isCompromisedPassword(newPassword)) {
    throw new AuthError(
      "compromised_password",
      "This password appears in known data breaches. Choose a different password.",
    );
  }

  const record = await findValidPasswordReset(token);
  if (!record) {
    throw new AuthError("invalid_token", "This reset link is invalid or has expired.");
  }

  const passwordHash = await hashPassword(newPassword);
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: now })
      .where(eq(users.id, record.userId));
    await tx
      .update(passwordResets)
      .set({ usedAt: now })
      .where(eq(passwordResets.id, record.id));
    await tx
      .update(passwordResets)
      .set({ usedAt: now })
      .where(
        and(eq(passwordResets.userId, record.userId), isNull(passwordResets.usedAt)),
      );
  });

  await revokeAllSessions(record.userId);
  await revokeChildSessionsForParent(record.userId);

  const [user] = await db.select().from(users).where(eq(users.id, record.userId)).limit(1);
  return toPublicUser(user!);
}

export async function requestAccountDeletion(
  userId: string,
  password: string,
  reason: string,
): Promise<void> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user || !(await verifyPassword(user.passwordHash, password))) {
    throw new AuthError("invalid_credentials", "Incorrect password.");
  }

  await db.insert(dataDeletionRequests).values({
    userId,
    requestedBy: userId,
    reason,
    status: "pending",
  });

  // Do not delete data immediately: the request is queued for admin review.
}

