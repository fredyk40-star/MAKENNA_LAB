import "server-only";

import { randomInt } from "node:crypto";

import { eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { hashPin } from "@/lib/security/password";
import { db } from "@/lib/db";
import {
  children,
  childCredentials,
  parentConsents,
  parentProfiles,
  users,
  classes,
} from "@/lib/db/schema";
import { assertAgeEligible, getEligibilityPolicy } from "@/lib/parent/policy";
import { ageGroupForAge } from "@/lib/parent/age";
import {
  PARENT_CONSENT_VERSION,
  CONSENT_PURPOSES,
  CONSENT_POLICY_HASH,
} from "@/services/parent";
import { sendChildCredentialsEmail, sendChildPinResetEmail } from "@/services/email";
import { revokeAllChildSessions } from "@/lib/auth/child-session";
import { recordAdminAudit } from "@/lib/developer/audit";
import type { DeveloperContext } from "@/lib/developer/dto";
import type { DeveloperChildCreateInput } from "@/lib/validation/developer";

export type DeveloperChildPinResetResult = {
  username: string;
  parentEmail: string;
  emailDelivered: boolean;
  pinPreview?: string;
};

export type DeveloperChildCreateResult = {
  id: string;
  username: string;
  firstName: string;
  lastName: string | null;
  gender: string | null;
  ageYears: number;
  schoolClass: string;
  parentName: string;
  parentEmail: string;
  emailDelivered: boolean;
  pinPreview?: string;
  /** Raw PIN for server-side follow-up (for example encrypted storage). Never return this from an API. */
  pin: string;
};

async function usernameExists(username: string): Promise<boolean> {
  const [row] = await db
    .select({ id: childCredentials.id })
    .from(childCredentials)
    .where(eq(childCredentials.username, username))
    .limit(1);
  return Boolean(row);
}

async function generateKidId(): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const digits = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const candidate = `kid-${digits}`;
    if (!(await usernameExists(candidate))) {
      return candidate;
    }
  }
  throw new AuthError("internal_error", "Could not generate a unique child ID. Please retry.");
}

function generatePin(): string {
  const first = randomInt(1, 10);
  const rest = randomInt(0, 10_000_000).toString().padStart(7, "0");
  return `${first}${rest}`;
}

function invalid(message: string): never {
  throw new AuthError("invalid_input", message);
}

export async function createDeveloperChild(
  input: DeveloperChildCreateInput,
  context: DeveloperContext,
): Promise<DeveloperChildCreateResult> {
  const [parentUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.parentEmail.toLowerCase()))
    .limit(1);

  if (!parentUser || parentUser.status !== "active" || !parentUser.emailVerifiedAt) {
    invalid("No verified parent account exists for that email.");
  }

  const [parentProfile] = await db
    .select({ id: parentProfiles.id })
    .from(parentProfiles)
    .where(eq(parentProfiles.userId, parentUser.id))
    .limit(1);
  if (!parentProfile) {
    invalid("No parent profile exists for that account.");
  }

  const [schoolClass] = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes)
    .where(eq(classes.id, input.classId))
    .limit(1);
  if (!schoolClass) {
    invalid("Choose a valid class.");
  }

  const age = input.age;
  const policy = await getEligibilityPolicy();
  try {
    assertAgeEligible(age, policy);
  } catch (error) {
    invalid(error instanceof Error ? error.message : "This age is not currently supported.");
  }

  const names = input.fullName.trim().split(/\s+/);
  const firstName = names[0] ?? input.fullName.trim();
  const lastName = names.slice(1).join(" ") || null;

  const now = new Date();
  const dob = new Date();
  dob.setUTCFullYear(dob.getUTCFullYear() - age);
  const dateOfBirth = dob.toISOString().slice(0, 10);

  const username = await generateKidId();
  const pin = generatePin();
  const pinHash = await hashPin(pin);
  const ageGroup = ageGroupForAge(age);

  let childId: string;
  {
    const [inserted] = await db.transaction(async (tx) => {
      const [child] = await tx
        .insert(children)
        .values({
          parentId: parentProfile.id,
          firstName,
          lastName,
          dateOfBirth,
          ageYears: age,
          ageGroupCode: ageGroup.code,
          gender: input.gender,
          classId: schoolClass.id,
          schoolClass: schoolClass.name,
          learningInterests: null,
          avatarId: "emerald",
          avatarColor: "emerald",
          status: "active",
        })
        .$returningId();

      await tx.insert(childCredentials).values({
        childId: child.id,
        username,
        pinHash,
      });

      await tx.insert(parentConsents).values({
        childId: child.id,
        parentId: parentProfile.id,
        consentVersion: PARENT_CONSENT_VERSION,
        status: "granted",
        purposes: [...CONSENT_PURPOSES],
        policyHash: CONSENT_POLICY_HASH,
        ipAddress: context.ipAddress?.slice(0, 45) ?? null,
        userAgent: context.userAgent?.slice(0, 2000) ?? null,
        grantedAt: now,
      });

      return [child];
    });
    childId = inserted.id;
  }

  await recordAdminAudit(context, "developer.child.create", "child", childId, {
    username,
    parentEmail: input.parentEmail,
    status: "active",
  });

  const emailResult = await sendChildCredentialsEmail(
    parentUser.email,
    parentUser.fullName ?? input.parentName,
    input.fullName,
    username,
    pin,
  );

  return {
    id: childId,
    username,
    firstName,
    lastName,
    gender: input.gender,
    ageYears: age,
    schoolClass: schoolClass.name,
    parentName: parentUser.fullName ?? input.parentName,
    parentEmail: parentUser.email,
    emailDelivered: emailResult.delivered,
    pinPreview: emailResult.delivered ? undefined : pin,
    pin,
  };
}

/** Issues a fresh 8-digit PIN for a developer-provisioned kid- account. */
export async function resetDeveloperChildPin(
  childId: string,
  context: DeveloperContext,
): Promise<DeveloperChildPinResetResult> {
  const [row] = await db
    .select({
      firstName: children.firstName,
      lastName: children.lastName,
      username: childCredentials.username,
      parentEmail: users.email,
      parentName: users.fullName,
    })
    .from(children)
    .innerJoin(childCredentials, eq(childCredentials.childId, children.id))
    .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(eq(children.id, childId))
    .limit(1);

  if (!row) {
    throw new AuthError("not_found", "Student not found.");
  }
  if (!row.username.startsWith("kid-")) {
    invalid("PIN reset is only available for customized kid- accounts.");
  }

  const pin = generatePin();
  const pinHash = await hashPin(pin);
  await db
    .update(childCredentials)
    .set({
      pinHash,
      pinUpdatedAt: new Date(),
      failedPinAttempts: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(eq(childCredentials.childId, childId));
  await revokeAllChildSessions(childId);

  await recordAdminAudit(context, "developer.child.pin.reset", "child", childId, {
    username: row.username,
  });

  const childName = `${row.firstName} ${row.lastName ?? ""}`.trim();
  const emailResult = await sendChildPinResetEmail(
    row.parentEmail,
    row.parentName ?? "Parent",
    childName,
    row.username,
    pin,
  );

  return {
    username: row.username,
    parentEmail: row.parentEmail,
    emailDelivered: emailResult.delivered,
    pinPreview: emailResult.delivered ? undefined : pin,
  };
}
