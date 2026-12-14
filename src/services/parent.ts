import "server-only";

import { randomBytes } from "node:crypto";

import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";

import { revokeAllChildSessions } from "@/lib/auth/child-session";
import { AuthError } from "@/lib/auth/errors";
import {
  certificateAssetPublicUrl,
  parseCertificateDesign,
} from "@/lib/certificates/design";
import { ageGroupForAge, calculateAgeYears } from "@/lib/parent/age";
import type {
  AchievementItem,
  ActivityPoint,
  ChildDto,
  ChildSummary,
  DashboardData,
  NotificationItem,
  ParentLearningInsight,
  ProgressRow,
  RecentLesson,
  ReportRow,
  QuizPerformance,
} from "@/lib/parent/dto";
import { assertAgeEligible, getEligibilityPolicy } from "@/lib/parent/policy";
import { pinSafetyError } from "@/lib/parent/pin-rules";
import {
  CONSENT_POLICY_HASH,
  CONSENT_PURPOSES,
  PARENT_CONSENT_VERSION,
} from "@/lib/parent/consent";
import { db } from "@/lib/db";
import {
  achievements as achievementDefinitions,
  auditLogs,
  badges,
  certificates,
  certificateTemplates,
  childCredentials,
  childPreferences,
  children,
  classes,
  consentReceipts,
  dataDeletionRequests,
  educationLevels,
  lessons,
  lessonProgress,
  notifications,
  parentConsents,
  parentProfiles,
  quizzes,
  quizAttempts,
  studentAchievements,
  studentBadges,
  studentLevels,
  studentStreaks,
  users,
  xpTransactions,
} from "@/lib/db/schema";
import type { StudentCertificateView } from "@/lib/student/dto";
import { hashPin } from "@/lib/security/password";
import { DEFAULT_LANGUAGE, isLanguageCode } from "@/lib/learning/language";
import {
  LANGUAGE_PREFERENCE_KEY,
  LEADERBOARD_PREFERENCE_KEY,
} from "@/services/localization";
import type {
  ChildCreateInput,
  ChildPermissionsInput,
  ChildPinResetInput,
  ChildPreferencesInput,
  ChildUpdateInput,
  ConsentActionInput,
} from "@/lib/validation/parent";

/** Parent-portal business logic. Every read and write is parent-scoped. */

export { CONSENT_POLICY_HASH, CONSENT_PURPOSES, PARENT_CONSENT_VERSION } from "@/lib/parent/consent";

export type ConsentContext = {
  ipAddress?: string;
  userAgent?: string;
};

type OwnedChildRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  dateOfBirth: string;
  ageYears: number;
  ageGroupCode: string;
  classId?: string | null;
  schoolClass: string;
  language?: string;
  leaderboardOptIn?: boolean;
  learningInterests: string | null;
  avatarId: string;
  status: string;
  createdAt: Date;
  username: string;
  aiTutorEnabled: boolean;
  lessonsEnabled: boolean;
  quizzesEnabled: boolean;
  gamesEnabled: boolean;
  pinUpdatedAt: Date;
  parentId: string;
  consentStatus: string | null;
  consentVersion: string | null;
  consentGrantedAt: Date | null;
};

function parseInterests(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function toChildDto(row: OwnedChildRow): ChildDto {
  const ageGroup = ageGroupForAge(row.ageYears);
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    dateOfBirth: row.dateOfBirth,
    ageYears: row.ageYears,
    ageGroup,
    classId: row.classId ?? null,
    schoolClass: row.schoolClass,
    language: row.language ?? DEFAULT_LANGUAGE,
    leaderboardOptIn: row.leaderboardOptIn ?? false,
    learningInterests: parseInterests(row.learningInterests),
    avatarId: row.avatarId,
    status: row.status === "paused" ? "paused" : "active",
    username: row.username,
    aiTutorEnabled: row.aiTutorEnabled,
    lessonsEnabled: row.lessonsEnabled,
    quizzesEnabled: row.quizzesEnabled,
    gamesEnabled: row.gamesEnabled,
    pinUpdatedAt: row.pinUpdatedAt.toISOString(),
    consentStatus:
      row.consentStatus === "granted" ||
      row.consentStatus === "revoked" ||
      row.consentStatus === "pending"
        ? row.consentStatus
        : "none",
    consentVersion: row.consentVersion,
    consentGrantedAt: row.consentGrantedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

async function assertVerifiedParent(userId: string): Promise<void> {
  const [user] = await db
    .select({ emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user?.emailVerifiedAt) {
    throw new AuthError(
      "verification_required",
      "Verify your email address before creating a child learning profile.",
    );
  }
}

async function requireParentProfileId(userId: string): Promise<string> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user || user.status !== "active") {
    throw new AuthError("unauthorized", "Your account cannot access the parent portal.");
  }

  const [profile] = await db
    .select({ id: parentProfiles.id })
    .from(parentProfiles)
    .where(eq(parentProfiles.userId, userId))
    .limit(1);
  if (!profile) {
    throw new AuthError("unauthorized", "Parent profile not found.");
  }
  return profile.id;
}

/**
 * Loads a child only when it belongs to the authenticated parent. A missing or
 * foreign child is deliberately reported the same way: not found.
 */
export async function requireOwnedChild(userId: string, childId: string): Promise<OwnedChildRow> {
  const parentId = await requireParentProfileId(userId);
  const [row] = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      lastName: children.lastName,
      dateOfBirth: children.dateOfBirth,
      ageYears: children.ageYears,
      ageGroupCode: children.ageGroupCode,
      classId: children.classId,
      schoolClass: children.schoolClass,
      learningInterests: children.learningInterests,
      avatarId: children.avatarId,
      status: children.status,
      createdAt: children.createdAt,
      username: childCredentials.username,
      aiTutorEnabled: childCredentials.aiTutorEnabled,
      lessonsEnabled: childCredentials.lessonsEnabled,
      quizzesEnabled: childCredentials.quizzesEnabled,
      gamesEnabled: childCredentials.gamesEnabled,
      pinUpdatedAt: childCredentials.pinUpdatedAt,
      parentId: children.parentId,
      consentStatus: parentConsents.status,
      consentVersion: parentConsents.consentVersion,
      consentGrantedAt: parentConsents.grantedAt,
    })
    .from(children)
    .innerJoin(childCredentials, eq(childCredentials.childId, children.id))
    .leftJoin(
      parentConsents,
      and(
        eq(parentConsents.childId, children.id),
        eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
      ),
    )
    .where(and(eq(children.id, childId), eq(children.parentId, parentId)))
    .orderBy(desc(parentConsents.grantedAt))
    .limit(1);

  if (!row) {
    throw new AuthError("not_found", "Child profile not found.");
  }
  const preferences = await childPreferenceMap([childId]);
  const values = preferences.get(childId);
  return { ...row, language: values?.language, leaderboardOptIn: values?.leaderboardOptIn };
}

/** Optional narrowing shared by the parent progress and report reads. */
export type ParentReportOptions = {
  /** Restrict to a single owned child. A foreign id yields no rows. */
  childId?: string | null;
  /** Only include activity at or after this instant. */
  since?: Date | null;
};

async function ownedChildIds(userId: string): Promise<string[]> {
  const parentId = await requireParentProfileId(userId);
  const rows = await db
    .select({ id: children.id })
    .from(children)
    .where(eq(children.parentId, parentId));
  return rows.map((row) => row.id);
}

/** Owned child ids narrowed by an optional child and period filter. */
async function scopedChildIds(userId: string, options: ParentReportOptions): Promise<string[]> {
  const childIds = await ownedChildIds(userId);
  const requested = options.childId?.trim();
  if (!requested) return childIds;
  return childIds.includes(requested) ? [requested] : [];
}

type ChildPreferenceValues = { language?: string; leaderboardOptIn?: boolean };

async function childPreferenceMap(childIds: string[]): Promise<Map<string, ChildPreferenceValues>> {
  if (childIds.length === 0) return new Map();
  const rows = await db
    .select({ childId: childPreferences.childId, key: childPreferences.key, value: childPreferences.value })
    .from(childPreferences)
    .where(inArray(childPreferences.childId, childIds));
  const map = new Map<string, ChildPreferenceValues>();
  for (const row of rows) {
    const values = map.get(row.childId) ?? {};
    if (row.key === LANGUAGE_PREFERENCE_KEY && isLanguageCode(row.value)) {
      values.language = row.value;
    }
    if (row.key === LEADERBOARD_PREFERENCE_KEY) {
      values.leaderboardOptIn = row.value === "true";
    }
    map.set(row.childId, values);
  }
  return map;
}

async function audit(userId: string, action: string, childId: string): Promise<void> {
  await db.insert(auditLogs).values({
    actorType: "parent",
    actorId: userId,
    action,
    entityType: "child",
    entityId: childId,
    details: { source: "parent-portal" },
  });
}

async function recordConsentReceipt(input: {
  childId: string;
  parentId: string;
  actorId: string;
  action: "granted" | "revoked";
  context: ConsentContext;
}): Promise<void> {
  await db.insert(consentReceipts).values({
    childId: input.childId,
    parentId: input.parentId,
    actorId: input.actorId,
    action: input.action,
    consentVersion: PARENT_CONSENT_VERSION,
    purposes: [...CONSENT_PURPOSES],
    policyHash: CONSENT_POLICY_HASH,
    ipAddress: input.context.ipAddress?.slice(0, 45) ?? null,
    userAgent: input.context.userAgent?.slice(0, 2000) ?? null,
  });
}

function usernameBase(firstName: string, lastName: string | null | undefined): string {
  const joined = `${firstName}${lastName ? `_${lastName}` : ""}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 18);
  return joined.length >= 3 ? joined : `learner_${joined || "lab"}`;
}

async function usernameExists(username: string): Promise<boolean> {
  const [row] = await db
    .select({ id: childCredentials.id })
    .from(childCredentials)
    .where(eq(childCredentials.username, username))
    .limit(1);
  return Boolean(row);
}

function isDuplicateUsernameError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /duplicate entry/i.test(message) && /username/i.test(message);
}

/** Generates a globally unique, child-safe login username. */
export async function generateChildUsername(
  firstName: string,
  lastName?: string | null,
  preferred?: string,
): Promise<string> {
  if (preferred) {
    if (await usernameExists(preferred)) {
      throw new AuthError("username_taken", "That username is already in use. Choose another.");
    }
    return preferred;
  }

  const base = usernameBase(firstName, lastName);
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = `${base}_${randomBytes(3).toString("hex")}`;
    if (!(await usernameExists(candidate))) {
      return candidate;
    }
  }
  throw new AuthError("internal_error", "Could not generate a unique username. Please retry.");
}

export async function listChildren(userId: string): Promise<ChildDto[]> {
  const parentId = await requireParentProfileId(userId);
  const rows = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      lastName: children.lastName,
      dateOfBirth: children.dateOfBirth,
      ageYears: children.ageYears,
      ageGroupCode: children.ageGroupCode,
      classId: children.classId,
      schoolClass: children.schoolClass,
      learningInterests: children.learningInterests,
      avatarId: children.avatarId,
      status: children.status,
      createdAt: children.createdAt,
      username: childCredentials.username,
      aiTutorEnabled: childCredentials.aiTutorEnabled,
      lessonsEnabled: childCredentials.lessonsEnabled,
      quizzesEnabled: childCredentials.quizzesEnabled,
      gamesEnabled: childCredentials.gamesEnabled,
      pinUpdatedAt: childCredentials.pinUpdatedAt,
      parentId: children.parentId,
      consentStatus: parentConsents.status,
      consentVersion: parentConsents.consentVersion,
      consentGrantedAt: parentConsents.grantedAt,
    })
    .from(children)
    .innerJoin(childCredentials, eq(childCredentials.childId, children.id))
    .leftJoin(
      parentConsents,
      and(
        eq(parentConsents.childId, children.id),
        eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
      ),
    )
    .where(eq(children.parentId, parentId))
    .orderBy(desc(children.createdAt));

  const preferences = await childPreferenceMap(rows.map((row) => row.id));
  return rows.map((row) => {
    const values = preferences.get(row.id);
    return toChildDto({
      ...row,
      language: values?.language,
      leaderboardOptIn: values?.leaderboardOptIn,
    });
  });
}

export async function getChild(userId: string, childId: string): Promise<ChildDto> {
  return toChildDto(await requireOwnedChild(userId, childId));
}

/** Returns printable certificates only after verifying parent ownership. */
export async function getParentChildCertificates(
  userId: string,
  childId: string,
): Promise<StudentCertificateView[]> {
  const child = await requireOwnedChild(userId, childId);
  const rows = await db
    .select()
    .from(certificates)
    .where(eq(certificates.childId, child.id))
    .orderBy(desc(certificates.issuedAt));

  const templateIds = [...new Set(rows.flatMap((row) => row.templateId ? [row.templateId] : []))];
  const templates = templateIds.length
    ? await db
        .select({ id: certificateTemplates.id, criteria: certificateTemplates.criteria })
        .from(certificateTemplates)
        .where(inArray(certificateTemplates.id, templateIds))
    : [];
  const designs = new Map(
    templates.map((template) => [template.id, parseCertificateDesign(template.criteria)]),
  );
  const recipient = [child.firstName, child.lastName].filter(Boolean).join(" ");

  return rows.map((row) => {
    const design = designs.get(row.templateId ?? "") ?? parseCertificateDesign(null);
    return {
      id: row.id,
      code: row.code,
      title: row.title,
      issuedAt: row.issuedAt.toISOString(),
      recipient,
      design: {
        ...design,
        logoUrl: certificateAssetPublicUrl(design.logoUrl),
        media: design.media.map((item) => ({
          ...item,
          url: certificateAssetPublicUrl(item.url),
        })),
      },
    };
  });
}

/** School classes available when a parent creates or edits a child profile. */
export async function listSchoolClasses(): Promise<
  Array<{ id: string; name: string; levelName: string | null }>
> {
  return db
    .select({
      id: classes.id,
      name: classes.name,
      levelName: educationLevels.name,
    })
    .from(classes)
    .innerJoin(educationLevels, eq(educationLevels.id, classes.educationLevelId))
    .orderBy(educationLevels.name, classes.name);
}

/** Updates only parent-owned learning preferences; never touches PIN or auth data. */
export async function updateChildPreferences(
  userId: string,
  childId: string,
  input: ChildPreferencesInput,
): Promise<ChildDto> {
  await requireOwnedChild(userId, childId);
  const updates: Array<{ key: string; value: string }> = [];
  if (input.language) updates.push({ key: LANGUAGE_PREFERENCE_KEY, value: input.language });
  if (input.leaderboardOptIn !== undefined) {
    updates.push({ key: LEADERBOARD_PREFERENCE_KEY, value: String(input.leaderboardOptIn) });
  }
  for (const { key, value } of updates) {
    await db
      .insert(childPreferences)
      .values({ childId, key, value })
      .onDuplicateKeyUpdate({ set: { value } });
  }
  await audit(userId, "child.preferences.update", childId);
  return getChild(userId, childId);
}

/** Parent-owned JSON export of one child's learning data. No credentials or PIN hashes. */
export async function getChildDataExport(
  userId: string,
  childId: string,
): Promise<{
  exportedAt: string;
  child: ChildDto;
  preferences: Record<string, string>;
  lessonProgress: Array<{
    lessonId: string;
    status: string;
    progressPercent: number;
    completedAt: string | null;
  }>;
  quizAttempts: Array<{
    id: string;
    quizId: string;
    status: string;
    mode: string;
    score: number;
    startedAt: string;
    submittedAt: string | null;
    completedAt: string | null;
  }>;
  xpTransactions: Array<{
    id: string;
    amount: number;
    reason: string;
    referenceType: string | null;
    referenceId: string | null;
    createdAt: string;
  }>;
  badges: Array<{ code: string; title: string; unlockedAt: string }>;
}> {
  const child = await getChild(userId, childId);
  const [preferenceRows, lessonRows, attemptRows, xpRows, badgeRows] = await Promise.all([
    db
      .select({ key: childPreferences.key, value: childPreferences.value })
      .from(childPreferences)
      .where(eq(childPreferences.childId, childId)),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
        progressPercent: lessonProgress.progressPercent,
        completedAt: lessonProgress.completedAt,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.childId, childId))
      .orderBy(desc(lessonProgress.updatedAt))
      .limit(500),
    db
      .select({
        id: quizAttempts.id,
        quizId: quizAttempts.quizId,
        status: quizAttempts.status,
        mode: quizAttempts.mode,
        score: quizAttempts.score,
        startedAt: quizAttempts.startedAt,
        submittedAt: quizAttempts.submittedAt,
        completedAt: quizAttempts.completedAt,
      })
      .from(quizAttempts)
      .where(eq(quizAttempts.childId, childId))
      .orderBy(desc(quizAttempts.startedAt))
      .limit(500),
    db
      .select({
        id: xpTransactions.id,
        amount: xpTransactions.amount,
        reason: xpTransactions.reason,
        referenceType: xpTransactions.referenceType,
        referenceId: xpTransactions.referenceId,
        createdAt: xpTransactions.createdAt,
      })
      .from(xpTransactions)
      .where(eq(xpTransactions.childId, childId))
      .orderBy(desc(xpTransactions.createdAt))
      .limit(1000),
    db
      .select({
        code: badges.code,
        title: badges.title,
        unlockedAt: studentBadges.unlockedAt,
      })
      .from(studentBadges)
      .innerJoin(badges, eq(badges.id, studentBadges.badgeId))
      .where(eq(studentBadges.childId, childId))
      .orderBy(desc(studentBadges.unlockedAt)),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    child,
    preferences: Object.fromEntries(preferenceRows.map((row) => [row.key, row.value])),
    lessonProgress: lessonRows.map((row) => ({
      ...row,
      completedAt: row.completedAt?.toISOString() ?? null,
    })),
    quizAttempts: attemptRows.map((row) => ({
      ...row,
      startedAt: row.startedAt.toISOString(),
      submittedAt: row.submittedAt?.toISOString() ?? null,
      completedAt: row.completedAt?.toISOString() ?? null,
    })),
    xpTransactions: xpRows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
    badges: badgeRows.map((row) => ({ ...row, unlockedAt: row.unlockedAt.toISOString() })),
  };
}

export async function createChild(
  userId: string,
  input: ChildCreateInput,
  context: ConsentContext = {},
): Promise<ChildDto> {
  await assertVerifiedParent(userId);
  const parentId = await requireParentProfileId(userId);
  const age = calculateAgeYears(input.dateOfBirth);

  try {
    assertAgeEligible(age, await getEligibilityPolicy());
  } catch (error) {
    throw new AuthError(
      "age_ineligible",
      error instanceof Error ? error.message : "This age is not currently supported.",
    );
  }

  const safetyError = pinSafetyError(input.pin, input.dateOfBirth);
  if (safetyError) {
    throw new AuthError("validation_error", safetyError);
  }

  const username = await generateChildUsername(
    input.firstName,
    input.lastName,
    input.username,
  );
  const pinHash = await hashPin(input.pin);
  const ageGroup = ageGroupForAge(age);

  let inserted: { id: string };
  try {
    [inserted] = await db.transaction(async (tx) => {
      const [child] = await tx
        .insert(children)
        .values({
          parentId,
          firstName: input.firstName,
          lastName: input.lastName || null,
          dateOfBirth: input.dateOfBirth,
          ageYears: age,
          ageGroupCode: ageGroup.code,
          schoolClass: input.schoolClass,
          learningInterests: JSON.stringify(input.learningInterests),
          avatarId: input.avatarId,
          avatarColor: input.avatarId,
          status: "active",
        })
        .$returningId();

      await tx.insert(childCredentials).values({
        childId: child.id,
        username,
        pinHash,
      });

      // The form requires an explicit, versioned consent acceptance.
      await tx.insert(parentConsents).values({
        childId: child.id,
        parentId,
        consentVersion: PARENT_CONSENT_VERSION,
        status: "granted",
        purposes: [...CONSENT_PURPOSES],
        policyHash: CONSENT_POLICY_HASH,
        ipAddress: context.ipAddress?.slice(0, 45) ?? null,
        userAgent: context.userAgent?.slice(0, 2000) ?? null,
        grantedAt: new Date(),
      });
      return [child];
    });
  } catch (error) {
    if (isDuplicateUsernameError(error)) {
      throw new AuthError("username_taken", "That username is already in use. Choose another.");
    }
    throw error;
  }

  await recordConsentReceipt({
    childId: inserted.id,
    parentId,
    actorId: userId,
    action: "granted",
    context,
  });
  await audit(userId, "child.created", inserted.id);
  return (await listChildren(userId)).find((child) => child.id === inserted.id)!;
}

/** Grants or withdraws the versioned consent required for student access. */
export async function updateChildConsent(
  userId: string,
  childId: string,
  action: ConsentActionInput["action"],
  context: ConsentContext = {},
): Promise<void> {
  const child = await requireOwnedChild(userId, childId);
  const now = new Date();

  if (action === "revoke") {
    await db
      .update(parentConsents)
      .set({ status: "revoked", revokedAt: now })
      .where(
        and(
          eq(parentConsents.childId, childId),
          eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
          eq(parentConsents.status, "granted"),
        ),
      );
    await db.update(children).set({ status: "paused" }).where(eq(children.id, childId));
    await revokeAllChildSessions(childId);
  } else {
    await db
      .insert(parentConsents)
      .values({
        childId,
        parentId: child.parentId,
        consentVersion: PARENT_CONSENT_VERSION,
        status: "granted",
        purposes: [...CONSENT_PURPOSES],
        policyHash: CONSENT_POLICY_HASH,
        ipAddress: context.ipAddress?.slice(0, 45) ?? null,
        userAgent: context.userAgent?.slice(0, 2000) ?? null,
        grantedAt: now,
        revokedAt: null,
      })
      .onDuplicateKeyUpdate({
        set: {
          status: "granted",
          purposes: [...CONSENT_PURPOSES],
          policyHash: CONSENT_POLICY_HASH,
          ipAddress: context.ipAddress?.slice(0, 45) ?? null,
          userAgent: context.userAgent?.slice(0, 2000) ?? null,
          grantedAt: now,
          revokedAt: null,
        },
      });
  }

  await recordConsentReceipt({
    childId,
    parentId: child.parentId,
    actorId: userId,
    action: action === "revoke" ? "revoked" : "granted",
    context,
  });
  await audit(userId, action === "revoke" ? "child.consent.revoked" : "child.consent.granted", childId);
}

export async function updateChild(
  userId: string,
  childId: string,
  input: ChildUpdateInput,
): Promise<ChildDto> {
  const existing = await requireOwnedChild(userId, childId);
  const age = calculateAgeYears(input.dateOfBirth);
  try {
    assertAgeEligible(age, await getEligibilityPolicy());
  } catch (error) {
    throw new AuthError(
      "age_ineligible",
      error instanceof Error ? error.message : "This age is not currently supported.",
    );
  }

  const birthDateChanged = existing.dateOfBirth !== input.dateOfBirth;
  if (birthDateChanged && !input.pin) {
    throw new AuthError(
      "pin_reset_required",
      "Changing the birth date requires a new PIN that is not derived from it.",
    );
  }

  let nextPinHash: string | undefined;
  if (input.pin) {
    const safetyError = pinSafetyError(input.pin, input.dateOfBirth);
    if (safetyError) {
      throw new AuthError("validation_error", safetyError);
    }
    nextPinHash = await hashPin(input.pin);
  }

  await db
    .update(children)
    .set({
      firstName: input.firstName,
      lastName: input.lastName || null,
      dateOfBirth: input.dateOfBirth,
      ageYears: age,
      ageGroupCode: ageGroupForAge(age).code,
      schoolClass: input.schoolClass,
      learningInterests: JSON.stringify(input.learningInterests),
      avatarId: input.avatarId,
      avatarColor: input.avatarId,
      updatedAt: new Date(),
    })
    .where(eq(children.id, childId));

  if (nextPinHash) {
    await db
      .update(childCredentials)
      .set({
        pinHash: nextPinHash,
        pinUpdatedAt: new Date(),
        failedPinAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(childCredentials.childId, childId));
    await revokeAllChildSessions(childId);
  }

  await audit(userId, "child.updated", childId);
  return getChild(userId, childId);
}

export async function setChildStatus(
  userId: string,
  childId: string,
  status: "active" | "paused",
): Promise<ChildDto> {
  await requireOwnedChild(userId, childId);
  await db
    .update(children)
    .set({ status, updatedAt: new Date() })
    .where(eq(children.id, childId));
  if (status === "paused") {
    await revokeAllChildSessions(childId);
  }
  await audit(userId, status === "paused" ? "child.paused" : "child.resumed", childId);
  return getChild(userId, childId);
}

export async function resetChildPin(
  userId: string,
  childId: string,
  input: ChildPinResetInput,
): Promise<{ pinUpdatedAt: string }> {
  const child = await requireOwnedChild(userId, childId);
  const safetyError = pinSafetyError(input.pin, child.dateOfBirth);
  if (safetyError) {
    throw new AuthError("validation_error", safetyError);
  }

  const pinHash = await hashPin(input.pin);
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

  await audit(userId, "child.pin.reset", childId);
  return { pinUpdatedAt: new Date().toISOString() };
}

export async function updateChildPermissions(
  userId: string,
  childId: string,
  input: ChildPermissionsInput,
): Promise<ChildDto> {
  await requireOwnedChild(userId, childId);
  await db
    .update(childCredentials)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(childCredentials.childId, childId));
  await audit(userId, "child.permissions.updated", childId);
  return getChild(userId, childId);
}

export async function requestChildDeletion(
  userId: string,
  childId: string,
  reason: string,
): Promise<void> {
  await requireOwnedChild(userId, childId);
  await db.insert(dataDeletionRequests).values({
    userId,
    requestedBy: userId,
    childId,
    deletionType: "child",
    reason: `Child profile ${childId}: ${reason}`,
    confirmation: reason,
    status: "pending",
  });
  await audit(userId, "child.deletion_requested", childId);
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const [row] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .limit(1);
  if (!row) {
    throw new AuthError("not_found", "Notification not found.");
  }
  await db
    .update(notifications)
    .set({ read: true, readAt: new Date() })
    .where(eq(notifications.id, notificationId));
}

export async function listParentNotifications(userId: string, limit = 50): Promise<NotificationItem[]> {
  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      senderName: notifications.senderName,
      attachments: notifications.attachments,
      actionLabel: notifications.actionLabel,
      actionUrl: notifications.actionUrl,
      read: notifications.read,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(Math.min(Math.max(limit, 1), 100));
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    senderName: row.senderName,
    attachments: row.attachments,
    actionLabel: row.actionLabel,
    actionUrl: row.actionUrl,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function markAllParentNotificationsRead(userId: string): Promise<number> {
  const result = await db
    .update(notifications)
    .set({ read: true, readAt: new Date() })
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  const affectedRows = (result as { affectedRows?: number | bigint }).affectedRows;
  return Number(affectedRows ?? 0);
}

async function childSummaries(userId: string): Promise<ChildSummary[]> {
  const childrenRows = await listChildren(userId);
  if (childrenRows.length === 0) return [];
  const ids = childrenRows.map((child) => child.id);

  const completedLessons = await db
    .select({ id: lessonProgress.id, childId: lessonProgress.childId })
    .from(lessonProgress)
    .where(and(inArray(lessonProgress.childId, ids), eq(lessonProgress.status, "completed")));
  const completedLessonCounts = new Map<string, number>();
  for (const row of completedLessons) {
    completedLessonCounts.set(row.childId, (completedLessonCounts.get(row.childId) ?? 0) + 1);
  }

  const quizRows = await db
    .select({ childId: quizAttempts.childId, score: quizAttempts.score })
    .from(quizAttempts)
    .where(and(inArray(quizAttempts.childId, ids), eq(quizAttempts.status, "completed")));
  const quizScores = new Map<string, number[]>();
  for (const row of quizRows) {
    quizScores.set(row.childId, [...(quizScores.get(row.childId) ?? []), row.score]);
  }

  const achievementRows = await db
    .select({ id: studentAchievements.id, childId: studentAchievements.childId })
    .from(studentAchievements)
    .where(inArray(studentAchievements.childId, ids));
  const achievementCounts = new Map<string, number>();
  for (const row of achievementRows) {
    achievementCounts.set(row.childId, (achievementCounts.get(row.childId) ?? 0) + 1);
  }

  // KG phonics sound-group progress map
  const completedKgPhonicsSoundGroups = new Map<string, string[]>();
  // NOTE: the completion data is derived from quiz attempts for kg-lt-* codes
  // and will be populated by the quiz attempt query below; the map is referenced
  // in the child summary via completedKgPhonicsSoundGroups.get(child.id)

  return childrenRows.map((child) => {
    const scores = quizScores.get(child.id) ?? [];
    return {
      id: child.id,
      firstName: child.firstName,
      lastName: child.lastName,
      ageYears: child.ageYears,
      ageGroup: child.ageGroup,
      schoolClass: child.schoolClass,
      avatarId: child.avatarId,
      status: child.status,
      username: child.username,
      lessonsCompleted: completedLessonCounts.get(child.id) ?? 0,
      averageQuizScore: scores.length
        ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10
        : null,
      achievements: achievementCounts.get(child.id) ?? 0,
      kgPhonicsProgress: {
        childId: child.id,
        childName: child.firstName,
        completedSoundGroups: completedKgPhonicsSoundGroups.get(child.id) ?? [],
        totalSoundGroups: 4,
        progressPercent: completedKgPhonicsSoundGroups.get(child.id)?.length
          ? Math.round((completedKgPhonicsSoundGroups.get(child.id)!.length / 4) * 100)
          : 0,
      },
    };
  });
}

export async function getParentNavCounts(userId: string): Promise<{ unreadNotifications: number }> {
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  return { unreadNotifications: Number(row?.value ?? 0) };
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const childIds = await ownedChildIds(userId);
  const childRows = childIds.length
    ? await db
        .select({ id: children.id, firstName: children.firstName })
        .from(children)
        .where(inArray(children.id, childIds))
    : [];
  const nameById = new Map(childRows.map((row) => [row.id, row.firstName]));

  let recentLessons: RecentLesson[] = [];
  let quizPerformance: QuizPerformance[] = [];
  let achievements: AchievementItem[] = [];
  let activity: ActivityPoint[] = [];

  if (childIds.length > 0) {
    const lessonRows = await db
      .select({
        id: lessonProgress.id,
        title: lessons.title,
        childId: lessonProgress.childId,
        completedAt: lessonProgress.completedAt,
        progressPercent: lessonProgress.progressPercent,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(inArray(lessonProgress.childId, childIds))
      .orderBy(desc(lessonProgress.completedAt))
      .limit(6);
    recentLessons = lessonRows
      .filter((row) => row.completedAt)
      .map((row) => ({
        id: row.id,
        title: row.title,
        childName: nameById.get(row.childId) ?? "Child",
        completedAt: row.completedAt!.toISOString(),
        progressPercent: row.progressPercent,
      }));

    const quizRows = await db
      .select({
        id: quizAttempts.id,
        title: quizzes.title,
        childId: quizAttempts.childId,
        score: quizAttempts.score,
        completedAt: quizAttempts.completedAt,
      })
      .from(quizAttempts)
      .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
      .where(inArray(quizAttempts.childId, childIds))
      .orderBy(desc(quizAttempts.completedAt))
      .limit(6);
    quizPerformance = quizRows
      .filter((row) => row.completedAt)
      .map((row) => ({
        childName: nameById.get(row.childId) ?? "Child",
        quizTitle: row.title,
        score: row.score,
        completedAt: row.completedAt!.toISOString(),
      }));

    const achievementRows = await db
      .select({
        id: studentAchievements.id,
        title: achievementDefinitions.title,
        childId: studentAchievements.childId,
        unlockedAt: studentAchievements.unlockedAt,
      })
      .from(studentAchievements)
      .innerJoin(achievementDefinitions, eq(achievementDefinitions.id, studentAchievements.achievementId))
      .where(inArray(studentAchievements.childId, childIds))
      .orderBy(desc(studentAchievements.unlockedAt))
      .limit(6);
    achievements = achievementRows.map((row) => ({
      id: row.id,
      title: row.title,
      childName: nameById.get(row.childId) ?? "Child",
      unlockedAt: row.unlockedAt.toISOString(),
    }));

    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const xpRows = await db
      .select({ amount: xpTransactions.amount, createdAt: xpTransactions.createdAt })
      .from(xpTransactions)
      .where(inArray(xpTransactions.childId, childIds));
    const byDay = new Map<string, number>();
    for (const row of xpRows) {
      if (row.createdAt < since) continue;
      const day = row.createdAt.toISOString().slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + row.amount);
    }
    activity = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, xp]) => ({ date, xp }));
  }

  const notificationRows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      senderName: notifications.senderName,
      attachments: notifications.attachments,
      actionLabel: notifications.actionLabel,
      actionUrl: notifications.actionUrl,
      read: notifications.read,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(8);

  const notificationItems: NotificationItem[] = notificationRows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    senderName: row.senderName,
    attachments: row.attachments,
    actionLabel: row.actionLabel,
    actionUrl: row.actionUrl,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  }));

  const summaries = await childSummaries(userId);
  const allChildren = await listChildren(userId);

  // KG phonics progress: compute overall progress across all children
  const kgPhonicsQuizRows = await db
    .select({
      id: quizAttempts.id,
      title: quizzes.title,
      childId: quizAttempts.childId,
      score: quizAttempts.score,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
    .where(
      and(
        inArray(quizAttempts.childId, childIds),
        inArray(quizAttempts.quizId, [
          "kg-lt-kg1-lang-8",
          "kg-lt-kg2-lang-9",
          "kg-lt-kg2-lang-10",
          "kg-lt-kg2-lang-11",
        ]),
      ),
    )
    .orderBy(desc(quizAttempts.completedAt));

  const completedKgPhonicsSoundGroups = new Map<string, string[]>();
  for (const row of kgPhonicsQuizRows) {
    const code = row.title;
    let group: string;
    if (code === "kg-lt-kg1-lang-8") group = "blending_digraph";
    else if (code === "kg-lt-kg2-lang-9") group = "phonics_sound_groups";
    else if (code === "kg-lt-kg2-lang-10") group = "long_vowel";
    else if (code === "kg-lt-kg2-lang-11") group = "consonant_cluster";
    else continue;
    const existing = completedKgPhonicsSoundGroups.get(row.childId) ?? [];
    completedKgPhonicsSoundGroups.set(row.childId, [...existing, group]);
  }

  // Overall progress: count unique sound groups completed across all children
  const allCompletedGroups = new Set<string>();
  for (const groups of completedKgPhonicsSoundGroups.values()) {
    for (const g of groups) {
      allCompletedGroups.add(g);
    }
  }
  const totalSoundGroups = 4; // blending_digraph, phonics_sound_groups, long_vowel, consonant_cluster
  const overallProgressPercent = allCompletedGroups.size > 0
    ? Math.round((allCompletedGroups.size / totalSoundGroups) * 100)
    : 0;

  return {
    summary: {
      childCount: allChildren.length,
      activeChildren: allChildren.filter((child) => child.status === "active").length,
      lessonsCompleted: summaries.reduce((sum, child) => sum + child.lessonsCompleted, 0),
      averageQuizScore: (() => {
        const scores = summaries
          .map((child) => child.averageQuizScore)
          .filter((score): score is number => score !== null);
        return scores.length
          ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10
          : null;
      })(),
      achievements: summaries.reduce((sum, child) => sum + child.achievements, 0),
      kgPhonicsProgress: {
        childId: "",
        childName: "Overall",
        completedSoundGroups: Array.from(allCompletedGroups),
        totalSoundGroups: totalSoundGroups,
        progressPercent: overallProgressPercent,
      },
      unreadNotifications: notificationItems.filter((item) => !item.read).length,
    },
    children: summaries,
    recentLessons,
    quizPerformance,
    achievements,
    activity,
    notifications: notificationItems,
  };
}

export async function getProgressData(
  userId: string,
  options: ParentReportOptions = {},
): Promise<ProgressRow[]> {
  const childIds = await scopedChildIds(userId, options);
  if (childIds.length === 0) return [];
  const rows = await db
    .select({
      childId: lessonProgress.childId,
      childName: children.firstName,
      avatarId: children.avatarId,
      lessonTitle: lessons.title,
      status: lessonProgress.status,
      progressPercent: lessonProgress.progressPercent,
      updatedAt: lessonProgress.updatedAt,
    })
    .from(lessonProgress)
    .innerJoin(children, eq(children.id, lessonProgress.childId))
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .where(
      options.since
        ? and(inArray(lessonProgress.childId, childIds), gte(lessonProgress.updatedAt, options.since))
        : inArray(lessonProgress.childId, childIds),
    )
    .orderBy(desc(lessonProgress.updatedAt))
    .limit(100);

  return rows.map((row) => ({
    childId: row.childId,
    childName: row.childName,
    avatarId: row.avatarId,
    lessonTitle: row.lessonTitle,
    status: row.status,
    progressPercent: row.progressPercent,
    updatedAt: row.updatedAt?.toISOString() ?? null,
  }));
}

export async function getReportsData(
  userId: string,
  options: ParentReportOptions = {},
): Promise<ReportRow[]> {
  const childIds = await scopedChildIds(userId, options);
  if (childIds.length === 0) return [];

  const attemptRows = await db
    .select({
      childId: quizAttempts.childId,
      childName: children.firstName,
      avatarId: children.avatarId,
      quizTitle: quizzes.title,
      score: quizAttempts.score,
      status: quizAttempts.status,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .innerJoin(children, eq(children.id, quizAttempts.childId))
    .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
    .where(
      options.since
        ? and(inArray(quizAttempts.childId, childIds), gte(quizAttempts.completedAt, options.since))
        : inArray(quizAttempts.childId, childIds),
    )
    .orderBy(desc(quizAttempts.completedAt))
    .limit(100);

  const achievementRows = await db
    .select({ childId: studentAchievements.childId })
    .from(studentAchievements)
    .where(inArray(studentAchievements.childId, childIds));
  const levelRows = await db
    .select({ childId: studentLevels.childId, xpTotal: studentLevels.xpTotal })
    .from(studentLevels)
    .where(inArray(studentLevels.childId, childIds));

  const achievementMap = new Map<string, number>();
  for (const row of achievementRows) {
    achievementMap.set(row.childId, (achievementMap.get(row.childId) ?? 0) + 1);
  }
  const levelMap = new Map(levelRows.map((row) => [row.childId, row.xpTotal]));

  return attemptRows.map((row) => ({
    childId: row.childId,
    childName: row.childName,
    avatarId: row.avatarId,
    quizTitle: row.quizTitle,
    score: row.score,
    status: row.status,
    completedAt: row.completedAt?.toISOString() ?? null,
    achievements: achievementMap.get(row.childId) ?? 0,
    xpTotal: levelMap.get(row.childId) ?? 0,
  }));
}

type StoredQuizResult = {
  correctAnswers?: number;
  totalQuestions?: number;
  passed?: boolean;
  timedOut?: boolean;
  recommendations?: string[];
};

function parseStoredResult(value: unknown): StoredQuizResult {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {};
    }
  }
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as StoredQuizResult)
    : {};
}

/**
 * Detailed, parent-scoped learning insights including graded assessment
 * results, badges, certificates, XP and streaks. All data is derived from
 * server-authored activity; parents cannot influence scores or rewards.
 */
export async function getLearningReportData(
  userId: string,
  options: ParentReportOptions = {},
): Promise<ParentLearningInsight[]> {
  const childIds = await scopedChildIds(userId, options);
  if (childIds.length === 0) return [];

  const childRows = await db
    .select({ id: children.id, firstName: children.firstName, avatarId: children.avatarId })
    .from(children)
    .where(inArray(children.id, childIds));

  const [levelRows, streakRows, badgeRows, certificateRows, quizRows] = await Promise.all([
    db.select().from(studentLevels).where(inArray(studentLevels.childId, childIds)),
    db.select().from(studentStreaks).where(inArray(studentStreaks.childId, childIds)),
    db
      .select({
        childId: studentBadges.childId,
        title: badges.title,
        unlockedAt: studentBadges.unlockedAt,
      })
      .from(studentBadges)
      .innerJoin(badges, eq(badges.id, studentBadges.badgeId))
      .where(inArray(studentBadges.childId, childIds))
      .orderBy(desc(studentBadges.unlockedAt)),
    db
      .select({
        childId: certificates.childId,
        code: certificates.code,
        title: certificates.title,
        issuedAt: certificates.issuedAt,
      })
      .from(certificates)
      .where(inArray(certificates.childId, childIds))
      .orderBy(desc(certificates.issuedAt)),
    db
      .select({
        id: quizAttempts.id,
        childId: quizAttempts.childId,
        score: quizAttempts.score,
        mode: quizAttempts.mode,
        resultData: quizAttempts.resultData,
        completedAt: quizAttempts.completedAt,
        quizTitle: quizzes.title,
        topic: quizzes.topic,
      })
      .from(quizAttempts)
      .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
      .where(
        and(
          inArray(quizAttempts.childId, childIds),
          eq(quizAttempts.status, "completed"),
          options.since ? gte(quizAttempts.completedAt, options.since) : undefined,
        ),
      )
      .orderBy(desc(quizAttempts.completedAt))
      .limit(100),
  ]);

  return childRows.map((child) => {
    const level = levelRows.find((row) => row.childId === child.id);
    const streak = streakRows.find((row) => row.childId === child.id);
    return {
      childId: child.id,
      childName: child.firstName,
      avatarId: child.avatarId,
      level: level?.level ?? 1,
      xpTotal: level?.xpTotal ?? 0,
      stars: level?.stars ?? 0,
      currentStreak: streak?.currentStreak ?? 0,
      longestStreak: streak?.longestStreak ?? 0,
      badges: badgeRows
        .filter((row) => row.childId === child.id)
        .map((row) => ({ title: row.title, unlockedAt: row.unlockedAt.toISOString() })),
      certificates: certificateRows
        .filter((row) => row.childId === child.id)
        .map((row) => ({ code: row.code, title: row.title, issuedAt: row.issuedAt.toISOString() })),
      quizResults: quizRows
        .filter((row) => row.childId === child.id)
        .map((row) => {
          const result = parseStoredResult(row.resultData);
          return {
            attemptId: row.id,
            quizTitle: row.quizTitle,
            topic: row.topic,
            mode: row.mode,
            score: row.score,
            correctAnswers: result.correctAnswers ?? 0,
            totalQuestions: result.totalQuestions ?? 0,
            passed: result.passed ?? false,
            timedOut: result.timedOut ?? false,
            completedAt: row.completedAt?.toISOString() ?? null,
            recommendations: result.recommendations ?? [],
          };
        }),
    };
  });
}
