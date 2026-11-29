import "server-only";

import { and, eq, gt, isNull, lt, or } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { toPublicUser, type PublicUser } from "@/lib/auth/dto";
import { createSession, revokeAllSessions, type SessionContext } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  adminSetupTokens,
  authMfaChallenges,
  loginAttempts,
  roles,
  superAdminMfa,
  userRoles,
  users,
} from "@/lib/db/schema";
import { safeEqual } from "@/lib/security/password";
import {
  DUMMY_PASSWORD_HASH,
  generateToken,
  hashPassword,
  hashToken,
  isCompromisedPassword,
  verifyPassword,
} from "@/lib/security/password";
import { encryptSecret, decryptSecret } from "@/lib/security/secret-box";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  totpCounterForCode,
  totpUri,
  verifyTotpCode,
} from "@/lib/security/totp";
import { sendAdminSetupEmail } from "@/services/email";

/**
 * Developer authentication is separate from the parent login flow. Password
 * verification creates only an MFA challenge; a privileged session is issued
 * after a valid authenticator or recovery code.
 */
const GENERIC_LOGIN_ERROR = "Invalid email or password.";
const MFA_CHALLENGE_TTL_MS = 10 * 60 * 1000;
const SETUP_TTL_MS = 24 * 60 * 60 * 1000;

export type DeveloperMfaResult = {
  mfaRequired: true;
  challengeToken: string;
  expiresAt: Date;
};

async function requireSuperAdminRoleId(): Promise<string> {
  const [role] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, "super_admin"))
    .limit(1);
  if (!role) {
    throw new AuthError("not_configured", "Super Admin role has not been seeded. Run npm run db:seed.");
  }
  return role.id;
}

async function roleCodes(userId: string): Promise<string[]> {
  const rows = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userId));
  return rows.map((row) => row.code);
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

async function createMfaChallenge(
  userId: string,
  purpose: "login" | "enrollment",
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + MFA_CHALLENGE_TTL_MS);
  await db.insert(authMfaChallenges).values({
    userId,
    tokenHash: hashToken(token),
    purpose,
    expiresAt,
  });
  return { token, expiresAt };
}

async function validChallenge(
  token: string,
  purpose: "login" | "enrollment",
): Promise<typeof authMfaChallenges.$inferSelect> {
  const [challenge] = await db
    .select()
    .from(authMfaChallenges)
    .where(
      and(
        eq(authMfaChallenges.tokenHash, hashToken(token)),
        eq(authMfaChallenges.purpose, purpose),
        isNull(authMfaChallenges.consumedAt),
        gt(authMfaChallenges.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!challenge) {
    throw new AuthError("invalid_token", "This MFA challenge has expired. Sign in again.");
  }
  return challenge;
}

function verifyRecoveryCode(hashes: string[] | null, code: string): string | null {
  if (!hashes) return null;
  const codeHash = hashToken(code.toUpperCase());
  return hashes.find((candidate) => safeEqual(candidate, codeHash)) ?? null;
}

export async function loginDeveloper(
  input: { email: string; password: string },
  context: SessionContext = {},
): Promise<DeveloperMfaResult> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  const passwordValid = await verifyPassword(user?.passwordHash ?? DUMMY_PASSWORD_HASH, input.password);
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

  const codes = await roleCodes(user.id);
  if (!codes.includes("super_admin")) {
    return fail();
  }

  const [mfa] = await db
    .select()
    .from(superAdminMfa)
    .where(eq(superAdminMfa.userId, user.id))
    .limit(1);
  if (!mfa?.enrolledAt) {
    throw new AuthError(
      "verification_required",
      "MFA setup is required before developer access. Use the setup email sent to this account.",
    );
  }

  const challenge = await createMfaChallenge(user.id, "login");
  await recordLoginAttempt({
    email: input.email,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    success: true,
  });

  return {
    mfaRequired: true,
    challengeToken: challenge.token,
    expiresAt: challenge.expiresAt,
  };
}

export type DeveloperSessionResult = {
  user: PublicUser;
  token: string;
  expiresAt: Date;
  usedRecoveryCode: boolean;
};

export async function verifyDeveloperMfa(
  input: { challengeToken: string; code: string },
  context: SessionContext = {},
): Promise<DeveloperSessionResult> {
  const challenge = await validChallenge(input.challengeToken, "login");
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, challenge.userId))
    .limit(1);
  if (!user || user.status !== "active") {
    throw new AuthError("invalid_credentials", GENERIC_LOGIN_ERROR);
  }

  const codes = await roleCodes(user.id);
  if (!codes.includes("super_admin")) {
    throw new AuthError("unauthorized", "This account is not a super administrator.");
  }

  const [mfa] = await db
    .select()
    .from(superAdminMfa)
    .where(eq(superAdminMfa.userId, user.id))
    .limit(1);
  if (!mfa?.enrolledAt) {
    throw new AuthError("verification_required", "MFA has not been enrolled for this account.");
  }

  const code = input.code.trim().toUpperCase();
  let usedRecoveryCode = false;
  const counter = totpCounterForCode(decryptSecret(mfa.secretCiphertext), code);
  let verified = false;
  if (counter !== null) {
    // Atomic monotonic update: a replay of an already-used time step matches
    // zero rows, so the UPDATE's affected-row count is the only safe verdict.
    // Re-reading the counter would see the first use's value and accept replays.
    const [updateResult] = await db
      .update(users)
      .set({ totpCounter: counter })
      .where(
        and(
          eq(users.id, user.id),
          or(isNull(users.totpCounter), lt(users.totpCounter, counter)),
        ),
      );
    verified = Boolean(updateResult?.affectedRows);
  }

  if (!verified) {
    const matchedHash = verifyRecoveryCode(mfa.recoveryCodes, code);
    if (matchedHash) {
      verified = true;
      usedRecoveryCode = true;
      const remaining = (mfa.recoveryCodes ?? []).filter((item) => item !== matchedHash);
      await db
        .update(superAdminMfa)
        .set({ recoveryCodes: remaining, updatedAt: new Date() })
        .where(eq(superAdminMfa.id, mfa.id));
    }
  }

  if (!verified) {
    throw new AuthError("invalid_token", "That code is invalid or has already been used.");
  }

  await db
    .update(authMfaChallenges)
    .set({ consumedAt: new Date() })
    .where(eq(authMfaChallenges.id, challenge.id));

  const session = await createSession(user.id, context, { mfaVerified: true });
  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  return {
    user: toPublicUser({ ...user, lastLoginAt: new Date() }, codes),
    token: session.token,
    expiresAt: session.expiresAt,
    usedRecoveryCode,
  };
}

export type AdminSetupResult = {
  secret: string;
  otpUri: string;
  recoveryCodes: string[];
  challengeToken: string;
  expiresAt: Date;
};

export async function startDeveloperSetup(
  input: { token: string; password: string },
): Promise<AdminSetupResult> {
  const [setup] = await db
    .select()
    .from(adminSetupTokens)
    .where(
      and(
        eq(adminSetupTokens.tokenHash, hashToken(input.token)),
        isNull(adminSetupTokens.usedAt),
        gt(adminSetupTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!setup) {
    throw new AuthError("invalid_token", "This setup link is invalid or has expired.");
  }

  if (await isCompromisedPassword(input.password)) {
    throw new AuthError(
      "compromised_password",
      "This password appears in known data breaches. Choose a different password.",
    );
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, setup.userId))
    .limit(1);
  if (!user) {
    throw new AuthError("invalid_token", "This setup link is invalid.");
  }

  const codes = await roleCodes(user.id);
  if (!codes.includes("super_admin")) {
    throw new AuthError("unauthorized", "This account is not a super administrator.");
  }

  const passwordHash = await hashPassword(input.password);
  const secret = generateTotpSecret();
  const recoveryCodes = generateRecoveryCodes();

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        passwordHash,
        status: "active",
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await tx
      .insert(superAdminMfa)
      .values({
        userId: user.id,
        secretCiphertext: encryptSecret(secret),
        recoveryCodes: recoveryCodes.map(hashToken),
        enrolledAt: null,
      })
      .onDuplicateKeyUpdate({
        set: {
          secretCiphertext: encryptSecret(secret),
          recoveryCodes: recoveryCodes.map(hashToken),
          enrolledAt: null,
          updatedAt: new Date(),
        },
      });

    await tx
      .update(adminSetupTokens)
      .set({ usedAt: new Date() })
      .where(eq(adminSetupTokens.id, setup.id));

    await tx.delete(authMfaChallenges).where(
      and(
        eq(authMfaChallenges.userId, user.id),
        eq(authMfaChallenges.purpose, "enrollment"),
        isNull(authMfaChallenges.consumedAt),
      ),
    );
  });

  await revokeAllSessions(user.id);
  const mfaChallenge = await createMfaChallenge(user.id, "enrollment");

  return {
    secret,
    otpUri: totpUri(secret, user.email),
    recoveryCodes,
    challengeToken: mfaChallenge.token,
    expiresAt: mfaChallenge.expiresAt,
  };
}

export async function confirmDeveloperSetup(
  input: { challengeToken: string; code: string },
): Promise<void> {
  const challenge = await validChallenge(input.challengeToken, "enrollment");
  const [mfa] = await db
    .select()
    .from(superAdminMfa)
    .where(eq(superAdminMfa.userId, challenge.userId))
    .limit(1);
  if (!mfa) {
    throw new AuthError("invalid_token", "MFA setup was not found. Start setup again.");
  }

  if (!verifyTotpCode(decryptSecret(mfa.secretCiphertext), input.code.trim())) {
    throw new AuthError("invalid_token", "That authenticator code is invalid. Try again.");
  }

  await db
    .update(superAdminMfa)
    .set({ enrolledAt: new Date(), updatedAt: new Date() })
    .where(eq(superAdminMfa.id, mfa.id));
  await db
    .update(authMfaChallenges)
    .set({ consumedAt: new Date() })
    .where(eq(authMfaChallenges.id, challenge.id));
}

export type BootstrapDeveloperResult = {
  userId: string;
  email: string;
  emailDelivered: boolean;
};

/**
 * CLI-only bootstrap. It never creates a usable password: the administrator
 * receives a one-time setup link by email and must enrol MFA before sign-in.
 */
export async function bootstrapDeveloper(input: {
  bootstrapToken: string;
  email: string;
  fullName: string;
}): Promise<BootstrapDeveloperResult> {
  const configured = process.env.ADMIN_BOOTSTRAP_TOKEN ?? "";
  if (!configured || !safeEqual(configured, input.bootstrapToken)) {
    throw new AuthError("unauthorized", "Invalid administrator bootstrap token.");
  }

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  if (!email || !fullName) {
    throw new AuthError("invalid_input", "Email and full name are required.");
  }

  const roleId = await requireSuperAdminRoleId();
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  let user: typeof users.$inferSelect;
  if (existing) {
    user = existing;
  } else {
    const [inserted] = await db
      .insert(users)
      .values({
        email,
        passwordHash: await hashPassword(generateToken(32)),
        fullName,
        status: "pending",
      })
      .$returningId();
    const [created] = await db.select().from(users).where(eq(users.id, inserted.id)).limit(1);
    user = created!;
  }

  await db
    .insert(userRoles)
    .values({ userId: user.id, roleId })
    .onDuplicateKeyUpdate({ set: { assignedAt: new Date() } });

  const token = generateToken();
  const expiresAt = new Date(Date.now() + SETUP_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(adminSetupTokens)
      .set({ usedAt: new Date() })
      .where(
        and(eq(adminSetupTokens.userId, user.id), isNull(adminSetupTokens.usedAt)),
      );
    await tx.insert(adminSetupTokens).values({
      userId: user.id,
      email,
      tokenHash: hashToken(token),
      expiresAt,
    });
  });

  const emailResult = await sendAdminSetupEmail(email, user.fullName ?? fullName, token);
  return { userId: user.id, email, emailDelivered: emailResult.delivered };
}
