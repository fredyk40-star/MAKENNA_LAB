import "server-only";

import { randomBytes } from "node:crypto";

import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL, type SQLWrapper } from "drizzle-orm";

import { createChildSession, revokeChildSession } from "@/lib/auth/child-session";
import type { SessionContext } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { AGE_GROUPS, ageGroupForAge, calculateAgeYears } from "@/lib/parent/age";
import { getEligibilityPolicy } from "@/lib/parent/policy";
import { db } from "@/lib/db";
import {
  achievements,
  aiConversations,
  aiMessages,
  auditLogs,
  aiModelConfigs,
  aiPrompts,
  certificates,
  childCredentials,
  children,
  classes,
  curricula,
  dailyChallenges,
  gameScores,
  games,
  lessonClasses,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonProgress,
  lessonResources,
  lessonSections,
  lessons,
  parentConsents,
  parentProfiles,
  quizAttempts,
  questionOptions,
  questions,
  quizzes,
  studentAchievements,
  studentAnswers,
  studentLevels,
  subjects,
  curriculumSubjects,
  users,
  xpTransactions,
} from "@/lib/db/schema";
import { DUMMY_PIN_HASH, verifyPin } from "@/lib/security/password";
import type {
  AchievementItem,
  AiConversationDto,
  AiMessageDto,
  StudentAiTutorData,
  CertificateItem,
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
  StudentDashboardData,
  StudentIdentity,
  StudentProfileData,
  StudentSubjectPageData,
  SubjectListItem,
} from "@/lib/student/dto";
import { PARENT_CONSENT_VERSION } from "@/services/parent";
import type {
  AiTutorInput,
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
  learningInterests: string | null;
  childStatus: string;
  parentUserId: string;
  parentStatus: string;
  parentVerifiedAt: Date | null;
  parentName: string | null;
  consentStatus: string | null;
  consentVersion: string | null;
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
function visibleLessonCondition(identity: StudentIdentity, subjectIds?: string[]): SQL {
  const classAccess = sql`(
    not exists (select 1 from ${lessonClasses} as lc where lc.lesson_id = ${lessons.id})
    or exists (
      select 1
      from ${lessonClasses} as lc
      inner join ${classes} as c on c.id = lc.class_id
      where lc.lesson_id = ${lessons.id}
        and (lower(c.name) = lower(${identity.schoolClass}) or lower(c.code) = lower(${identity.schoolClass}))
    )
  )`;
  // Difficulty bands follow the student's age-group learning level without
  // gating new learners behind XP they have not had a chance to earn yet.
  const maxDifficulty =
    identity.ageGroup.code === "little_explorers"
      ? 2
      : identity.ageGroup.code === "young_discoverers"
        ? 3
        : 5;

  const conditions: SQL[] = [
    eq(lessons.status, "published"),
    eq(lessons.isPublished, true),
    eq(subjects.isActive, true),
    eq(curricula.status, "published"),
    ageCondition(lessons.minAge, lessons.maxAge, identity.ageYears)!,
    lte(lessons.difficulty, maxDifficulty),
    classAccess,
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
      learningInterests: children.learningInterests,
      childStatus: children.status,
      parentUserId: parentProfiles.userId,
      parentStatus: users.status,
      parentVerifiedAt: users.emailVerifiedAt,
      parentName: users.fullName,
      consentStatus: parentConsents.status,
      consentVersion: parentConsents.consentVersion,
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
    .leftJoin(
      parentConsents,
      and(
        eq(parentConsents.childId, children.id),
        eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
      ),
    )
    .where(eq(children.id, childId))
    .orderBy(desc(parentConsents.grantedAt))
    .limit(1);

  if (!row) {
    throw new AuthError("unauthorized", "Student profile not found.");
  }
  return validateStudentRow(row, await getEligibilityPolicy());
}

function validateStudentRow(
  row: IdentityRow,
  policy: { minAge: number; maxAge: number },
): LoadedStudent {
  if (row.childStatus !== "active") {
    throw new AuthError("unauthorized", "This learning profile is paused. Ask your parent to resume it.");
  }
  if (row.parentStatus !== "active" || !row.parentVerifiedAt) {
    throw new AuthError("unauthorized", "The parent account for this profile is not active.");
  }
  if (
    row.consentStatus !== "granted" ||
    row.consentVersion !== PARENT_CONSENT_VERSION ||
    row.consentGrantedAt === null ||
    row.consentRevokedAt !== null
  ) {
    throw new AuthError("unauthorized", "Parent consent is not active for this learning profile.");
  }

  let age: number;
  try {
    age = calculateAgeYears(row.dateOfBirth);
  } catch {
    throw new AuthError("invalid_input", "This learning profile has an invalid date of birth.");
  }

  if (age < policy.minAge || age > policy.maxAge) {
    throw new AuthError(
      "age_ineligible",
      `Age ${age} is outside the supported range (${policy.minAge}–${policy.maxAge}).`,
    );
  }

  const ageGroup = AGE_GROUPS[row.ageGroupCode] ?? ageGroupForAge(age);
  const identity: StudentIdentity = {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    username: row.username,
    ageYears: age,
    ageGroup,
    avatarId: row.avatarId,
    schoolClass: row.schoolClass,
    learningInterests: parseInterests(row.learningInterests),
    consentVersion: row.consentVersion,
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
    consentStatus: row.consentStatus,
    consentGrantedAt: row.consentGrantedAt,
    parentName: row.parentName,
  };
}

export async function getStudentIdentity(childId: string): Promise<StudentIdentity> {
  return (await loadStudent(childId)).identity;
}

function assertPermission(identity: StudentIdentity, key: keyof StudentIdentity["permissions"]): void {
  if (!identity.permissions[key]) {
    throw new AuthError("unauthorized", "Your parent has disabled this learning area.");
  }
}

function assertVisible(identity: StudentIdentity, minAge: number, maxAge: number): void {
  if (identity.ageYears < minAge || identity.ageYears > maxAge) {
    throw new AuthError("not_found", "This activity is not available for your age group.");
  }
}

export type StudentLoginResult = {
  identity: StudentIdentity;
  token: string;
  expiresAt: Date;
};

/** Student login uses the parent-created username and Argon2id PIN hash. */
export async function loginStudent(
  input: StudentLoginInput,
  context: SessionContext = {},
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

async function awardRewards(input: {
  childId: string;
  xp: number;
  stars: number;
  reason: string;
  referenceType: string;
  referenceId: string;
}): Promise<void> {
  await db.transaction(async (tx) => {
    if (input.xp > 0) {
      await tx.insert(xpTransactions).values({
        childId: input.childId,
        amount: input.xp,
        reason: input.reason.slice(0, 100),
        referenceType: input.referenceType,
        referenceId: input.referenceId.slice(0, 80),
      });
    }

    const [level] = await tx
      .select()
      .from(studentLevels)
      .where(eq(studentLevels.childId, input.childId))
      .limit(1);
    const xpTotal = (level?.xpTotal ?? 0) + input.xp;
    const stars = (level?.stars ?? 0) + input.stars;
    const nextLevel = Math.floor(xpTotal / 100) + 1;
    const xpToNext = 100 - (xpTotal % 100) || 100;

    if (level) {
      await tx
        .update(studentLevels)
        .set({ xpTotal, stars, level: nextLevel, xpToNext, updatedAt: new Date() })
        .where(eq(studentLevels.id, level.id));
    } else {
      await tx.insert(studentLevels).values({
        childId: input.childId,
        xpTotal,
        stars,
        level: nextLevel,
        xpToNext,
      });
    }
  });
}

async function unlockAchievement(childId: string, code: string): Promise<boolean> {
  const [definition] = await db
    .select({ id: achievements.id })
    .from(achievements)
    .where(eq(achievements.code, code))
    .limit(1);
  if (!definition) return false;

  const [existing] = await db
    .select({ id: studentAchievements.id })
    .from(studentAchievements)
    .where(
      and(
        eq(studentAchievements.childId, childId),
        eq(studentAchievements.achievementId, definition.id),
      ),
    )
    .limit(1);
  if (existing) return false;

  await db.insert(studentAchievements).values({
    childId,
    achievementId: definition.id,
    evidence: { code },
  });
  await awardRewards({
    childId,
    xp: 0,
    stars: 1,
    reason: `Achievement: ${code}`,
    referenceType: "achievement",
    referenceId: definition.id,
  });
  return true;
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
  const { challenges, counts } = await dailyChallengeProgress(identity);
  for (const challenge of challenges) {
    if (challenge.type !== type || !challenge.completed) continue;
    const [awarded] = await db
      .select({ id: xpTransactions.id })
      .from(xpTransactions)
      .where(
        and(
          eq(xpTransactions.childId, identity.id),
          eq(xpTransactions.referenceType, "daily_challenge"),
          eq(xpTransactions.referenceId, challenge.id),
          gte(xpTransactions.createdAt, startOfToday()),
        ),
      )
      .limit(1);
    if (awarded) continue;
    await awardRewards({
      childId: identity.id,
      xp: challenge.rewardXp,
      stars: challenge.rewardStars,
      reason: `Daily challenge: ${challenge.title}`,
      referenceType: "daily_challenge",
      referenceId: challenge.id,
    });
  }
  void counts;
}

async function levelSnapshot(childId: string) {
  await ensureLevelRow(childId);
  const [row] = await db.select().from(studentLevels).where(eq(studentLevels.childId, childId)).limit(1);
  return {
    level: row?.level ?? 1,
    xpTotal: row?.xpTotal ?? 0,
    xpToNext: row?.xpToNext ?? 100,
    stars: row?.stars ?? 0,
  };
}

async function subjectList(identity: StudentIdentity): Promise<SubjectListItem[]> {
  const subjectRows = await db
    .select()
    .from(subjects)
    .where(
      and(
        eq(subjects.isActive, true),
        ageCondition(subjects.minAge, subjects.maxAge, identity.ageYears),
      ),
    )
    .orderBy(asc(subjects.displayOrder));
  if (subjectRows.length === 0) return [];

  const ids = subjectRows.map((row) => row.id);
  const lessonRows = await db
    .select({ id: lessons.id, subjectId: lessons.subjectId })
    .from(lessons)
    .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
    .innerJoin(curricula, eq(curricula.id, subjects.curriculumId))
    .where(visibleLessonCondition(identity, ids));
  const progressRows = await db
    .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status })
    .from(lessonProgress)
    .where(eq(lessonProgress.childId, identity.id));
  const completed = new Set(progressRows.filter((row) => row.status === "completed").map((row) => row.lessonId));

  return subjectRows.map((subject) => {
    const subjectLessons = lessonRows.filter((row) => row.subjectId === subject.id);
    const completedLessons = subjectLessons.filter((row) => completed.has(row.id)).length;
    return {
      id: subject.id,
      code: subject.code,
      name: subject.name,
      description: subject.description,
      iconName: subject.iconName,
      color: subject.color,
      lessonCount: subjectLessons.length,
      completedLessons,
      progressPercent: subjectLessons.length ? Math.round((completedLessons / subjectLessons.length) * 100) : 0,
    };
  });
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
  }));
}

async function quizList(identity: StudentIdentity, subjectId?: string): Promise<QuizListItem[]> {
  const conditions = [
    eq(quizzes.isPublished, true),
    ageCondition(quizzes.minAge, quizzes.maxAge, identity.ageYears),
    eq(subjects.isActive, true),
  ];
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
      attempts: sql<number>`(select count(*) from ${quizAttempts} where ${quizAttempts.quizId} = ${quizzes.id} and ${quizAttempts.childId} = ${identity.id})`,
    })
    .from(quizzes)
    .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
    .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
    .where(and(...conditions))
    .orderBy(asc(quizzes.sortOrder));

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
  }));
}

async function achievementList(identity: StudentIdentity): Promise<AchievementItem[]> {
  const rows = await db
    .select({
      id: achievements.id,
      title: achievements.title,
      description: achievements.description,
      iconName: achievements.iconName,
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

  const activityRows = await db
    .select({ amount: xpTransactions.amount, createdAt: xpTransactions.createdAt })
    .from(xpTransactions)
    .where(and(eq(xpTransactions.childId, identity.id), gte(xpTransactions.createdAt, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000))));
  const activityMap = new Map<string, number>();
  for (const row of activityRows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    activityMap.set(key, (activityMap.get(key) ?? 0) + row.amount);
  }
  const activity = [...activityMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, xp]) => ({ date, xp }));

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
          expectedAnswer: exercise.expectedAnswer,
        })),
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
  const completedNow = input.progressPercent === 100 && existing?.status !== "completed";
  const status = input.progressPercent === 100 ? "completed" : "in_progress";

  if (existing) {
    await db
      .update(lessonProgress)
      .set({
        status,
        progressPercent: input.progressPercent,
        startedAt: existing.startedAt ?? new Date(),
        completedAt: status === "completed" ? (existing.completedAt ?? new Date()) : null,
        updatedAt: new Date(),
      })
      .where(eq(lessonProgress.id, existing.id));
  } else {
    await db.insert(lessonProgress).values({
      childId,
      lessonId,
      status,
      progressPercent: input.progressPercent,
      startedAt: new Date(),
      completedAt: status === "completed" ? new Date() : null,
    });
  }

  let xpAwarded = 0;
  if (completedNow) {
    xpAwarded = lesson.xpReward;
    await awardRewards({
      childId,
      xp: xpAwarded,
      stars: 0,
      reason: "Lesson completed",
      referenceType: "lesson",
      referenceId: lessonId,
    });
    await unlockAchievement(childId, "first-steps");
    const [completedLessons] = await db
      .select({ count: sql<number>`count(*)` })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.childId, childId), eq(lessonProgress.status, "completed")));
    if (Number(completedLessons?.count ?? 0) >= 3) {
      await unlockAchievement(childId, "lesson-explorer");
    }
    await awardCompletedDailyChallenges(identity, "lesson");
  }

  return { lessonId, status, progressPercent: input.progressPercent, xpAwarded, achievementUnlocked: completedNow };
}

export async function getStudentQuiz(childId: string, quizId: string): Promise<QuizDetailDto> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "quizzesEnabled");
  const found = (await quizList(identity)).find((quiz) => quiz.id === quizId);
  if (!found) {
    throw new AuthError("not_found", "Quiz not found.");
  }

  const [quiz] = await db
    .select({ timeLimitSeconds: quizzes.timeLimitSeconds, xpReward: quizzes.xpReward })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  const questionRows = await db
    .select({
      id: questions.id,
      position: questions.position,
      prompt: questions.prompt,
      explanation: questions.explanation,
      questionType: questions.questionType,
      marks: questions.marks,
    })
    .from(questions)
    .where(eq(questions.quizId, quizId))
    .orderBy(asc(questions.position));
  const optionRows = questionRows.length
    ? await db
        .select({ id: questionOptions.id, questionId: questionOptions.questionId, position: questionOptions.position, content: questionOptions.content })
        .from(questionOptions)
        .where(inArray(questionOptions.questionId, questionRows.map((row) => row.id)))
        .orderBy(asc(questionOptions.position))
    : [];

  return {
    ...found,
    timeLimitSeconds: quiz?.timeLimitSeconds ?? null,
    xpReward: quiz?.xpReward ?? 0,
    questions: questionRows.map((question) => ({
      id: question.id,
      position: question.position,
      prompt: question.prompt,
      explanation: question.explanation,
      questionType: question.questionType,
      marks: question.marks,
      options: optionRows
        .filter((option) => option.questionId === question.id)
        .map((option) => ({ id: option.id, content: option.content })),
    })),
  };
}

export async function submitQuizAttempt(
  childId: string,
  quizId: string,
  input: QuizAttemptInput,
): Promise<QuizResult> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "quizzesEnabled");
  const [quiz] = await db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      passingScore: quizzes.passingScore,
      xpReward: quizzes.xpReward,
      minAge: quizzes.minAge,
      maxAge: quizzes.maxAge,
      isPublished: quizzes.isPublished,
    })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quiz || !quiz.isPublished) {
    throw new AuthError("not_found", "Quiz not found.");
  }
  assertVisible(identity, quiz.minAge, quiz.maxAge);

  const questionRows = await db
    .select({ id: questions.id, marks: questions.marks })
    .from(questions)
    .where(eq(questions.quizId, quizId));
  const marksByQuestion = new Map(questionRows.map((row) => [row.id, row.marks]));
  const questionIds = new Set(questionRows.map((row) => row.id));
  const seen = new Set<string>();
  for (const answer of input.answers) {
    if (!questionIds.has(answer.questionId) || seen.has(answer.questionId)) {
      throw new AuthError("invalid_input", "This quiz contains an invalid answer.");
    }
    seen.add(answer.questionId);
  }

  const optionIds = input.answers.map((answer) => answer.optionId);
  const optionRows = optionIds.length
    ? await db
        .select({ id: questionOptions.id, questionId: questionOptions.questionId, isCorrect: questionOptions.isCorrect })
        .from(questionOptions)
        .where(inArray(questionOptions.id, optionIds))
    : [];
  const optionMap = new Map(optionRows.map((option) => [option.id, option]));
  for (const answer of input.answers) {
    const option = optionMap.get(answer.optionId);
    if (!option || option.questionId !== answer.questionId) {
      throw new AuthError("invalid_input", "This quiz contains an invalid answer.");
    }
  }

  const correctMarks = input.answers.reduce(
    (total, answer) =>
      optionMap.get(answer.optionId)?.isCorrect
        ? total + (marksByQuestion.get(answer.questionId) ?? 1)
        : total,
    0,
  );
  const totalMarks = questionRows.reduce((total, row) => total + row.marks, 0);
  const correctAnswers = input.answers.filter((answer) => optionMap.get(answer.optionId)?.isCorrect).length;
  const totalQuestions = questionRows.length || input.answers.length;
  const score = totalMarks > 0 ? Math.round((correctMarks / totalMarks) * 100) : 0;
  const passed = score >= quiz.passingScore;

  const [priorPass] = await db
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.childId, childId),
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.status, "completed"),
        gte(quizAttempts.score, quiz.passingScore),
      ),
    )
    .limit(1);

  const [attempt] = await db
    .insert(quizAttempts)
    .values({ quizId, childId, status: "completed", score, completedAt: new Date() })
    .$returningId();

  await db.insert(studentAnswers).values(
    input.answers.map((answer) => ({
      quizAttemptId: attempt.id,
      questionId: answer.questionId,
      selectedOptionId: answer.optionId,
      isCorrect: Boolean(optionMap.get(answer.optionId)?.isCorrect),
    })),
  );

  let xpAwarded = 0;
  if (passed && !priorPass) {
    xpAwarded = quiz.xpReward;
    await awardRewards({
      childId,
      xp: xpAwarded,
      stars: 0,
      reason: "Quiz passed",
      referenceType: "quiz",
      referenceId: quizId,
    });
    await unlockAchievement(childId, "quiz-ace");
  }
  if (score === 100) {
    await unlockAchievement(childId, "perfect-score");
  }
  if (passed) {
    await awardCompletedDailyChallenges(identity, "quiz");
  }

  let certificate: CertificateItem | null = null;
  if (score >= 90) {
    const existingCertificate = await db
      .select()
      .from(certificates)
      .where(and(eq(certificates.childId, childId), eq(certificates.title, `${quiz.title} mastery`)))
      .limit(1);
    if (existingCertificate.length === 0) {
      const code = `ML-${randomBytes(5).toString("hex").toUpperCase()}`;
      const issuedAt = new Date();
      await db.insert(certificates).values({
        childId,
        code,
        title: `${quiz.title} mastery`,
        issuedAt,
        metadata: { quizId, score },
      });
      certificate = { id: code, code, title: `${quiz.title} mastery`, issuedAt: issuedAt.toISOString() };
    } else {
      certificate = {
        id: existingCertificate[0]!.id,
        code: existingCertificate[0]!.code,
        title: existingCertificate[0]!.title,
        issuedAt: existingCertificate[0]!.issuedAt.toISOString(),
      };
    }
  }

  return {
    attemptId: attempt.id,
    score,
    correctAnswers,
    totalQuestions,
    passed,
    xpAwarded,
    certificate,
  };
}

export async function getStudentGames(childId: string): Promise<GameItem[]> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "gamesEnabled");
  const gameRows = await db
    .select()
    .from(games)
    .where(and(eq(games.isActive, true), ageCondition(games.minAge, games.maxAge, identity.ageYears)))
    .orderBy(asc(games.displayOrder));
  const scoreRows = await db
    .select({ gameId: gameScores.gameId, score: gameScores.score })
    .from(gameScores)
    .where(eq(gameScores.childId, identity.id));
  const best = new Map<string, number>();
  const plays = new Map<string, number>();
  for (const row of scoreRows) {
    best.set(row.gameId, Math.max(best.get(row.gameId) ?? 0, row.score));
    plays.set(row.gameId, (plays.get(row.gameId) ?? 0) + 1);
  }
  return gameRows.map((game) => ({
    id: game.id,
    code: game.code,
    title: game.title,
    description: game.description,
    gameType: game.gameType,
    rewardXp: game.rewardXp,
    bestScore: best.has(game.id) ? best.get(game.id)! : null,
    plays: plays.get(game.id) ?? 0,
  }));
}

export async function recordGameScore(
  childId: string,
  gameId: string,
  input: GameScoreInput,
): Promise<GameScoreResult> {
  const identity = await getStudentIdentity(childId);
  assertPermission(identity, "gamesEnabled");
  const [game] = await db
    .select({ id: games.id, rewardXp: games.rewardXp, minAge: games.minAge, maxAge: games.maxAge, isActive: games.isActive })
    .from(games)
    .where(eq(games.id, gameId))
    .limit(1);
  if (!game || !game.isActive) {
    throw new AuthError("not_found", "Game not found.");
  }
  assertVisible(identity, game.minAge, game.maxAge);

  await db.insert(gameScores).values({
    gameId,
    childId,
    score: input.score,
    xpAwarded: game.rewardXp,
  });
  await awardRewards({
    childId,
    xp: game.rewardXp,
    stars: 0,
    reason: "Game played",
    referenceType: "game",
    referenceId: gameId,
  });
  await unlockAchievement(childId, "first-steps");
  await unlockAchievement(childId, "game-starter");
  const level = await levelSnapshot(childId);
  if (level.stars >= 5) {
    await unlockAchievement(childId, "star-collector");
  }
  await awardCompletedDailyChallenges(identity, "game");

  return {
    gameId,
    score: input.score,
    xpAwarded: game.rewardXp,
    achievementUnlocked: true,
  };
}

export async function getStudentAchievements(childId: string): Promise<AchievementItem[]> {
  const identity = await getStudentIdentity(childId);
  return achievementList(identity);
}

export async function getStudentCertificates(childId: string): Promise<CertificateItem[]> {
  const identity = await getStudentIdentity(childId);
  const rows = await db
    .select()
    .from(certificates)
    .where(eq(certificates.childId, identity.id))
    .orderBy(desc(certificates.issuedAt));
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    issuedAt: row.issuedAt.toISOString(),
  }));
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

async function tutorConfiguration() {
  const [prompt] = await db
    .select()
    .from(aiPrompts)
    .where(eq(aiPrompts.code, "student_tutor_v1"))
    .limit(1);
  const [model] = await db
    .select()
    .from(aiModelConfigs)
    .where(and(eq(aiModelConfigs.provider, "gemini"), eq(aiModelConfigs.isActive, true)))
    .limit(1);
  return { prompt, model };
}

async function conversationMessages(conversationId: string): Promise<AiMessageDto[]> {
  const rows = await db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversationId))
    .orderBy(asc(aiMessages.createdAt));
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getStudentAiTutorData(childId: string): Promise<StudentAiTutorData> {
  const loaded = await loadStudent(childId);
  assertPermission(loaded.identity, "aiTutorEnabled");
  const { prompt, model } = await tutorConfiguration();

  const [conversation] = await db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.childId, childId),
        eq(aiConversations.userId, loaded.parentUserId),
      ),
    )
    .orderBy(desc(aiConversations.createdAt))
    .limit(1);

  return {
    identity: loaded.identity,
    available: Boolean(prompt && model && process.env.GEMINI_API_KEY),
    modelName: model?.modelName ?? null,
    conversation: conversation
      ? {
          id: conversation.id,
          createdAt: conversation.createdAt.toISOString(),
          messages: await conversationMessages(conversation.id),
        }
      : null,
  };
}

export async function sendStudentAiMessage(
  childId: string,
  input: AiTutorInput,
): Promise<AiConversationDto> {
  const loaded = await loadStudent(childId);
  assertPermission(loaded.identity, "aiTutorEnabled");
  const { prompt, model } = await tutorConfiguration();
  if (!prompt || !model || !process.env.GEMINI_API_KEY) {
    throw new AuthError("not_configured", "The AI tutor is not configured yet. Ask your parent to check AI settings.");
  }

  let conversationId = input.conversationId;
  if (conversationId) {
    const [existing] = await db
      .select({ id: aiConversations.id })
      .from(aiConversations)
      .where(
        and(
          eq(aiConversations.id, conversationId),
          eq(aiConversations.childId, childId),
          eq(aiConversations.userId, loaded.parentUserId),
        ),
      )
      .limit(1);
    if (!existing) {
      throw new AuthError("not_found", "Conversation not found.");
    }
  } else {
    const [created] = await db
      .insert(aiConversations)
      .values({ userId: loaded.parentUserId, childId })
      .$returningId();
    conversationId = created.id;
  }

  const history = await conversationMessages(conversationId);
  await db.insert(aiMessages).values({
    conversationId,
    role: "user",
    content: input.message,
    modelName: null,
  });

  const apiKey = process.env.GEMINI_API_KEY;
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt.systemPrompt }] },
        contents: [
          ...history.slice(-6).map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [{ text: message.content }],
          })),
          { role: "user", parts: [{ text: input.message }] },
        ],
        generationConfig: { temperature: 0.7, maxOutputTokens: 400 },
      }),
    },
  );

  if (!response.ok) {
    throw new AuthError("internal_error", "The tutor could not answer right now. Please try again.");
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const answer = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
  if (!answer) {
    throw new AuthError("internal_error", "The tutor did not return an answer. Please try again.");
  }

  await db.insert(aiMessages).values({
    conversationId,
    role: "assistant",
    content: answer,
    modelName: model.modelName,
  });
  await db
    .update(aiConversations)
    .set({ updatedAt: new Date() })
    .where(eq(aiConversations.id, conversationId));

  return {
    id: conversationId,
    createdAt: (await db
      .select({ createdAt: aiConversations.createdAt })
      .from(aiConversations)
      .where(eq(aiConversations.id, conversationId))
      .limit(1))[0]!.createdAt.toISOString(),
    messages: await conversationMessages(conversationId),
  };
}
