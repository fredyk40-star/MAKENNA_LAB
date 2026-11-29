import "../lib/db/env";

import assert from "node:assert/strict";

import { eq, like, or } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { bootstrapAdmin } from "@/lib/auth/bootstrap-admin";
import { calculateAgeYears, yearsAgoIso } from "@/lib/parent/age";
import { CHILD_POLICY_SETTING_KEY, getEligibilityPolicy } from "@/lib/parent/policy";
import { dobDerivedPins } from "@/lib/parent/pin-rules";
import { db } from "@/lib/db";
import {
  achievements,
  curricula,
  curriculumSubjects,
  childCredentials,
  dataDeletionRequests,
  lessons,
  lessonProgress,
  notifications,
  quizzes,
  quizAttempts,
  studentAchievements,
  studentLevels,
  subjects,
  systemSettings,
  users,
  xpTransactions,
} from "@/lib/db/schema";
import { verifyPin } from "@/lib/security/password";
import { registerParent, verifyEmail } from "@/services/auth";
import {
  createChild,
  generateChildUsername,
  getChild,
  getDashboardData,
  getProgressData,
  getReportsData,
  listChildren,
  requestChildDeletion,
  resetChildPin,
  setChildStatus,
  updateChild,
  updateChildPermissions,
} from "@/services/parent";
import type { ChildCreateInput } from "@/lib/validation/parent";

process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * Phase 5 parent-portal smoke tests against the real TiDB database.
 * Run with: npm run test:parent
 */
const suffix = Date.now().toString(36);
const emailPrefix = `parent-test-${suffix}`;
const createdUserIds: string[] = [];
const createdCurriculumCode = `${emailPrefix}-curriculum`;
const createdAchievementCode = `${emailPrefix}-badge`;

function expectAuthError(error: unknown, code: string): void {
  assert.ok(error instanceof AuthError, `Expected AuthError, got ${String(error)}`);
  assert.equal(error.code, code);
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

async function registerVerifiedParent(tag: string): Promise<string> {
  const email = `${emailPrefix}-${tag}@example.com`;
  const token = await captureEmailLink(() =>
    registerParent({
      fullName: `Test Parent ${tag}`,
      email,
      password: "Violet-Tiger-42!Lab",
      confirmPassword: "Violet-Tiger-42!Lab",
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
  );
  await verifyEmail(token);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  assert.ok(user, "Verified parent was not created");
  createdUserIds.push(user.id);
  return user.id;
}

function childInput(
  firstName: string,
  pin: string,
  options: {
    dob?: string;
    ageYears?: number;
    preferred?: string;
    interests?: ChildCreateInput["learningInterests"];
    avatarId?: ChildCreateInput["avatarId"];
  } = {},
): ChildCreateInput {
  return {
    firstName,
    lastName: "Test Child",
    dateOfBirth: options.dob ?? yearsAgoIso(options.ageYears ?? 8),
    schoolClass: "Basic 3",
    learningInterests: options.interests ?? ["science", "reading"],
    avatarId: options.avatarId ?? "emerald",
    ...(options.preferred ? { username: options.preferred } : {}),
    pin,
    confirmPin: pin,
    consent: true,
  };
}

async function cleanup(): Promise<void> {
  for (const userId of createdUserIds) {
    await db.delete(users).where(eq(users.id, userId));
  }
  await db.delete(curricula).where(eq(curricula.code, createdCurriculumCode));
  await db.delete(achievements).where(eq(achievements.code, createdAchievementCode));
  await db.delete(systemSettings).where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY));
}

async function main() {
  console.log("Running Phase 5 parent-portal tests…\n");

  await db
    .delete(users)
    .where(or(like(users.email, "parent-test-%"), like(users.email, "admin-parent-test-%")));
  await db.delete(curricula).where(like(curricula.code, "parent-test-%"));
  await db.delete(achievements).where(like(achievements.code, "parent-test-%"));
  await db.delete(systemSettings).where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY));

  const parentA = await registerVerifiedParent("a");
  const parentB = await registerVerifiedParent("b");

  // 1. Multiple child profiles, unique generated usernames and age groups.
  const first = await createChild(parentA, childInput("Kwame", "482913", { ageYears: 8, preferred: "kwame_test_learner" }));
  await createChild(parentA, childInput("Ama", "739481", { ageYears: 10 }));
  await createChild(parentA, childInput("Kofi", "629415", { ageYears: 6 }));
  const childrenA = await listChildren(parentA);
  assert.equal(childrenA.length, 3);
  assert.equal(new Set(childrenA.map((child) => child.username)).size, 3);
  assert.deepEqual(
    childrenA.map((child) => child.ageGroup.code).sort(),
    ["little_explorers", "young_discoverers", "young_discoverers"],
  );
  assert.ok(!("pinHash" in first));
  assert.ok(first.username.length >= 3);
  console.log("✓ multiple child profiles create unique usernames and correct age groups");

  // 2. Age calculation is based on date of birth, not an arbitrary number.
  const referenceDay = new Date("2026-11-28T00:00:00Z");
  assert.equal(calculateAgeYears("2018-11-28", referenceDay), 8);
  assert.equal(calculateAgeYears("2018-11-29", referenceDay), 7);
  console.log("✓ age is calculated accurately from date of birth");

  // 3. Duplicate usernames are rejected in the service, including race-safe inserts.
  await assert.rejects(
    generateChildUsername("Other", "Child", "kwame_test_learner"),
    (error: unknown) => {
      expectAuthError(error, "username_taken");
      return true;
    },
  );
  await assert.rejects(
    createChild(parentA, childInput("Duplicate", "391748", { preferred: "kwame_test_learner" })),
    (error: unknown) => {
      expectAuthError(error, "username_taken");
      return true;
    },
  );
  console.log("✓ duplicate child usernames are prevented");

  // 4. A PIN derived from the birth date is never accepted.
  await assert.rejects(
    createChild(parentA, childInput("Unsafe Pin", "1811", { dob: "2018-11-28" })),
    (error: unknown) => {
      expectAuthError(error, "validation_error");
      return true;
    },
  );
  console.log("✓ birth-date-derived PINs are rejected");

  // 5. Cross-parent access is impossible for every portal operation.
  const foreignId = first.id;
  const profile = {
    firstName: "Stolen",
    lastName: "Child",
    dateOfBirth: first.dateOfBirth,
    schoolClass: "Basic 9",
    learningInterests: ["science" as const],
    avatarId: "rose" as const,
  };
  const forbidden: [string, () => Promise<unknown>][] = [
    ["getChild", () => getChild(parentB, foreignId)],
    ["updateChild", () => updateChild(parentB, foreignId, profile)],
    ["setChildStatus", () => setChildStatus(parentB, foreignId, "paused")],
    ["resetChildPin", () => resetChildPin(parentB, foreignId, { pin: "714825", confirmPin: "714825" })],
    ["updateChildPermissions", () => updateChildPermissions(parentB, foreignId, {
      aiTutorEnabled: true,
      lessonsEnabled: true,
      quizzesEnabled: true,
      gamesEnabled: true,
    })],
    ["requestChildDeletion", () => requestChildDeletion(parentB, foreignId, "I want this child removed")],
  ];
  for (const [operation, run] of forbidden) {
    await assert.rejects(run(), (error: unknown) => {
      expectAuthError(error, "not_found");
      return true;
    }, `${operation} must reject a foreign child`);
  }
  assert.equal((await listChildren(parentB)).length, 0);
  console.log("✓ cross-parent read and write attempts are rejected");

  // 6. Profile updates are scoped and persisted.
  const updated = await updateChild(parentA, first.id, {
    ...profile,
    firstName: "Kwame Jr",
    learningInterests: ["maths", "coding"],
    avatarId: "indigo",
  });
  assert.equal(updated.firstName, "Kwame Jr");
  assert.equal(updated.schoolClass, "Basic 9");
  assert.deepEqual(updated.learningInterests, ["maths", "coding"]);
  assert.equal(updated.avatarId, "indigo");
  console.log("✓ child profiles can be updated safely");

  // 7. Pausing and resuming child access works.
  const paused = await setChildStatus(parentA, first.id, "paused");
  assert.equal(paused.status, "paused");
  const resumed = await setChildStatus(parentA, first.id, "active");
  assert.equal(resumed.status, "active");
  console.log("✓ child access can be paused and resumed");

  // 8. PIN reset stores only a new Argon2id hash and clears unsafe state.
  const second = childrenA.find((child) => child.firstName === "Ama")!;
  const [before] = await db.select().from(childCredentials).where(eq(childCredentials.childId, second.id)).limit(1);
  assert.match(before.pinHash, /^\$argon2id\$/);
  assert.notEqual(before.pinHash, "739481");
  assert.equal(await verifyPin(before.pinHash, "739481"), true);
  const reset = await resetChildPin(parentA, second.id, { pin: "573914", confirmPin: "573914" });
  const [after] = await db.select().from(childCredentials).where(eq(childCredentials.childId, second.id)).limit(1);
  assert.notEqual(after.pinHash, before.pinHash);
  assert.match(after.pinHash, /^\$argon2id\$/);
  assert.notEqual(after.pinHash, "573914");
  assert.equal(await verifyPin(after.pinHash, "739481"), false);
  assert.equal(await verifyPin(after.pinHash, "573914"), true);
  assert.ok(new Date(reset.pinUpdatedAt).getTime() >= before.pinUpdatedAt.getTime());
  const derivedPin = [...dobDerivedPins(second.dateOfBirth)][0]!;
  await assert.rejects(
    resetChildPin(parentA, second.id, { pin: derivedPin, confirmPin: derivedPin }),
    (error: unknown) => {
      expectAuthError(error, "validation_error");
      return true;
    },
  );
  console.log("✓ parent-controlled PIN reset is secure and rejects birth-date PINs");

  // 9. Learning permissions are persisted and AI Tutor starts disabled.
  assert.equal(second.aiTutorEnabled, false);
  const permitted = await updateChildPermissions(parentA, second.id, {
    aiTutorEnabled: true,
    lessonsEnabled: true,
    quizzesEnabled: false,
    gamesEnabled: true,
  });
  assert.equal(permitted.aiTutorEnabled, true);
  assert.equal(permitted.quizzesEnabled, false);
  console.log("✓ learning permissions and AI Tutor access are verified");

  // 10. Default eligibility rejects unsupported ages.
  await assert.rejects(
    createChild(parentA, childInput("Too Young", "391748", { ageYears: 4 })),
    (error: unknown) => {
      expectAuthError(error, "age_ineligible");
      return true;
    },
  );
  await assert.rejects(
    createChild(parentA, childInput("Too Old", "391748", { ageYears: 16 })),
    (error: unknown) => {
      expectAuthError(error, "age_ineligible");
      return true;
    },
  );
  console.log("✓ ages outside 5–15 are rejected by default");

  // 11. Only an administrator-configured policy can extend eligibility.
  const previousToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
  process.env.ADMIN_BOOTSTRAP_TOKEN = `${emailPrefix}-bootstrap-secret-123456`;
  const admin = await bootstrapAdmin({
    bootstrapToken: process.env.ADMIN_BOOTSTRAP_TOKEN,
    email: `admin-${emailPrefix}@example.com`,
    password: "Violet-Tiger-42!Lab",
    fullName: "Test Administrator",
  });
  createdUserIds.push(admin.userId);
  const policyValue = JSON.stringify({ minAge: 3, maxAge: 18, updatedBy: admin.userId });
  await db.insert(systemSettings).values({ key: CHILD_POLICY_SETTING_KEY, value: policyValue });
  const policy = await getEligibilityPolicy();
  assert.equal(policy.minAge, 3);
  assert.equal(policy.maxAge, 18);
  const extended = await createChild(parentA, childInput("Young Explorer", "391748", { ageYears: 3 }));
  assert.equal(extended.ageYears, 3);
  await db.delete(systemSettings).where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY));
  if (previousToken === undefined) delete process.env.ADMIN_BOOTSTRAP_TOKEN;
  else process.env.ADMIN_BOOTSTRAP_TOKEN = previousToken;
  console.log("✓ administrator-configured eligibility policy is honoured");

  // 12. Dashboard, progress and reports are parent-scoped and use real learning data.
  const [curriculum] = await db.insert(curricula).values({
    code: createdCurriculumCode,
    name: "Parent Test Curriculum",
  }).$returningId();
  const [subject] = await db.insert(subjects).values({
    curriculumId: curriculum.id,
    code: `${emailPrefix}-subject`,
    name: "Science",
  }).$returningId();
  const [curriculumSubject] = await db.insert(curriculumSubjects).values({
    curriculumId: curriculum.id,
    subjectId: subject.id,
  }).$returningId();
  const [lesson] = await db.insert(lessons).values({
    subjectId: subject.id,
    code: `${emailPrefix}-lesson`,
    title: "Rocket Science",
  }).$returningId();
  const [quiz] = await db.insert(quizzes).values({
    curriculumSubjectId: curriculumSubject.id,
    code: `${emailPrefix}-quiz`,
    title: "Science Quiz",
  }).$returningId();
  const [badge] = await db.insert(achievements).values({
    code: createdAchievementCode,
    title: "First Steps",
  }).$returningId();

  await db.insert(lessonProgress).values({
    childId: first.id,
    lessonId: lesson.id,
    status: "completed",
    progressPercent: 100,
    completedAt: new Date(),
  });
  await db.insert(quizAttempts).values({
    quizId: quiz.id,
    childId: first.id,
    status: "completed",
    score: 88,
    completedAt: new Date(),
  });
  await db.insert(studentAchievements).values({ childId: first.id, achievementId: badge.id });
  await db.insert(xpTransactions).values({ childId: first.id, amount: 50, reason: "test" });
  await db.insert(studentLevels).values({ childId: first.id, xpTotal: 50 });
  await db.insert(notifications).values([
    { userId: parentA, type: "test", title: "Parent A notification" },
    { userId: parentB, type: "test", title: "Parent B notification" },
  ]);

  const dashboardA = await getDashboardData(parentA);
  assert.equal(dashboardA.summary.childCount, 4);
  assert.equal(dashboardA.summary.lessonsCompleted, 1);
  assert.equal(dashboardA.summary.averageQuizScore, 88);
  assert.equal(dashboardA.summary.achievements, 1);
  assert.equal(dashboardA.recentLessons[0]?.title, "Rocket Science");
  assert.equal(dashboardA.quizPerformance[0]?.score, 88);
  assert.ok(dashboardA.notifications.every((item) => item.title === "Parent A notification"));

  const dashboardB = await getDashboardData(parentB);
  assert.equal(dashboardB.summary.childCount, 0);
  assert.equal(dashboardB.summary.lessonsCompleted, 0);
  assert.ok(dashboardB.notifications.every((item) => item.title === "Parent B notification"));

  const progressA = await getProgressData(parentA);
  assert.equal(progressA.length, 1);
  assert.equal(progressA[0]?.childName, "Kwame Jr");
  assert.equal((await getProgressData(parentB)).length, 0);

  const reportsA = await getReportsData(parentA);
  assert.equal(reportsA.length, 1);
  assert.equal(reportsA[0]?.quizTitle, "Science Quiz");
  assert.equal(reportsA[0]?.achievements, 1);
  assert.equal(reportsA[0]?.xpTotal, 50);
  assert.equal((await getReportsData(parentB)).length, 0);
  console.log("✓ dashboards, progress and reports only contain the parent's own data");

  // 13. Deletion requests are queued, not executed.
  const deletionBefore = await db.select().from(dataDeletionRequests).where(eq(dataDeletionRequests.userId, parentA));
  await requestChildDeletion(parentA, first.id, "The child no longer needs this profile");
  const deletionAfter = await db.select().from(dataDeletionRequests).where(eq(dataDeletionRequests.userId, parentA));
  assert.equal(deletionAfter.length, deletionBefore.length + 1);
  assert.ok(deletionAfter.some((row) => row.reason?.includes(first.id)));
  assert.ok(await getChild(parentA, first.id), "Deletion requests must not remove profiles immediately");
  console.log("✓ child deletion requests are queued for administrative review");

  await cleanup();
  console.log("\nAll Phase 5 parent-portal tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nParent-portal test failed:", error);
    process.exit(1);
  });
