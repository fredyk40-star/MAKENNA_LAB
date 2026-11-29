import "../lib/db/env";

import assert from "node:assert/strict";

import { eq, like, or } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { yearsAgoIso } from "@/lib/parent/age";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { emailVerifications, passwordResets, roles, userRoles, users } from "@/lib/db/schema";
import { registrationSchema } from "@/lib/validation/auth";
import {
  loginParent,
  logout,
  registerParent,
  requestAccountDeletion,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
} from "@/services/auth";
import { bootstrapAdmin } from "@/lib/auth/bootstrap-admin";
import { createChild } from "@/services/parent";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * Phase 4 authentication smoke tests against the real TiDB database.
 * Run with: npm run test:auth
 */
const suffix = Date.now().toString(36);
const email = `auth-test-${suffix}@example.com`;
const password = "Violet-Tiger-42!Lab";
const newPassword = "Amber-Otter-77!Lab";
const createdUserIds: string[] = [];

async function captureEmailLink(run: () => Promise<unknown>): Promise<string> {
  const original = console.warn;
  const messages: string[] = [];
  console.warn = (...args: unknown[]) => {
    messages.push(args.map(String).join(" "));
  };
  try {
    await run();
  } finally {
    console.warn = original;
  }
  const line = messages.find((message) => message.includes("Link: "));
  assert.ok(line, "Expected a development email link in server logs");
  const url = new URL(line.split("Link: ")[1]!.trim());
  const token = url.searchParams.get("token");
  assert.ok(token, "Expected a token in the email link");
  return token;
}

function expectAuthError(error: unknown, code: string): void {
  assert.ok(error instanceof AuthError, `Expected AuthError, got ${String(error)}`);
  assert.equal(error.code, code);
}

async function main() {
  console.log("Running Phase 4 authentication tests…\n");

  // Remove leftovers from an interrupted previous run.
  await db
    .delete(users)
    .where(
      or(like(users.email, "auth-test-%"), like(users.email, "admin-test-%")),
    );

  // 1. Successful registration — parent only, hashed password, pending status.
  const verificationToken = await captureEmailLink(() =>
    registerParent({
      fullName: "Ama Test Parent",
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
  );
  const [registered] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  assert.ok(registered, "User was not created");
  createdUserIds.push(registered.id);
  assert.equal(registered.status, "pending");
  assert.match(registered.passwordHash, /^\$argon2id\$/);
  assert.notEqual(registered.passwordHash, password);

  const roleCodes = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, registered.id));
  assert.deepEqual(roleCodes.map((row) => row.code), ["parent"], "Public registration must only create parents");
  console.log("✓ registration creates a pending parent with an Argon2id hash");

  // 2. Duplicate email rejection.
  await assert.rejects(
    registerParent({
      fullName: "Another Parent",
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
    (error: unknown) => {
      expectAuthError(error, "email_taken");
      return true;
    },
  );
  console.log("✓ duplicate email is rejected");

  // 3. Invalid password rejection (Zod validation).
  const weak = registrationSchema.safeParse({
    fullName: "Test Parent",
    email: `weak-${suffix}@example.com`,
    password: "short",
    confirmPassword: "short",
    acceptTerms: true,
    guardianConfirmation: true,
    privacyConsent: true,
  });
  assert.equal(weak.success, false);
  console.log("✓ invalid password is rejected by validation");

  // 4. Child profiles are blocked before verification.
  await assert.rejects(
    createChild(registered.id, {
      firstName: "Kwame",
      lastName: "Mensah",
      dateOfBirth: yearsAgoIso(8),
      schoolClass: "Basic 3",
      learningInterests: ["science"],
      avatarId: "emerald",
      pin: "482913",
      confirmPin: "482913",
      consent: true,
    }),
    (error: unknown) => {
      expectAuthError(error, "verification_required");
      return true;
    },
  );
  console.log("✓ unverified parents cannot create active child profiles");

  // 5. Email verification.
  const verified = await verifyEmail(verificationToken);
  assert.equal(verified.emailVerified, true);
  assert.equal(verified.status, "active");
  const [afterVerify] = await db.select().from(users).where(eq(users.id, registered.id)).limit(1);
  assert.ok(afterVerify?.emailVerifiedAt);
  assert.equal(
    (await db.select().from(emailVerifications).where(eq(emailVerifications.userId, registered.id)))[0]?.verifiedAt !== null,
    true,
  );
  console.log("✓ email verification activates the account and burns the token");
  await assert.rejects(verifyEmail(verificationToken));
  console.log("✓ verification tokens are single-use");

  // 6. Successful login and secure session storage.
  const session = await loginParent({ email, password });
  assert.equal(session.user.email, email);
  assert.equal(session.user.emailVerified, true);
  assert.ok(!("passwordHash" in session.user));
  const [sessionRow] = await db.select().from(users).where(eq(users.id, registered.id)).limit(1);
  assert.ok(sessionRow);
  assert.notEqual(session.token.length, 64);
  console.log("✓ login issues an opaque token and returns no password hash");

  // 7. Invalid login and suspended accounts use the same generic error.
  await assert.rejects(
    loginParent({ email, password: "Wrong-Password-99!Lab" }),
    (error: unknown) => {
      expectAuthError(error, "invalid_credentials");
      return true;
    },
  );
  await db.update(users).set({ status: "suspended" }).where(eq(users.id, registered.id));
  await assert.rejects(
    loginParent({ email, password }),
    (error: unknown) => {
      expectAuthError(error, "invalid_credentials");
      return true;
    },
  );
  await db.update(users).set({ status: "active" }).where(eq(users.id, registered.id));
  console.log("✓ invalid credentials and suspended accounts are rejected generically");

  // 8. Password reset with a single-use token, invalidating old sessions.
  const resetToken = await captureEmailLink(() => requestPasswordReset(email));
  const [resetRow] = await db
    .select()
    .from(passwordResets)
    .where(eq(passwordResets.userId, registered.id))
    .limit(1);
  assert.ok(resetRow);
  assert.notEqual(resetRow.tokenHash, resetToken);
  const resetUser = await resetPassword(resetToken, newPassword);
  assert.equal(resetUser.email, email);
  assert.equal(await getSessionUser(session.token), null, "Reset must revoke existing sessions");
  await assert.rejects(
    loginParent({ email, password }),
    (error: unknown) => {
      expectAuthError(error, "invalid_credentials");
      return true;
    },
  );
  assert.ok(await loginParent({ email, password: newPassword }));
  console.log("✓ password reset works, burns the token and revokes sessions");

  // 9. Logout / session invalidation and unauthorised access.
  const secondSession = await loginParent({ email, password: newPassword });
  assert.ok(await getSessionUser(secondSession.token));
  await logout(secondSession.token);
  assert.equal(await getSessionUser(secondSession.token), null);
  assert.equal(await getSessionUser("not-a-real-session-token"), null);
  console.log("✓ logout invalidates the session; forged tokens are rejected");

  // 10. Verified parents can now create active child profiles.
  const child = await createChild(registered.id, {
    firstName: "Kwame",
    lastName: "Mensah",
    dateOfBirth: yearsAgoIso(8),
    schoolClass: "Basic 3",
    learningInterests: ["science"],
    avatarId: "emerald",
    pin: "482913",
    confirmPin: "482913",
    consent: true,
  });
  assert.ok(child.id);
  console.log("✓ verified parents can create active child profiles");

  // 11. Secure deletion request requires the password and never deletes data.
  await assert.rejects(
    requestAccountDeletion(registered.id, "wrong", "I no longer need this account"),
    (error: unknown) => {
      expectAuthError(error, "invalid_credentials");
      return true;
    },
  );
  await requestAccountDeletion(registered.id, newPassword, "I no longer need this account");
  const [stillThere] = await db.select().from(users).where(eq(users.id, registered.id)).limit(1);
  assert.ok(stillThere, "Deletion requests must not delete accounts immediately");
  console.log("✓ deletion requests are authenticated and queued, not executed");

  // 12. Administrator provisioning requires the bootstrap secret.
  const previousToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
  process.env.ADMIN_BOOTSTRAP_TOKEN = "test-bootstrap-secret-" + suffix;
  const adminEmail = `admin-test-${suffix}@example.com`;
  await assert.rejects(
    bootstrapAdmin({
      bootstrapToken: "wrong",
      email: adminEmail,
      password: newPassword,
      fullName: "Test Administrator",
    }),
    (error: unknown) => {
      expectAuthError(error, "unauthorized");
      return true;
    },
  );
  const admin = await bootstrapAdmin({
    bootstrapToken: process.env.ADMIN_BOOTSTRAP_TOKEN!,
    email: adminEmail,
    password: newPassword,
    fullName: "Test Administrator",
  });
  createdUserIds.push(admin.userId);
  const adminRoles = await db
    .select({ code: roles.code })
    .from(roles)
    .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, admin.userId));
  assert.ok(adminRoles.some((row) => row.code === "admin"));
  if (previousToken === undefined) {
    delete process.env.ADMIN_BOOTSTRAP_TOKEN;
  } else {
    process.env.ADMIN_BOOTSTRAP_TOKEN = previousToken;
  }
  console.log("✓ administrator provisioning requires the bootstrap secret");

  // Cleanup test data (cascades remove sessions, roles, tokens and children).
  for (const id of createdUserIds) {
    await db.delete(users).where(eq(users.id, id));
  }

  console.log("\nAll Phase 4 authentication tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nAuthentication test failed:", error);
    process.exit(1);
  });
