import "../lib/db/env";

import assert from "node:assert/strict";

import { and, eq, inArray, like, or } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  auditLogs,
  certificates,
  childCredentials,
  childSessions,
  children,
  dailyChallengeClaims,
  gameScores,
  gameSessions,
  games,
  lessonExercises,
  lessonProgress,
  lessons,
  parentConsents,
  parentProfiles,
  questionOptions,
  questions,
  quizAttempts,
  quizzes,
  studentAchievements,
  studentAnswers,
  studentBadges,
  studentLevels,
  studentStreaks,
  users,
  xpTransactions,
} from "@/lib/db/schema";
import { yearsAgoIso } from "@/lib/parent/age";
import type { ChildCreateInput } from "@/lib/validation/parent";
import { registerParent, verifyEmail } from "@/services/auth";
import { createChild } from "@/services/parent";
import { getStudentQuiz } from "@/services/student";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * End-to-end student portal checks against a running dev server.
 *
 *   npm run dev -- -p 3100
 *   TEST_BASE_URL=http://localhost:3100 npm run test:student:http
 */
const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const suffix = Date.now().toString(36);
const emailPrefix = `student-http-test-${suffix}`;
const parentPassword = "Violet-Tiger-42!Lab";
const childPin = "482913";
const createdUserIds: string[] = [];
const createdChildIds: string[] = [];

class Jar {
  private values = new Map<string, string>();

  absorb(response: Response): void {
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      if (index > -1) {
        this.values.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
      }
    }
  }

  get(name: string): string | undefined {
    return this.values.get(name);
  }

  addParentSessionFrom(other: Jar): void {
    const token = other.get("makenna_session");
    if (token) this.values.set("makenna_session", token);
  }

  remove(name: string): void {
    this.values.delete(name);
  }

  header(): string {
    return [...this.values].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

async function captureLink(run: () => Promise<unknown>): Promise<string> {
  const original = console.warn;
  const lines: string[] = [];
  console.warn = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await run();
  } finally {
    console.warn = original;
  }
  const line = lines.find((value) => value.includes("Link: "));
  assert.ok(line, "Expected a development email link");
  const token = new URL(line.split("Link: ")[1]!.trim()).searchParams.get("token");
  assert.ok(token);
  return token;
}

async function request(
  jar: Jar | null,
  path: string,
  body?: unknown,
  csrfToken?: string,
  method: "POST" | "PATCH" = "POST",
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (jar?.header()) headers.Cookie = jar.header();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrfToken) headers["X-CSRF-Token"] = csrfToken;
  return fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
}

async function json(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

function assertNoSecrets(value: unknown): void {
  const serialised = JSON.stringify(value);
  assert.ok(serialised);
  assert.doesNotMatch(
    serialised,
    /pinHash|passwordHash|tokenHash|pin_hash|password_hash|token_hash|\$argon2id\$/i,
  );
}

async function createVerifiedParent(tag: string): Promise<{ id: string; email: string }> {
  const email = `${emailPrefix}-${tag}@example.com`;
  const token = await captureLink(() =>
    registerParent({
      fullName: `HTTP Student Parent ${tag}`,
      email,
      password: parentPassword,
      confirmPassword: parentPassword,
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

async function createChildFor(username: string): Promise<{ id: string; username: string }> {
  const parent = createdUserIds[0]!;
  const input: ChildCreateInput = {
    firstName: "Safari",
    lastName: "HTTP",
    dateOfBirth: yearsAgoIso(10),
    schoolClass: "Basic 5",
    learningInterests: ["maths", "science"],
    avatarId: "emerald",
    username,
    pin: childPin,
    confirmPin: childPin,
    consent: true,
  };
  const child = await createChild(parent, input);
  createdChildIds.push(child.id);
  return { id: child.id, username: child.username };
}

async function csrfJar(): Promise<{ jar: Jar; csrfToken: string }> {
  const response = await request(null, "/api/auth/csrf");
  assert.equal(response.status, 200);
  const body = await json(response);
  const csrfToken = body.csrfToken;
  assert.ok(typeof csrfToken === "string" && csrfToken.length > 0);
  assert.match(response.headers.getSetCookie().join(" | "), /makenna_csrf=/);
  const jar = new Jar();
  jar.absorb(response);
  assertNoSecrets(body);
  return { jar, csrfToken };
}

async function loginParentHttp(email: string): Promise<{ jar: Jar; csrfToken: string }> {
  const { jar, csrfToken } = await csrfJar();
  const response = await request(jar, "/api/auth/login", {
    email,
    password: parentPassword,
  }, csrfToken);
  assert.equal(response.status, 200);
  jar.absorb(response);
  assertNoSecrets(await json(response));
  assert.match(response.headers.getSetCookie().join(" | "), /makenna_session=/);
  return { jar, csrfToken };
}

async function loginChildHttp(
  username: string,
  pin: string,
): Promise<{ jar: Jar; csrfToken: string }> {
  const { jar, csrfToken } = await csrfJar();
  const response = await request(jar, "/api/student/login", { username, pin }, csrfToken);
  assert.equal(response.status, 200);
  jar.absorb(response);
  // Keep the returned jar child-only so cross-portal checks stay meaningful.
  jar.remove("makenna_session");
  const body = await json(response);
  assertNoSecrets(body);
  assert.equal(body.ok, true);
  assert.match(response.headers.getSetCookie().join(" | "), /makenna_child_session=/);
  assert.match(response.headers.getSetCookie().join(" | "), /HttpOnly/i);
  assert.match(response.headers.getSetCookie().join(" | "), /SameSite=Lax/i);
  return { jar, csrfToken };
}

async function cleanup(): Promise<void> {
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
  console.log("Running student portal HTTP tests…\n");

  // Remove leftovers from an interrupted previous run with the same prefix.
  await db.delete(users).where(like(users.email, `${emailPrefix}%`));

  try {
    // 1. Anonymous student sign-in, stale cookies and cross-session isolation.
    const anonymousApi = await request(null, "/api/student/me");
    assert.equal(anonymousApi.status, 307);
    assert.match(anonymousApi.headers.get("location") ?? "", /\/student\/login\?next=%2Fapi%2Fstudent%2Fme/);
    const anonymousPage = await request(null, "/student/dashboard");
    assert.equal(anonymousPage.status, 307);
    assert.match(anonymousPage.headers.get("location") ?? "", /\/student\/login\?next=%2Fstudent%2Fdashboard/);

    const anonymousStudentLogin = await request(null, "/student/login?pwa=1");
    assert.equal(anonymousStudentLogin.status, 200);
    assert.match(await anonymousStudentLogin.text(), /Warming up your learning lab/);
    const anonymousLogin = await csrfJar();
    const anonymousStudentLoginApi = await request(anonymousLogin.jar, "/api/student/login", {
      username: "anyone",
      pin: "000000",
    }, anonymousLogin.csrfToken);
    assert.equal(anonymousStudentLoginApi.status, 400);
    assert.equal(anonymousStudentLoginApi.headers.getSetCookie().length, 0);
    const invalidLogin = await json(anonymousStudentLoginApi);
    assert.equal((invalidLogin.error as { message?: string }).message, "Invalid username or PIN.");
    console.log("✓ student login page is public, invalid credentials are rejected, and PWA state is preserved");

    const stale = new Jar();
    stale.absorb(new Response(null, {
      headers: { "set-cookie": "makenna_child_session=not-a-valid-session; Path=/" },
    }));
    const staleApi = await request(stale, "/api/student/me");
    assert.equal(staleApi.status, 401);
    assertNoSecrets(await json(staleApi));
    console.log("✓ anonymous student requests redirect and stale child sessions return 401");

    const parent = await createVerifiedParent("a");
    const parentSession = await loginParentHttp(parent.email);
    const child = await createChildFor(`learner${suffix}`);
    const childJars = await csrfJar();
    const wrongLogin = await request(childJars.jar, "/api/student/login", {
      username: child.username,
      pin: "000000",
    }, childJars.csrfToken);
    assert.equal(wrongLogin.status, 400);
    assertNoSecrets(await json(wrongLogin));
    assert.equal(wrongLogin.headers.getSetCookie().length, 0);
    console.log("✓ wrong child PIN is rejected without setting a session cookie");

    const missingCsrf = await csrfJar();
    const noCsrf = await request(missingCsrf.jar, "/api/student/login", {
      username: child.username,
      pin: childPin,
    });
    assert.equal(noCsrf.status, 403);
    assertNoSecrets(await json(noCsrf));
    console.log("✓ student login requires a valid double-submit CSRF token");

    const childSession = await loginChildHttp(child.username, childPin);
    const parentToStudent = await request(parentSession.jar, "/api/student/me");
    assert.equal(parentToStudent.status, 307);
    assert.match(parentToStudent.headers.get("location") ?? "", /\/student\/login\?next=%2Fapi%2Fstudent%2Fme/);
    const childToParent = await request(childSession.jar, "/api/parent/children");
    assert.equal(childToParent.status, 307);
    assert.match(childToParent.headers.get("location") ?? "", /\/login\?next=%2Fapi%2Fparent%2Fchildren/);
    console.log("✓ parent and child cookies cannot access each other's portals");

    // 2. Hash-free identity and dashboard values come from the database.
    const me = await request(childSession.jar, "/api/student/me");
    assert.equal(me.status, 200);
    const meBody = await json(me);
    assertNoSecrets(meBody);
    const identity = meBody.identity as Record<string, unknown>;
    assert.equal(identity.id, child.id);
    assert.equal(identity.username, child.username);
    assert.equal((identity.ageGroup as Record<string, unknown>).code, "young_discoverers");
    const [levelBefore] = await db.select().from(studentLevels).where(eq(studentLevels.childId, child.id)).limit(1);
    assert.ok(levelBefore);

    const dashboardBefore = await request(childSession.jar, "/api/student/dashboard");
    assert.equal(dashboardBefore.status, 200);
    const dashboardBodyBefore = await json(dashboardBefore);
    assertNoSecrets(dashboardBodyBefore);
    const statsBefore = (dashboardBodyBefore.dashboard as Record<string, unknown>).stats as Record<string, unknown>;
    assert.equal(statsBefore.xpTotal, levelBefore.xpTotal);
    assert.ok(
      ((dashboardBodyBefore.dashboard as Record<string, unknown>).continueLearning as unknown[]).some((item) => {
        const lesson = item as Record<string, unknown>;
        return lesson.id === "l-math-young";
      }),
    );
    console.log("✓ /api/student/me and /api/student/dashboard return DB-driven, hash-free data");

    // 3. Learning actions persist real rows and matching XP.
    const [lessonRow] = await db.select().from(lessons).where(eq(lessons.id, "l-math-young")).limit(1);
    assert.ok(lessonRow);
    const exerciseRows = await db
      .select({ id: lessonExercises.id, expectedAnswer: lessonExercises.expectedAnswer })
      .from(lessonExercises)
      .where(eq(lessonExercises.lessonId, lessonRow.id));
    const exerciseAnswers = exerciseRows.map((exercise) => ({
      exerciseId: exercise.id,
      response: exercise.expectedAnswer?.split("|")[0]?.trim() || "test response",
    }));
    const expectedLessonXp = exerciseRows.length > 0
      && exerciseRows.every((exercise) => Boolean(exercise.expectedAnswer?.trim()))
      ? lessonRow.xpReward
      : 0;
    const lessonResponse = await request(childSession.jar, "/api/student/lessons/l-math-young/complete", {
      progressPercent: 100,
      exerciseAnswers,
    }, childSession.csrfToken);
    assert.equal(lessonResponse.status, 200);
    const lessonBody = await json(lessonResponse);
    assertNoSecrets(lessonBody);
    const lessonResult = lessonBody.result as Record<string, unknown>;
    assert.equal(lessonResult.completed, true);
    assert.equal(lessonResult.xpAwarded, expectedLessonXp);
    const [lessonProgressRow] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.childId, child.id), eq(lessonProgress.lessonId, lessonRow.id)))
      .limit(1);
    assert.ok(lessonProgressRow);
    assert.equal(lessonProgressRow.status, lessonResult.status);
    assert.equal(lessonProgressRow.progressPercent, lessonResult.progressPercent);
    const lessonXp = await db
      .select()
      .from(xpTransactions)
      .where(and(
        eq(xpTransactions.childId, child.id),
        eq(xpTransactions.referenceType, "lesson"),
        eq(xpTransactions.referenceId, lessonRow.id),
      ));
    assert.equal(lessonXp.length, expectedLessonXp > 0 ? 1 : 0);
    if (expectedLessonXp > 0) assert.equal(lessonXp[0]!.amount, expectedLessonXp);
    console.log("✓ lesson completion persists progress and XP that match the response");

    const quiz = await getStudentQuiz(child.id, "qz-math-young");
    const [quizRow] = await db.select().from(quizzes).where(eq(quizzes.id, quiz.id)).limit(1);
    assert.ok(quizRow);
    assert.equal(quiz.xpReward, quizRow.xpReward);
    const quizQuestions = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.quizId, quiz.id));
    const correctOptions = await db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, quizQuestions.map((question) => question.id)));
    const answers = quizQuestions.map((question) => {
      const correct = correctOptions.find(
        (option) => option.questionId === question.id && option.isCorrect,
      );
      assert.ok(correct);
      return { questionId: question.id, optionId: correct.id };
    });
    const quizResponse = await request(childSession.jar, `/api/student/quizzes/${quiz.id}/attempt`, {
      answers,
    }, childSession.csrfToken);
    assert.equal(quizResponse.status, 200);
    const quizBody = await json(quizResponse);
    assertNoSecrets(quizBody);
    const quizResult = quizBody.result as Record<string, unknown>;
    assert.equal(quizResult.score, 100);
    assert.equal(quizResult.xpAwarded, quizRow.xpReward);
    const [attemptRow] = await db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.id, quizResult.attemptId as string))
      .limit(1);
    assert.ok(attemptRow);
    assert.equal(attemptRow.score, quizResult.score);
    const answerRows = await db
      .select()
      .from(studentAnswers)
      .where(eq(studentAnswers.quizAttemptId, attemptRow.id));
    assert.equal(answerRows.length, answers.length);
    assert.ok(answerRows.every((row) => row.isCorrect));
    const certificate = quizResult.certificate as Record<string, unknown> | null;
    assert.ok(certificate);
    const [certificateRow] = await db
      .select()
      .from(certificates)
      .where(and(eq(certificates.childId, child.id), eq(certificates.code, certificate.code as string)))
      .limit(1);
    assert.ok(certificateRow);
    assert.equal(certificateRow.title, certificate.title);
    assert.equal((await db
      .select()
      .from(xpTransactions)
      .where(and(
        eq(xpTransactions.childId, child.id),
        eq(xpTransactions.referenceType, "quiz"),
        eq(xpTransactions.referenceId, quiz.id),
      ))).length, 1);
    console.log("✓ quiz answers from the detail API are graded against the database");

    // 3b. Server-owned attempts expose no answer keys and cannot be replayed for XP.
    const startAttempt = async (idempotencyKey: string) => {
      const response = await request(childSession.jar, `/api/student/quizzes/${quiz.id}/start`, {
        mode: "quiz",
        idempotencyKey,
      }, childSession.csrfToken);
      assert.equal(response.status, 200);
      const body = await json(response);
      assertNoSecrets(body);
      const attempt = body.attempt as Record<string, unknown>;
      assert.ok(!JSON.stringify(attempt).includes("isCorrect"), "Attempt DTO must not expose answer keys");
      return attempt;
    };
    const serverAttempt = await startAttempt(`http-attempt-${suffix}`);
    const serverAttemptId = serverAttempt.attemptId as string;
    assert.ok(serverAttemptId);
    const repeatedStart = await startAttempt(`http-attempt-${suffix}`);
    assert.equal(repeatedStart.attemptId, serverAttemptId);
    const serverAnswers = (serverAttempt.questions as Array<{ id: string }>).map((question) => {
      const correct = correctOptions.find((option) => option.questionId === question.id && option.isCorrect);
      assert.ok(correct);
      return { questionId: question.id, optionId: correct.id };
    });
    const submitAttempt = await request(childSession.jar, `/api/student/quizzes/attempts/${serverAttemptId}/submit`, {
      answers: serverAnswers,
    }, childSession.csrfToken);
    assert.equal(submitAttempt.status, 200);
    const submittedBody = await json(submitAttempt);
    assertNoSecrets(submittedBody);
    const submittedResult = submittedBody.result as Record<string, unknown>;
    assert.equal(submittedResult.score, 100);
    assert.equal(submittedResult.xpAwarded, 0, "A second pass must not award XP twice");
    assert.equal((submittedResult.details as unknown[]).length, serverAnswers.length);
    const storedAttemptResult = await request(childSession.jar, `/api/student/quizzes/attempts/${serverAttemptId}`);
    assert.equal(storedAttemptResult.status, 200);
    const storedResultBody = await json(storedAttemptResult);
    assertNoSecrets(storedResultBody);
    assert.equal((storedResultBody.result as Record<string, unknown>).score, 100);
    const replaySubmit = await request(childSession.jar, `/api/student/quizzes/attempts/${serverAttemptId}/submit`, {
      answers: [],
    }, childSession.csrfToken);
    assert.equal(replaySubmit.status, 200);
    const replayedResult = ((await json(replaySubmit)).result) as Record<string, unknown>;
    assert.equal(replayedResult.score, 100);
    assert.equal(replayedResult.xpAwarded, 0);
    const invalidAttempt = await startAttempt(`http-invalid-${suffix}`);
    const invalidQuestion = (invalidAttempt.questions as Array<{ id: string }>)[0]!;
    const invalidSubmit = await request(childSession.jar, `/api/student/quizzes/attempts/${invalidAttempt.attemptId as string}/submit`, {
      answers: [{ questionId: invalidQuestion.id, optionId: "not-an-issued-option" }],
    }, childSession.csrfToken);
    assert.equal(invalidSubmit.status, 400);
    assertNoSecrets(await json(invalidSubmit));
    console.log("✓ server-owned quiz attempts hide keys, validate answers and never replay XP");

    const [gameRow] = await db.select().from(games).where(eq(games.code, "maths-dash")).limit(1);
    assert.ok(gameRow);
    const clientSessionId = `http-game-${child.id}`;
    const startResponse = await request(childSession.jar, `/api/student/games/${gameRow.id}/start`, {
      clientSessionId,
    }, childSession.csrfToken);
    assert.equal(startResponse.status, 200);
    const startBody = await json(startResponse);
    assertNoSecrets(startBody);
    const session = startBody.session as Record<string, unknown>;
    const sessionId = session.sessionId as string;
    assert.ok(sessionId);
    assert.ok(!JSON.stringify(session).includes("answer"), "Game answers must never be sent to the browser");

    const [sessionRow] = await db.select().from(gameSessions).where(eq(gameSessions.id, sessionId)).limit(1);
    assert.ok(sessionRow);
    const payload = sessionRow.payload as { items: Array<{ itemId: string; answer: string | string[] }> };
    const gameAnswers = payload.items.map((item) => ({ itemId: item.itemId, response: item.answer }));

    const replayResponse = await request(childSession.jar, `/api/student/games/sessions/${sessionId}/submit`, {
      answers: gameAnswers,
    }, childSession.csrfToken);
    assert.equal(replayResponse.status, 200);
    const gameBody = await json(replayResponse);
    assertNoSecrets(gameBody);
    const gameResult = gameBody.result as Record<string, unknown>;
    assert.equal(gameResult.score, 100);
    assert.equal(gameResult.xpAwarded, gameRow.rewardXp);
    const repeatedSubmit = await request(childSession.jar, `/api/student/games/sessions/${sessionId}/submit`, {
      answers: [],
    }, childSession.csrfToken);
    assert.equal(repeatedSubmit.status, 200);
    const repeatedResult = ((await json(repeatedSubmit)).result) as Record<string, unknown>;
    assert.equal(repeatedResult.score, gameResult.score);
    assert.equal(repeatedResult.xpAwarded, 0, "A replayed game session must not award XP twice");
    const [scoreRow] = await db
      .select()
      .from(gameScores)
      .where(and(eq(gameScores.childId, child.id), eq(gameScores.gameId, gameRow.id)))
      .limit(1);
    assert.ok(scoreRow);
    assert.equal(scoreRow.score, gameResult.score);
    assert.equal(scoreRow.xpAwarded, gameResult.xpAwarded);
    assert.equal((await db
      .select()
      .from(xpTransactions)
      .where(and(
        eq(xpTransactions.childId, child.id),
        eq(xpTransactions.referenceType, "game_session"),
        eq(xpTransactions.referenceId, sessionId),
      ))).length, 1);
    console.log("✓ game scores and XP are server-graded and cannot be replayed for more XP");

    const rewardsResponse = await request(childSession.jar, "/api/student/rewards");
    assert.equal(rewardsResponse.status, 200);
    const rewardsBody = await json(rewardsResponse);
    assertNoSecrets(rewardsBody);
    const rewards = rewardsBody.rewards as Record<string, unknown>;
    assert.equal((rewards.ledger as Record<string, unknown>).valid, true);
    assert.ok((rewards.badges as Array<{ code: string; unlockedAt: string | null }>).some(
      (badge) => badge.code === "quick-learner" && badge.unlockedAt,
    ));
    assert.ok((rewards.transactions as Array<{ referenceType: string | null; referenceId: string | null }>).some(
      (transaction) => transaction.referenceType === "lesson" && transaction.referenceId === "l-math-young",
    ));
    assert.ok((rewardsBody.challenges as unknown[]).length > 0);
    const currentStreak = rewards.currentStreak as number;
    assert.ok(currentStreak >= 1);
    console.log("✓ rewards API returns ledger-verified XP, badges, streaks and challenges");

    const dashboardAfter = await json(await request(childSession.jar, "/api/student/dashboard"));
    assertNoSecrets(dashboardAfter);
    const statsAfter = (dashboardAfter.dashboard as Record<string, unknown>).stats as Record<string, unknown>;
    const [levelAfter] = await db.select().from(studentLevels).where(eq(studentLevels.childId, child.id)).limit(1);
    assert.ok(levelAfter);
    const allXp = await db.select().from(xpTransactions).where(eq(xpTransactions.childId, child.id));
    assert.equal(statsAfter.xpTotal, levelAfter.xpTotal);
    assert.equal(levelAfter.xpTotal, allXp.reduce((sum, row) => sum + row.amount, 0));
    assert.equal(statsAfter.lessonsCompleted, 1);
    assert.equal(statsAfter.averageQuizScore, 100);
    assert.equal(statsAfter.certificates, 1);
    console.log("✓ post-activity dashboard statistics match persisted XP and attempts");

    // 4. Parent permission changes and pauses take effect on the next child request.
    const permissionsPath = `/api/parent/children/${child.id}/permissions`;
    const disabled = await request(parentSession.jar, permissionsPath, {
      aiTutorEnabled: false,
      lessonsEnabled: false,
      quizzesEnabled: true,
      gamesEnabled: true,
    }, parentSession.csrfToken, "PATCH");
    assert.equal(disabled.status, 200);
    assertNoSecrets(await json(disabled));
    const blockedLesson = await request(childSession.jar, "/api/student/lessons/l-sci-young/complete", {
      progressPercent: 100,
    }, childSession.csrfToken);
    assert.equal(blockedLesson.status, 401);
    assertNoSecrets(await json(blockedLesson));
    const restoredPermissions = await request(parentSession.jar, permissionsPath, {
      aiTutorEnabled: false,
      lessonsEnabled: true,
      quizzesEnabled: true,
      gamesEnabled: true,
    }, parentSession.csrfToken, "PATCH");
    assert.equal(restoredPermissions.status, 200);
    const allowedLesson = await request(childSession.jar, "/api/student/lessons/l-sci-young/complete", {
      progressPercent: 100,
    }, childSession.csrfToken);
    assert.equal(allowedLesson.status, 200);
    assertNoSecrets(await json(allowedLesson));
    console.log("✓ disabling a permission immediately blocks the child API and restoring it unblocks");

    const statusPath = `/api/parent/children/${child.id}/status`;
    const paused = await request(parentSession.jar, statusPath, { status: "paused" }, parentSession.csrfToken);
    assert.equal(paused.status, 200);
    const pausedRead = await request(childSession.jar, "/api/student/me");
    assert.equal(pausedRead.status, 401);
    assertNoSecrets(await json(pausedRead));
    const resumed = await request(parentSession.jar, statusPath, { status: "active" }, parentSession.csrfToken);
    assert.equal(resumed.status, 200);
    // Pausing revokes child sessions, so the child signs in again after the resume.
    const freshChildSession = await loginChildHttp(child.username, childPin);
    assert.equal((await request(freshChildSession.jar, "/api/student/me")).status, 200);
    console.log("✓ parent pause revokes child access immediately; resume requires a fresh child login");

    // 5. Child logout invalidates only the child cookie.
    const childToken = freshChildSession.jar.get("makenna_child_session");
    assert.ok(childToken);
    const logoutResponse = await request(freshChildSession.jar, "/api/student/logout", {}, freshChildSession.csrfToken);
    assert.equal(logoutResponse.status, 200);
    assertNoSecrets(await json(logoutResponse));
    const loggedOutJar = new Jar();
    loggedOutJar.absorb(new Response(null, {
      headers: { "set-cookie": `makenna_child_session=${childToken}; Path=/` },
    }));
    const loggedOutApi = await request(loggedOutJar, "/api/student/me");
    assert.equal(loggedOutApi.status, 401);
    assertNoSecrets(await json(loggedOutApi));
    const loggedOutPage = await request(null, "/student/dashboard");
    assert.equal(loggedOutPage.status, 307);
    assert.match(loggedOutPage.headers.get("location") ?? "", /\/student\/login\?next=%2Fstudent%2Fdashboard/);
    assert.equal((await request(parentSession.jar, "/api/parent/children")).status, 200);
    console.log("✓ logout invalidates the child cookie and leaves the parent session usable");
  } finally {
    await cleanup();
  }

  console.log("\nAll student portal HTTP tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nStudent HTTP test failed:", error);
    process.exitCode = 1;
    process.exit(1);
  });
