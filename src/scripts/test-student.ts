import "../lib/db/env";

import assert from "node:assert/strict";

import { and, eq, inArray, like, or } from "drizzle-orm";

import { getChildSessionChildId } from "@/lib/auth/child-session";
import { AuthError } from "@/lib/auth/errors";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  achievements,
  aiConversations,
  aiMessages,
  auditLogs,
  certificates,
  childCredentials,
  childSessions,
  children,
  dailyChallengeClaims,
  dailyChallenges,
  gameScores,
  gameSessions,
  games,
  lessonExercises,
  lessonProgress,
  lessons,
  parentConsents,
  parentProfiles,
  questionMatches,
  questionOptions,
  questions,
  quizAttempts,
  quizzes,
  studentAchievements,
  studentAnswers,
  studentBadges,
  studentLevels,
  studentStreaks,
  systemSettings,
  users,
  xpTransactions,
} from "@/lib/db/schema";
import { yearsAgoIso } from "@/lib/parent/age";
import { CHILD_POLICY_SETTING_KEY } from "@/lib/parent/policy";
import { hashToken } from "@/lib/security/password";
import { LEARNING_INTERESTS } from "@/lib/validation/parent";
import type { ChildCreateInput, ChildUpdateInput } from "@/lib/validation/parent";
import { quizBuilderSchema, quizQuestionBuilderSchema } from "@/lib/validation/assessment";
import { loginParent, registerParent, verifyEmail } from "@/services/auth";
import {
  PARENT_CONSENT_VERSION,
  createChild,
  resetChildPin,
  setChildStatus,
  updateChild,
  updateChildPermissions,
} from "@/services/parent";
import {
  completeLesson,
  getStudentAchievements,
  getStudentCertificates,
  getStudentDashboard,
  getStudentGames,
  getStudentIdentity,
  getStudentLesson,
  getStudentQuiz,
  getStudentSubjects,
  getStudentSubject,
  loginStudent,
  logoutStudent,
  submitQuizAttempt,
} from "@/services/student";
import { getStudentAiTutorData, sendStudentAiMessage } from "@/services/ai-tutor";
import {
  createQuizWithQuestions,
  duplicateQuizForDeveloper,
  getQuizAttemptResult,
  listQuizAttempts,
  replaceQuizQuestions,
  startQuizAttempt,
  submitQuizAttemptByIdentity,
  validateQuestionConfig,
} from "@/services/assessment";
import { ageBand, engineForGame, startGameSession, submitGameSession } from "@/services/games";
import {
  awardReward,
  claimDailyChallenge,
  getRewardDashboard,
  issueCertificate,
  verifyXpLedger,
} from "@/services/rewards";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * Student-portal smoke tests against the real TiDB database.
 * Run with: npm run test:student
 */
const suffix = Date.now().toString(36);
const emailPrefix = `student-test-${suffix}`;
const password = "Violet-Tiger-42!Lab";
const defaultPolicyValue = JSON.stringify({ minAge: 5, maxAge: 15, updatedBy: null });
const createdUserIds: string[] = [];
const createdChildIds: string[] = [];
const createdQuizIds: string[] = [];
let priorPolicyValue: string | null = null;
let policyPinned = false;

function expectAuthError(error: unknown, code: string): void {
  assert.ok(error instanceof AuthError, `Expected AuthError, got ${String(error)}`);
  assert.equal(error.code, code);
}

function assertNoSecrets(value: unknown): void {
  const serialised = JSON.stringify(value);
  assert.ok(serialised);
  assert.doesNotMatch(
    serialised,
    /pinHash|passwordHash|tokenHash|pin_hash|password_hash|token_hash|\$argon2id\$/i,
  );
}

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
  const token = new URL(line.split("Link: ")[1]!.trim()).searchParams.get("token");
  assert.ok(token, "Expected a token in the email link");
  return token;
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function pinDefaultPolicy(): Promise<void> {
  const [row] = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY))
    .limit(1);
  priorPolicyValue = row?.value ?? null;
  await db.insert(systemSettings).values({
    key: CHILD_POLICY_SETTING_KEY,
    value: defaultPolicyValue,
  }).onDuplicateKeyUpdate({ set: { value: defaultPolicyValue } });
  policyPinned = true;
}

async function restorePolicy(): Promise<void> {
  if (!policyPinned) return;
  if (priorPolicyValue !== null) {
    await db
      .update(systemSettings)
      .set({ value: priorPolicyValue })
      .where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY));
  } else {
    await db.delete(systemSettings).where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY));
  }
  policyPinned = false;
}

async function registerVerifiedParent(tag: string): Promise<{ id: string; email: string }> {
  const email = `${emailPrefix}-${tag}@example.com`;
  const token = await captureEmailLink(() =>
    registerParent({
      fullName: `Student Test Parent ${tag}`,
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
  );
  await verifyEmail(token);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  assert.ok(user, "Verified parent was not created");
  createdUserIds.push(user.id);
  return { id: user.id, email };
}

function childInput(
  firstName: string,
  pin: string,
  options: { ageYears: number; username: string },
): ChildCreateInput {
  return {
    firstName,
    lastName: "Test Child",
    dateOfBirth: yearsAgoIso(options.ageYears),
    schoolClass: "Basic 4",
    learningInterests: ["maths", "science"] as ChildCreateInput["learningInterests"],
    avatarId: "emerald",
    username: options.username,
    pin,
    confirmPin: pin,
    consent: true,
  };
}

function parseLearningInterests(value: string | string[] | null): ChildUpdateInput["learningInterests"] {
  const parsed: unknown = Array.isArray(value) ? value : value ? JSON.parse(value) : null;
  if (!Array.isArray(parsed)) {
    throw new Error("Stored learning interests are not a JSON array");
  }
  const interests = parsed.filter((item): item is (typeof LEARNING_INTERESTS)[number] =>
    typeof item === "string" && (LEARNING_INTERESTS as readonly string[]).includes(item),
  );
  if (interests.length === 0) {
    throw new Error("Stored learning interests contain no recognised values");
  }
  return interests;
}

function profileFromChild(child: {
  dateOfBirth: string;
  schoolClass: string;
  learningInterests: string | string[] | null;
  avatarId: string;
}): ChildUpdateInput {
  return {
    firstName: "Profile Child",
    lastName: "Test Child",
    dateOfBirth: child.dateOfBirth,
    schoolClass: child.schoolClass,
    learningInterests: parseLearningInterests(child.learningInterests),
    avatarId: child.avatarId as ChildUpdateInput["avatarId"],
  };
}

async function credentialFor(childId: string) {
  const [row] = await db
    .select()
    .from(childCredentials)
    .where(eq(childCredentials.childId, childId))
    .limit(1);
  assert.ok(row, "Child credentials were not created");
  return row;
}

async function consentFor(childId: string) {
  const [row] = await db
    .select()
    .from(parentConsents)
    .where(and(eq(parentConsents.childId, childId), eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION)))
    .limit(1);
  assert.ok(row, "Granted parent consent was not created");
  return row;
}

async function levelFor(childId: string) {
  const [row] = await db.select().from(studentLevels).where(eq(studentLevels.childId, childId)).limit(1);
  assert.ok(row, "Student level row was not created");
  return row;
}

async function xpFor(childId: string, referenceType: string, referenceId: string) {
  return db
    .select()
    .from(xpTransactions)
    .where(
      and(
        eq(xpTransactions.childId, childId),
        eq(xpTransactions.referenceType, referenceType),
        eq(xpTransactions.referenceId, referenceId),
      ),
    );
}

async function cleanup(): Promise<void> {
  await restorePolicy();

  if (createdChildIds.length) {
    const conversations = await db
      .select({ id: aiConversations.id })
      .from(aiConversations)
      .where(inArray(aiConversations.childId, createdChildIds));
    if (conversations.length) {
      await db.delete(aiMessages).where(inArray(aiMessages.conversationId, conversations.map((row) => row.id)));
    }
    await db.delete(aiConversations).where(inArray(aiConversations.childId, createdChildIds));

    const attempts = await db
      .select({ id: quizAttempts.id })
      .from(quizAttempts)
      .where(inArray(quizAttempts.childId, createdChildIds));
    if (attempts.length) {
      await db.delete(studentAnswers).where(inArray(studentAnswers.quizAttemptId, attempts.map((row) => row.id)));
    }
    await db.delete(quizAttempts).where(inArray(quizAttempts.childId, createdChildIds));
    if (createdQuizIds.length) {
      const quizQuestions = await db
        .select({ id: questions.id })
        .from(questions)
        .where(inArray(questions.quizId, createdQuizIds));
      const questionIds = quizQuestions.map((row) => row.id);
      if (questionIds.length) {
        await db.delete(studentAnswers).where(inArray(studentAnswers.questionId, questionIds));
        await db.delete(questionOptions).where(inArray(questionOptions.questionId, questionIds));
        await db.delete(questionMatches).where(inArray(questionMatches.questionId, questionIds));
        await db.delete(questions).where(inArray(questions.id, questionIds));
      }
      await db.delete(quizAttempts).where(inArray(quizAttempts.quizId, createdQuizIds));
      await db.delete(quizzes).where(inArray(quizzes.id, createdQuizIds));
    }
    await db.delete(lessonProgress).where(inArray(lessonProgress.childId, createdChildIds));
    await db.delete(gameScores).where(inArray(gameScores.childId, createdChildIds));
    await db.delete(gameSessions).where(inArray(gameSessions.childId, createdChildIds));
    await db.delete(studentAchievements).where(inArray(studentAchievements.childId, createdChildIds));
    await db.delete(studentBadges).where(inArray(studentBadges.childId, createdChildIds));
    await db.delete(dailyChallengeClaims).where(inArray(dailyChallengeClaims.childId, createdChildIds));
    await db.delete(studentStreaks).where(inArray(studentStreaks.childId, createdChildIds));
    await db.delete(certificates).where(inArray(certificates.childId, createdChildIds));
    await db.delete(xpTransactions).where(inArray(xpTransactions.childId, createdChildIds));
    await db.delete(studentLevels).where(inArray(studentLevels.childId, createdChildIds));
    await db.delete(childSessions).where(inArray(childSessions.childId, createdChildIds));
    await db.delete(parentConsents).where(inArray(parentConsents.childId, createdChildIds));
    await db.delete(childCredentials).where(inArray(childCredentials.childId, createdChildIds));
    await db.delete(children).where(inArray(children.id, createdChildIds));
  }

  const auditConditions = [];
  if (createdUserIds.length) {
    auditConditions.push(inArray(auditLogs.actorId, createdUserIds));
  }
  if (createdChildIds.length) {
    auditConditions.push(inArray(auditLogs.actorId, createdChildIds));
    auditConditions.push(inArray(auditLogs.entityId, createdChildIds));
  }
  if (auditConditions.length) {
    await db.delete(auditLogs).where(or(...auditConditions)!);
  }
  if (createdUserIds.length) {
    await db.delete(parentProfiles).where(inArray(parentProfiles.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
}

async function main() {
  console.log("Running student-portal tests…\n");

  // Remove leftovers from an interrupted previous run with the same prefix.
  await db.delete(users).where(like(users.email, `${emailPrefix}%`));
  await pinDefaultPolicy();

  try {
    const parent = await registerVerifiedParent("a");
    const initialPin = "482913";
    const little = await createChild(parent.id, childInput("Nia", initialPin, {
      ageYears: 6,
      username: `stulit${suffix}`,
    }));
    createdChildIds.push(little.id);
    const young = await createChild(parent.id, childInput("Kwame", "739481", {
      ageYears: 10,
      username: `stuyng${suffix}`,
    }));
    createdChildIds.push(young.id);
    const future = await createChild(parent.id, childInput("Ama", "629415", {
      ageYears: 14,
      username: `stuftr${suffix}`,
    }));
    createdChildIds.push(future.id);

    // 1. Granted consent, safe DTOs, correct PIN and hashed-only sessions.
    const consent = await consentFor(little.id);
    assert.equal(consent.status, "granted");
    assert.equal(consent.consentVersion, PARENT_CONSENT_VERSION);
    assert.ok(consent.grantedAt);
    const credentials = await credentialFor(little.id);
    assert.match(credentials.pinHash, /^\$argon2id\$/);

    const firstLogin = await loginStudent({
      username: little.username,
      pin: initialPin,
    }, { ipAddress: "127.0.0.1", userAgent: "student-test" });
    assert.equal(firstLogin.identity.id, little.id);
    assert.equal(firstLogin.identity.ageYears, 6);
    assert.equal(firstLogin.identity.ageGroup.code, "little_explorers");
    assert.equal(firstLogin.identity.consentVersion, PARENT_CONSENT_VERSION);
    assertNoSecrets(firstLogin);
    assertNoSecrets(firstLogin.identity);
    assert.deepEqual(Object.keys(firstLogin).sort(), ["expiresAt", "identity", "token"]);
    const [sessionRow] = await db
      .select()
      .from(childSessions)
      .where(eq(childSessions.tokenHash, hashToken(firstLogin.token)))
      .limit(1);
    assert.ok(sessionRow, "Child session was not created");
    assert.match(sessionRow.tokenHash, /^[a-f0-9]{64}$/);
    assert.notEqual(sessionRow.tokenHash, firstLogin.token);
    assert.equal(sessionRow.childId, little.id);
    assert.equal(await getChildSessionChildId(firstLogin.token), little.id);
    console.log("✓ correct PIN login returns a safe DTO and stores only a SHA-256 session hash");

    // 2. Wrong PINs increment failures and the fifth attempt locks the profile.
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      try {
        await loginStudent({ username: little.username, pin: "000000" });
        assert.fail("Wrong PIN should be rejected");
      } catch (error) {
        expectAuthError(error, attempt === 5 ? "too_many_attempts" : "invalid_credentials");
      }
      const [after] = await db
        .select()
        .from(childCredentials)
        .where(eq(childCredentials.childId, little.id))
        .limit(1);
      assert.ok(after);
      if (attempt < 5) assert.equal(after.failedPinAttempts, attempt);
    }
    const [locked] = await db
      .select()
      .from(childCredentials)
      .where(eq(childCredentials.childId, little.id))
      .limit(1);
    assert.ok(locked);
    assert.equal(locked.failedPinAttempts, 0);
    assert.ok(locked.lockedUntil && locked.lockedUntil.getTime() > Date.now());
    await assert.rejects(
      loginStudent({ username: little.username, pin: initialPin }),
      (error: unknown) => {
        expectAuthError(error, "too_many_attempts");
        return true;
      },
    );
    await resetChildPin(parent.id, little.id, { pin: "573914", confirmPin: "573914" });
    const [unlocked] = await db
      .select()
      .from(childCredentials)
      .where(eq(childCredentials.childId, little.id))
      .limit(1);
    assert.ok(unlocked);
    assert.equal(unlocked.failedPinAttempts, 0);
    assert.equal(unlocked.lockedUntil, null);
    console.log("✓ failures increment and lock after five; parent PIN reset unlocks safely");

    // 3. Every access gate is re-checked on every student read.
    const [parentBefore] = await db.select().from(users).where(eq(users.id, parent.id)).limit(1);
    assert.ok(parentBefore?.emailVerifiedAt);
    const consentBefore = await consentFor(young.id);
    const permissionsBefore = await credentialFor(young.id);
    const childBefore = (await db.select().from(children).where(eq(children.id, young.id)).limit(1))[0]!;

    await setChildStatus(parent.id, young.id, "paused");
    await assert.rejects(getStudentDashboard(young.id), (error: unknown) => {
      expectAuthError(error, "unauthorized");
      return true;
    });
    await setChildStatus(parent.id, young.id, "active");

    await db.update(users).set({ status: "inactive" }).where(eq(users.id, parent.id));
    await assert.rejects(getStudentDashboard(young.id), (error: unknown) => {
      expectAuthError(error, "unauthorized");
      return true;
    });
    await db.update(users).set({ status: parentBefore.status }).where(eq(users.id, parent.id));

    await db.update(users).set({ emailVerifiedAt: null }).where(eq(users.id, parent.id));
    await assert.rejects(getStudentDashboard(young.id), (error: unknown) => {
      expectAuthError(error, "unauthorized");
      return true;
    });
    await db
      .update(users)
      .set({ emailVerifiedAt: parentBefore.emailVerifiedAt })
      .where(eq(users.id, parent.id));

    await db
      .update(parentConsents)
      .set({ status: "revoked", revokedAt: new Date() })
      .where(eq(parentConsents.id, consentBefore.id));
    await assert.rejects(getStudentDashboard(young.id), (error: unknown) => {
      expectAuthError(error, "unauthorized");
      return true;
    });
    await db
      .update(parentConsents)
      .set({
        status: consentBefore.status,
        grantedAt: consentBefore.grantedAt,
        revokedAt: consentBefore.revokedAt,
      })
      .where(eq(parentConsents.id, consentBefore.id));

    await updateChildPermissions(parent.id, young.id, {
      aiTutorEnabled: false,
      lessonsEnabled: false,
      quizzesEnabled: false,
      gamesEnabled: false,
    });
    for (const [name, run] of [
      ["lesson", () => getStudentLesson(young.id, "l-math-young")],
      ["quiz", () => getStudentQuiz(young.id, "qz-math-young")],
      ["games", () => getStudentGames(young.id)],
      ["AI tutor", () => getStudentAiTutorData(young.id)],
    ] as const) {
      await assert.rejects(run(), (error: unknown) => {
        expectAuthError(error, "unauthorized");
        return true;
      }, `${name} must reject a disabled permission`);
    }
    await updateChildPermissions(parent.id, young.id, {
      aiTutorEnabled: permissionsBefore.aiTutorEnabled,
      lessonsEnabled: permissionsBefore.lessonsEnabled,
      quizzesEnabled: permissionsBefore.quizzesEnabled,
      gamesEnabled: permissionsBefore.gamesEnabled,
    });

    const outOfRangeDob = yearsAgoIso(4);
    await db
      .update(children)
      .set({ dateOfBirth: outOfRangeDob, ageYears: 4, ageGroupCode: "custom_learner" })
      .where(eq(children.id, young.id));
    await assert.rejects(getStudentDashboard(young.id), (error: unknown) => {
      expectAuthError(error, "age_ineligible");
      return true;
    });
    await db
      .update(children)
      .set({
        dateOfBirth: childBefore.dateOfBirth,
        ageYears: childBefore.ageYears,
        ageGroupCode: childBefore.ageGroupCode,
      })
      .where(eq(children.id, young.id));
    console.log("✓ status, parent, consent, permission and age gates block every request");

    // 4. Dashboard, subjects and activities only expose age-appropriate catalog content.
    const expectations = [
      { child: little, ageGroup: "little_explorers", suffix: "little" },
      { child: young, ageGroup: "young_discoverers", suffix: "young" },
      { child: future, ageGroup: "future_innovators", suffix: "future" },
    ] as const;
    const subjectKeys = ["math", "sci", "lang", "art", "music", "social"];
    for (const expectation of expectations) {
      const identity = await getStudentIdentity(expectation.child.id);
      assert.equal(identity.ageGroup.code, expectation.ageGroup);
      assert.deepEqual(identity.eligibility, { minAge: 5, maxAge: 15 });
      const dashboard = await getStudentDashboard(expectation.child.id);
      const subjects = await getStudentSubjects(expectation.child.id);
      assert.ok(subjects.length >= subjectKeys.length);
      const pages = await Promise.all(subjects.map((subject) => getStudentSubject(expectation.child.id, subject.id)));
      const lessonsSeen = pages.flatMap((page) => page.lessons.map((lesson) => lesson.id));
      const quizzesSeen = pages.flatMap((page) => page.quizzes.map((quiz) => quiz.id));
      const expectedLessons = subjectKeys.map((key) => `l-${key}-${expectation.suffix}`);
      const expectedQuizzes = subjectKeys.map((key) => `qz-${key}-${expectation.suffix}`);
      for (const id of expectedLessons) assert.ok(lessonsSeen.includes(id), `${id} should be visible`);
      for (const id of expectedQuizzes) assert.ok(quizzesSeen.includes(id), `${id} should be visible`);
      const foreignSuffixes = ["little", "young", "future"].filter((key) => key !== expectation.suffix);
      for (const id of lessonsSeen) {
        assert.ok(
          foreignSuffixes.every((foreign) => !id.endsWith(`-${foreign}`)),
          `${id} must not be visible to ${expectation.ageGroup}`,
        );
      }
      assertNoSecrets(dashboard);
      console.log(`✓ ${expectation.ageGroup} sees only its own seeded lessons and quizzes`);
    }
    const youngGames = await getStudentGames(young.id);
    assert.ok(youngGames.some((game) => game.id === "game-maths-dash"));
    assert.ok(!youngGames.some((game) => game.id === "game-phonics-match"));
    assert.ok(!youngGames.some((game) => game.id === "game-algebra-sprint"));
    console.log("✓ game list is filtered by the student's age group");

    // 5. Real activity awards XP once and every returned value matches the database.
    const activityLogin = await loginStudent({ username: young.username, pin: "739481" });
    assert.equal(activityLogin.identity.id, young.id);

    const lesson = await getStudentLesson(young.id, "l-math-young");
    assert.ok(!JSON.stringify(lesson).includes("expectedAnswer"));
    const [lessonRow] = await db.select().from(lessons).where(eq(lessons.id, lesson.id)).limit(1);
    assert.ok(lessonRow);
    const exerciseRows = await db
      .select({ id: lessonExercises.id, expectedAnswer: lessonExercises.expectedAnswer })
      .from(lessonExercises)
      .where(eq(lessonExercises.lessonId, lesson.id));
    const exerciseAnswers = exerciseRows.map((exercise) => ({
      exerciseId: exercise.id,
      response: exercise.expectedAnswer?.split("|")[0]?.trim() || "test response",
    }));
    const expectedLessonXp = exerciseRows.length > 0
      && exerciseRows.every((exercise) => Boolean(exercise.expectedAnswer?.trim()))
      ? lessonRow.xpReward
      : 0;
    const lessonResult = await completeLesson(young.id, lesson.id, {
      progressPercent: 100,
      exerciseAnswers,
    });
    assert.equal(lessonResult.status, "completed");
    assert.equal(lessonResult.completed, true);
    assert.equal(lessonResult.progressPercent, 100);
    assert.equal(lessonResult.xpAwarded, expectedLessonXp);
    const [lessonProgressRow] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.childId, young.id), eq(lessonProgress.lessonId, lesson.id)))
      .limit(1);
    assert.ok(lessonProgressRow);
    assert.equal(lessonProgressRow.status, lessonResult.status);
    assert.equal(lessonProgressRow.progressPercent, lessonResult.progressPercent);
    assert.ok(lessonProgressRow.completedAt);
    assert.equal((await xpFor(young.id, "lesson", lesson.id)).length, 1);
    const repeatLesson = await completeLesson(young.id, lesson.id, {
      progressPercent: 100,
      exerciseAnswers,
    });
    assert.equal(repeatLesson.xpAwarded, 0);
    assert.equal(repeatLesson.achievementUnlocked, false);
    assert.equal((await xpFor(young.id, "lesson", lesson.id)).length, 1);
    assertNoSecrets(lessonResult);
    console.log("✓ lesson completion verifies exercises and awards eligible XP only once");

    const quiz = await getStudentQuiz(young.id, "qz-math-young");
    const [quizRow] = await db.select().from(quizzes).where(eq(quizzes.id, quiz.id)).limit(1);
    assert.ok(quizRow);
    const quizQuestions = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.quizId, quiz.id));
    assert.equal(quizQuestions.length, 3);
    const correctOptions = await db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, quizQuestions.map((question) => question.id)));
    const answers = quizQuestions.map((question) => {
      const correct = correctOptions.find(
        (option) => option.questionId === question.id && option.isCorrect,
      );
      assert.ok(correct, `No correct option in the database for ${question.id}`);
      return { questionId: question.id, optionId: correct.id };
    });
    const quizResult = await submitQuizAttempt(young.id, quiz.id, { answers });
    assert.equal(quizResult.score, 100);
    assert.equal(quizResult.correctAnswers, quizQuestions.length);
    assert.equal(quizResult.totalQuestions, quizQuestions.length);
    assert.equal(quizResult.passed, true);
    assert.equal(quizResult.xpAwarded, quizRow.xpReward);
    assert.ok(quizResult.certificate, "A 100% quiz must issue a certificate");
    assert.equal(quizResult.certificate.title, `${quizRow.title} mastery`);
    const [attemptRow] = await db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.id, quizResult.attemptId))
      .limit(1);
    assert.ok(attemptRow);
    assert.equal(attemptRow.score, quizResult.score);
    assert.equal(attemptRow.status, "completed");
    assert.ok(attemptRow.completedAt);
    const answerRows = await db
      .select()
      .from(studentAnswers)
      .where(eq(studentAnswers.quizAttemptId, quizResult.attemptId));
    assert.equal(answerRows.length, answers.length);
    assert.ok(answerRows.every((row) => row.isCorrect));
    const [certificateRow] = await db
      .select()
      .from(certificates)
      .where(and(eq(certificates.childId, young.id), eq(certificates.code, quizResult.certificate.code)))
      .limit(1);
    assert.ok(certificateRow);
    assert.equal(certificateRow.title, quizResult.certificate.title);
    // MySQL/TiDB timestamps are second-precision; the DTO keeps the in-memory
    // millisecond value, so compare at the database's precision.
    assert.ok(
      Math.abs(certificateRow.issuedAt.getTime() - new Date(quizResult.certificate.issuedAt).getTime()) <= 1000,
      "Certificate issuedAt must match the stored timestamp at database precision",
    );
    assert.equal((await xpFor(young.id, "quiz", quiz.id)).length, 1);
    const repeatQuiz = await submitQuizAttempt(young.id, quiz.id, { answers });
    assert.equal(repeatQuiz.xpAwarded, 0, "XP must only be awarded for the first pass");
    assert.equal(repeatQuiz.certificate?.code, quizResult.certificate.code);
    assert.equal(
      (await db.select().from(certificates).where(eq(certificates.childId, young.id))).length,
      1,
    );
    assertNoSecrets(quizResult);
    console.log("✓ quiz grading uses database options, awards first-pass XP and issues a certificate");

    const [gameRow] = await db.select().from(games).where(eq(games.code, "maths-dash")).limit(1);
    assert.ok(gameRow);
    const youngIdentity = await getStudentIdentity(young.id);
    const session = await startGameSession(youngIdentity, gameRow.id, { clientSessionId: `test-game-${young.id}` });
    const [gameSessionRow] = await db.select().from(gameSessions).where(eq(gameSessions.id, session.sessionId)).limit(1);
    assert.ok(gameSessionRow?.payload, "Game session must store its server-authored payload");
    const items = (gameSessionRow.payload as { items: Array<{ itemId: string; answer: string | string[] }> }).items;
    const gameAnswers = items.map((item) => ({ itemId: item.itemId, response: item.answer }));
    const gameResult = await submitGameSession(youngIdentity, { sessionId: session.sessionId, answers: gameAnswers });
    assert.equal(gameResult.score, 100);
    assert.equal(gameResult.xpAwarded, gameRow.rewardXp);
    const repeatGame = await submitGameSession(youngIdentity, { sessionId: session.sessionId, answers: [] });
    assert.equal(repeatGame.score, gameResult.score, "A replayed session must reuse the stored result");
    assert.equal(repeatGame.xpAwarded, 0, "XP must never be issued twice for one session");
    const [gameScoreRow] = await db
      .select()
      .from(gameScores)
      .where(and(eq(gameScores.childId, young.id), eq(gameScores.gameId, gameRow.id)))
      .limit(1);
    assert.ok(gameScoreRow);
    assert.equal(gameScoreRow.score, gameResult.score);
    assert.equal(gameScoreRow.xpAwarded, gameResult.xpAwarded);
    assert.equal((await xpFor(young.id, "game_session", session.sessionId)).length, 1);
    const gamesAfter = await getStudentGames(young.id);
    const played = gamesAfter.find((game) => game.id === gameRow.id);
    assert.equal(played?.bestScore, 100);
    assert.equal(played?.plays, 1);
    assertNoSecrets(gameResult);
    console.log("✓ game score and XP are graded on the server from an authored session");

    const achievementDtos = await getStudentAchievements(young.id);
    for (const code of ["first-steps", "quiz-ace", "perfect-score", "game-starter"]) {
      const [definition] = await db.select().from(achievements).where(eq(achievements.code, code)).limit(1);
      assert.ok(definition, `Missing seeded achievement ${code}`);
      const dto = achievementDtos.find((item) => item.id === definition.id);
      assert.ok(dto?.unlockedAt, `${code} should be unlocked by real activity`);
      const [unlocked] = await db
        .select()
        .from(studentAchievements)
        .where(and(eq(studentAchievements.childId, young.id), eq(studentAchievements.achievementId, definition.id)))
        .limit(1);
      assert.ok(unlocked);
      assert.equal(unlocked.unlockedAt.toISOString(), dto.unlockedAt);
    }
    console.log("✓ achievements unlock from real lesson, quiz and game activity");

    const finalDashboard = await getStudentDashboard(young.id);
    const level = await levelFor(young.id);
    const allXp = await db.select().from(xpTransactions).where(eq(xpTransactions.childId, young.id));
    assert.equal(finalDashboard.stats.xpTotal, level.xpTotal);
    assert.equal(level.xpTotal, allXp.reduce((sum, row) => sum + row.amount, 0));
    assert.equal(finalDashboard.stats.xpToNext, level.xpToNext);
    assert.equal(finalDashboard.stats.level, level.level);
    assert.equal(finalDashboard.stats.lessonsCompleted, 1);
    assert.equal(finalDashboard.stats.averageQuizScore, 100);
    assert.equal(finalDashboard.stats.achievements, achievementDtos.filter((item) => item.unlockedAt).length);
    assert.equal(finalDashboard.stats.certificates, 1);
    assert.equal((await getStudentCertificates(young.id)).length, 1);

    const today = startOfToday();
    const lessonRowsToday = (await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.childId, young.id)))
      .filter((row) => row.status === "completed" && row.completedAt && row.completedAt >= today);
    const quizRowsToday = (await db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.childId, young.id)))
      .filter((row) => row.status === "completed" && row.score >= 60 && row.completedAt && row.completedAt >= today);
    const gameRowsToday = (await db
      .select()
      .from(gameScores)
      .where(eq(gameScores.childId, young.id)))
      .filter((row) => row.playedAt >= today);
    const challengeRows = await db
      .select()
      .from(dailyChallenges)
      .where(eq(dailyChallenges.ageGroupCode, "young_discoverers"));
    for (const challenge of finalDashboard.dailyChallenges) {
      const [definition] = challengeRows.filter((row) => row.id === challenge.id);
      assert.ok(definition);
      const count = challenge.type === "lesson"
        ? lessonRowsToday.length
        : challenge.type === "quiz"
          ? quizRowsToday.length
          : gameRowsToday.length;
      assert.equal(challenge.progress, Math.min(count, challenge.targetValue));
      assert.equal(challenge.completed, count >= challenge.targetValue);
      assert.equal(challenge.rewardXp, definition.rewardXp);
      const [reward] = await xpFor(young.id, "daily_challenge", challenge.id);
      assert.ok(reward, `Daily challenge ${challenge.id} must award XP from the same activity`);
      assert.equal(reward.amount, challenge.rewardXp);
    }
    assertNoSecrets(finalDashboard);
    console.log("✓ dashboard stats and daily challenge progress derive from the same database activity");

    // 6. Phase 11 assessments, reward controls and modular games are all server-owned.
    assert.throws(
      () => validateQuestionConfig(quizQuestionBuilderSchema.parse({
        position: 1,
        prompt: "Pick the right answer.",
        questionType: "mcq",
        marks: 1,
        options: [{ content: "Only one option", isCorrect: true }],
        matches: [],
      })),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );
    assert.throws(
      () => validateQuestionConfig(quizQuestionBuilderSchema.parse({
        position: 1,
        prompt: "Match one pair.",
        questionType: "matching",
        marks: 1,
        options: [],
        matches: [{ promptText: "Bird", answerText: "Nest" }],
      })),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );
    console.log("✓ invalid question configurations are rejected before storage");

    const futureIdentity = await getStudentIdentity(future.id);
    const mixedQuizInput = quizBuilderSchema.parse({
      curriculumSubjectId: "curriculum-subject-mathematics",
      code: `phase11-mixed-${suffix}`,
      title: "Phase 11 Mixed Assessment",
      description: "Every supported question format in one assessment.",
      difficulty: 2,
      timeLimitSeconds: 300,
      passingScore: 60,
      minAge: 8,
      maxAge: 15,
      xpReward: 70,
      assessmentMode: "topic_assessment",
      topic: "Phase 11",
      shuffleQuestions: true,
      shuffleOptions: true,
      maxAttempts: 2,
      cooldownMinutes: 0,
      isPublished: true,
      sortOrder: 99,
      questions: [
        {
          position: 1,
          prompt: "What is 6 + 3?",
          explanation: "6 plus 3 equals 9.",
          questionType: "mcq",
          marks: 1,
          options: [{ content: "9", isCorrect: true }, { content: "8", isCorrect: false }],
          matches: [],
        },
        {
          position: 2,
          prompt: "A triangle has three sides.",
          explanation: "A triangle always has three straight sides.",
          questionType: "true_false",
          marks: 1,
          options: [{ content: "True", isCorrect: true }, { content: "False", isCorrect: false }],
          matches: [],
        },
        {
          position: 3,
          prompt: "Water freezes at ___ degrees Celsius.",
          explanation: "Water freezes at 0°C.",
          questionType: "fill_blank",
          marks: 1,
          options: [{ content: "0", isCorrect: true }],
          matches: [],
        },
        {
          position: 4,
          prompt: "Match each animal to its home.",
          explanation: "Birds live in nests and fish live in water.",
          questionType: "matching",
          marks: 1,
          options: [],
          matches: [
            { promptText: "Bird", answerText: "Nest" },
            { promptText: "Fish", answerText: "Water" },
          ],
        },
        {
          position: 5,
          prompt: "Why do plants need sunlight?",
          explanation: "Plants use sunlight to make food through photosynthesis.",
          questionType: "short_answer",
          marks: 1,
          options: [{ content: "photosynthesis", isCorrect: true }],
          matches: [],
        },
      ],
    });
    await assert.rejects(
      createQuizWithQuestions({ ...mixedQuizInput, curriculumSubjectId: "not-a-curriculum-subject" }),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
      "A quiz must reference an existing curriculum subject",
    );
    await assert.rejects(
      createQuizWithQuestions({ ...mixedQuizInput, minAge: 15, maxAge: 8 }),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
      "The quiz age range must be ordered",
    );
    await assert.rejects(
      createQuizWithQuestions({
        ...mixedQuizInput,
        questions: [
          { ...mixedQuizInput.questions[0]!, position: 1 },
          { ...mixedQuizInput.questions[1]!, position: 1 },
        ],
      }),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
      "Duplicate question positions must be rejected before the database sees them",
    );

    const mixedQuiz = await createQuizWithQuestions(mixedQuizInput);
    createdQuizIds.push(mixedQuiz.id);
    await assert.rejects(
      createQuizWithQuestions(mixedQuizInput),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
      "A duplicate quiz code must be rejected",
    );
    const [storedMixedQuiz] = await db.select().from(quizzes).where(eq(quizzes.id, mixedQuiz.id)).limit(1);
    assert.ok(storedMixedQuiz);
    assert.equal(storedMixedQuiz.assessmentMode, "topic_assessment");
    const storedQuestions = await db.select().from(questions).where(eq(questions.quizId, mixedQuiz.id));
    assert.equal(storedQuestions.length, 5);
    console.log("✓ a validated multi-format assessment is created with all five question types");

    const answersForAttempt = (attempt: Awaited<ReturnType<typeof startQuizAttempt>>, correct: boolean) =>
      attempt.questions.map((question) => {
        if (question.questionType === "mcq") {
          const content = correct ? "9" : "8";
          return { questionId: question.id, optionId: question.options.find((option) => option.content === content)!.id };
        }
        if (question.questionType === "true_false") {
          const content = correct ? "True" : "False";
          return { questionId: question.id, optionId: question.options.find((option) => option.content === content)!.id };
        }
        if (question.questionType === "fill_blank") {
          return { questionId: question.id, responseText: correct ? "0" : "100" };
        }
        if (question.questionType === "short_answer") {
          return { questionId: question.id, responseText: correct ? "photosynthesis" : "the sun" };
        }
        return {
          questionId: question.id,
          responseData: correct ? { Bird: "Nest", Fish: "Water" } : { Bird: "Water", Fish: "Nest" },
        };
      });

    const mixedAttempt = await startQuizAttempt(futureIdentity, mixedQuiz.id, {
      mode: "topic_assessment",
      idempotencyKey: `phase11-start-${suffix}`,
    });
    assert.equal(new Set(mixedAttempt.questionOrder).size, 5);
    assert.equal(mixedAttempt.timeLimitSeconds, 300);
    assert.ok(mixedAttempt.expiresAt);
    assert.ok(answersForAttempt(mixedAttempt, true).every((answer) => mixedAttempt.questionOrder.includes(answer.questionId)));
    assert.ok(mixedAttempt.questions.every((question) => !("isCorrect" in question)), "Attempts must not expose answer keys");
    const replayedStart = await startQuizAttempt(futureIdentity, mixedQuiz.id, {
      mode: "topic_assessment",
      idempotencyKey: `phase11-start-${suffix}`,
    });
    assert.equal(replayedStart.attemptId, mixedAttempt.attemptId);
    console.log("✓ attempts fix question order, timer and option order on the server and are idempotent");

    const mixedResult = await submitQuizAttemptByIdentity(futureIdentity, mixedAttempt.attemptId, {
      attemptId: mixedAttempt.attemptId,
      answers: answersForAttempt(mixedAttempt, true),
      durationSeconds: 42,
    });
    assert.equal(mixedResult.score, 100);
    assert.equal(mixedResult.correctAnswers, 5);
    assert.equal(mixedResult.totalQuestions, 5);
    assert.equal(mixedResult.passed, true);
    assert.equal(mixedResult.xpAwarded, mixedQuizInput.xpReward);
    assert.equal(mixedResult.details?.length, 5);
    assert.ok(mixedResult.details!.every((detail) => detail.isCorrect && detail.explanation && detail.correctAnswer));
    assert.ok(mixedResult.recommendations?.some((recommendation) => recommendation.includes("Great work")));
    assert.ok(mixedResult.badges?.some((badge) => badge.code === "perfect-thinker"));
    assert.equal(mixedResult.certificate?.title, "Phase 11 Mixed Assessment mastery");
    const storedResult = await getQuizAttemptResult(future.id, mixedAttempt.attemptId);
    assert.equal(storedResult?.score, 100);
    assert.equal(storedResult?.details?.length, 5);
    assert.equal((await xpFor(future.id, "quiz", mixedQuiz.id)).length, 1);
    console.log("✓ server grading produces detailed results, explanations, recommendations, XP and a certificate");

    const secondAttempt = await startQuizAttempt(futureIdentity, mixedQuiz.id, {
      mode: "practice",
      questionCount: 5,
      idempotencyKey: `phase11-second-${suffix}`,
    });
    await assert.rejects(
      submitQuizAttemptByIdentity(futureIdentity, secondAttempt.attemptId, {
        attemptId: secondAttempt.attemptId,
        answers: [{ questionId: secondAttempt.questions[0]!.id, optionId: "not-an-issued-option" }],
      }),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );
    const weakResult = await submitQuizAttemptByIdentity(futureIdentity, secondAttempt.attemptId, {
      attemptId: secondAttempt.attemptId,
      answers: answersForAttempt(secondAttempt, false),
    });
    assert.equal(weakResult.score, 0);
    assert.equal(weakResult.passed, false);
    assert.equal(weakResult.xpAwarded, 0, "A failed retry must never award XP");
    assert.equal(weakResult.certificate, null);
    assert.ok(weakResult.details!.some((detail) => !detail.isCorrect && detail.correctAnswer));
    assert.ok((weakResult.recommendations?.length ?? 0) > 0);
    assert.equal((await listQuizAttempts(future.id, mixedQuiz.id)).length, 2);
    await assert.rejects(
      startQuizAttempt(futureIdentity, mixedQuiz.id, { mode: "quiz" }),
      (error: unknown) => {
        expectAuthError(error, "too_many_attempts");
        return true;
      },
    );
    assert.equal((await xpFor(future.id, "quiz", mixedQuiz.id)).length, 1);
    console.log("✓ tampered answers, failed retries and maximum-attempt limits cannot award extra XP");

    const timedQuizInput = quizBuilderSchema.parse({
      curriculumSubjectId: "curriculum-subject-mathematics",
      code: `phase11-timed-${suffix}`,
      title: "Phase 11 Timed Check",
      difficulty: 1,
      timeLimitSeconds: 30,
      passingScore: 60,
      minAge: 8,
      maxAge: 15,
      xpReward: 40,
      assessmentMode: "quiz",
      topic: "Timing",
      isPublished: true,
      sortOrder: 100,
      questions: [{
        position: 1,
        prompt: "What is 6 + 3?",
        questionType: "mcq",
        marks: 1,
        options: [{ content: "9", isCorrect: true }, { content: "8", isCorrect: false }],
        matches: [],
      }],
    });
    const timedQuiz = await createQuizWithQuestions(timedQuizInput);
    createdQuizIds.push(timedQuiz.id);
    const timedAttempt = await startQuizAttempt(futureIdentity, timedQuiz.id, { mode: "quiz" });
    await db
      .update(quizAttempts)
      .set({ startedAt: new Date(Date.now() - 90_000) })
      .where(eq(quizAttempts.id, timedAttempt.attemptId));
    const timeoutResult = await submitQuizAttemptByIdentity(futureIdentity, timedAttempt.attemptId, {
      attemptId: timedAttempt.attemptId,
      answers: answersForAttempt(timedAttempt, true),
    });
    assert.equal(timeoutResult.timedOut, true);
    assert.equal(timeoutResult.score, 0);
    assert.equal(timeoutResult.passed, false);
    assert.equal(timeoutResult.xpAwarded, 0);
    console.log("✓ expired timers are enforced by the server even when every answer is correct");

    const resubmittedMixed = await submitQuizAttemptByIdentity(futureIdentity, mixedAttempt.attemptId, {
      attemptId: mixedAttempt.attemptId,
      answers: answersForAttempt(mixedAttempt, true),
      durationSeconds: 43,
    });
    assert.equal(resubmittedMixed.duplicate, true);
    assert.equal(resubmittedMixed.xpAwarded, 0);
    assert.equal((await xpFor(future.id, "quiz", mixedQuiz.id)).length, 1);
    console.log("✓ duplicate submission responses reuse the stored result without re-awarding XP");

    const resumeQuizInput = quizBuilderSchema.parse({
      curriculumSubjectId: "curriculum-subject-mathematics",
      code: `phase11-resume-${suffix}`,
      title: "Phase 11 Resume Check",
      difficulty: 1,
      passingScore: 60,
      minAge: 8,
      maxAge: 15,
      xpReward: 25,
      assessmentMode: "quiz",
      maxAttempts: 2,
      cooldownMinutes: 0,
      isPublished: true,
      sortOrder: 98,
      questions: [
        {
          position: 1,
          prompt: "What is 2 + 2?",
          questionType: "mcq",
          marks: 1,
          options: [{ content: "4", isCorrect: true }, { content: "3", isCorrect: false }],
          matches: [],
        },
      ],
    });
    const resumeQuiz = await createQuizWithQuestions(resumeQuizInput);
    createdQuizIds.push(resumeQuiz.id);
    const firstResumeAttempt = await startQuizAttempt(futureIdentity, resumeQuiz.id, {
      mode: "quiz",
      idempotencyKey: `phase11-resume-a-${suffix}`,
    });
    const resumedAttempt = await startQuizAttempt(futureIdentity, resumeQuiz.id, {
      mode: "quiz",
      idempotencyKey: `phase11-resume-b-${suffix}`,
    });
    assert.equal(resumedAttempt.attemptId, firstResumeAttempt.attemptId);
    const resumedAnswers = firstResumeAttempt.questions.map((question) => ({
      questionId: question.id,
      optionId: question.options.find((option) => option.content === "4")!.id,
    }));
    const resumedResult = await submitQuizAttemptByIdentity(futureIdentity, firstResumeAttempt.attemptId, {
      attemptId: firstResumeAttempt.attemptId,
      answers: resumedAnswers,
      durationSeconds: 5,
    });
    assert.equal(resumedResult.passed, true);
    console.log("✓ an unexpired in-progress attempt resumes with the same timer and answers stay graded");

    const expiredQuizInput = quizBuilderSchema.parse({
      curriculumSubjectId: "curriculum-subject-mathematics",
      code: `phase11-expired-${suffix}`,
      title: "Phase 11 Expired Check",
      difficulty: 1,
      timeLimitSeconds: 30,
      passingScore: 60,
      minAge: 8,
      maxAge: 15,
      xpReward: 25,
      assessmentMode: "quiz",
      maxAttempts: 1,
      cooldownMinutes: 0,
      isPublished: true,
      sortOrder: 97,
      questions: [
        {
          position: 1,
          prompt: "What is 6 + 3?",
          questionType: "mcq",
          marks: 1,
          options: [{ content: "9", isCorrect: true }, { content: "8", isCorrect: false }],
          matches: [],
        },
      ],
    });
    const expiredQuiz = await createQuizWithQuestions(expiredQuizInput);
    createdQuizIds.push(expiredQuiz.id);
    const firstExpiredAttempt = await startQuizAttempt(futureIdentity, expiredQuiz.id, { mode: "quiz" });
    await db
      .update(quizAttempts)
      .set({ startedAt: new Date(Date.now() - 90_000) })
      .where(eq(quizAttempts.id, firstExpiredAttempt.attemptId));
    const secondExpiredAttempt = await startQuizAttempt(futureIdentity, expiredQuiz.id, {
      mode: "quiz",
      idempotencyKey: `phase11-expired-start-${suffix}`,
    });
    assert.notEqual(secondExpiredAttempt.attemptId, firstExpiredAttempt.attemptId);
    const expiredAnswers = [
      {
        questionId: secondExpiredAttempt.questions[0]!.id,
        optionId: secondExpiredAttempt.questions[0]!.options.find((option) => option.content === "9")!.id,
      },
    ];
    const expiredResult = await submitQuizAttemptByIdentity(futureIdentity, secondExpiredAttempt.attemptId, {
      attemptId: secondExpiredAttempt.attemptId,
      answers: expiredAnswers,
      durationSeconds: 5,
    });
    assert.equal(expiredResult.passed, true);
    await assert.rejects(
      startQuizAttempt(futureIdentity, expiredQuiz.id, { mode: "quiz" }),
      (error: unknown) => {
        expectAuthError(error, "too_many_attempts");
        return true;
      },
      "Only completed attempts should consume the maximum-attempt allowance",
    );
    console.log("✓ abandoned and expired attempts no longer consume the attempt allowance");

    const replaceQuizInput = quizBuilderSchema.parse({
      curriculumSubjectId: "curriculum-subject-mathematics",
      code: `phase11-replace-${suffix}`,
      title: "Phase 11 Replace Check",
      difficulty: 1,
      passingScore: 60,
      minAge: 8,
      maxAge: 15,
      xpReward: 25,
      assessmentMode: "quiz",
      maxAttempts: 2,
      cooldownMinutes: 0,
      isPublished: true,
      sortOrder: 96,
      questions: [
        {
          position: 1,
          prompt: "What is 2 + 2?",
          questionType: "mcq",
          marks: 1,
          options: [{ content: "4", isCorrect: true }, { content: "3", isCorrect: false }],
          matches: [],
        },
      ],
    });
    const replaceQuiz = await createQuizWithQuestions(replaceQuizInput);
    createdQuizIds.push(replaceQuiz.id);
    await replaceQuizQuestions(replaceQuiz.id, [
      {
        position: 1,
        prompt: "What is 5 + 5?",
        questionType: "mcq",
        marks: 1,
        options: [{ content: "10", isCorrect: true }, { content: "9", isCorrect: false }],
        matches: [],
      },
    ]);
    const replacedAttempt = await startQuizAttempt(futureIdentity, replaceQuiz.id, { mode: "quiz" });
    assert.equal(replacedAttempt.questions[0]!.prompt, "What is 5 + 5?");
    await assert.rejects(
      () => replaceQuizQuestions(replaceQuiz.id, []),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
      "An empty replacement set must be rejected before the database sees it",
    );
    await assert.rejects(
      () => replaceQuizQuestions(replaceQuiz.id, replaceQuizInput.questions),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
      "The question replacement guard must reject further edits once an attempt exists",
    );
    const storedReplacedResult = await getQuizAttemptResult(future.id, replacedAttempt.attemptId);
    assert.equal(storedReplacedResult?.details?.length, 1);
    assert.equal(storedReplacedResult?.details?.[0]?.prompt, "What is 5 + 5?");

    const duplicatedQuiz = await duplicateQuizForDeveloper(mixedQuiz.id);
    createdQuizIds.push(duplicatedQuiz.id);
    const [storedDuplicatedQuiz] = await db.select().from(quizzes).where(eq(quizzes.id, duplicatedQuiz.id)).limit(1);
    assert.ok(storedDuplicatedQuiz);
    assert.equal(storedDuplicatedQuiz.isPublished, false);
    assert.notEqual(storedDuplicatedQuiz.code, mixedQuizInput.code);
    const duplicatedAttempts = await db.select().from(quizAttempts).where(eq(quizAttempts.quizId, duplicatedQuiz.id));
    assert.equal(duplicatedAttempts.length, 0);
    const duplicatedQuestions = await db.select().from(questions).where(eq(questions.quizId, duplicatedQuiz.id));
    assert.equal(duplicatedQuestions.length, 5);
    const duplicatedOptions = await db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, duplicatedQuestions.map((question) => question.id)));
    assert.ok(duplicatedOptions.length > 0);
    console.log("✓ locked quizzes can be duplicated into a fresh unpublished question set");

    const manualReference = `phase11-manual-${suffix}`;
    const firstManualReward = await awardReward({
      childId: future.id,
      actionKey: "phase11_test",
      referenceType: "phase11_test",
      referenceId: manualReference,
      referenceKey: `phase11-test:${future.id}:${manualReference}`,
      xp: 17,
      stars: 2,
      reason: "phase11_test",
      enforceDailyCap: false,
    });
    assert.equal(firstManualReward.xpAwarded, 17);
    assert.equal(firstManualReward.starsAwarded, 2);
    assert.equal(firstManualReward.duplicate, false);
    const duplicateManualReward = await awardReward({
      childId: future.id,
      actionKey: "phase11_test",
      referenceType: "phase11_test",
      referenceId: manualReference,
      referenceKey: `phase11-test:${future.id}:${manualReference}`,
      xp: 17,
      stars: 2,
      reason: "phase11_test",
      enforceDailyCap: false,
    });
    assert.equal(duplicateManualReward.xpAwarded, 0);
    assert.equal(duplicateManualReward.duplicate, true);
    assert.equal((await xpFor(future.id, "phase11_test", manualReference)).length, 1);
    const ledger = await verifyXpLedger(future.id);
    assert.equal(ledger.valid, true, `XP ledger verification failed at ${ledger.brokenAt ?? "unknown"}`);
    console.log("✓ XP is ledger-backed, hash-chain verified and idempotent per reference key");

    // Several grants inside one second must still form a single ordered chain.
    for (const label of ["a", "b", "c"]) {
      const referenceId = `phase11-rapid-${label}-${suffix}`;
      const rapidReward = await awardReward({
        childId: future.id,
        actionKey: "phase11_test",
        referenceType: "phase11_test",
        referenceId,
        referenceKey: `phase11-test:${future.id}:${referenceId}`,
        xp: 1,
        reason: "phase11_test",
        enforceDailyCap: false,
      });
      assert.equal(rapidReward.duplicate, false);
    }
    const rapidLedger = await verifyXpLedger(future.id);
    assert.equal(rapidLedger.valid, true, `Rapid grants broke the XP chain at ${rapidLedger.brokenAt ?? "unknown"}`);
    console.log("✓ rapid consecutive grants keep a single, verifiable XP hash chain");

    const [futureGameChallenge] = await db
      .select()
      .from(dailyChallenges)
      .where(eq(dailyChallenges.code, "game-a-day-future"))
      .limit(1);
    assert.ok(futureGameChallenge);
    const claimDay = "2001-01-01";
    const firstClaim = await claimDailyChallenge({
      childId: future.id,
      challengeId: futureGameChallenge.id,
      xp: futureGameChallenge.rewardXp,
      stars: futureGameChallenge.rewardStars,
      day: claimDay,
    });
    assert.equal(firstClaim.claimed, true);
    const duplicateClaim = await claimDailyChallenge({
      childId: future.id,
      challengeId: futureGameChallenge.id,
      xp: futureGameChallenge.rewardXp,
      stars: futureGameChallenge.rewardStars,
      day: claimDay,
    });
    assert.equal(duplicateClaim.claimed, false);
    assert.equal(duplicateClaim.xpAwarded, 0);
    console.log("✓ daily challenge rewards can only be claimed once per child and day");

    const certificateReference = `phase11-certificate-${suffix}`;
    const testCertificate = await issueCertificate({
      childId: future.id,
      templateCode: "quiz_mastery",
      referenceKey: certificateReference,
      title: "Phase 11 Test Certificate",
    });
    assert.ok(testCertificate);
    const repeatedCertificate = await issueCertificate({
      childId: future.id,
      templateCode: "quiz_mastery",
      referenceKey: certificateReference,
      title: "Phase 11 Test Certificate",
    });
    assert.deepEqual(repeatedCertificate, testCertificate);
    assert.equal((await db.select().from(certificates).where(eq(certificates.referenceKey, certificateReference))).length, 1);
    console.log("✓ certificates are generated from templates once per reference key");

    const littleIdentity = await getStudentIdentity(little.id);
    const engineCases = [
      { code: "number-hunt", engine: "maths-challenge", identity: littleIdentity },
      { code: "phonics-match", engine: "word-matching", identity: littleIdentity },
      { code: "picture-puzzle", engine: "memory-cards", identity: littleIdentity },
      { code: "science-sorter", engine: "science-challenge", identity: youngIdentity },
      { code: "logic-arena", engine: "pattern-recognition", identity: futureIdentity },
      { code: "code-builder", engine: "coding-logic", identity: futureIdentity },
    ] as const;
    for (const testCase of engineCases) {
      const [game] = await db.select().from(games).where(eq(games.code, testCase.code)).limit(1);
      assert.ok(game, `Missing seeded game ${testCase.code}`);
      assert.equal(engineForGame(game.gameType), testCase.engine);
      const session = await startGameSession(testCase.identity, game.id, {
        clientSessionId: `phase11-${testCase.code}-${suffix}`,
      });
      assert.equal(session.engine, testCase.engine);
      assert.equal(session.ageBand, ageBand(testCase.identity.ageYears));
      assert.ok(session.items.length > 0);
      assert.ok(session.items.every((item) => !("answer" in item)), "Game sessions must not expose answers");
      const [storedSession] = await db
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.id, session.sessionId))
        .limit(1);
      assert.ok(storedSession);
      const storedItems = (storedSession.payload as { items: Array<{ itemId: string; answer: string | string[] }> }).items;
      const gameAnswers = storedItems.map((item) => ({ itemId: item.itemId, response: item.answer }));
      const gameResult = await submitGameSession(testCase.identity, {
        sessionId: session.sessionId,
        answers: gameAnswers,
      });
      assert.equal(gameResult.score, 100, `${testCase.engine} should grade a perfect round`);
      assert.equal(gameResult.correctCount, gameResult.totalCount);
      assert.equal(gameResult.xpAwarded, game.rewardXp);
      assert.equal(gameResult.starsAwarded, 1);
      const gameReplay = await submitGameSession(testCase.identity, {
        sessionId: session.sessionId,
        answers: [],
      });
      assert.equal(gameReplay.score, 100);
      assert.equal(gameReplay.xpAwarded, 0, "A replayed game must never award XP twice");
    }
    assert.deepEqual([ageBand(6), ageBand(10), ageBand(14)], ["5-7", "8-11", "12-15"]);
    console.log("✓ all six game engines generate age-banded, server-graded sessions without replay XP");

    const rewardDashboard = await getRewardDashboard(futureIdentity);
    assert.equal(rewardDashboard.ledger.valid, true);
    assert.ok(rewardDashboard.badges.some((badge) => badge.code === "perfect-thinker" && badge.unlockedAt));
    assert.ok(rewardDashboard.transactions.some((transaction) => transaction.referenceType === "quiz" && transaction.referenceId === mixedQuiz.id));
    assert.ok(rewardDashboard.transactions.some((transaction) => transaction.referenceType === "phase11_test" && transaction.referenceId === manualReference));
    assertNoSecrets(rewardDashboard);
    console.log("✓ reward dashboard reports ledger-backed XP, badges, streaks and transactions");

    // 7. Child logout only revokes the child session.
    const parentSession = await loginParent({ email: parent.email, password });
    assert.ok(await getSessionUser(parentSession.token));
    assert.equal(await getChildSessionChildId(parentSession.token), null);
    assert.equal(await getSessionUser(activityLogin.token), null);
    await logoutStudent(activityLogin.token);
    assert.equal(await getChildSessionChildId(activityLogin.token), null);
    assert.ok(await getSessionUser(parentSession.token), "Child logout must not revoke the parent session");
    assert.equal((await db.select().from(childSessions).where(eq(childSessions.tokenHash, hashToken(activityLogin.token)))).length, 0);
    console.log("✓ child logout revokes only the child session");

    // 8. The tutor remains available with built-in config defaults when a provider key exists.
    await updateChildPermissions(parent.id, young.id, {
      aiTutorEnabled: true,
      lessonsEnabled: true,
      quizzesEnabled: true,
      gamesEnabled: true,
    });
    const aiEnvironment = {
      AI_PROVIDER: process.env.AI_PROVIDER,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GROQ_API_KEY: process.env.GROQ_API_KEY,
      MAKENNA_AI_API_KEY: process.env.MAKENNA_AI_API_KEY,
    };
    try {
      delete process.env.AI_PROVIDER;
      delete process.env.GEMINI_API_KEY;
      delete process.env.GROQ_API_KEY;
      delete process.env.MAKENNA_AI_API_KEY;
      const unconfiguredTutor = await getStudentAiTutorData(young.id);
      assert.equal(unconfiguredTutor.available, false);
      assert.equal(unconfiguredTutor.conversation, null);
      assertNoSecrets(unconfiguredTutor);
      await assert.rejects(
        sendStudentAiMessage(young.id, { message: "Explain fractions." }),
        (error: unknown) => {
          expectAuthError(error, "not_configured");
          return true;
        },
      );
      assert.equal((await db.select().from(aiConversations).where(eq(aiConversations.childId, young.id))).length, 0);
      console.log("✓ AI tutor reports unconfigured and never calls an external API");

      process.env.AI_PROVIDER = "makenna";
      process.env.MAKENNA_AI_API_KEY = "test-provider-configured-without-calling-it";
      const configuredTutor = await getStudentAiTutorData(young.id);
      assert.equal(configuredTutor.available, true);
      assert.equal(typeof configuredTutor.modelName, "string");
      assert.ok(configuredTutor.modelName);
      console.log("✓ enabled child tutor is available with missing optional prompt/model rows");
    } finally {
      for (const [key, value] of Object.entries(aiEnvironment)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await updateChildPermissions(parent.id, young.id, {
        aiTutorEnabled: permissionsBefore.aiTutorEnabled,
        lessonsEnabled: permissionsBefore.lessonsEnabled,
        quizzesEnabled: permissionsBefore.quizzesEnabled,
        gamesEnabled: permissionsBefore.gamesEnabled,
      });
    }

    // 9. Updating a child profile with a new PIN also revokes child sessions.
    const beforePinUpdate = await loginStudent({ username: young.username, pin: "739481" });
    assert.equal(await getChildSessionChildId(beforePinUpdate.token), young.id);
    await updateChild(parent.id, young.id, {
      ...profileFromChild(young),
      pin: "816342",
      confirmPin: "816342",
    });
    assert.equal(await getChildSessionChildId(beforePinUpdate.token), null);
    assert.ok(await getSessionUser(parentSession.token));
    await loginStudent({ username: young.username, pin: "816342" });
    await assert.rejects(
      loginStudent({ username: young.username, pin: "739481" }),
      (error: unknown) => {
        expectAuthError(error, "invalid_credentials");
        return true;
      },
    );
    console.log("✓ updating the child PIN revokes child sessions but leaves the parent session intact");
  } finally {
    await cleanup();
  }

  console.log("\nAll student-portal tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nStudent-portal test failed:", error);
    process.exitCode = 1;
    process.exit(1);
  });
