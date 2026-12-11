import "server-only";

import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL, type SQLWrapper } from "drizzle-orm";

import { isAttemptExpired } from "@/lib/assessment/attempt";
import { gradeLessonExercises } from "@/lib/student/lesson-exercise-grading";
import { createChildSession, revokeChildSession } from "@/lib/auth/child-session";
import type { SessionContext } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { AGE_GROUPS, ageGroupForAge, calculateAgeYears } from "@/lib/parent/age";
import { hasCurrentParentConsent } from "@/lib/parent/consent";
import {
  assertAgeEligible,
  getEligibilityPolicy,
  type EligibilityPolicy,
} from "@/lib/parent/policy";
import { isKgPlacement } from "@/lib/kg/curriculum";
import { certificateAssetPublicUrl, parseCertificateDesign } from "@/lib/certificates/design";
import { describeCertificateAwardRule, parseCertificateAwardRule } from "@/lib/certificates/eligibility";
import { db } from "@/lib/db";
import {
  achievements,
  auditLogs,
  certificateTemplates,
  certificates,
  childCredentials,
  children,
  classes,
  curricula,
  dailyChallenges,
  educationLevels,
  gameScores,
  games,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonProgress,
  lessonResources,
  lessonSections,
  lessons,
  parentConsents,
  parentProfiles,
  roles,
  quizAttempts,
  questions,
  quizzes,
  studentAchievements,
  studentLevels,
  subjectEducationLevels,
  subjects,
  curriculumSubjects,
  users,
  userRoles,
  xpTransactions,
} from "@/lib/db/schema";
import { DUMMY_PIN_HASH, verifyPin } from "@/lib/security/password";
import type {
  AchievementItem,
  DailyChallenge,
  GameItem,
  GameScoreResult,
  LessonCompletionResult,
  LessonDetailDto,
  LessonListItem,
  QuizDetailDto,
  QuizListItem,
  QuizResult,
  Recommendation,
  StudentCertificateView,
  StudentDashboardData,
  StudentGamesCatalog,
  StudentIdentity,
  StudentProfileData,
  StudentSubjectPageData,
  SubjectListItem,
} from "@/lib/student/dto";
import { PARENT_CONSENT_VERSION } from "@/services/parent";
import {
  lessonClassTargetCondition,
  studentDifficultyCap,
  subjectEducationLevelCondition,
  visibleQuizCondition,
} from "@/lib/student/visibility";
import { notifyParentOfChildActivity } from "@/services/parent-notifications";
import {
  getUnreadPublishedContentCountsBySubject,
  getUnreadPublishedContentIds,
  markStudentContentNotificationsRead,
} from "@/services/student-notifications";
import {
  awardReward,
  evaluateBadges,
  evaluateDailyChallenges,
  getLevelSnapshot,
  touchStreak,
  unlockLegacyAchievement,
  issueCertificatesForLessonCompletion,
} from "@/services/rewards";
import {
  startQuizAttempt,
  submitQuizAttemptByIdentity,
} from "@/services/assessment";
import { startGameSession, submitGameSession } from "@/services/games";
import type {
  GameScoreInput,
  LessonCompleteInput,
  QuizAttemptInput,
  StudentLoginInput,
} from "@/lib/validation/student";

/** Student-portal business logic. Every operation begins with a live identity check. */

const PIN_FAILURE_LIMIT = 5;
const PIN_LOCK_MS = 15 * 60 * 1000;

type LoadedStudent = {
  identity: StudentIdentity;
  parentUserId: string;
  consentStatus: string;
  consentGrantedAt: Date | null;
  parentName: string | null;
};

type IdentityRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string;
  dateOfBirth: string;
  ageGroupCode: string;
  avatarId: string;
  schoolClass: string;
  classId: string | null;
  educationLevelId: string | null;
  educationLevelCode: string | null;
  learningInterests: string | null;
  childStatus: string;
  parentUserId: string;
  parentStatus: string;
  parentVerifiedAt: Date | null;
  parentName: string | null;
  consentStatus: string | null;
  consentVersion: string | null;
  consentPurposes: unknown;
  consentPolicyHash: string | null;
  consentGrantedAt: Date | null;
  consentRevokedAt: Date | null;
  aiTutorEnabled: boolean;
  lessonsEnabled: boolean;
  quizzesEnabled: boolean;
  gamesEnabled: boolean;
};

function parseInterests(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function ageCondition(minAgeColumn: SQLWrapper, maxAgeColumn: SQLWrapper, age: number) {
  return and(lte(minAgeColumn, age), gte(maxAgeColumn, age));
}

/**
 * Lessons with explicit class mappings are only visible to a student whose
 * school class matches one of them. Legacy lessons with no class mappings stay
 * available by age, subject and curriculum access.
 */
export function visibleLessonCondition(identity: StudentIdentity, subjectIds?: string[]): SQL {
  const conditions: SQL[] = [
    eq(lessons.status, "published"),
    eq(lessons.isPublished, true),
    eq(subjects.isActive, true),
    eq(curricula.status, "published"),
    ageCondition(lessons.minAge, lessons.maxAge, identity.ageYears)!,
    lte(lessons.difficulty, studentDifficultyCap(identity)),
    lessonClassTargetCondition(identity),
    subjectEducationLevelCondition(identity),
  ];
  if (subjectIds) {
    conditions.push(inArray(lessons.subjectId, subjectIds));
  }
  return and(...conditions)!;
}

function parseStringArray(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function parseExerciseOptions(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
      }
    } catch {
      // Fall through to comma/newline splitting for plain-text storage.
    }
    return value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function normalizeExerciseType(value: unknown): "single" | "multi" | "order" {
  return value === "multi" || value === "order" ? value : "single";
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Loads and validates every gate that governs student access. This is called
 * by the page guard, API guard and each service operation, so permissions and
 * status changes take effect immediately rather than at session creation.
 */
export async function loadStudent(childId: string): Promise<LoadedStudent> {
  const [row] = await db
    .select({
      id: children.id,
      firstName: children.firstName,
      lastName: children.lastName,
      username: childCredentials.username,
      dateOfBirth: children.dateOfBirth,
      ageGroupCode: children.ageGroupCode,
      avatarId: children.avatarId,
      schoolClass: children.schoolClass,
      classId: children.classId,
      educationLevelId: educationLevels.id,
      educationLevelCode: educationLevels.code,
      learningInterests: children.learningInterests,
      childStatus: children.status,
      parentUserId: parentProfiles.userId,
      parentStatus: users.status,
      parentVerifiedAt: users.emailVerifiedAt,
      parentName: users.fullName,
      consentStatus: parentConsents.status,
      consentVersion: parentConsents.consentVersion,
      consentPurposes: parentConsents.purposes,
      consentPolicyHash: parentConsents.policyHash,
      consentGrantedAt: parentConsents.grantedAt,
      consentRevokedAt: parentConsents.revokedAt,
      aiTutorEnabled: childCredentials.aiTutorEnabled,
      lessonsEnabled: childCredentials.lessonsEnabled,
      quizzesEnabled: childCredentials.quizzesEnabled,
      gamesEnabled: childCredentials.gamesEnabled,
    })
    .from(children)
    .innerJoin(childCredentials, eq(childCredentials.childId, children.id))
    .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .innerJoin(userRoles, eq(userRoles.userId, parentProfiles.userId))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(classes, eq(classes.id, children.classId))
    .leftJoin(educationLevels, eq(educationLevels.id, classes.educationLevelId))
    .leftJoin(
      parentConsents,
      and(
        eq(parentConsents.childId, children.id),
        eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
      ),
    )
    .where(and(eq(children.id, childId), eq(roles.code, "parent")))
    .orderBy(desc(parentConsents.grantedAt))
    .limit(1);

  if (!row) {
    throw new AuthError("unauthorized", "Student profile not found.");
  }
  return validateStudentRow(row, await getEligibilityPolicy());
}

/**
 * Learners with a class inherit that class's education level. Learners without
 * one fall back to the level that matches their age, so level-scoped subject
 * availability also applies to them instead of silently showing everything.
 */
async function resolveEducationLevelId(
  levelId: string | null,
  age: number,
): Promise<string | null> {
  if (levelId) return levelId;
  const code = age <= 5 ? "kindergarten" : age <= 11 ? "primary" : "jhs";
  const [level] = await db
    .select({ id: educationLevels.id })
    .from(educationLevels)
    .where(eq(educationLevels.code, code))
    .limit(1);
  return level?.id ?? null;
}

async function validateStudentRow(
  row: IdentityRow,
  policy: EligibilityPolicy,
): Promise<LoadedStudent> {
  if (row.childStatus !== "active") {
    throw new AuthError("unauthorized", "This learning profile is paused. Ask your parent to resume it.");
  }
  if (row.parentStatus !== "active" || !row.parentVerifiedAt) {
    throw new AuthError("unauthorized", "The parent account for this profile is not active.");
  }
  if (
    !hasCurrentParentConsent({
      status: row.consentStatus,
      version: row.consentVersion,
      purposes: row.consentPurposes,
      policyHash: row.consentPolicyHash,
      grantedAt: row.consentGrantedAt,
      revokedAt: row.consentRevokedAt,
    })
  ) {
    throw new AuthError(
      "unauthorized",
      "Parent consent is not active for this learning profile. Ask your parent to review consent.",
    );
  }

  let age: number;
  try {
    age = calculateAgeYears(row.dateOfBirth);
  } catch {
    throw new AuthError("invalid_input", "This learning profile has an invalid date of birth.");
  }

  try {
    assertAgeEligible(age, policy, {
      kgClass: isKgPlacement(row.classId, row.schoolClass),
    });
  } catch (error) {
    throw new AuthError(
      "age_ineligible",
      error instanceof Error ? error.message : "This age is not currently supported.",
    );
  }

  const ageGroup = AGE_GROUPS[row.ageGroupCode] ?? ageGroupForAge(age);
  const educationLevelId = await resolveEducationLevelId(row.educationLevelId, age);
  const identity: StudentIdentity = {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    username: row.username,
    ageYears: age,
    ageGroup,
    avatarId: row.avatarId,
    schoolClass: row.schoolClass,
    classId: row.classId,
    educationLevelId,
    learningInterests: parseInterests(row.learningInterests),
    consentVersion: PARENT_CONSENT_VERSION,
    permissions: {
      lessonsEnabled: row.lessonsEnabled,
      quizzesEnabled: row.quizzesEnabled,
      gamesEnabled: row.gamesEnabled,
      aiTutorEnabled: row.aiTutorEnabled,
    },
    eligibility: { minAge: policy.minAge, maxAge: policy.maxAge },
  };

  return {
    identity,
    parentUserId: row.parentUserId,
    consentStatus: "granted",
    consentGrantedAt: row.consentGrantedAt,
    parentName: row.parentName,
  };
}

export async function getStudentIdentity(childId: string): Promise<StudentIdentity> {
  return (await loadStudent(childId)).identity;
}

import { assertPermission, assertVisible } from "@/lib/student/access";
export { assertPermission, assertVisible };

export type StudentLoginResult = {
  identity: StudentIdentity;
  token: string;
  expiresAt: Date;
};

/** Student login uses the parent-created username and Argon2id PIN hash. */
export async function loginStudent(
  input: StudentLoginInput,
  context: SessionContext = {},
  expectedParentUserId?: string,
): Promise<StudentLoginResult> {
  const [row] = await db
    .select({
      credentialId: childCredentials.id,
      childId: children.id,
      pinHash: childCredentials.pinHash,
      failedPinAttempts: childCredentials.failedPinAttempts,
      lockedUntil: childCredentials.lockedUntil,
    })
    .from(childCredentials)
    .innerJoin(children, eq(children.id, childCredentials.childId))
    .where(eq(childCredentials.username, input.username.toLowerCase()))
    .limit(1);

  // Always perform one PIN verification to avoid a username-enumeration timing
  // signal. The result is ignored when no credential row exists.
  let pinValid = false;
  try {
    pinValid = await verifyPin(row?.pinHash ?? DUMMY_PIN_HASH, input.pin);
  } catch {
    pinValid = false;
  }

  if (!row) {
    throw new AuthError("invalid_credentials", "Invalid username or PIN.");
  }

  if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
    throw new AuthError("too_many_attempts", "Too many PIN attempts. Ask your parent to reset your PIN.");
  }

  if (!pinValid) {
    const failures = row.failedPinAttempts + 1;
    const lock = failures >= PIN_FAILURE_LIMIT ? new Date(Date.now() + PIN_LOCK_MS) : null;
    await db
      .update(childCredentials)
      .set({
        failedPinAttempts: lock ? 0 : failures,
        lockedUntil: lock,
        updatedAt: new Date(),
      })
      .where(eq(childCredentials.id, row.credentialId));
    throw new AuthError(
      lock ? "too_many_attempts" : "invalid_credentials",
      lock
        ? "Too many PIN attempts. Ask your parent to reset your PIN."
        : "Invalid username or PIN.",
    );
  }

  // loadStudent re-checks child/parent status, consent, permissions and the
  // current admin eligibility policy before a session is issued.
  const loaded = await loadStudent(row.childId);

  // Parent-mediated callers can bind login to one family; public student
  // sign-in omits this optional parent restriction.
  if (expectedParentUserId && loaded.parentUserId !== expectedParentUserId) {
    throw new AuthError("unauthorized", "This learner belongs to a different parent account.");
  }

  await db
    .update(childCredentials)
    .set({ failedPinAttempts: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(childCredentials.id, row.credentialId));

  await ensureLevelRow(row.childId);
  const session = await createChildSession(row.childId, context);
  await db.insert(auditLogs).values({
    actorType: "child",
    actorId: row.childId,
    action: "student.login",
    entityType: "child",
    entityId: row.childId,
    details: { source: "student-portal" },
    ipAddress: context.ipAddress?.slice(0, 45),
  });

  return { identity: loaded.identity, token: session.token, expiresAt: session.expiresAt };
}

export async function logoutStudent(token: string): Promise<void> {
  await revokeChildSession(token);
}

async function ensureLevelRow(childId: string): Promise<void> {
  const [row] = await db
    .select({ id: studentLevels.id })
    .from(studentLevels)
    .where(eq(studentLevels.childId, childId))
    .limit(1);
  if (!row) {
    await db.insert(studentLevels).values({ childId, level: 1, xpTotal: 0, xpToNext: 100, stars: 0 })
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });
  }
}


async function unlockAchievement(childId: string, code: string): Promise<boolean> {
  return unlockLegacyAchievement(childId, code);
}

async function dailyChallengeProgress(identity: StudentIdentity): Promise<{
  challenges: DailyChallenge[];
  counts: { lesson: number; quiz: number; game: number };
}> {
  const challenges = await db
    .select()
    .from(dailyChallenges)
    .where(
      and(
        eq(dailyChallenges.ageGroupCode, identity.ageGroup.code),
        eq(dailyChallenges.isActive, true),
      ),
    )
    .orderBy(asc(dailyChallenges.code));

  const today = startOfToday();
  const [lessonCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.childId, identity.id),
        eq(lessonProgress.status, "completed"),
        gte(lessonProgress.completedAt, today),
      ),
    );
  const [quizCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.childId, identity.id),
        eq(quizAttempts.status, "completed"),
        gte(quizAttempts.score, 60),
        gte(quizAttempts.completedAt, today),
      ),
    );
  const [gameCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(gameScores)
    .where(and(eq(gameScores.childId, identity.id), gte(gameScores.playedAt, today)));

  const counts = {
    lesson: Number(lessonCount?.count ?? 0),
    quiz: Number(quizCount?.count ?? 0),
    game: Number(gameCount?.count ?? 0),
  };

  return {
    challenges: challenges.map((challenge) => {
      const progress = counts[challenge.type as keyof typeof counts] ?? 0;
      return {
        id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        type: challenge.type,
        targetValue: challenge.targetValue,
        progress: Math.min(progress, challenge.targetValue),
        completed: progress >= challenge.targetValue,
        rewardXp: challenge.rewardXp,
        rewardStars: challenge.rewardStars,
      };
    }),
    counts,
  };
}

async function awardCompletedDailyChallenges(
  identity: StudentIdentity,
  type: "lesson" | "quiz" | "game",
): Promise<void> {
  await evaluateDailyChallenges(identity, type);
}

async function levelSnapshot(childId: string) {
  return getLevelSnapshot(childId);
}

async function subjectList(identity: StudentIdentity): Promise<SubjectListItem[]> {
  const subjectRows = await db
    .select()
    .from(subjects)
    .where(
      and(
        eq(subjects.isActive, true),
        ageCondition(subjects.minAge, subjects.maxAge, identity.ageYears),
        subjectEducationLevelCondition(identity),
      ),
    )
    .orderBy(asc(subjects.displayOrder));
  if (subjectRows.length === 0) return [];

  const ids = subjectRows.map((row) => row.id);
  const [lessonRows, profileRows, quizRows, progressRows] = await Promise.all([
    db
      .select({ id: lessons.id, subjectId: lessons.subjectId })
      .from(lessons)
      .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
      .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
      .where(visibleLessonCondition(identity, ids)),
    identity.educationLevelId
      ? db
          .select({
            subjectId: subjectEducationLevels.subjectId,
            displayName: subjectEducationLevels.displayName,
            description: subjectEducationLevels.description,
            displayOrder: subjectEducationLevels.displayOrder,
            iconName: subjectEducationLevels.iconName,
            color: subjectEducationLevels.color,
          })
          .from(subjectEducationLevels)
          .where(and(
            eq(subjectEducationLevels.educationLevelId, identity.educationLevelId),
            inArray(subjectEducationLevels.subjectId, ids),
          ))
      : Promise.resolve([]),
    identity.permissions.quizzesEnabled
      ? db
          .select({ subjectId: subjects.id })
          .from(quizzes)
          .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
          .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
          .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
          .where(and(visibleQuizCondition(identity), inArray(subjects.id, ids)))
      : Promise.resolve([]),
    db
      .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status })
      .from(lessonProgress)
      .where(eq(lessonProgress.childId, identity.id)),
  ]);
  const completed = new Set(progressRows.filter((row) => row.status === "completed").map((row) => row.lessonId));
  const profileBySubject = new Map(profileRows.map((row) => [row.subjectId, row]));
  const quizCounts = new Map<string, number>();
  for (const row of quizRows) {
    quizCounts.set(row.subjectId, (quizCounts.get(row.subjectId) ?? 0) + 1);
  }
  const visibleContentKinds = [
    ...(identity.permissions.lessonsEnabled ? ["lesson" as const] : []),
    ...(identity.permissions.quizzesEnabled ? ["quiz" as const] : []),
  ];
  const unreadCounts = await getUnreadPublishedContentCountsBySubject(identity.id, ids, visibleContentKinds);
  const anyContentEnabled = identity.permissions.lessonsEnabled || identity.permissions.quizzesEnabled;
  const orderedSubjects = [...subjectRows].sort((a, b) => {
    const orderA = profileBySubject.get(a.id)?.displayOrder ?? a.displayOrder;
    const orderB = profileBySubject.get(b.id)?.displayOrder ?? b.displayOrder;
    return orderA - orderB;
  });

  const items = orderedSubjects
    .flatMap((subject) => {
      const subjectLessons = lessonRows.filter((row) => row.subjectId === subject.id);
      const quizCount = quizCounts.get(subject.id) ?? 0;
      const hasVisibleContent =
        (identity.permissions.lessonsEnabled && subjectLessons.length > 0)
        || (identity.permissions.quizzesEnabled && quizCount > 0);
      // Never show a subject card that opens onto an empty page for this learner.
      if (anyContentEnabled && !hasVisibleContent) return [];

      const profile = profileBySubject.get(subject.id);
      const completedLessons = subjectLessons.filter((row) => completed.has(row.id)).length;
      return [{
        id: subject.id,
        code: subject.code,
        name: profile?.displayName ?? subject.name,
        description: profile?.description ?? subject.description,
        iconName: profile?.iconName ?? subject.iconName,
        color: profile?.color ?? subject.color,
        lessonCount: subjectLessons.length,
        completedLessons,
        progressPercent: subjectLessons.length ? Math.round((completedLessons / subjectLessons.length) * 100) : 0,
        newContentCount: unreadCounts.get(subject.id) ?? 0,
        _score: (profile ? 100 : 0) + (hasVisibleContent ? 10 : 0) + Math.max(0, 20 - ((subject.maxAge - subject.minAge))),
      }];
    });

  // Deduplicate same-name subjects for a student (e.g. core + curriculum-specific overlaps).
  const byName = new Map<string, (typeof items)[number]>();
  for (const item of items) {
    const key = item.name.trim().toLowerCase();
    const existing = byName.get(key);
    if (!existing || item._score > existing._score || (item._score === existing._score && (item.lessonCount + item.completedLessons) > (existing.lessonCount + existing.completedLessons))) {
      byName.set(key, item);
    }
  }
  return [...byName.values()].map(({ _score: _ignored, ...item }) => item);
}

async function lessonList(identity: StudentIdentity, subjectId?: string): Promise<LessonListItem[]> {
  const conditions = [visibleLessonCondition(identity)];
  if (subjectId) conditions.push(eq(lessons.subjectId, subjectId));

  const rows = await db
    .select({
      id: lessons.id,
      subjectId: lessons.subjectId,
      subjectName: subjects.name,
      title: lessons.title,
      description: lessons.description,
      difficulty: lessons.difficulty,
      estimatedMinutes: lessons.estimatedMinutes,
      xpReward: lessons.xpReward,
      sortOrder: lessons.sortOrder,
      status: sql<string>`coalesce(${lessonProgress.status}, 'not_started')`,
      progressPercent: sql<number>`coalesce(${lessonProgress.progressPercent}, 0)`,
    })
    .from(lessons)
    .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
    .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
    .leftJoin(
      lessonProgress,
      and(eq(lessonProgress.lessonId, lessons.id), eq(lessonProgress.childId, identity.id)),
    )
    .where(and(...conditions))
    .orderBy(asc(lessons.sortOrder));

  const newIds = await getUnreadPublishedContentIds(identity.id, "lesson", rows.map((row) => row.id));
  return rows.map((row) => ({
    id: row.id,
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    estimatedMinutes: row.estimatedMinutes,
    xpReward: row.xpReward,
    status: row.status,
    progressPercent: row.progressPercent,
    isNew: newIds.has(row.id),
  }));
}

async function quizList(identity: StudentIdentity, subjectId?: string): Promise<QuizListItem[]> {
  const conditions = [visibleQuizCondition(identity)];
  if (subjectId) conditions.push(eq(subjects.id, subjectId));

  const rows = await db
    .select({
      id: quizzes.id,
      subjectId: subjects.id,
      subjectName: subjects.name,
      title: quizzes.title,
      description: quizzes.description,
      difficulty: quizzes.difficulty,
      passingScore: quizzes.passingScore,
      questionCount: sql<number>`(select count(*) from ${questions} where ${questions.quizId} = ${quizzes.id})`,
      bestScore: sql<number | null>`(select max(${quizAttempts.score}) from ${quizAttempts} where ${quizAttempts.quizId} = ${quizzes.id} and ${quizAttempts.childId} = ${identity.id} and ${quizAttempts.status} = 'completed')`,
      attempts: sql<number>`(select count(*) from ${quizAttempts} where ${quizAttempts.quizId} = ${quizzes.id} and ${quizAttempts.childId} = ${identity.id} and ${quizAttempts.status} = 'completed')`,
    })
    .from(quizzes)
    .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
    .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
    .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
    .where(and(...conditions))
    .orderBy(asc(quizzes.sortOrder));

  const newIds = await getUnreadPublishedContentIds(identity.id, "quiz", rows.map((row) => row.id));
  return rows.map((row) => ({
    id: row.id,
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    questionCount: Number(row.questionCount),
    passingScore: row.passingScore,
    bestScore: row.bestScore === null ? null : Number(row.bestScore),
    attempts: Number(row.attempts),
    isNew: newIds.has(row.id),
  }));
}

async function achievementList(identity: StudentIdentity): Promise<AchievementItem[]> {
  const rows = await db
    .select({
      id: achievements.id,
      title: achievements.title,
      description: achievements.description,
      iconName: achievements.iconName,
      criteria: achievements.criteria,
      rewardXp: achievements.rewardXp,
      rewardStars: achievements.rewardStars,
      unlockedAt: studentAchievements.unlockedAt,
    })
    .from(achievements)
    .leftJoin(
      studentAchievements,
      and(
        eq(studentAchievements.achievementId, achievements.id),
        eq(studentAchievements.childId, identity.id),
      ),
    )
    .where(
      and(
        eq(achievements.isActive, true),
        ageCondition(achievements.minAge, achievements.maxAge, identity.ageYears),
      ),
    )
    .orderBy(asc(achievements.displayOrder));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    iconName: row.iconName,
    criteria: row.criteria,
    rewardXp: row.rewardXp,
    rewardStars: row.rewardStars,
    unlockedAt: toIso(row.unlockedAt),
  }));
}

export async function getStudentDashboard(childId: string): Promise<StudentDashboardData> {
  const identity = await getStudentIdentity(childId);
  const level = await levelSnapshot(childId);
  const allSubjects = await subjectList(identity);
  const lessons = identity.permissions.lessonsEnabled ? await lessonList(identity) : [];
  const continueLearning = lessons
    .filter((lesson) => lesson.status !== "completed")
    .sort((a, b) => {
      const aStarted = a.status === "in_progress" ? 0 : 1;
      const bStarted = b.status === "in_progress" ? 0 : 1;
      return aStarted - bStarted || b.progressPercent - a.progressPercent;
    })
    .slice(0, 4);

  const completedLessons = lessons.filter((lesson) => lesson.status === "completed").length;
  const quizRows = await db
    .select({ score: quizAttempts.score })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.childId, identity.id), eq(quizAttempts.status, "completed")));
  const averageQuizScore = quizRows.length
    ? Math.round(quizRows.reduce((sum, row) => sum + row.score, 0) / quizRows.length)
    : null;

  const achievementItems = await achievementList(identity);
  const [certificateCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(certificates)
    .where(eq(certificates.childId, identity.id));
  const { challenges } = await dailyChallengeProgress(identity);

  const recommendations: Recommendation[] = [];
  for (const lesson of lessons.filter((item) => item.status !== "completed").slice(0, 3)) {
    recommendations.push({
      type: "lesson",
      id: lesson.id,
      title: lesson.title,
      subjectName: lesson.subjectName,
      reason: `Chosen for ${identity.ageGroup.name}`,
    });
  }
  if (identity.permissions.quizzesEnabled) {
    for (const quiz of (await quizList(identity)).slice(0, 2)) {
      recommendations.push({
        type: "quiz",
        id: quiz.id,
        title: quiz.title,
        subjectName: quiz.subjectName,
        reason: "Check what you have learned",
      });
    }
  }
  if (identity.permissions.gamesEnabled) {
    for (const game of await db
      .select({ id: games.id, title: games.title })
      .from(games)
      .where(
        and(
          eq(games.isActive, true),
          ageCondition(games.minAge, games.maxAge, identity.ageYears),
        ),
      )
      .orderBy(asc(games.displayOrder))
      .limit(2)) {
      recommendations.push({ type: "game", id: game.id, title: game.title, subjectName: null, reason: "Play and earn XP" });
    }
  }

  // Last seven calendar days, zero-filled, so the chart always shows a week
  // rather than one full-width bar when only a single day has XP.
  const activityStart = new Date();
  activityStart.setUTCHours(0, 0, 0, 0);
  activityStart.setUTCDate(activityStart.getUTCDate() - 6);
  const activityRows = await db
    .select({ amount: xpTransactions.amount, createdAt: xpTransactions.createdAt })
    .from(xpTransactions)
    .where(and(eq(xpTransactions.childId, identity.id), gte(xpTransactions.createdAt, activityStart)));
  const activityMap = new Map<string, number>();
  for (const row of activityRows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    activityMap.set(key, (activityMap.get(key) ?? 0) + row.amount);
  }
  const activity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(activityStart.getTime() + index * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    return { date, xp: activityMap.get(date) ?? 0 };
  });

  return {
    identity,
    stats: {
      xpTotal: level.xpTotal,
      xpToNext: level.xpToNext,
      level: level.level,
      stars: level.stars,
      lessonsCompleted: completedLessons,
      averageQuizScore,
      achievements: achievementItems.filter((item) => item.unlockedAt !== null).length,
      certificates: Number(certificateCount?.count ?? 0),
      currentStreak: level.currentStreak,
      longestStreak: level.longestStreak,
    },
    continueLearning,
    dailyChallenges: challenges,
    recommendations,
    achievements: achievementItems.filter((item) => item.unlockedAt !== null),
    subjects: allSubjects,
    activity,
  };
}

export async function getStudentSubjects(childId: string): Promise<SubjectListItem[]> {
  const identity = await getStudentIdentity(childId);
  return subjectList(identity);
}

export async function getStudentSubject(
  childId: string,
  subjectId: string,
): Promise<StudentSubjectPageData> {
  const identity = await getStudentIdentity(childId);
  const subject = (await subjectList(identity)).find((item) => item.id === subjectId);
  if (!subject) {
    throw new AuthError("not_found", "Subject not found.");
  }
  return {
    subject,
    lessons: identity.permissions.lessonsEnabled ? await lessonList(identity, subjectId) : [],
    quizzes: identity.permissions.quizzesEnabled ? await quizList(identity, subjectId) : [],
  };
}

export async function getStudentLesson(
  childId: string,
  lessonId: string,
): Promise<LessonDetailDto> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "lessonsEnabled");
  const found = (await lessonList(identity)).find((lesson) => lesson.id === lessonId);
  if (!found) {
    throw new AuthError("not_found", "Lesson not found.");
  }
  await markStudentContentNotificationsRead(identity.id, "lesson", lessonId);

  const sectionRows = await db
    .select()
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId))
    .orderBy(asc(lessonSections.position));

  const sectionIds = sectionRows.map((row) => row.id);
  const [resourceRows, exerciseRows, objectiveRows, mappingRows] = await Promise.all([
    sectionIds.length
      ? db
          .select()
          .from(lessonResources)
          .where(inArray(lessonResources.lessonSectionId, sectionIds))
          .orderBy(asc(lessonResources.id))
      : Promise.resolve([]),
    db
      .select()
      .from(lessonExercises)
      .where(eq(lessonExercises.lessonId, lessonId))
      .orderBy(asc(lessonExercises.position)),
    db
      .select({
        id: lessonObjectives.id,
        description: lessonObjectives.description,
        curriculumIndicatorId: lessonObjectives.curriculumIndicatorId,
        learningObjectiveId: lessonObjectives.learningObjectiveId,
      })
      .from(lessonObjectives)
      .where(eq(lessonObjectives.lessonId, lessonId))
      .orderBy(asc(lessonObjectives.position)),
    db
      .select({
        id: lessonCurriculumMappings.id,
        curriculumId: lessonCurriculumMappings.curriculumId,
        curriculumSubjectId: lessonCurriculumMappings.curriculumSubjectId,
        strandId: lessonCurriculumMappings.strandId,
        subStrandId: lessonCurriculumMappings.subStrandId,
        contentStandardId: lessonCurriculumMappings.contentStandardId,
        curriculumIndicatorId: lessonCurriculumMappings.curriculumIndicatorId,
        learningObjectiveId: lessonCurriculumMappings.learningObjectiveId,
        sourceReference: lessonCurriculumMappings.sourceReference,
      })
      .from(lessonCurriculumMappings)
      .where(eq(lessonCurriculumMappings.lessonId, lessonId))
      .orderBy(asc(lessonCurriculumMappings.id)),
  ]);

  return {
    ...found,
    objectives: objectiveRows,
    curriculum: mappingRows,
    sections: sectionRows.map((section) => ({
      id: section.id,
      position: section.position,
      title: section.title,
      content: section.content,
      examples: parseStringArray(section.examples),
      resources: resourceRows
        .filter((resource) => resource.lessonSectionId === section.id)
        .map((resource) => ({
          id: resource.id,
          type: resource.type,
          title: resource.title,
          url: resource.url,
        })),
      exercises: exerciseRows
        .filter((exercise) => exercise.sectionId === section.id)
        .map((exercise) => ({
          id: exercise.id,
          position: exercise.position,
          prompt: exercise.prompt,
          options: parseExerciseOptions(exercise.options),
          exerciseType: normalizeExerciseType(exercise.exerciseType),
        })),
    })),
    unassignedExercises: exerciseRows
      .filter((exercise) => !exercise.sectionId)
      .map((exercise) => ({
        id: exercise.id,
        position: exercise.position,
        prompt: exercise.prompt,
        options: parseExerciseOptions(exercise.options),
        exerciseType: normalizeExerciseType(exercise.exerciseType),
      })),
  };
}

export async function completeLesson(
  childId: string,
  lessonId: string,
  input: LessonCompleteInput,
): Promise<LessonCompletionResult> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "lessonsEnabled");
  const lesson = (await lessonList(identity)).find((item) => item.id === lessonId);
  if (!lesson) {
    throw new AuthError("not_found", "Lesson not found.");
  }

  const [existing] = await db
    .select()
    .from(lessonProgress)
    .where(and(eq(lessonProgress.childId, childId), eq(lessonProgress.lessonId, lessonId)))
    .limit(1);
  const exerciseRows = await db
    .select({ id: lessonExercises.id, expectedAnswer: lessonExercises.expectedAnswer })
    .from(lessonExercises)
    .where(eq(lessonExercises.lessonId, lessonId));
  const grading = input.progressPercent === 100
    ? gradeLessonExercises(exerciseRows, input.exerciseAnswers)
    : null;
  if (existing?.status === "completed") {
    return {
      lessonId,
      status: "completed",
      progressPercent: 100,
      xpAwarded: 0,
      achievementUnlocked: false,
      completed: true,
      xpEligible: grading?.xpEligible ?? false,
      exerciseFeedback: grading?.feedback ?? [],
    };
  }

  const completed = input.progressPercent === 100 && Boolean(grading?.canComplete);
  const completedNow = completed && existing?.status !== "completed";
  const status = completed ? "completed" : "in_progress";
  const progressPercent = completed
    ? 100
    : Math.max(existing?.progressPercent ?? 0, input.progressPercent === 100 ? 90 : input.progressPercent);

  if (existing) {
    await db
      .update(lessonProgress)
      .set({
        status,
        progressPercent,
        startedAt: existing.startedAt ?? new Date(),
        completedAt: completed ? (existing.completedAt ?? new Date()) : null,
        updatedAt: new Date(),
      })
      .where(eq(lessonProgress.id, existing.id));
  } else {
    await db.insert(lessonProgress).values({
      childId,
      lessonId,
      status,
      progressPercent,
      startedAt: new Date(),
      completedAt: completed ? new Date() : null,
    });
  }

  let xpAwarded = 0;
  if (completedNow) {
    if (grading?.xpEligible) {
      const lessonReward = await awardReward({
        childId,
        actionKey: "lesson_complete",
        xp: lesson.xpReward,
        stars: 0,
        reason: "lesson_complete",
        referenceType: "lesson",
        referenceId: lessonId,
        referenceKey: `lesson:${childId}:${lessonId}`,
        enforceDailyCap: false,
      });
      xpAwarded = lessonReward.xpAwarded;
    }
    await unlockAchievement(childId, "first-steps");
    const [completedLessons] = await db
      .select({ count: sql<number>`count(*)` })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.childId, childId), eq(lessonProgress.status, "completed")));
    if (Number(completedLessons?.count ?? 0) >= 3) {
      await unlockAchievement(childId, "lesson-explorer");
    }
    await awardCompletedDailyChallenges(identity, "lesson");
    await touchStreak(childId);
    await evaluateBadges(childId, identity.ageYears);
    try {
      await issueCertificatesForLessonCompletion({
        childId,
        subjectId: lesson.subjectId,
        subjectName: lesson.subjectName,
      });
    } catch (error) {
      console.error("[certificates] lesson milestone issuance failed", error);
    }
    void notifyParentOfChildActivity({
      childId,
      type: "lesson",
      title: (childName) => `${childName} completed a lesson`,
      body: xpAwarded > 0
        ? `“${lesson.title}” · +${xpAwarded} XP`
        : `“${lesson.title}” · lesson completed`,
      tag: "lesson-milestone",
    });
  }

  return {
    lessonId,
    status,
    progressPercent,
    xpAwarded,
    achievementUnlocked: completedNow,
    completed,
    xpEligible: grading?.xpEligible ?? false,
    exerciseFeedback: grading?.feedback ?? [],
  };
}

export async function checkLessonExercise(
  childId: string,
  lessonId: string,
  exerciseId: string,
  response: string,
): Promise<{ state: "missing" | "correct" | "incorrect" | "ungraded"; correctAnswer: string | null }> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "lessonsEnabled");
  const found = (await lessonList(identity)).find((lesson) => lesson.id === lessonId);
  if (!found) {
    throw new AuthError("not_found", "Lesson not found.");
  }
  const [row] = await db
    .select({
      id: lessonExercises.id,
      expectedAnswer: lessonExercises.expectedAnswer,
      exerciseType: lessonExercises.exerciseType,
    })
    .from(lessonExercises)
    .where(and(eq(lessonExercises.id, exerciseId), eq(lessonExercises.lessonId, lessonId)))
    .limit(1);
  if (!row) {
    throw new AuthError("not_found", "Exercise not found.");
  }
  const grading = gradeLessonExercises(
    [{ id: row.id, expectedAnswer: row.expectedAnswer, exerciseType: normalizeExerciseType(row.exerciseType) }],
    [{ exerciseId: row.id, response }],
  );
  const state = grading.feedback[0]?.state ?? "missing";
  const accepted = row.expectedAnswer
    ? row.expectedAnswer.split("|").map((item) => item.trim()).filter(Boolean)
    : [];
  return {
    state,
    correctAnswer: state === "correct" ? null : accepted.length ? accepted.join(", ") : null,
  };
}

export async function getStudentQuizzes(childId: string): Promise<QuizListItem[]> {
  const identity = await getStudentIdentity(childId);
  return identity.permissions.quizzesEnabled ? await quizList(identity) : [];
}

export async function getStudentQuiz(childId: string, quizId: string): Promise<QuizDetailDto> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "quizzesEnabled");
  const found = (await quizList(identity)).find((quiz) => quiz.id === quizId);
  if (!found) {
    throw new AuthError("not_found", "Quiz not found.");
  }
  await markStudentContentNotificationsRead(identity.id, "quiz", quizId);

  const [quiz] = await db
    .select({
      timeLimitSeconds: quizzes.timeLimitSeconds,
      xpReward: quizzes.xpReward,
      assessmentMode: quizzes.assessmentMode,
      topic: quizzes.topic,
    })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);

  const [active] = await db
    .select({ startedAt: quizAttempts.startedAt, timeLimitSeconds: quizAttempts.timeLimitSeconds })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.childId, identity.id),
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.status, "in_progress"),
      ),
    )
    .orderBy(desc(quizAttempts.startedAt))
    .limit(1);

  return {
    ...found,
    timeLimitSeconds: quiz?.timeLimitSeconds ?? null,
    xpReward: quiz?.xpReward ?? 0,
    assessmentMode: quiz?.assessmentMode ?? "quiz",
    topic: quiz?.topic ?? null,
    hasActiveAttempt: Boolean(
      active && !isAttemptExpired(active.startedAt, active.timeLimitSeconds),
    ),
  };
}

/** Backwards-compatible wrapper around the Phase 11 server-owned attempt flow. */
export async function submitQuizAttempt(
  childId: string,
  quizId: string,
  input: QuizAttemptInput,
): Promise<QuizResult> {
  const identity = await getStudentIdentity(childId);
  const attempt = await startQuizAttempt(identity, quizId, { mode: "quiz" });
  return submitQuizAttemptByIdentity(identity, attempt.attemptId, {
    attemptId: attempt.attemptId,
    answers: input.answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId,
      responseText: answer.responseText,
      responseData: answer.responseData,
    })),
  });
}

export type StudentGamesQuery = {
  q?: string;
  type?: string;
  curatedOnly?: boolean;
  page?: number;
  pageSize?: number;
};

function normalizeGamesQuery(input: StudentGamesQuery = {}) {
  const pageSize = Math.min(60, Math.max(6, Math.trunc(input.pageSize ?? 24)));
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const q = (input.q ?? "").trim().slice(0, 80);
  const type = (input.type ?? "").trim().slice(0, 60);
  return { q, type, curatedOnly: input.curatedOnly === true, page, pageSize };
}

export async function getStudentGamesCatalog(
  childId: string,
  input: StudentGamesQuery = {},
): Promise<StudentGamesCatalog> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "gamesEnabled");

  const query = normalizeGamesQuery(input);
  const baseWhere = and(
    eq(games.isActive, true),
    ageCondition(games.minAge, games.maxAge, identity.ageYears),
  )!;

  const typeRows = await db
    .select({ gameType: games.gameType })
    .from(games)
    .where(baseWhere)
    .groupBy(games.gameType)
    .orderBy(asc(games.gameType));
  const types = typeRows.map((row) => row.gameType).filter(Boolean);

  const filters: SQL[] = [baseWhere];
  if (query.q) {
    const like = `%${query.q.toLowerCase()}%`;
    filters.push(sql`(lower(${games.title}) like ${like} or lower(${games.description}) like ${like} or lower(${games.code}) like ${like})`);
  }
  if (query.type) {
    filters.push(eq(games.gameType, query.type));
  }
  if (query.curatedOnly) {
    // Bulk-generated catalog rows use deterministic "gen-*" codes; curated games do not.
    filters.push(sql`${games.code} not like ${"gen-%"}`);
  }
  const where = and(...filters)!;

  const [countRow] = await db.select({ value: sql<number>`count(*)` }).from(games).where(where);
  const total = Number(countRow?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const gameRows = await db
    .select()
    .from(games)
    .where(where)
    .orderBy(asc(games.displayOrder), asc(games.title))
    .limit(query.pageSize)
    .offset((page - 1) * query.pageSize);

  const gameIds = gameRows.map((game) => game.id);
  const scoreRows = gameIds.length
    ? await db
        .select({ gameId: gameScores.gameId, score: gameScores.score })
        .from(gameScores)
        .where(and(eq(gameScores.childId, identity.id), inArray(gameScores.gameId, gameIds)))
    : [];
  const best = new Map<string, number>();
  const plays = new Map<string, number>();
  for (const row of scoreRows) {
    best.set(row.gameId, Math.max(best.get(row.gameId) ?? 0, row.score));
    plays.set(row.gameId, (plays.get(row.gameId) ?? 0) + 1);
  }

  return {
    items: gameRows.map((game) => ({
      id: game.id,
      code: game.code,
      title: game.title,
      description: game.description,
      gameType: game.gameType,
      rewardXp: game.rewardXp,
      bestScore: best.has(game.id) ? best.get(game.id)! : null,
      plays: plays.get(game.id) ?? 0,
    })),
    total,
    page,
    pageSize: query.pageSize,
    totalPages,
    types,
    query: query.q,
    type: query.type,
    curatedOnly: query.curatedOnly,
  };
}

/** Backwards-compatible wrapper returning the first page of games. */
export async function getStudentGames(childId: string): Promise<GameItem[]> {
  const catalog = await getStudentGamesCatalog(childId, { page: 1, pageSize: 60, curatedOnly: false });
  return catalog.items;
}

/** Client scores are never trusted: the server grades the authored session. */
export async function recordGameScore(
  childId: string,
  gameId: string,
  input: GameScoreInput,
): Promise<GameScoreResult> {
  const identity = await getStudentIdentity(childId);
  const session = await startGameSession(identity, gameId, { clientSessionId: input.sessionId });
  const result = await submitGameSession(identity, {
    sessionId: session.sessionId,
    answers: input.answers,
  });
  return {
    gameId,
    score: result.score,
    xpAwarded: result.xpAwarded,
    achievementUnlocked: true,
  };
}

export async function getStudentAchievements(childId: string): Promise<AchievementItem[]> {
  const identity = await getStudentIdentity(childId);
  return achievementList(identity);
}

function mapCertificateRow(
  row: typeof certificates.$inferSelect,
  designs: Map<string, ReturnType<typeof parseCertificateDesign>>,
  recipient: string,
): StudentCertificateView {
  const design = parseCertificateDesign(null);
  const stored = row.templateId ? designs.get(row.templateId) : undefined;
  const resolved = stored ?? design;
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    issuedAt: row.issuedAt.toISOString(),
    recipient,
    design: {
      ...resolved,
      logoUrl: certificateAssetPublicUrl(resolved.logoUrl),
      media: resolved.media.map((item) => ({ ...item, url: certificateAssetPublicUrl(item.url) })),
    },
  };
}

export async function getStudentCertificates(childId: string): Promise<StudentCertificateView[]> {
  const identity = await getStudentIdentity(childId);
  const rows = await db
    .select()
    .from(certificates)
    .where(eq(certificates.childId, identity.id))
    .orderBy(desc(certificates.issuedAt));

  const templates = rows.some((row) => row.templateId)
    ? await db
        .select({ id: certificateTemplates.id, criteria: certificateTemplates.criteria })
        .from(certificateTemplates)
    : [];
  const designs = new Map(templates.map((template) => [template.id, parseCertificateDesign(template.criteria)]));
  const recipient = [identity.firstName, identity.lastName].filter(Boolean).join(" ");

  return rows.map((row) => mapCertificateRow(row, designs, recipient));
}

export async function getStudentCertificate(childId: string, certificateId: string): Promise<StudentCertificateView> {
  const identity = await getStudentIdentity(childId);
  const [row] = await db
    .select()
    .from(certificates)
    .where(and(eq(certificates.childId, identity.id), eq(certificates.id, certificateId)))
    .limit(1);
  if (!row) {
    throw new AuthError("not_found", "Certificate not found.");
  }

  const templates = row.templateId
    ? await db
        .select({ id: certificateTemplates.id, criteria: certificateTemplates.criteria })
        .from(certificateTemplates)
        .where(eq(certificateTemplates.id, row.templateId))
    : [];
  const designs = new Map(templates.map((template) => [template.id, parseCertificateDesign(template.criteria)]));
  const recipient = [identity.firstName, identity.lastName].filter(Boolean).join(" ");
  return mapCertificateRow(row, designs, recipient);
}

export async function getStudentCertificateOpportunities(childId: string): Promise<import("@/lib/student/dto").CertificateOpportunityDto[]> {
  const identity = await getStudentIdentity(childId);

  const [templates, earnedRows, completedLessonsRow, totalBySubjectRows, completedBySubjectRows, bestQuizRow] = await Promise.all([
    db.select().from(certificateTemplates).where(eq(certificateTemplates.isActive, true)).orderBy(asc(certificateTemplates.displayOrder), asc(certificateTemplates.title)),
    db.select().from(certificates).where(eq(certificates.childId, identity.id)),
    db.select({ count: sql<number>`count(*)` }).from(lessonProgress)
      .where(and(eq(lessonProgress.childId, identity.id), eq(lessonProgress.status, "completed"))),
    db.select({ subjectId: lessons.subjectId, count: sql<number>`count(*)` }).from(lessons)
      .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
      .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
      .where(and(eq(lessons.status, "published"), eq(lessons.isPublished, true), eq(subjects.isActive, true), eq(curricula.status, "published")))
      .groupBy(lessons.subjectId),
    db.select({ subjectId: lessons.subjectId, count: sql<number>`count(*)` }).from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
      .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
      .where(and(
        eq(lessonProgress.childId, identity.id),
        eq(lessonProgress.status, "completed"),
        eq(lessons.status, "published"),
        eq(lessons.isPublished, true),
        eq(subjects.isActive, true),
        eq(curricula.status, "published"),
      ))
      .groupBy(lessons.subjectId),
    db.select({ best: sql<number>`max(${quizAttempts.score})` }).from(quizAttempts)
      .where(and(eq(quizAttempts.childId, identity.id), eq(quizAttempts.status, "completed"))),
  ]);

  const completedLessons = Number(completedLessonsRow[0]?.count ?? 0);
  const bestQuizScore = Number(bestQuizRow[0]?.best ?? 0);

  const completedBySubject = new Map(completedBySubjectRows.map((r) => [r.subjectId, Number(r.count ?? 0)]));
  let bestSubjectPercent = 0;
  for (const row of totalBySubjectRows) {
    const total = Number(row.count ?? 0);
    if (total <= 0) continue;
    const done = completedBySubject.get(row.subjectId) ?? 0;
    const pct = Math.min(100, Math.round((done / total) * 100));
    if (pct > bestSubjectPercent) bestSubjectPercent = pct;
  }
  const hasCompletedSubject = totalBySubjectRows.some((row) => {
    const total = Number(row.count ?? 0);
    return total > 0 && (completedBySubject.get(row.subjectId) ?? 0) >= total;
  });

  return templates.map((template) => {
    const rule = parseCertificateAwardRule(template.criteria);
    const howToEarn = describeCertificateAwardRule(rule);

    let progressPercent = 0;
    let progressLabel = "Manual award";
    let earned = false;

    if (!rule) {
      progressLabel = "Issued by your teacher/admin";
      progressPercent = 0;
    } else if (rule.event === "quiz") {
      progressPercent = rule.requirePerfect
        ? (bestQuizScore >= 100 ? 100 : Math.min(99, bestQuizScore))
        : Math.min(100, Math.round((Math.min(bestQuizScore, rule.minScore) / rule.minScore) * 100));
      progressLabel = rule.requirePerfect
        ? (bestQuizScore >= 100 ? "Perfect score achieved" : `Best quiz score: ${bestQuizScore}% (need 100%)`)
        : `Best quiz score: ${bestQuizScore}% / ${rule.minScore}% needed`;
      earned = rule.requirePerfect ? bestQuizScore >= 100 : bestQuizScore >= rule.minScore;
    } else if (rule.event === "lesson_count") {
      progressPercent = Math.min(100, Math.round((Math.min(completedLessons, rule.minLessons) / rule.minLessons) * 100));
      progressLabel = `${Math.min(completedLessons, rule.minLessons)} / ${rule.minLessons} lessons completed`;
      earned = completedLessons >= rule.minLessons;
    } else if (rule.event === "subject_completion") {
      progressPercent = hasCompletedSubject ? 100 : bestSubjectPercent;
      progressLabel = hasCompletedSubject ? "A subject is fully completed" : `Best subject progress: ${bestSubjectPercent}%`;
      earned = hasCompletedSubject;
    }

    // mark earned if we actually have an issued certificate for this template
    const earnedCert = earnedRows.find((row) => row.templateId === template.id) ?? null;
    if (earnedCert) {
      earned = true;
      progressPercent = 100;
      if (rule?.event === "subject_completion") progressLabel = "Subject completed";
      if (rule?.event === "lesson_count") progressLabel = `${rule.minLessons} / ${rule.minLessons} lessons completed`;
      if (rule?.event === "quiz") progressLabel = progressLabel.includes("achieved") ? progressLabel : `Earned · ${progressLabel}`;
    }

    return {
      templateId: template.id,
      code: template.code,
      title: template.title,
      description: template.description,
      howToEarn,
      progressLabel,
      progressPercent,
      earned,
      earnedCertificateId: earnedCert?.id ?? null,
      earnedAt: earnedCert?.issuedAt.toISOString() ?? null,
      certificateCode: earnedCert?.code ?? null,
    };
  });
}

export async function getStudentProfile(childId: string): Promise<StudentProfileData> {
  const loaded = await loadStudent(childId);
  const level = await levelSnapshot(childId);
  return {
    identity: loaded.identity,
    consent: {
      version: loaded.identity.consentVersion,
      status: loaded.consentStatus,
      grantedAt: toIso(loaded.consentGrantedAt),
    },
    level,
    parentName: loaded.parentName,
  };
}
