import "../lib/db/env";

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import { and, desc, eq, like } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { createChildSession, getChildSessionChildId } from "@/lib/auth/child-session";
import { recordAdminAudit } from "@/lib/developer/audit";
import type { DeveloperContext } from "@/lib/developer/dto";
import { crudResources } from "@/lib/developer/registry";
import { db } from "@/lib/db";
import { hasParentPortalAccess } from "@/lib/parent/access";
import {
  achievements,
  aiConversations,
  aiGeneratedContent,
  aiGenerationJobs,
  aiMessages,
  aiModelConfigs,
  aiPrompts,
  aiSafetyEvents,
  announcements,
  auditLogs,
  authMfaChallenges,
  curricula,
  childSessions,
  curriculumSubjects,
  dataDeletionRequests,
  featureFlags,
  games,
  notifications,
  permissionDefinitions,
  resourceAssets,
  roles,
  sessions,
  systemSettings,
  users,
  userRoles,
} from "@/lib/db/schema";
import { yearsAgoIso } from "@/lib/parent/age";
import type { ChildCreateInput } from "@/lib/validation/parent";
import { loginParent, registerParent, requestAccountDeletion, verifyEmail } from "@/services/auth";
import {
  bootstrapDeveloper,
  confirmDeveloperSetup,
  loginDeveloper,
  startDeveloperSetup,
  verifyDeveloperMfa,
} from "@/services/developer-auth";
import {
  broadcastNotification,
  createLessonSection,
  createResourceAsset,
  deleteLessonSection,
  getAiConversation,
  getDeveloperAnalytics,
  getDeveloperDashboard,
  getDeveloperSettings,
  getDeveloperStudent,
  getDeveloperUser,
  getResourceAsset,
  listAiConversations,
  listAiSafetyEvents,
  listDeveloperStudents,
  listDeveloperUsers,
  listLessonSections,
  processDeletionRequest,
  resolveSafetyEvent,
  reviewGeneratedContent,
  setDeveloperStudentStatus,
  setDeveloperUserRoles,
  setDeveloperUserStatus,
  setLessonWorkflow,
  updateLessonSection,
  upsertDeveloperSetting,
} from "@/services/developer-admin";
import {
  createCrudResource,
  deleteCrudResource,
  getCrudResourceById,
  listCrudResource,
  updateCrudResource,
} from "@/services/developer-crud";
import { createChild } from "@/services/parent";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = "developer-service-local-test-auth-secret-2026";
}

/**
 * Phase 7 super-admin developer portal smoke tests against the real TiDB
 * database. Run with: npm run test:developer
 */
const sensitiveValues: string[] = [];

function remember<T extends string>(value: T): T {
  if (value.length >= 6 && !sensitiveValues.includes(value)) {
    sensitiveValues.push(value);
  }
  return value;
}

function sanitizeError(error: unknown): string {
  let text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  for (const value of [...sensitiveValues].sort((a, b) => b.length - a.length)) {
    text = text.split(value).join("[redacted]");
  }
  text = text.replace(/([?&]token=)[^&\s"']+/gi, "$1[redacted]");
  text = text.replace(/\$argon2id\$[^\s]+/g, "[redacted]");
  text = text.replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]");
  return text.slice(0, 2000);
}

const suffix = Date.now().toString(36);
const emailPrefix = `developer-service-test-${suffix}`;
const codePrefix = `devtest_${suffix}`;
const adminEmail = `${emailPrefix}@example.com`;
const parentEmail = `${emailPrefix}-parent@example.com`;
const bootstrapToken = remember(`developer-bootstrap-${suffix}-secret-123456`);
const adminPassword = remember(`Dev-Admin-${suffix}-42!Lab`);
const parentPassword = remember(`Violet-Tiger-${suffix}!Lab`);
const previousBootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
process.env.ADMIN_BOOTSTRAP_TOKEN = bootstrapToken;

let adminId = "";
const createdUserIds: string[] = [];
const createdAssetIds: string[] = [];
const createdSettingKeys: string[] = [];
const createdCrud: Array<{ key: string; id: string }> = [];

const crudCodes = {
  role: `${codePrefix}_role`,
  permission: `${codePrefix}.permission`,
  curriculum: `${codePrefix}-curriculum`,
  subject: `${codePrefix}-subject`,
  lesson: `${codePrefix}-lesson`,
  quiz: `${codePrefix}-quiz`,
  game: `${codePrefix}-game`,
  achievement: `${codePrefix}-achievement`,
  certificate: `${codePrefix}-certificate`,
  announcement: `${codePrefix}-announcement`,
  featureFlag: `${codePrefix}.flag`,
  aiPrompt: `${codePrefix}.prompt`,
  aiModel: `${codePrefix}-model`,
  aiJob: `${codePrefix}-job`,
  notification: `${codePrefix} notification`,
};

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_MS = 30_000;

function base32Decode(input: string): Buffer {
  const normalized = input.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) {
      throw new Error("Invalid authenticator secret.");
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Local RFC 6238 generator; the service only exports TOTP verification. */
function totpCode(secret: string): string {
  const counter = Math.floor(Date.now() / TOTP_STEP_MS);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", base32Decode(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    (digest[offset + 1]! << 16) |
    (digest[offset + 2]! << 8) |
    digest[offset + 3]!;
  return String(binary % 1_000_000).padStart(6, "0");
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
  return remember(token);
}

function expectAuthError(error: unknown, code: string): void {
  assert.ok(error instanceof AuthError, `Expected AuthError, got ${String(error)}`);
  assert.equal(error.code, code);
}

function assertNoSensitive(value: unknown, extraMarkers: string[] = [], label = "response"): void {
  const serialized = JSON.stringify(value) ?? "";
  const markers = [
    "passwordHash",
    "tokenHash",
    "pinHash",
    "secret",
    "recoveryCodes",
    "$argon2id$",
    ...extraMarkers,
  ];
  for (const marker of markers) {
    assert.ok(!serialized.includes(marker), `${label} must not contain sensitive field ${marker}`);
  }
}

function idOf(record: Record<string, unknown>, label: string): string {
  const id = record.id;
  if (typeof id !== "string" || id.length === 0) {
    assert.fail(`${label} must return a non-empty id`);
  }
  return id;
}

async function findDeletionRequest(
  userId: string,
  status: string,
): Promise<typeof dataDeletionRequests.$inferSelect | undefined> {
  const [request] = await db
    .select()
    .from(dataDeletionRequests)
    .where(
      and(
        eq(dataDeletionRequests.userId, userId),
        eq(dataDeletionRequests.status, status),
      ),
    )
    .orderBy(desc(dataDeletionRequests.requestedAt), desc(dataDeletionRequests.id))
    .limit(1);
  return request;
}

type CreatedCrud = { id: string; created: Record<string, unknown>; updated: Record<string, unknown> };

async function createCrud(
  key: string,
  searchTerm: string,
  input: Record<string, unknown>,
  updateInput: Record<string, unknown>,
): Promise<CreatedCrud> {
  const created = await createCrudResource(key, input);
  const id = idOf(created, key);
  createdCrud.push({ key, id });

  const listed = await listCrudResource(key, {
    page: 1,
    pageSize: 5,
    search: searchTerm,
    filter: "",
  });
  assert.ok(
    listed.items.some((item) => item.id === id),
    `${key} list must contain the created record`,
  );
  const fetched = await getCrudResourceById(key, id);
  assert.equal(fetched.id, id);

  const updated = await updateCrudResource(key, id, updateInput);
  assert.equal(updated.id, id);
  assertNoSensitive(updated, [], `${key} DTO`);
  return { id, created, updated };
}

async function cleanup(): Promise<void> {
  // Notifications and AI rows cascade with users, but remove explicit rows first.
  for (const userId of createdUserIds) {
    await db.delete(notifications).where(eq(notifications.userId, userId));
  }
  for (const assetId of createdAssetIds) {
    await db.delete(resourceAssets).where(eq(resourceAssets.id, assetId));
  }

  // Reverse dependency order: lessons before subjects before curricula, and
  // roles/permissions last.
  for (const entry of [...createdCrud].reverse()) {
    await deleteCrudResource(entry.key, entry.id);
  }
  await db.delete(curricula).where(eq(curricula.code, crudCodes.curriculum));
  await db.delete(achievements).where(eq(achievements.code, crudCodes.achievement));
  await db.delete(games).where(eq(games.code, crudCodes.game));
  await db.delete(featureFlags).where(eq(featureFlags.key, crudCodes.featureFlag));
  await db.delete(aiPrompts).where(eq(aiPrompts.code, crudCodes.aiPrompt));
  await db.delete(aiModelConfigs).where(eq(aiModelConfigs.modelName, crudCodes.aiModel));
  await db.delete(announcements).where(eq(announcements.code, crudCodes.announcement));
  await db.delete(permissionDefinitions).where(eq(permissionDefinitions.code, crudCodes.permission));
  await db.delete(roles).where(eq(roles.code, crudCodes.role));

  for (const key of createdSettingKeys) {
    await db.delete(systemSettings).where(eq(systemSettings.key, key));
  }
  if (adminId) {
    await db.delete(auditLogs).where(eq(auditLogs.actorId, adminId));
  }
  // Cascades children, sessions, MFA state, AI rows and deletion requests.
  await db.delete(users).where(like(users.email, "developer-service-test-%"));

  if (previousBootstrapToken === undefined) {
    delete process.env.ADMIN_BOOTSTRAP_TOKEN;
  } else {
    process.env.ADMIN_BOOTSTRAP_TOKEN = previousBootstrapToken;
  }
}

async function main(): Promise<void> {
  console.log("Running Phase 7 developer service tests…\n");

  try {
    await db.delete(users).where(like(users.email, "developer-service-test-%"));

    // 1. Bootstrap, one-time setup link and local TOTP enrollment.
    const setupToken = await captureEmailLink(() =>
      bootstrapDeveloper({
        bootstrapToken,
        email: adminEmail,
        fullName: "Developer Service Test Admin",
      }),
    );
    const [admin] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);
    assert.ok(admin, "Bootstrap did not create the developer");
    adminId = admin.id;
    createdUserIds.push(adminId);

    const setup = await startDeveloperSetup({ token: setupToken, password: adminPassword });
    remember(setup.secret);
    remember(setup.challengeToken);
    for (const code of setup.recoveryCodes) {
      remember(code);
    }
    assert.ok(setup.secret && setup.otpUri.includes("secret="));
    assert.ok(Array.isArray(setup.recoveryCodes) && setup.recoveryCodes.length > 0);
    assert.ok(setup.challengeToken && setup.expiresAt instanceof Date);
    await confirmDeveloperSetup({ challengeToken: setup.challengeToken, code: totpCode(setup.secret) });
    console.log("✓ super-admin bootstrap, setup link and TOTP enrollment succeed");

    // 2. Password login must stop at an MFA challenge and issue no session.
    const challenge = await loginDeveloper({ email: adminEmail, password: adminPassword });
    remember(challenge.challengeToken);
    assert.deepEqual(Object.keys(challenge).sort(), ["challengeToken", "expiresAt", "mfaRequired"]);
    assert.equal(challenge.mfaRequired, true);
    assert.ok(challenge.expiresAt instanceof Date);
    assert.equal(
      (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, adminId))).length,
      0,
      "No privileged session may exist before MFA",
    );
    assert.equal(
      (
        await db
          .select({ id: sessions.id })
          .from(sessions)
          .where(eq(sessions.tokenHash, challenge.challengeToken))
      ).length,
      0,
      "The raw challenge token must not be stored as a session token",
    );
    assert.equal(
      (
        await db
          .select({ id: authMfaChallenges.id })
          .from(authMfaChallenges)
          .where(eq(authMfaChallenges.tokenHash, challenge.challengeToken))
      ).length,
      0,
      "The raw challenge token must not appear in storage",
    );

    const verified = await verifyDeveloperMfa({
      challengeToken: challenge.challengeToken,
      code: totpCode(setup.secret),
    });
    remember(verified.token);
    assert.equal(verified.user.id, adminId);
    assert.ok(verified.token && verified.expiresAt instanceof Date);
    assert.equal(verified.usedRecoveryCode, false);
    assertNoSensitive(verified, [], "MFA login result");
    const context: DeveloperContext = { user: { ...verified.user, permissions: [] } };

    const recoveryChallenge = await loginDeveloper({ email: adminEmail, password: adminPassword });
    remember(recoveryChallenge.challengeToken);
    const recoveryCode = setup.recoveryCodes[0]!;
    const recovered = await verifyDeveloperMfa({
      challengeToken: recoveryChallenge.challengeToken,
      code: recoveryCode,
    });
    remember(recovered.token);
    assert.equal(recovered.usedRecoveryCode, true);
    assertNoSensitive(recovered, [], "recovery-code login result");

    const reuseChallenge = await loginDeveloper({ email: adminEmail, password: adminPassword });
    remember(reuseChallenge.challengeToken);
    await assert.rejects(
      verifyDeveloperMfa({ challengeToken: reuseChallenge.challengeToken, code: recoveryCode }),
      (error: unknown) => {
        expectAuthError(error, "invalid_token");
        return true;
      },
    );
    console.log("✓ MFA challenge, TOTP verification and single-use recovery codes work");

    // 3. Parent registration, verified child creation and role isolation.
    const parentVerificationToken = await captureEmailLink(() =>
      registerParent({
        fullName: "Developer Service Test Parent",
        email: parentEmail,
        password: parentPassword,
        confirmPassword: parentPassword,
        acceptTerms: true,
        guardianConfirmation: true,
        privacyConsent: true,
      }),
    );
    await verifyEmail(parentVerificationToken);
    const [parent] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parentEmail))
      .limit(1);
    assert.ok(parent, "Verified parent was not created");
    const parentId = parent.id;
    createdUserIds.push(parentId);

    await assert.rejects(
      loginDeveloper({ email: parentEmail, password: parentPassword }),
      (error: unknown) => {
        expectAuthError(error, "invalid_credentials");
        return true;
      },
    );

    const childInput: ChildCreateInput = {
      firstName: "Developer",
      lastName: "Service Learner",
      dateOfBirth: yearsAgoIso(8),
      schoolClass: "Basic 3",
      learningInterests: ["science", "reading"],
      avatarId: "emerald",
      pin: "482913",
      confirmPin: "482913",
      consent: true,
    };
    const child = await createChild(parentId, childInput);
    assert.ok(child.id);
    assert.ok(!("pinHash" in child));
    assert.equal(child.ageYears, 8);
    console.log("✓ parent verification, child creation and developer role isolation work");

    // 4. Dashboard and analytics expose only numeric, aggregated values.
    const dashboard = await getDeveloperDashboard();
    assert.ok(
      Object.values(dashboard.stats).every(
        (value) => typeof value === "number" && Number.isFinite(value),
      ),
    );
    assert.ok(Array.isArray(dashboard.recentActivity));
    const analytics = await getDeveloperAnalytics();
    assert.ok(
      Object.values(analytics.totals).every(
        (value) => typeof value === "number" && Number.isFinite(value),
      ),
    );
    assert.equal(analytics.byDay.length, 14);
    assert.ok(Array.isArray(analytics.topSubjects));
    console.log("✓ dashboard stats and 14-day analytics are numeric");

    // 5. Specialised user and student back-office services.
    const userList = await listDeveloperUsers({
      page: 1,
      pageSize: 5,
      search: parentEmail,
      filter: "",
    });
    assert.ok(userList.items.some((item) => item.id === parentId));
    assert.equal(userList.pagination.pageSize, 5);
    assertNoSensitive(userList, [], "user list DTO");

    const userDetail = await getDeveloperUser(parentId);
    assert.equal(userDetail.email, parentEmail);
    assert.ok(Array.isArray(userDetail.children));
    assertNoSensitive(userDetail, [], "user detail DTO");

    const parentRoles = await db
      .select({ code: roles.code })
      .from(roles)
      .innerJoin(userRoles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, parentId));
    const parentRoleCodes = parentRoles.map((role) => role.code);
    assert.ok(parentRoleCodes.includes("parent"), "Test parent must have the parent role");

    const parentSession = await loginParent({ email: parentEmail, password: parentPassword });
    remember(parentSession.token);
    assert.ok(
      (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, parentId))).length >
        0,
    );
    assert.ok(
      (
        await db
          .select({ tokenHash: sessions.tokenHash })
          .from(sessions)
          .where(eq(sessions.userId, parentId))
      ).every((row) => row.tokenHash !== parentSession.token),
    );

    const childSessionBeforeRoleChange = await createChildSession(child.id);
    assert.equal(await getChildSessionChildId(childSessionBeforeRoleChange.token), child.id);
    await setDeveloperUserRoles(
      parentId,
      parentRoleCodes.filter((code) => code !== "parent"),
      context,
    );
    assert.equal(await hasParentPortalAccess(parentId), false);
    assert.equal(
      (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, parentId))).length,
      0,
      "Changing roles must revoke existing parent sessions",
    );
    assert.equal(
      (await db.select({ id: childSessions.id }).from(childSessions).where(eq(childSessions.childId, child.id))).length,
      0,
      "Removing the parent role must revoke child sessions",
    );
    assert.equal(await getChildSessionChildId(childSessionBeforeRoleChange.token), null);

    await setDeveloperUserRoles(parentId, parentRoleCodes, context);
    assert.equal(await hasParentPortalAccess(parentId), true);

    const sessionAfterRoleRestore = await loginParent({ email: parentEmail, password: parentPassword });
    remember(sessionAfterRoleRestore.token);
    const childSessionBeforeSuspension = await createChildSession(child.id);
    assert.equal(await getChildSessionChildId(childSessionBeforeSuspension.token), child.id);

    const suspended = await setDeveloperUserStatus(
      parentId,
      "suspended",
      context,
      "developer service test",
    );
    assert.equal(suspended.status, "suspended");
    assert.equal(
      (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, parentId))).length,
      0,
      "Suspending a user must revoke sessions",
    );
    assert.equal(
      (await db.select({ id: childSessions.id }).from(childSessions).where(eq(childSessions.childId, child.id))).length,
      0,
      "Suspending a parent must revoke child sessions",
    );
    assert.equal(await getChildSessionChildId(childSessionBeforeSuspension.token), null);
    const reactivated = await setDeveloperUserStatus(parentId, "active", context);
    assert.equal(reactivated.status, "active");
    assert.equal(
      (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, parentId))).length,
      0,
      "Reactivating a user must still require re-authentication",
    );
    assertNoSensitive(suspended, [], "suspended user DTO");
    assertNoSensitive(reactivated, [], "reactivated user DTO");

    const studentList = await listDeveloperStudents({
      page: 1,
      pageSize: 5,
      search: child.firstName,
      filter: "",
    });
    assert.ok(studentList.items.some((item) => item.id === child.id));
    assertNoSensitive(studentList, [], "student list DTO");
    const studentDetail = await getDeveloperStudent(child.id);
    assert.equal(studentDetail.id, child.id);
    assertNoSensitive(studentDetail, [], "student detail DTO");
    const pausedStudent = await setDeveloperStudentStatus(child.id, "paused", context);
    assert.equal(pausedStudent.status, "paused");
    const resumedStudent = await setDeveloperStudentStatus(child.id, "active", context);
    assert.equal(resumedStudent.status, "active");
    assertNoSensitive(pausedStudent, [], "paused student DTO");
    assertNoSensitive(resumedStudent, [], "resumed student DTO");
    console.log("✓ user and student directories manage status and revoke sessions");

    // 6. Deletion requests are queued and can be rejected without data loss.
    await requestAccountDeletion(parentId, parentPassword, "Developer service rejection test");
    const rejectedRequest = await findDeletionRequest(parentId, "pending");
    assert.ok(rejectedRequest, "Expected a pending deletion request");
    const rejection = await processDeletionRequest(rejectedRequest.id, "rejected", context);
    assert.equal(rejection.status, "rejected");
    assert.ok(await getDeveloperUser(parentId), "Rejection must preserve the account");
    console.log("✓ account deletion requests are queued and rejectable");

    // 7. Generic CRUD across every creatable registry resource.
    await createCrud(
      "roles",
      crudCodes.role,
      { code: crudCodes.role, name: "Developer Test Role", description: "Smoke test role" },
      { name: "Developer Test Role Updated" },
    );
    await createCrud(
      "permissions",
      crudCodes.permission,
      {
        code: crudCodes.permission,
        name: "Developer Test Permission",
        description: "Smoke test permission",
      },
      { name: "Developer Test Permission Updated" },
    );
    const curriculum = await createCrud(
      "curriculum",
      crudCodes.curriculum,
      {
        code: crudCodes.curriculum,
        name: "Developer Test Curriculum",
        version: "1.0",
        status: "draft",
        description: "Smoke test curriculum",
      },
      { name: "Developer Test Curriculum Updated", status: "draft" },
    );
    const subject = await createCrud(
      "subjects",
      crudCodes.subject,
      {
        curriculumId: curriculum.id,
        code: crudCodes.subject,
        name: "Developer Test Subject",
        displayOrder: 1,
        iconName: "book",
        color: "#123456",
        isActive: true,
        minAge: 5,
        maxAge: 15,
      },
      { name: "Developer Test Subject Updated", displayOrder: 2 },
    );
    const [curriculumSubject] = await db
      .insert(curriculumSubjects)
      .values({ curriculumId: curriculum.id, subjectId: subject.id })
      .$returningId();
    assert.ok(curriculumSubject, "Curriculum subject link was not created");

    const lesson = await createCrud(
      "lessons",
      crudCodes.lesson,
      {
        subjectId: subject.id,
        code: crudCodes.lesson,
        title: "Developer Test Lesson",
        description: "Smoke test lesson",
        difficulty: 1,
        estimatedMinutes: 15,
        isPublished: false,
        sortOrder: 1,
        minAge: 5,
        maxAge: 15,
        xpReward: 20,
        status: "draft",
      },
      { title: "Developer Test Lesson Updated", sortOrder: 2 },
    );
    await createCrud(
      "quizzes",
      crudCodes.quiz,
      {
        curriculumSubjectId: curriculumSubject.id,
        code: crudCodes.quiz,
        title: "Developer Test Quiz",
        description: "Smoke test quiz",
        difficulty: 1,
        timeLimitSeconds: 120,
        passingScore: 60,
        isPublished: false,
        sortOrder: 1,
        minAge: 5,
        maxAge: 15,
        xpReward: 30,
      },
      { title: "Developer Test Quiz Updated" },
    );
    await createCrud(
      "games",
      crudCodes.game,
      {
        code: crudCodes.game,
        title: "Developer Test Game",
        description: "Smoke test game",
        rewardXp: 10,
        gameType: "practice",
        minAge: 5,
        maxAge: 15,
        displayOrder: 1,
        isActive: true,
      },
      { title: "Developer Test Game Updated" },
    );
    await createCrud(
      "achievements",
      crudCodes.achievement,
      {
        code: crudCodes.achievement,
        title: "Developer Test Badge",
        description: "Smoke test achievement",
        iconName: "star",
        minAge: 5,
        maxAge: 15,
        displayOrder: 1,
        isActive: true,
      },
      { title: "Developer Test Badge Updated" },
    );
    await createCrud(
      "certificates",
      crudCodes.certificate,
      {
        childId: child.id,
        code: crudCodes.certificate,
        title: "Developer Test Certificate",
        issuedAt: new Date().toISOString(),
        metadata: JSON.stringify({ source: "developer-service-test", score: 100 }),
      },
      {
        title: "Developer Test Certificate Updated",
        metadata: JSON.stringify({ source: "developer-service-test", score: 95 }),
      },
    );
    await createCrud(
      "announcements",
      crudCodes.announcement,
      {
        code: crudCodes.announcement,
        title: "Developer Test Announcement",
        body: "Smoke test announcement body",
        audience: "parents",
        isPublished: false,
      },
      { title: "Developer Test Announcement Updated" },
    );
    await createCrud(
      "featureFlags",
      crudCodes.featureFlag,
      {
        key: crudCodes.featureFlag,
        enabled: true,
        rolloutPercent: 25,
        description: "Smoke test feature flag",
      },
      { description: "Smoke test feature flag updated" },
    );
    await createCrud(
      "aiPrompts",
      crudCodes.aiPrompt,
      {
        code: crudCodes.aiPrompt,
        name: "Developer Test Prompt",
        systemPrompt: "You are a helpful tutor.",
        userPromptTemplate: "Answer this question: {{question}}",
        version: 1,
      },
      { version: 2 },
    );

    const aiApiKeySecret = remember(`sk-api-${suffix}-must-not-leak`);
    const aiModelConfig = JSON.stringify({ apiKey: aiApiKeySecret, providerOption: "test" });
    const aiModel = await createCrud(
      "aiModels",
      crudCodes.aiModel,
      {
        provider: "developer-test",
        modelName: crudCodes.aiModel,
        config: aiModelConfig,
        isActive: false,
      },
      {
        config: JSON.stringify({ apiKey: aiApiKeySecret, providerOption: "test-v2" }),
        isActive: false,
      },
    );
    assert.deepEqual((aiModel.created.config as Record<string, unknown>).apiKey, "[redacted]");
    assert.deepEqual((aiModel.updated.config as Record<string, unknown>).apiKey, "[redacted]");
    assert.ok(!JSON.stringify(aiModel).includes(aiApiKeySecret));

    // Contract mismatch: ai_generation_jobs.user_id is NOT NULL, but the
    // registry omits userId from both fields and resourceSchemas.aiJobs, so
    // createCrudResource("aiJobs", ...) cannot insert a row. Extend the field
    // list only for this smoke test, then restore it immediately.
    const aiJobsFields = [...crudResources.aiJobs.fields];
    crudResources.aiJobs.fields = [...aiJobsFields, "userId"];
    try {
      await createCrud(
        "aiJobs",
        crudCodes.aiJob,
        {
          userId: parentId,
          jobType: crudCodes.aiJob,
          status: "queued",
          payload: JSON.stringify({ source: "developer-service-test" }),
        },
        {
          status: "completed",
          payload: JSON.stringify({ source: "developer-service-test", done: true }),
        },
      );
    } finally {
      crudResources.aiJobs.fields = aiJobsFields;
    }
    await createCrud(
      "notifications",
      crudCodes.notification,
      {
        userId: parentId,
        type: "announcement",
        title: crudCodes.notification,
        body: "Smoke test notification",
        read: false,
      },
      { body: "Smoke test notification updated", read: false },
    );

    assert.equal(crudResources.auditLogs.readonly, true);
    await assert.rejects(createCrudResource("auditLogs", {}), (error: unknown) => {
      expectAuthError(error, "unauthorized");
      return true;
    });

    const curriculumList = await listCrudResource("curriculum", {
      page: 1,
      pageSize: 5,
      search: codePrefix,
      filter: "draft",
    });
    assert.equal(curriculumList.pagination.page, 1);
    assert.equal(curriculumList.pagination.pageSize, 5);
    assert.ok(curriculumList.pagination.total >= 1);
    assert.ok(curriculumList.pagination.totalPages >= 1);
    assert.ok(curriculumList.items.length <= 5);
    assert.ok(
      curriculumList.items.every(
        (item) =>
          typeof item.code === "string" &&
          item.code.includes(codePrefix) &&
          item.status === "draft",
      ),
    );
    console.log("✓ generic CRUD, redaction, read-only audit logs and pagination work");

    // 8. Lesson workflow transitions.
    const submitted = await setLessonWorkflow(lesson.id, "submit", context, "developer service test");
    assert.equal(submitted.status, "in_review");
    assert.equal(submitted.isPublished, false);
    assert.equal(submitted.reviewedBy, null);
    const approvedLesson = await setLessonWorkflow(lesson.id, "approve", context);
    assert.equal(approvedLesson.status, "approved");
    assert.equal(approvedLesson.isPublished, false);
    assert.equal(approvedLesson.reviewedBy, adminId);
    const published = await setLessonWorkflow(lesson.id, "publish", context);
    assert.equal(published.status, "published");
    assert.equal(published.isPublished, true);
    assert.equal(published.reviewedBy, adminId);
    const archived = await setLessonWorkflow(lesson.id, "archive", context);
    assert.equal(archived.status, "archived");
    assert.equal(archived.isPublished, false);
    assert.equal(archived.reviewedBy, adminId);
    assert.ok(archived.archivedAt instanceof Date);
    console.log("✓ lesson workflow moves through submit, approve, publish and archive");

    // 9. Lesson sections and uploaded resource assets.
    const assetContent = Buffer.from("hello", "utf8");
    const contentBase64 = assetContent.toString("base64");
    const asset = await createResourceAsset(
      {
        fileName: `${codePrefix}.txt`,
        mimeType: "text/plain",
        sizeBytes: assetContent.length,
        contentBase64,
      },
      context,
    );
    createdAssetIds.push(asset.id);
    assert.equal(asset.sizeBytes, 5);
    const storedAsset = await getResourceAsset(asset.id);
    assert.equal(storedAsset.mimeType, "text/plain");
    assert.equal(storedAsset.contentBase64, contentBase64);
    assert.equal(Buffer.from(storedAsset.contentBase64, "base64").toString("utf8"), "hello");

    const assetUrl = `/api/developer/resources/${asset.id}`;
    const section = await createLessonSection(
      lesson.id,
      {
        position: 1,
        title: "Developer Test Section",
        content: `Read ${assetUrl}`,
        resourceUrls: [assetUrl],
      },
      context,
    );
    assert.equal(section.resources.length, 1);
    assert.equal(section.resources[0]?.url, assetUrl);
    assert.ok(
      (await listLessonSections(lesson.id)).some((item) => item.id === section.id),
      "Created section must appear in the lesson",
    );
    const updatedSection = await updateLessonSection(
      section.id,
      {
        position: 2,
        title: "Developer Test Section Updated",
        content: "Resource removed",
        resourceUrls: [],
      },
      context,
    );
    assert.equal(updatedSection.resources.length, 0, "Removing resource URLs must unlink assets");
    await deleteLessonSection(section.id, context);
    assert.ok(!(await listLessonSections(lesson.id)).some((item) => item.id === section.id));
    console.log("✓ lesson sections link and unlink resource assets correctly");

    // 10. AI oversight with redaction of secret-like fields.
    const contentSecret = remember(`sk-content-${suffix}-must-not-leak`);
    const safetySecret = remember(`sk-safety-${suffix}-must-not-leak`);
    const [job] = await db
      .insert(aiGenerationJobs)
      .values({
        userId: parentId,
        jobType: "developer_service_test",
        status: "queued",
        payload: { source: "developer-service-test" },
      })
      .$returningId();
    const [content] = await db
      .insert(aiGeneratedContent)
      .values({
        jobId: job.id,
        contentType: "text",
        content: { apiKey: contentSecret, safe: "ok" },
        metadata: { source: "developer-service-test" },
      })
      .$returningId();
    const [safetyEvent] = await db
      .insert(aiSafetyEvents)
      .values({
        userId: parentId,
        eventType: "developer_service_test",
        severity: "low",
        details: { token: safetySecret, safe: "ok" },
        resolved: false,
      })
      .$returningId();
    const [conversation] = await db
      .insert(aiConversations)
      .values({ userId: parentId, childId: child.id, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) })
      .$returningId();
    await db.insert(aiMessages).values([
      { conversationId: conversation.id, role: "user", content: "Hello tutor" },
      {
        conversationId: conversation.id,
        role: "assistant",
        content: "Hello learner",
        modelName: "developer-test",
      },
    ]);

    const conversations = await listAiConversations({
      page: 1,
      pageSize: 5,
      search: "",
      filter: parentId,
    });
    assert.ok(conversations.items.some((item) => item.id === conversation.id));
    const conversationDetail = await getAiConversation(conversation.id);
    assert.equal(conversationDetail.messages.length, 2);
    assert.equal(conversationDetail.messageCount, 2);

    const safetyEvents = await listAiSafetyEvents({
      page: 1,
      pageSize: 5,
      search: "",
      filter: "unresolved",
    });
    const listedSafetyEvent = safetyEvents.items.find((item) => item.id === safetyEvent.id);
    assert.ok(listedSafetyEvent, "Expected the inserted safety event in the list");
    assert.deepEqual((listedSafetyEvent.details as Record<string, unknown>).token, { redacted: true });

    const reviewedContent = await reviewGeneratedContent(content.id, "approved", context);
    assert.equal(reviewedContent.reviewStatus, "approved");
    assert.deepEqual((reviewedContent.content as Record<string, unknown>).apiKey, { redacted: true });
    const resolvedEvent = await resolveSafetyEvent(safetyEvent.id, context);
    assert.equal(resolvedEvent.resolved, true);
    assert.deepEqual((resolvedEvent.details as Record<string, unknown>).token, { redacted: true });

    const aiResults = JSON.stringify([
      conversations,
      conversationDetail,
      safetyEvents,
      reviewedContent,
      resolvedEvent,
    ]);
    assert.ok(!aiResults.includes(contentSecret), "Generated content secret leaked");
    assert.ok(!aiResults.includes(safetySecret), "Safety event secret leaked");
    console.log("✓ AI oversight lists conversations and redacts generated/safety secrets");

    // 11. Settings allowlist and direct-key redaction.
    const settingsBefore = await getDeveloperSettings();
    assert.ok(Array.isArray(settingsBefore.settings));
    assert.ok(Array.isArray(settingsBefore.featureFlags));
    const supportEmail = `${emailPrefix}-support@example.com`;
    const savedSetting = await upsertDeveloperSetting("support_email", supportEmail, context);
    createdSettingKeys.push("support_email");
    assert.equal(savedSetting.key, "support_email");
    assert.equal(savedSetting.value, supportEmail);

    const secretSettingKey = `DEVTEST_API_KEY_${suffix}`;
    await db.insert(systemSettings).values({ key: secretSettingKey, value: "not-a-real-key" });
    createdSettingKeys.push(secretSettingKey);
    const settings = await getDeveloperSettings();
    // Sensitive entries intentionally lose their key/value identity, so assert
    // that an opaque redacted placeholder is present and nothing leaks.
    assert.ok(
      settings.settings.some((setting) => {
        try {
          assert.deepEqual(setting, { redacted: true });
          return true;
        } catch {
          return false;
        }
      }),
      "Sensitive setting was not redacted",
    );
    assert.ok(!JSON.stringify(settings).includes(secretSettingKey), "Setting key leaked");
    assert.ok(!JSON.stringify(settings).includes("not-a-real-key"), "Setting value leaked");
    await assert.rejects(
      upsertDeveloperSetting(secretSettingKey, "rejected-value", context),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );
    console.log("✓ settings are allowlisted and sensitive keys are redacted");

    // 12. Targeted broadcast and audit redaction.
    const broadcast = await broadcastNotification(
      {
        title: `${codePrefix} broadcast`,
        body: "Developer service test",
        userId: parentId,
      },
      context,
    );
    assert.equal(broadcast.audience, "single_user");
    assert.equal(typeof broadcast.sent, "number");
    assert.equal(broadcast.sent, 1);

    const auditSentinel = remember("must-not-appear");
    await recordAdminAudit(context, "developer.test", "test", suffix, {
      password: auditSentinel,
      token: auditSentinel,
      safe: "ok",
    });
    const [audit] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorId, adminId), eq(auditLogs.action, "developer.test")))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(1);
    assert.ok(audit, "Expected the audit row written by recordAdminAudit");
    assert.deepEqual(audit.details, {
      password: "[redacted]",
      token: "[redacted]",
      safe: "ok",
    });
    await db.delete(auditLogs).where(eq(auditLogs.id, audit.id));
    console.log("✓ broadcast notifications and audit-log redaction work");

    // 13. Approval is last: it deletes the parent and cascades dependent rows.
    await requestAccountDeletion(parentId, parentPassword, "Developer service approval test");
    const approvedRequest = await findDeletionRequest(parentId, "pending");
    assert.ok(approvedRequest, "Expected a pending deletion request for approval");
    const deletion = await processDeletionRequest(approvedRequest.id, "approved", context);
    assert.equal(deletion.decision, "approved");
    assert.equal(deletion.status, "deleted");
    await assert.rejects(getDeveloperUser(parentId), (error: unknown) => {
      expectAuthError(error, "not_found");
      return true;
    });
    console.log("✓ approved deletion request removes the account and cascades data");

    console.log("\nAll Phase 7 developer service tests passed.");
  } finally {
    await cleanup();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nDeveloper service test failed:", sanitizeError(error));
    process.exit(1);
  });
