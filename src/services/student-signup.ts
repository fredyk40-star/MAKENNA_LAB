import "server-only";

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";

import { createSelfSignupSession, revokeSelfSignupSession } from "@/lib/auth/self-signup-session";
import { createChildSession } from "@/lib/auth/child-session";
import { AuthError } from "@/lib/auth/errors";
import type { SessionContext } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { childCredentials } from "@/lib/db/schema";
import { calculateAgeYears } from "@/lib/parent/age";
import { DEFAULT_POLICY, assertAgeEligible, getEligibilityPolicy } from "@/lib/parent/policy";
import { pinSafetyError } from "@/lib/parent/pin-rules";
import { DUMMY_PIN_HASH, generateToken, hashPin, hashToken, verifyPin } from "@/lib/security/password";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type {
  SelfSignupLoginResult,
  SelfSignupStudent,
  StudentAccountRow,
  StudentVerificationTokenRow,
  VerifyStudentEmailResult,
} from "@/lib/student-signup/types";
import { toSelfSignupStudent } from "@/lib/student-signup/types";
import type { StudentLoginInput } from "@/lib/validation/student";
import type { StudentSignupInput } from "@/lib/validation/student-signup";
import { sendStudentVerificationEmail } from "@/services/email";
import { linkSelfSignupStudentToMysql } from "@/services/student-signup-link";
import { attachReferralToInvitee, qualifyReferralForInvitee, resolveReferralCode } from "@/services/student-referrals";

/**
 * Student self-signup backed by the Supabase database.
 *
 * Supabase remains the source of truth for signup details, verification and
 * the chosen username/PIN. Once an account is verified it is linked to a
 * matching child profile in the MySQL learning schema, so the same credentials
 * unlock lessons, XP, games and teacher class reports. The link is idempotent
 * and is retried on sign-in if the verification-time attempt failed.
 */

export const STUDENT_CONSENT_VERSION = "student-self-signup-v1";
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PIN_FAILURE_LIMIT = 5;
const PIN_LOCK_MS = 15 * 60 * 1000;

type ExistingAccount = Pick<
  StudentAccountRow,
  "id" | "email" | "first_name" | "username" | "status"
>;

export type StudentSignupResult = {
  email: string;
  username: string;
  emailDelivered: boolean;
  resent: boolean;
};

function providerError(message: string, error: unknown): AuthError {
  const detail = errorDetail(error);
  console.error(`[student-signup] ${message}`, detail);
  return new AuthError("provider_error", "The signup service is unavailable. Please try again.");
}

function errorDetail(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (error && typeof error === "object") {
    const candidate = error as { message?: unknown; code?: unknown; error?: unknown };
    const parts: string[] = [];
    if (typeof candidate.message === "string") parts.push(candidate.message);
    if (typeof candidate.error === "string") parts.push(candidate.error);
    if (typeof candidate.code === "string") parts.push(candidate.code);
    if (parts.length > 0) return parts.join(" | ");
  }
  return String(error);
}

/**
 * Link is best-effort at verification time. The learner can still sign in, and
 * the sign-in path retries the link before issuing a session.
 */
async function tryLinkAccount(account: StudentAccountRow): Promise<StudentAccountRow> {
  try {
    const link = await linkSelfSignupStudentToMysql(account);
    return {
      ...account,
      mysql_child_id: link.childId,
      mysql_linked_at: account.mysql_linked_at ?? new Date().toISOString(),
    };
  } catch (error) {
    console.error("[student-signup] MySQL link failed", error);
    return account;
  }
}

function usernameBase(firstName: string, lastName: string | null): string {
  const source = `${firstName} ${lastName ?? ""}`;
  const normalized = source
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 16);
  return normalized || "learner";
}

async function usernameExists(candidate: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("student_accounts")
    .select("id")
    .eq("username", candidate)
    .maybeSingle();
  if (error) throw providerError("username lookup failed", error);
  if (data) return true;

  // Parent-created usernames live in MySQL. Keep the namespaces disjoint so a
  // self-signup username can never shadow an existing child.
  try {
    const [row] = await db
      .select({ id: childCredentials.id })
      .from(childCredentials)
      .where(eq(childCredentials.username, candidate))
      .limit(1);
    return Boolean(row);
  } catch (error) {
    console.error("[student-signup] MySQL username collision check unavailable", error);
    return false;
  }
}

async function generateUniqueUsername(firstName: string, lastName: string | null): Promise<string> {
  const base = usernameBase(firstName, lastName);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = `${base}_${randomBytes(3).toString("hex")}`;
    if (!(await usernameExists(candidate))) return candidate;
  }
  throw new AuthError("internal_error", "Could not generate a username. Please try again.");
}

async function dispatchVerificationEmail(account: ExistingAccount): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

  await supabase
    .from("student_verification_tokens")
    .delete()
    .eq("student_id", account.id)
    .is("used_at", null);

  const { error } = await supabase.from("student_verification_tokens").insert({
    student_id: account.id,
    token_hash: hashToken(token),
    expires_at: expiresAt.toISOString(),
  });

  if (error) throw providerError("verification token insert failed", error);

  try {
    const result = await sendStudentVerificationEmail(account.email, account.first_name, token);
    return result.delivered;
  } catch (error) {
    // The account exists and can be verified later; never lose it because the
    // mail provider had a bad minute.
    console.error("[student-signup] verification email failed", error);
    return false;
  }
}

export async function createStudentAccount(
  input: StudentSignupInput,
  context: SessionContext = {},
): Promise<StudentSignupResult> {
  const supabase = getSupabaseAdmin();

  const { data: existing, error: existingError } = await supabase
    .from("student_accounts")
    .select("id, email, first_name, username, status")
    .eq("email", input.email)
    .maybeSingle<ExistingAccount>();

  if (existingError) throw providerError("email lookup failed", existingError);

  if (existing) {
    if (existing.status === "active") {
      throw new AuthError(
        "email_taken",
        "An account already exists for this email. Sign in with your username and PIN.",
      );
    }
    if (existing.status === "suspended") {
      throw new AuthError("account_suspended", "This account is suspended. Contact support.");
    }
    const delivered = await dispatchVerificationEmail(existing);
    return {
      email: existing.email,
      username: existing.username,
      emailDelivered: delivered,
      resent: true,
    };
  }

  const age = calculateAgeYears(input.dateOfBirth);
  let policy = DEFAULT_POLICY;
  try {
    policy = await getEligibilityPolicy();
  } catch (error) {
    console.error("[student-signup] eligibility policy unavailable, using default", error);
  }
  try {
    assertAgeEligible(age, policy, { kgClass: /^kg/i.test(input.schoolClass) });
  } catch (error) {
    throw new AuthError(
      "age_ineligible",
      error instanceof Error ? error.message : "This age is not currently supported.",
    );
  }

  const safetyError = pinSafetyError(input.pin, input.dateOfBirth);
  if (safetyError) throw new AuthError("validation_error", safetyError);

  let resolvedReferral: { inviterChildId: string; code: string } | null = null;
  if (input.referralCode) {
    try {
      resolvedReferral = await resolveReferralCode(input.referralCode);
    } catch (error) {
      // Referral is best-effort; never block account creation.
      console.error("[student-signup] referral resolve failed", error);
      resolvedReferral = null;
    }
  }

  const username = await generateUniqueUsername(input.firstName, input.lastName);
  const pinHash = await hashPin(input.pin);
  const now = new Date().toISOString();

  const accountPayload = {
    email: input.email,
    first_name: input.firstName,
    last_name: input.lastName,
    date_of_birth: input.dateOfBirth,
    age_years: age,
    school_class: input.schoolClass,
    teacher_class_id: input.teacherClassId,
    teacher_class_name: input.teacherClassName,
    learning_language: input.learningLanguage,
    learning_interests: input.learningInterests,
    avatar_id: input.avatarId,
    username,
    pin_hash: pinHash,
    status: "pending_verification" as const,
    consent_version: STUDENT_CONSENT_VERSION,
    consent_accepted_at: now,
    consent_ip: context.ipAddress?.slice(0, 45) ?? null,
    email_verified_at: null,
  };

  const insertWithReferral = resolvedReferral
    ? {
        ...accountPayload,
        referred_by_code: resolvedReferral.code,
        referred_by_child_id: resolvedReferral.inviterChildId,
      }
    : accountPayload;

  let { data: created, error: insertError } = await supabase
    .from("student_accounts")
    .insert(insertWithReferral)
    .select("id, email, first_name, username, status")
    .single<ExistingAccount>();

  // If the referral migration hasn't been applied yet, retry without referral columns.
  if (insertError && resolvedReferral) {
    const msg = `${insertError.message ?? ""} ${insertError.code ?? ""}`.toLowerCase();
    if (msg.includes("referred_by") || msg.includes("column") || insertError.code === "42703") {
      console.error("[student-signup] referral columns missing, retrying signup without referral", insertError);
      const retry = await supabase
        .from("student_accounts")
        .insert(accountPayload)
        .select("id, email, first_name, username, status")
        .single<ExistingAccount>();
      created = retry.data;
      insertError = retry.error;
      // don't attach referral row when schema isn't ready
      resolvedReferral = null;
    }
  }

  if (insertError || !created) {
    if (insertError?.code === "23505") {
      throw new AuthError("email_taken", "An account already exists for this email.");
    }
    throw providerError("account insert failed", insertError);
  }

  if (resolvedReferral) {
    try {
      await attachReferralToInvitee({
        inviteeStudentAccountId: created.id,
        inviteeEmail: created.email,
        referralCode: resolvedReferral.code,
      });
    } catch (error) {
      // Referral attribution is best-effort; never block signup.
      console.error("[student-signup] referral attach failed", error);
    }
  }

  const emailDelivered = await dispatchVerificationEmail(created);

  return {
    email: created.email,
    username: created.username,
    emailDelivered,
    resent: false,
  };
}

export async function resendStudentVerification(email: string): Promise<{ delivered: boolean }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("student_accounts")
    .select("id, email, first_name, username, status")
    .eq("email", email)
    .maybeSingle<ExistingAccount>();

  if (error) throw providerError("resend lookup failed", error);
  if (!data || data.status !== "pending_verification") {
    // Do not reveal whether an address has an account.
    return { delivered: false };
  }

  return { delivered: await dispatchVerificationEmail(data) };
}

export async function verifyStudentEmail(token: string): Promise<VerifyStudentEmailResult> {
  const trimmed = token.trim();
  if (trimmed.length < 20 || trimmed.length > 200) {
    return { ok: false, reason: "invalid" };
  }

  const supabase = getSupabaseAdmin();
  const { data: tokenRow, error } = await supabase
    .from("student_verification_tokens")
    .select("*")
    .eq("token_hash", hashToken(trimmed))
    .maybeSingle<StudentVerificationTokenRow>();

  if (error) throw providerError("verification lookup failed", error);
  if (!tokenRow) return { ok: false, reason: "invalid" };

  if (tokenRow.used_at) {
    const { data: account } = await supabase
      .from("student_accounts")
      .select("*")
      .eq("id", tokenRow.student_id)
      .maybeSingle<StudentAccountRow>();
    if (account && account.status === "active") {
      // Idempotent: ensure a verified invitee is counted even if qualification was missed earlier.
      try {
        await qualifyReferralForInvitee(account.id);
      } catch (error) {
        console.error("[student-signup] referral qualify failed", error);
      }
      return { ok: true, student: toSelfSignupStudent(await tryLinkAccount(account)), alreadyVerified: true };
    }
    return { ok: false, reason: "invalid" };
  }

  if (new Date(tokenRow.expires_at).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }

  const now = new Date().toISOString();
  const { data: claimed } = await supabase
    .from("student_verification_tokens")
    .update({ used_at: now })
    .eq("id", tokenRow.id)
    .is("used_at", null)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (!claimed) return { ok: false, reason: "invalid" };

  const { data: account, error: accountError } = await supabase
    .from("student_accounts")
    .update({ status: "active", email_verified_at: now, updated_at: now })
    .eq("id", tokenRow.student_id)
    .select("*")
    .single<StudentAccountRow>();

  if (accountError || !account) throw providerError("account activation failed", accountError);

  // Qualify the referral only when the invitee actually verifies (real signup).
  try {
    await qualifyReferralForInvitee(account.id);
  } catch (error) {
    // Best-effort; verification/linking must still succeed.
    console.error("[student-signup] referral qualify failed", error);
  }

  // Linking runs after activation succeeds, so a transient MySQL problem never
  // leaves the learner unable to verify. Sign-in retries the link.
  return { ok: true, student: toSelfSignupStudent(await tryLinkAccount(account)), alreadyVerified: false };
}

export async function loginSelfSignupStudent(
  input: StudentLoginInput,
  context: SessionContext = {},
): Promise<SelfSignupLoginResult> {
  const supabase = getSupabaseAdmin();
  const username = input.username.toLowerCase();

  const { data: row, error } = await supabase
    .from("student_accounts")
    .select("*")
    .eq("username", username)
    .maybeSingle<StudentAccountRow>();

  if (error) throw providerError("login lookup failed", error);

  // Always perform one PIN verification to keep timing similar for unknown
  // usernames.
  let pinValid = false;
  try {
    pinValid = await verifyPin(row?.pin_hash ?? DUMMY_PIN_HASH, input.pin);
  } catch {
    pinValid = false;
  }

  if (!row) throw new AuthError("invalid_credentials", "Invalid username or PIN.");

  if (row.status === "suspended") {
    throw new AuthError("account_suspended", "This account is suspended. Contact support.");
  }

  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    throw new AuthError("too_many_attempts", "Too many PIN attempts. Try again in 15 minutes.");
  }

  const now = new Date();
  if (!pinValid) {
    const failures = row.failed_pin_attempts + 1;
    const lock = failures >= PIN_FAILURE_LIMIT ? new Date(now.getTime() + PIN_LOCK_MS) : null;
    await supabase
      .from("student_accounts")
      .update({
        failed_pin_attempts: lock ? 0 : failures,
        locked_until: lock ? lock.toISOString() : null,
        updated_at: now.toISOString(),
      })
      .eq("id", row.id);

    throw new AuthError(
      lock ? "too_many_attempts" : "invalid_credentials",
      lock ? "Too many PIN attempts. Try again in 15 minutes." : "Invalid username or PIN.",
    );
  }

  if (row.status === "pending_verification") {
    throw new AuthError(
      "verification_required",
      "Verify your email before signing in. Check your inbox for the activation link.",
    );
  }

  if (!row.email_verified_at) {
    throw new AuthError(
      "verification_required",
      "Verify your email before signing in. Check your inbox for the activation link.",
    );
  }

  await supabase
    .from("student_accounts")
    .update({
      failed_pin_attempts: 0,
      locked_until: null,
      last_login_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("id", row.id);

  // Verification-time qualification is best-effort. Retry it on every successful
  // login so a transient failure never permanently loses an invitee's credit.
  try {
    await qualifyReferralForInvitee(row.id);
  } catch (error) {
    console.error("[student-signup] referral qualify on login failed", error);
  }

  // Every verified account should have a MySQL learning profile. If the
  // verification-time link failed, repair it now and issue the standard child
  // session so lessons, games, XP and teacher reports work immediately.
  let linkedChildId: string | null = null;
  try {
    linkedChildId = (await linkSelfSignupStudentToMysql(row)).childId;
  } catch (error) {
    if (error instanceof AuthError && error.code === "internal_error") throw error;
    console.error("[student-signup] MySQL link on login failed", error);
  }

  if (linkedChildId) {
    const session = await createChildSession(linkedChildId, context);
    return {
      student: toSelfSignupStudent({ ...row, mysql_child_id: linkedChildId }),
      token: session.token,
      expiresAt: session.expiresAt,
      sessionKind: "child",
      mysqlChildId: linkedChildId,
    };
  }

  const session = await createSelfSignupSession(row.id, context);

  return {
    student: toSelfSignupStudent(row),
    token: session.token,
    expiresAt: session.expiresAt,
    sessionKind: "self-signup",
    mysqlChildId: null,
  };
}

export async function logoutSelfSignupStudent(token: string): Promise<void> {
  await revokeSelfSignupSession(token);
}

export async function getSelfSignupStudentById(id: string): Promise<SelfSignupStudent | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("student_accounts")
      .select("*")
      .eq("id", id)
      .maybeSingle<StudentAccountRow>();
    if (error || !data || data.status !== "active") return null;
    return toSelfSignupStudent(data);
  } catch (error) {
    console.error("[student-signup] student lookup failed", error);
    return null;
  }
}
