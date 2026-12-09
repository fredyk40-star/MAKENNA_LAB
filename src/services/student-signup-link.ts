import "server-only";

import { randomBytes, randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  childCredentials,
  childPreferences,
  childSettings,
  children,
  classes,
  parentConsents,
  parentProfiles,
  roles,
  userRoles,
  users,
} from "@/lib/db/schema";
import { ageGroupForAge } from "@/lib/parent/age";
import {
  CONSENT_POLICY_HASH,
  CONSENT_PURPOSES,
  PARENT_CONSENT_VERSION,
} from "@/lib/parent/consent";
import { hashPin } from "@/lib/security/password";
import {
  SELF_SIGNUP_ID_KEY,
  SELF_SIGNUP_SOURCE_KEY,
  selfSignupGuardianEmail,
  selfSignupLearningInterestsJson,
  selfSignupSchoolClass,
} from "@/lib/student-signup/link";
import type { StudentAccountRow } from "@/lib/student-signup/types";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { LANGUAGE_PREFERENCE_KEY } from "@/services/localization";

/**
 * Links a verified Supabase self-signup account into the MySQL learning
 * database.
 *
 * The MySQL schema treats every learner as a child of a parent account, so a
 * self-signup learner gets an isolated, non-deliverable synthetic guardian that
 * nobody can sign in as. That guardian owns the child profile, consent record
 * and preferences, which lets the existing student, XP, games and teacher
 * services operate unchanged.
 *
 * The operation is idempotent: a partial attempt is recovered by adopting the
 * existing `child_credentials.username` row instead of creating a second child.
 *
 * The chosen teacher-portal class becomes `children.class_id`, so only teachers
 * linked to that class can see the learner. The learner's school class is kept
 * as a display label and never grants teacher visibility on its own.
 */

export type SelfSignupLinkResult = {
  childId: string;
  created: boolean;
};

const SOURCE_VALUE = "self-signup";

function isDuplicateKey(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; errno?: unknown };
  return candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062;
}

function safeConsentDate(value: string): Date {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function safeText(value: string | null | undefined, limit: number): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, limit) : null;
}

async function findLinkedChild(
  account: StudentAccountRow,
): Promise<{ childId: string; firstName: string; dateOfBirth: string } | null> {
  const [row] = await db
    .select({
      childId: childCredentials.childId,
      firstName: children.firstName,
      dateOfBirth: children.dateOfBirth,
    })
    .from(childCredentials)
    .innerJoin(children, eq(children.id, childCredentials.childId))
    .where(eq(childCredentials.username, account.username))
    .limit(1);
  return row ?? null;
}

/**
 * Best-effort write of the child id back into Supabase. If the column has not
 * been added yet, or Supabase has a bad minute, the next call adopts the MySQL
 * row by username instead, so this never blocks sign-in.
 */
async function rememberLink(accountId: string, childId: string): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("student_accounts")
      .update({ mysql_child_id: childId, mysql_linked_at: now, updated_at: now })
      .eq("id", accountId);
    if (error) {
      console.error("[student-signup-link] could not record MySQL link", error.message);
    }
  } catch (error) {
    console.error("[student-signup-link] could not record MySQL link", error);
  }
}

async function resolveTeacherClass(
  classId: string | null,
): Promise<{ id: string; name: string } | null> {
  if (!classId) return null;
  try {
    const [row] = await db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);
    return row ?? null;
  } catch (error) {
    console.error("[student-signup-link] class lookup failed", error);
    return null;
  }
}

export async function linkSelfSignupStudentToMysql(
  account: StudentAccountRow,
): Promise<SelfSignupLinkResult> {
  const recordedChildId = account.mysql_child_id ?? null;
  if (recordedChildId) {
    const [existing] = await db
      .select({ id: children.id })
      .from(children)
      .where(eq(children.id, recordedChildId))
      .limit(1);
    if (existing) return { childId: existing.id, created: false };
  }

  // Recover from a previous attempt that created the MySQL rows but failed to
  // write the child id back to Supabase.
  const existing = await findLinkedChild(account);
  if (existing) {
    if (
      existing.firstName !== account.first_name ||
      existing.dateOfBirth !== account.date_of_birth
    ) {
      throw new AuthError(
        "internal_error",
        "This username is already attached to a different learning profile. Contact support.",
      );
    }
    await rememberLink(account.id, existing.childId);
    return { childId: existing.childId, created: false };
  }

  const [parentRole] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, "parent"))
    .limit(1);
  if (!parentRole) {
    throw new AuthError(
      "internal_error",
      "The learning database is missing its parent role. Contact support.",
    );
  }

  const teacherClass = await resolveTeacherClass(account.teacher_class_id ?? null);
  const consentDate = safeConsentDate(account.consent_accepted_at);
  const verifiedAt = account.email_verified_at ? safeConsentDate(account.email_verified_at) : consentDate;
  const guardianName = `${account.first_name} ${account.last_name ?? ""}`.trim().slice(0, 120);
  const guardianEmail = selfSignupGuardianEmail(account.id);

  // The synthetic guardian never signs in, so its password is a random value
  // that is hashed and immediately discarded.
  const guardianPasswordHash = await hashPin(randomBytes(24).toString("hex"));

  const guardianUserId = randomUUID();
  const parentProfileId = randomUUID();
  const childId = randomUUID();

  try {
    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: guardianUserId,
        email: guardianEmail,
        passwordHash: guardianPasswordHash,
        fullName: guardianName || "Self-signup learner",
        status: "active",
        emailVerifiedAt: verifiedAt,
      });

      await tx.insert(parentProfiles).values({
        id: parentProfileId,
        userId: guardianUserId,
        fullName: guardianName || "Self-signup learner",
        relationshipCode: "self",
      });

      await tx.insert(userRoles).values({
        userId: guardianUserId,
        roleId: parentRole.id,
      });

      await tx.insert(children).values({
        id: childId,
        parentId: parentProfileId,
        firstName: account.first_name,
        lastName: safeText(account.last_name, 80),
        dateOfBirth: account.date_of_birth,
        ageYears: account.age_years,
        ageGroupCode: ageGroupForAge(account.age_years).code,
        classId: teacherClass?.id ?? null,
        schoolClass: selfSignupSchoolClass(account.school_class, teacherClass?.name ?? null),
        learningInterests: selfSignupLearningInterestsJson(account.learning_interests ?? []),
        avatarId: account.avatar_id,
        avatarColor: account.avatar_id,
        status: "active",
      });

      // Reuse the Argon2id PIN hash created during signup. Both databases use
      // the same hasher, so the learner keeps the exact PIN they chose.
      await tx.insert(childCredentials).values({
        childId,
        username: account.username,
        pinHash: account.pin_hash,
        pinUpdatedAt: consentDate,
        aiTutorEnabled: false,
      });

      await tx.insert(parentConsents).values({
        childId,
        parentId: parentProfileId,
        consentVersion: PARENT_CONSENT_VERSION,
        status: "granted",
        purposes: [...CONSENT_PURPOSES],
        policyHash: CONSENT_POLICY_HASH,
        ipAddress: safeText(account.consent_ip, 45),
        userAgent: null,
        grantedAt: consentDate,
      });

      await tx.insert(childPreferences).values({
        childId,
        key: LANGUAGE_PREFERENCE_KEY,
        value: account.learning_language,
      });

      await tx.insert(childSettings).values([
        { childId, key: SELF_SIGNUP_SOURCE_KEY, value: SOURCE_VALUE },
        { childId, key: SELF_SIGNUP_ID_KEY, value: account.id },
      ]);
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;

    // A concurrent verification/login won the race. Adopt its child instead of
    // creating a duplicate profile.
    const adopted = await findLinkedChild(account);
    if (!adopted) throw error;
    if (
      adopted.firstName !== account.first_name ||
      adopted.dateOfBirth !== account.date_of_birth
    ) {
      throw new AuthError(
        "internal_error",
        "This username is already attached to a different learning profile. Contact support.",
      );
    }
    await rememberLink(account.id, adopted.childId);
    return { childId: adopted.childId, created: false };
  }

  await rememberLink(account.id, childId);
  return { childId, created: true };
}
