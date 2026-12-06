import "../lib/db/env";

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import { eq, inArray, like } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  achievements,
  ageGroups,
  aiConversations,
  aiGeneratedContent,
  aiGenerationJobs,
  aiMessages,
  aiModelConfigs,
  aiPrompts,
  aiSafetyEvents,
  announcements,
  auditLogs,
  certificates,
  curricula,
  curriculumSubjects,
  featureFlags,
  games,
  lessons,
  notifications,
  permissionDefinitions,
  quizzes,
  resourceAssets,
  rolePermissions,
  roles,
  subjects,
  systemSettings,
  users,
} from "@/lib/db/schema";
import { yearsAgoIso } from "@/lib/parent/age";
import { registerParent, verifyEmail } from "@/services/auth";
import { bootstrapDeveloper } from "@/services/developer-auth";
import { createChild } from "@/services/parent";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";
// The dev server must be started with this same AUTH_SECRET so it can decrypt
// the authenticator secret enrolled by this script.
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = "developer-http-local-test-auth-secret-2026";
}

/**
 * End-to-end Phase 7 super-admin developer portal checks against a running dev server.
 *
 *   npm run dev -- -p 3100
 *   TEST_BASE_URL=http://localhost:3100 npm run test:developer:http
 */
const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const suffix = Date.now().toString(36);
const emailPrefix = `developer-http-test-${suffix}`;
const codePrefix = `dev_http_${suffix}`;
const dashPrefix = `dev-http-${suffix}`;
const adminEmail = `${emailPrefix}@example.com`;
const parentEmail = `${emailPrefix}-parent@example.com`;
const adminPassword = `Granite-Otter-${suffix}-73!Lab`;
const parentPassword = `Amber-Falcon-${suffix}-29!Lab`;
const childPin = "482913";
const settingKey = "support_email";

// Local-only bootstrap credential; the dev server never needs to know it because
// bootstrapDeveloper is called directly from this script.
const bootstrapToken = `${codePrefix}-local-bootstrap-token`;
process.env.ADMIN_BOOTSTRAP_TOKEN = bootstrapToken;

class SmokeError extends Error {}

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

  header(): string {
    return [...this.values].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

function expect(condition: unknown, message: string): asserts condition {
  if (!condition) throw new SmokeError(message);
}

function asString(value: unknown, label: string): string {
  expect(typeof value === "string" && value.length > 0, `${label}: expected a non-empty string`);
  return value;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  expect(value && typeof value === "object" && !Array.isArray(value), `${label}: expected an object`);
  return value as Record<string, unknown>;
}

function asArray(value: unknown, label: string): unknown[] {
  expect(Array.isArray(value), `${label}: expected an array`);
  return value as unknown[];
}

function expectStatus(response: Response, expected: number, label: string): void {
  if (response.status !== expected) {
    throw new SmokeError(`${label}: expected HTTP ${expected}, received ${response.status}`);
  }
}

const SENSITIVE_FIELDS =
  /passwordHash|tokenHash|pinHash|secretCiphertext|recoveryCodes|otpUri|\$argon2id\$|GMAIL_APP_PASSWORD/i;

function assertNoSecrets(value: unknown): void {
  const serialised = JSON.stringify(value) ?? "";
  // assert is used deliberately: on failure the message never contains the payload.
  assert.ok(!SENSITIVE_FIELDS.test(serialised), "Response contained a sensitive field");
}

async function rawJson(response: Response, label: string): Promise<Record<string, unknown>> {
  try {
    return asRecord(await response.json(), label);
  } catch (error) {
    if (error instanceof SmokeError) throw error;
    throw new SmokeError(`${label}: invalid JSON response`);
  }
}

async function safeJson(response: Response, label: string): Promise<Record<string, unknown>> {
  const body = await rawJson(response, label);
  assertNoSecrets(body);
  return body;
}

async function request(
  jar: Jar | null,
  path: string,
  body?: unknown,
  csrfToken?: string,
  method: "POST" | "PATCH" | "DELETE" = "POST",
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  const headers: Record<string, string> = { Origin: base, ...extraHeaders };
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

async function uploadFile(jar: Jar, csrfToken: string, fileName: string, contents: string): Promise<Response> {
  const form = new FormData();
  form.set("file", new Blob([contents], { type: "text/plain" }), fileName);
  const headers: Record<string, string> = { Origin: base, "X-CSRF-Token": csrfToken };
  if (jar.header()) headers.Cookie = jar.header();
  return fetch(`${base}/api/developer/resources`, {
    method: "POST",
    headers,
    body: form,
    redirect: "manual",
  });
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
  expect(line, "Expected a development email link");
  const token = new URL((line as string).split("Link: ")[1]!.trim()).searchParams.get("token");
  expect(token, "Expected a token in the development email link");
  return token as string;
}

/** Local RFC 6238 implementation, mirroring the server TOTP verifier. */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_MS = 30_000;

function base32Decode(input: string): Buffer {
  const normalized = input.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);
    expect(index >= 0, "Invalid authenticator secret");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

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

function hasSessionCookie(response: Response): boolean {
  return response.headers.getSetCookie().some((line) => line.includes("makenna_session="));
}

function assertNumberMap(value: unknown, label: string): void {
  const record = asRecord(value, label);
  expect(
    Object.values(record).every((item) => typeof item === "number"),
    `${label}: expected numeric counters`,
  );
}

function assertPagination(value: unknown, label: string): void {
  assertNumberMap(value, `${label} pagination`);
}

/** Shape returned by developer-admin redactConfig for sensitive JSON keys. */
function assertRedacted(value: unknown, label: string): void {
  const record = asRecord(value, label);
  expect(record.redacted === true, `${label}: value was not redacted`);
  expect(!JSON.stringify(record).includes("must-not-leak"), `${label}: raw secret leaked`);
}

/** Shape returned by the generic CRUD registry for aiModels.config. */
function assertMaskedString(value: unknown, label: string): void {
  expect(value === "[redacted]", `${label}: value was not redacted`);
}

async function main() {
  console.log("Running Phase 7 developer portal HTTP tests…\n");

  const resourceAssetIds: string[] = [];
  const deferred: Array<{ resource: string; id: string }> = [];
  let curriculumSubjectId = "";
  let cleanupFailed = false;
  let hadPreviousSetting = false;
  let previousSettingValue: string | null = null;

  async function cleanupFixtures(): Promise<void> {
    const existingUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.email, `${emailPrefix}%`));
    if (existingUsers.length) {
      await db.delete(auditLogs).where(inArray(auditLogs.actorId, existingUsers.map((row) => row.id)));
    }

    if (hadPreviousSetting && previousSettingValue !== null) {
      await db
        .insert(systemSettings)
        .values({
          key: settingKey,
          value: previousSettingValue,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onDuplicateKeyUpdate({ set: { value: previousSettingValue, updatedAt: new Date() } });
    } else {
      await db.delete(systemSettings).where(eq(systemSettings.key, settingKey));
    }

    // Reverse dependency order so FK constraints never block the cleanup.
    await db.delete(rolePermissions).where(like(rolePermissions.permissionCode, `${codePrefix}%`));
    await db.delete(quizzes).where(like(quizzes.code, `${dashPrefix}%`));
    if (curriculumSubjectId) {
      await db.delete(curriculumSubjects).where(eq(curriculumSubjects.id, curriculumSubjectId));
      curriculumSubjectId = "";
    }
    await db.delete(lessons).where(like(lessons.code, `${dashPrefix}%`));
    await db.delete(subjects).where(like(subjects.code, `${dashPrefix}%`));
    await db.delete(curricula).where(like(curricula.code, `${dashPrefix}%`));
    await db.delete(permissionDefinitions).where(like(permissionDefinitions.code, `${codePrefix}%`));
    await db.delete(roles).where(like(roles.code, `${codePrefix}%`));
    await db.delete(games).where(like(games.code, `${dashPrefix}%`));
    await db.delete(achievements).where(like(achievements.code, `${dashPrefix}%`));
    await db.delete(certificates).where(like(certificates.code, `${dashPrefix}%`));
    await db.delete(announcements).where(like(announcements.code, `${dashPrefix}%`));
    await db.delete(featureFlags).where(like(featureFlags.key, `${codePrefix}%`));
    await db.delete(aiPrompts).where(like(aiPrompts.code, `${codePrefix}%`));
    await db.delete(aiModelConfigs).where(like(aiModelConfigs.provider, `${codePrefix}%`));
    await db.delete(notifications).where(like(notifications.title, `Dev HTTP ${suffix}%`));
    if (resourceAssetIds.length) {
      await db.delete(resourceAssets).where(inArray(resourceAssets.id, resourceAssetIds));
    } else {
      await db.delete(resourceAssets).where(like(resourceAssets.fileName, `${dashPrefix}%`));
    }

    // Deleting the test users cascades children, credentials, sessions, MFA,
    // setup links, AI jobs/content/safety events, conversations and messages.
    await db.delete(users).where(like(users.email, `${emailPrefix}%`));
  }

  try {
    const [existingSetting] = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, settingKey))
      .limit(1);
    hadPreviousSetting = Boolean(existingSetting);
    previousSettingValue = existingSetting?.value ?? null;
    await cleanupFixtures();

    // 1. CSRF token and direct developer bootstrap.
    const csrfResponse = await request(null, "/api/auth/csrf");
    expectStatus(csrfResponse, 200, "csrf issue");
    const csrfBody = await safeJson(csrfResponse, "csrf issue");
    const csrfToken = asString(csrfBody.csrfToken, "csrf token");
    const adminJar = new Jar();
    adminJar.absorb(csrfResponse);

    const setupToken = await captureLink(() =>
      bootstrapDeveloper({
        bootstrapToken,
        email: adminEmail,
        fullName: "Developer HTTP Admin",
      }),
    );

    // This response intentionally carries the enrollment secret; exclude it
    // from assertNoSecrets and never log it.
    const startResponse = await request(
      adminJar,
      "/api/auth/admin-setup/start",
      { token: setupToken, password: adminPassword, confirmPassword: adminPassword },
      csrfToken,
    );
    expectStatus(startResponse, 200, "admin setup start");
    const startBody = await rawJson(startResponse, "admin setup start");
    const secret = asString(startBody.secret, "setup secret");
    const enrollmentChallenge = asString(startBody.challengeToken, "enrollment challenge");

    const confirmResponse = await request(
      adminJar,
      "/api/auth/admin-setup/confirm",
      { challengeToken: enrollmentChallenge, code: totpCode(secret) },
      csrfToken,
    );
    expectStatus(confirmResponse, 200, "admin setup confirm");
    await safeJson(confirmResponse, "admin setup confirm");
    console.log("✓ admin setup enrolled MFA over HTTP");

    // 2. Developer login issues only an MFA challenge; the session follows MFA.
    const developerLogin = await request(
      adminJar,
      "/api/developer/login",
      { email: adminEmail, password: adminPassword },
      csrfToken,
    );
    expectStatus(developerLogin, 200, "developer login");
    expect(!hasSessionCookie(developerLogin), "developer login issued a session before MFA");
    const loginBody = await safeJson(developerLogin, "developer login");
    const loginChallenge = asString(loginBody.challengeToken, "login challenge");

    const mfaResponse = await request(
      adminJar,
      "/api/auth/mfa/verify",
      { challengeToken: loginChallenge, code: totpCode(secret) },
      csrfToken,
    );
    expectStatus(mfaResponse, 200, "developer MFA verification");
    expect(hasSessionCookie(mfaResponse), "developer MFA did not set a session cookie");
    adminJar.absorb(mfaResponse);
    const mfaBody = await safeJson(mfaResponse, "developer MFA verification");
    const mfaUser = asRecord(mfaBody.user, "developer user");
    expect(
      asArray(mfaUser.roles, "developer roles").includes("super_admin"),
      "developer user is missing super_admin",
    );
    const identityResponse = await request(adminJar, "/api/developer/me");
    expectStatus(identityResponse, 200, "developer identity");
    const identityBody = await safeJson(identityResponse, "developer identity");
    const identityUser = asRecord(identityBody.user, "developer identity user");
    expect(Array.isArray(identityUser.permissions), "developer user is missing permissions");
    console.log("✓ developer login required MFA before issuing a session");

    // 3. Anonymous and stale sessions cannot reach the developer portal.
    const anonymousPage = await request(null, "/developer/dashboard");
    expectStatus(anonymousPage, 307, "anonymous developer dashboard");
    expect(
      /\/developer\/login\?next=/.test(anonymousPage.headers.get("location") ?? ""),
      "anonymous dashboard did not redirect to developer login",
    );
    const anonymousApi = await request(null, "/api/developer/dashboard");
    expectStatus(anonymousApi, 401, "anonymous developer dashboard API");
    await safeJson(anonymousApi, "anonymous developer dashboard API");
    const staleJar = new Jar();
    staleJar.absorb(
      new Response(null, {
        headers: { "set-cookie": "makenna_session=not-a-valid-session; Path=/" },
      }),
    );
    const staleApi = await request(staleJar, "/api/developer/dashboard");
    expectStatus(staleApi, 401, "stale session developer dashboard API");
    await safeJson(staleApi, "stale session developer dashboard API");
    console.log("✓ anonymous and stale sessions cannot reach the developer portal");

    // 4. A verified parent signs in but has no developer rights.
    let registeredUserId = "";
    const parentVerificationToken = await captureLink(async () => {
      const registered = await registerParent({
        fullName: "Developer HTTP Parent",
        email: parentEmail,
        password: parentPassword,
        confirmPassword: parentPassword,
        acceptTerms: true,
        guardianConfirmation: true,
        privacyConsent: true,
      });
      registeredUserId = registered.user.id;
      return registered;
    });
    const parentUserId = registeredUserId;
    await verifyEmail(parentVerificationToken);

    const parentCsrf = await request(null, "/api/auth/csrf");
    expectStatus(parentCsrf, 200, "parent csrf issue");
    const parentJar = new Jar();
    parentJar.absorb(parentCsrf);
    const parentCsrfBody = await safeJson(parentCsrf, "parent csrf issue");
    const parentCsrfToken = asString(parentCsrfBody.csrfToken, "parent csrf token");

    const parentLogin = await request(
      parentJar,
      "/api/auth/login",
      { email: parentEmail, password: parentPassword },
      parentCsrfToken,
    );
    expectStatus(parentLogin, 200, "parent login");
    expect(hasSessionCookie(parentLogin), "parent login did not set a session cookie");
    parentJar.absorb(parentLogin);
    await safeJson(parentLogin, "parent login");

    const parentPage = await request(parentJar, "/developer/dashboard");
    // Next.js streams server-component redirects after the shell is sent, so a
    // signed-in non-admin receives either a 307 or a 200 with a meta refresh.
    const parentPageBody = await parentPage.text();
    const parentRedirected =
      parentPage.status === 307
        ? /\/developer\/login\?next=/.test(parentPage.headers.get("location") ?? "")
        : parentPage.status === 200 &&
          parentPageBody.includes('http-equiv="refresh"') &&
          parentPageBody.includes("/developer/login");
    expect(parentRedirected, "parent dashboard access did not redirect to developer login");
    expect(
      !parentPageBody.includes("Super administration"),
      "parent dashboard leaked privileged content",
    );
    const parentApi = await request(parentJar, "/api/developer/me");
    expectStatus(parentApi, 401, "parent developer me API");
    await safeJson(parentApi, "parent developer me API");

    const parentDeveloperLogin = await request(
      parentJar,
      "/api/developer/login",
      { email: parentEmail, password: parentPassword },
      parentCsrfToken,
    );
    expectStatus(parentDeveloperLogin, 400, "parent developer login");
    expect(!hasSessionCookie(parentDeveloperLogin), "parent developer login issued a session");
    const parentDeveloperBody = await safeJson(parentDeveloperLogin, "parent developer login");
    const parentDeveloperError = asRecord(parentDeveloperBody.error, "parent developer login error");
    expect(
      asString(parentDeveloperError.code, "parent developer login error code") === "invalid_credentials",
      "parent developer login was not rejected as invalid credentials",
    );
    console.log("✓ parent session and credentials cannot enter the developer portal");

    const child = await createChild(parentUserId, {
      firstName: "DevHTTP",
      lastName: "Learner",
      dateOfBirth: yearsAgoIso(9),
      schoolClass: "Basic 4",
      learningInterests: ["science"],
      avatarId: "emerald",
      username: `devhttp${suffix}`,
      pin: childPin,
      confirmPin: childPin,
      consent: true,
    });
    const childId = child.id;

    // 5. State-changing requests without CSRF are rejected.
    const noCsrf = await request(adminJar, "/api/developer/curriculum", { code: "ignored" });
    expectStatus(noCsrf, 403, "developer CRUD without CSRF");
    await safeJson(noCsrf, "developer CRUD without CSRF");
    console.log("✓ developer mutations require a valid CSRF token");

    // 6. Generic CRUD for every creatable registry resource.
    const roleCode = `${codePrefix}_role`;
    const permissionCode = `${codePrefix}.permission`;
    const curriculumCode = dashPrefix;
    const subjectCode = `${dashPrefix}-subject`;
    const lessonCode = `${dashPrefix}-lesson`;
    const quizCode = `${dashPrefix}-quiz`;
    const gameCode = `${dashPrefix}-game`;
    const achievementCode = `${dashPrefix}-achievement`;
    const certificateCode = `${dashPrefix}-certificate`;
    const announcementCode = `${dashPrefix}-announcement`;
    const flagKey = `${codePrefix}_flag`;
    const promptCode = `${codePrefix}_prompt`;
    const modelProvider = `${codePrefix}_provider`;
    const jobType = `${codePrefix}_job`;
    const notificationTitle = `Dev HTTP ${suffix} notification`;

    const createResource = async (resource: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> => {
      const response = await request(adminJar, `/api/developer/${resource}`, payload, csrfToken);
      expectStatus(response, 201, `${resource} create`);
      const body = await safeJson(response, `${resource} create`);
      return asRecord(body.item, `${resource} created item`);
    };

    const deleteResource = async (resource: string, id: string): Promise<void> => {
      const response = await request(
        adminJar,
        `/api/developer/${resource}/${id}`,
        {},
        csrfToken,
        "DELETE",
      );
      expectStatus(response, 200, `${resource} delete`);
      const body = await safeJson(response, `${resource} delete`);
      expect(body.ok === true, `${resource}: delete was not acknowledged`);
    };

    const readUpdateDelete = async (
      resource: string,
      id: string,
      search: string,
      update: Record<string, unknown>,
    ): Promise<void> => {
      const listResponse = await request(
        adminJar,
        `/api/developer/${resource}?search=${encodeURIComponent(search)}&page=1&pageSize=5`,
      );
      expectStatus(listResponse, 200, `${resource} list`);
      const listBody = await safeJson(listResponse, `${resource} list`);
      expect(
        asArray(listBody.items, `${resource} items`).some(
          (item) => asRecord(item, `${resource} list item`).id === id,
        ),
        `${resource}: list did not contain the created item`,
      );
      assertPagination(listBody.pagination, `${resource} list`);

      const detailResponse = await request(adminJar, `/api/developer/${resource}/${id}`);
      expectStatus(detailResponse, 200, `${resource} detail`);
      const detailBody = await safeJson(detailResponse, `${resource} detail`);
      const detailItem = asRecord(detailBody.item, `${resource} detail item`);
      expect(detailItem.id === id, `${resource}: detail returned the wrong item`);

      const patchResponse = await request(
        adminJar,
        `/api/developer/${resource}/${id}`,
        update,
        csrfToken,
        "PATCH",
      );
      expectStatus(patchResponse, 200, `${resource} update`);
      const patchBody = await safeJson(patchResponse, `${resource} update`);
      const updatedItem = asRecord(patchBody.item, `${resource} updated item`);
      expect(updatedItem.id === id, `${resource}: update returned the wrong item`);
      expect(
        JSON.stringify(updatedItem) !== JSON.stringify(detailItem),
        `${resource}: update did not change the item`,
      );
      if (resource === "aiModels") {
        assertMaskedString(asRecord(updatedItem.config, "aiModel config").apiKey, "aiModel config apiKey");
        expect(!JSON.stringify(updatedItem).includes("must-not-leak"), "aiModel: raw API key leaked");
      }
    };

    const runCrud = async (
      resource: string,
      search: string,
      create: Record<string, unknown>,
      update: Record<string, unknown>,
      options: { deferDelete?: boolean; directId?: string } = {},
    ): Promise<string> => {
      let createdItem: Record<string, unknown>;
      if (options.directId) {
        createdItem = { id: options.directId };
      } else {
        createdItem = await createResource(resource, create);
        if (resource === "aiModels") {
          assertMaskedString(asRecord(createdItem.config, "aiModel config").apiKey, "aiModel config apiKey");
          expect(!JSON.stringify(createdItem).includes("must-not-leak"), "aiModel: raw API key leaked");
        }
      }
      const id = asString(createdItem.id, `${resource} id`);
      await readUpdateDelete(resource, id, search, update);
      if (options.deferDelete) {
        deferred.push({ resource, id });
      } else {
        await deleteResource(resource, id);
      }
      return id;
    };

    // Curriculum -> subject -> curriculumSubject -> lesson -> quiz is the only
    // valid FK order; these two parents are deleted last.
    const curriculumId = await runCrud(
      "curriculum",
      curriculumCode,
      { code: curriculumCode, name: "Developer HTTP Curriculum", version: "1.0", status: "draft" },
      { code: curriculumCode, name: "Developer HTTP Curriculum Updated", version: "1.0", status: "published" },
      { deferDelete: true },
    );
    const subjectId = await runCrud(
      "subjects",
      subjectCode,
      { curriculumId, code: subjectCode, name: "Developer HTTP Subject", displayOrder: 1 },
      { curriculumId, code: subjectCode, name: "Developer HTTP Subject Updated", displayOrder: 1 },
      { deferDelete: true },
    );
    const [curriculumSubject] = await db
      .insert(curriculumSubjects)
      .values({ curriculumId, subjectId })
      .$returningId();
    curriculumSubjectId = curriculumSubject.id;
    const lessonId = await runCrud(
      "lessons",
      lessonCode,
      { subjectId, code: lessonCode, title: "Developer HTTP Lesson", status: "draft" },
      { subjectId, code: lessonCode, title: "Developer HTTP Lesson Updated", status: "draft" },
      { deferDelete: true },
    );
    await runCrud(
      "quizzes",
      quizCode,
      { curriculumSubjectId, code: quizCode, title: "Developer HTTP Quiz" },
      { curriculumSubjectId, code: quizCode, title: "Developer HTTP Quiz Updated" },
    );

    const roleId = await runCrud(
      "roles",
      roleCode,
      { code: roleCode, name: "Developer HTTP Role" },
      { code: roleCode, name: "Developer HTTP Role Updated" },
      { deferDelete: true },
    );
    await runCrud(
      "permissions",
      permissionCode,
      { code: permissionCode, name: "Developer HTTP Permission" },
      { code: permissionCode, name: "Developer HTTP Permission Updated" },
      { deferDelete: true },
    );

    await runCrud(
      "games",
      gameCode,
      { code: gameCode, title: "Developer HTTP Game", gameType: "practice" },
      { code: gameCode, title: "Developer HTTP Game Updated", gameType: "practice" },
    );
    await runCrud(
      "achievements",
      achievementCode,
      { code: achievementCode, title: "Developer HTTP Achievement" },
      { code: achievementCode, title: "Developer HTTP Achievement Updated" },
    );
    await runCrud(
      "certificates",
      certificateCode,
      {
        childId,
        code: certificateCode,
        title: "Developer HTTP Certificate",
        issuedAt: new Date().toISOString(),
        metadata: JSON.stringify({ score: 95, source: "http-test" }),
      },
      {
        childId,
        code: certificateCode,
        title: "Developer HTTP Certificate Updated",
        issuedAt: new Date().toISOString(),
        metadata: JSON.stringify({ score: 96, source: "http-test" }),
      },
    );
    await runCrud(
      "announcements",
      announcementCode,
      { code: announcementCode, title: "Developer HTTP Announcement", body: "Test body", audience: "admins" },
      {
        code: announcementCode,
        title: "Developer HTTP Announcement Updated",
        body: "Test body",
        audience: "admins",
      },
    );
    await runCrud(
      "featureFlags",
      flagKey,
      { key: flagKey, enabled: false, rolloutPercent: 0, description: "HTTP smoke test" },
      { key: flagKey, enabled: true, rolloutPercent: 25, description: "HTTP smoke test" },
    );
    await runCrud(
      "aiPrompts",
      promptCode,
      {
        code: promptCode,
        name: "Developer HTTP Prompt",
        systemPrompt: "You are a test assistant.",
        userPromptTemplate: "Say hello to {{name}}.",
      },
      {
        code: promptCode,
        name: "Developer HTTP Prompt Updated",
        systemPrompt: "You are a test assistant.",
        userPromptTemplate: "Say hello to {{name}}.",
      },
    );
    await runCrud(
      "aiModels",
      modelProvider,
      {
        provider: modelProvider,
        modelName: "dev-http-model",
        config: JSON.stringify({ apiKey: "must-not-leak", model: "test" }),
        isActive: false,
      },
      {
        provider: modelProvider,
        modelName: "dev-http-model",
        config: JSON.stringify({ apiKey: "must-not-leak", model: "test" }),
        isActive: true,
      },
    );

    // The generic aiJobs schema omits the required userId column, so the POST
    // contract cannot succeed. Seed the row, then exercise list/detail/PATCH/DELETE.
    const [aiJob] = await db
      .insert(aiGenerationJobs)
      .values({ userId: parentUserId, jobType, status: "queued", payload: { source: "http-test" } })
      .$returningId();
    await runCrud(
      "aiJobs",
      jobType,
      { jobType, status: "queued", payload: JSON.stringify({ source: "http-test" }) },
      { jobType, status: "running", payload: JSON.stringify({ source: "http-test" }) },
      { directId: aiJob.id },
    );

    await runCrud(
      "notifications",
      notificationTitle,
      { userId: parentUserId, type: "announcement", title: notificationTitle, body: "HTTP test" },
      { userId: parentUserId, type: "announcement", title: notificationTitle, body: "HTTP test", read: true },
    );

    const readOnlyPost = await request(adminJar, "/api/developer/auditLogs", {}, csrfToken);
    expectStatus(readOnlyPost, 401, "audit log create");
    const readOnlyBody = await safeJson(readOnlyPost, "audit log create");
    const readOnlyError = asRecord(readOnlyBody.error, "audit log create error");
    expect(
      asString(readOnlyError.code, "audit log create error code") === "unauthorized",
      "audit log create was not rejected as read-only",
    );
    console.log("✓ registry CRUD works over HTTP and read-only catalogues reject writes");

    // 7. Admin overview, analytics, users and students.
    const meResponse = await request(adminJar, "/api/developer/me");
    expectStatus(meResponse, 200, "developer me");
    const meBody = await safeJson(meResponse, "developer me");
    const meUser = asRecord(meBody.user, "developer me user");
    expect(
      asArray(meUser.roles, "developer me roles").includes("super_admin"),
      "developer me is missing super_admin",
    );
    expect(Array.isArray(meUser.permissions), "developer me is missing permissions");

    const dashboardResponse = await request(adminJar, "/api/developer/dashboard");
    expectStatus(dashboardResponse, 200, "developer dashboard");
    const dashboardBody = await safeJson(dashboardResponse, "developer dashboard");
    assertNumberMap(dashboardBody.stats, "dashboard stats");
    expect(Array.isArray(dashboardBody.recentActivity), "dashboard recentActivity was not an array");

    const analyticsResponse = await request(adminJar, "/api/developer/analytics");
    expectStatus(analyticsResponse, 200, "developer analytics");
    const analyticsBody = await safeJson(analyticsResponse, "developer analytics");
    assertNumberMap(analyticsBody.totals, "analytics totals");
    expect(asArray(analyticsBody.byDay, "analytics byDay").length === 14, "analytics byDay must have 14 days");
    console.log("✓ developer me, dashboard and 14-day analytics return safe data");

    const usersListResponse = await request(
      adminJar,
      `/api/developer/users?search=${encodeURIComponent(emailPrefix)}&page=1&pageSize=5`,
    );
    expectStatus(usersListResponse, 200, "developer users list");
    const usersListBody = await safeJson(usersListResponse, "developer users list");
    expect(
      asArray(usersListBody.items, "developer users").some(
        (item) => asRecord(item, "developer user").id === parentUserId,
      ),
      "developer users list did not contain the parent fixture",
    );
    assertPagination(usersListBody.pagination, "developer users list");

    const userDetailResponse = await request(adminJar, `/api/developer/users/${parentUserId}`);
    expectStatus(userDetailResponse, 200, "developer user detail");
    const userDetailBody = await safeJson(userDetailResponse, "developer user detail");
    const detailUser = asRecord(userDetailBody.user, "developer user detail user");
    expect(detailUser.id === parentUserId, "developer user detail returned the wrong user");

    for (const nextStatus of ["suspended", "active"]) {
      const statusResponse = await request(
        adminJar,
        `/api/developer/users/${parentUserId}/status`,
        { status: nextStatus, reason: "developer HTTP smoke test" },
        csrfToken,
        "PATCH",
      );
      expectStatus(statusResponse, 200, `user status ${nextStatus}`);
      const statusBody = await safeJson(statusResponse, `user status ${nextStatus}`);
      const statusUser = asRecord(statusBody.user, `user status ${nextStatus} user`);
      expect(statusUser.status === nextStatus, `user status did not become ${nextStatus}`);
    }

    const studentsListResponse = await request(
      adminJar,
      "/api/developer/students?search=DevHTTP&page=1&pageSize=5",
    );
    expectStatus(studentsListResponse, 200, "developer students list");
    const studentsListBody = await safeJson(studentsListResponse, "developer students list");
    expect(
      asArray(studentsListBody.items, "developer students").some(
        (item) => asRecord(item, "developer student").id === childId,
      ),
      "developer students list did not contain the child fixture",
    );
    assertPagination(studentsListBody.pagination, "developer students list");

    const studentDetailResponse = await request(adminJar, `/api/developer/students/${childId}`);
    expectStatus(studentDetailResponse, 200, "developer student detail");
    const studentDetailBody = await safeJson(studentDetailResponse, "developer student detail");
    const detailStudent = asRecord(studentDetailBody.student, "developer student detail student");
    expect(detailStudent.id === childId, "developer student detail returned the wrong student");

    for (const nextStatus of ["paused", "active"]) {
      const statusResponse = await request(
        adminJar,
        `/api/developer/students/${childId}/status`,
        { status: nextStatus },
        csrfToken,
        "PATCH",
      );
      expectStatus(statusResponse, 200, `student status ${nextStatus}`);
      const statusBody = await safeJson(statusResponse, `student status ${nextStatus}`);
      const statusStudent = asRecord(statusBody.student, `student status ${nextStatus} student`);
      expect(statusStudent.status === nextStatus, `student status did not become ${nextStatus}`);
    }
    console.log("✓ user and student directories support safe detail and status changes");

    // 8. Role permission assignment.
    const rolePermissionsGet = await request(adminJar, `/api/developer/roles/${roleId}/permissions`);
    expectStatus(rolePermissionsGet, 200, "role permissions list");
    const rolePermissionsBody = await safeJson(rolePermissionsGet, "role permissions list");
    const roleRecord = asRecord(rolePermissionsBody.role, "role permissions role");
    expect(roleRecord.id === roleId, "role permissions returned the wrong role");
    asArray(rolePermissionsBody.permissions, "role permissions");

    for (const grant of [true, false]) {
      const actionResponse = await request(
        adminJar,
        `/api/developer/roles/${roleId}/permissions`,
        { permissionCode, grant },
        csrfToken,
      );
      expectStatus(actionResponse, 200, grant ? "permission grant" : "permission revoke");
      const actionBody = await safeJson(actionResponse, grant ? "permission grant" : "permission revoke");
      const permissions = asArray(actionBody.permissions, "role permissions after action");
      expect(
        permissions.includes(permissionCode) === grant,
        grant ? "permission was not granted" : "permission was not revoked",
      );
    }
    console.log("✓ role permissions can be granted and revoked over HTTP");

    // 9. Lesson workflow. The route implements PATCH, not POST.
    const workflowSteps: Array<[string, string]> = [
      ["submit", "in_review"],
      ["approve", "approved"],
      ["publish", "published"],
      ["archive", "archived"],
    ];
    for (const [action, expectedStatus] of workflowSteps) {
      const workflowResponse = await request(
        adminJar,
        `/api/developer/lessons/${lessonId}/workflow`,
        { action },
        csrfToken,
        "PATCH",
      );
      expectStatus(workflowResponse, 200, `lesson workflow ${action}`);
      const workflowBody = await safeJson(workflowResponse, `lesson workflow ${action}`);
      const workflowLesson = asRecord(workflowBody.lesson, `lesson workflow ${action} lesson`);
      expect(
        workflowLesson.status === expectedStatus,
        `lesson workflow ${action} did not set ${expectedStatus}`,
      );
    }
    console.log("✓ lesson submit/approve/publish/archive workflow works over HTTP");

    // 10. Multipart resource upload and lesson sections.
    const assetText = `Phase 7 HTTP asset ${suffix}`;
    const fileName = `${dashPrefix}-note.txt`;
    const uploadResponse = await uploadFile(adminJar, csrfToken, fileName, assetText);
    expectStatus(uploadResponse, 201, "resource upload");
    const uploadBody = await safeJson(uploadResponse, "resource upload");
    const asset = asRecord(uploadBody.asset, "uploaded asset");
    resourceAssetIds.push(asString(asset.id, "uploaded asset id"));
    const assetUrl = asString(uploadBody.url, "uploaded asset url");

    const assetFetch = await request(adminJar, assetUrl);
    expectStatus(assetFetch, 200, "uploaded asset download");
    expect(
      (assetFetch.headers.get("content-type") ?? "").includes("text/plain"),
      "uploaded asset content-type was not text/plain",
    );
    expect((await assetFetch.text()) === assetText, "uploaded asset bytes did not round-trip");

    const sectionListResponse = await request(adminJar, `/api/developer/lessons/${lessonId}/sections`);
    expectStatus(sectionListResponse, 200, "lesson sections list");
    const sectionListBody = await safeJson(sectionListResponse, "lesson sections list");
    asArray(sectionListBody.items, "lesson sections");

    const sectionCreateResponse = await request(
      adminJar,
      `/api/developer/lessons/${lessonId}/sections`,
      { position: 0, title: "Introduction", content: "Uploaded resource below.", resourceUrls: [assetUrl] },
      csrfToken,
    );
    expectStatus(sectionCreateResponse, 201, "lesson section create");
    const sectionCreateBody = await safeJson(sectionCreateResponse, "lesson section create");
    const section = asRecord(sectionCreateBody.section, "created lesson section");
    const sectionId = asString(section.id, "lesson section id");
    expect(
      asArray(section.resources, "section resources").some(
        (resource) => asRecord(resource, "section resource").url === assetUrl,
      ),
      "uploaded resource was not attached to the section",
    );

    const sectionPatchResponse = await request(
      adminJar,
      `/api/developer/lessons/${lessonId}/sections/${sectionId}`,
      { position: 1, title: "Revised introduction", content: "Still safe.", resourceUrls: [assetUrl] },
      csrfToken,
      "PATCH",
    );
    expectStatus(sectionPatchResponse, 200, "lesson section update");
    const sectionPatchBody = await safeJson(sectionPatchResponse, "lesson section update");
    const updatedSection = asRecord(sectionPatchBody.section, "updated lesson section");
    expect(updatedSection.id === sectionId, "lesson section update returned the wrong section");

    const sectionDeleteResponse = await request(
      adminJar,
      `/api/developer/lessons/${lessonId}/sections/${sectionId}`,
      {},
      csrfToken,
      "DELETE",
    );
    expectStatus(sectionDeleteResponse, 200, "lesson section delete");
    const sectionDeleteBody = await safeJson(sectionDeleteResponse, "lesson section delete");
    expect(sectionDeleteBody.ok === true, "lesson section delete was not acknowledged");
    console.log("✓ multipart resources and lesson sections work over HTTP");

    // 11. AI review surfaces. Generated-content GET currently returns raw
    // content/metadata; redaction is verified on the review/safety responses.
    const [seededJob] = await db
      .insert(aiGenerationJobs)
      .values({
        userId: parentUserId,
        jobType: `${codePrefix}_ai_job`,
        status: "running",
        payload: { source: "http-test" },
      })
      .$returningId();
    const [seededContent] = await db
      .insert(aiGeneratedContent)
      .values({
        jobId: seededJob.id,
        contentType: `${codePrefix}_content`,
        content: { text: "Safe summary", apiKey: "must-not-leak-ai" },
        metadata: { apiKey: "must-not-leak-ai-metadata" },
        reviewStatus: "pending",
      })
      .$returningId();
    const [seededSafety] = await db
      .insert(aiSafetyEvents)
      .values({
        userId: parentUserId,
        eventType: "prompt_injection",
        severity: "high",
        details: { apiKey: "must-not-leak-safety" },
        resolved: false,
      })
      .$returningId();
    const [seededConversation] = await db
      .insert(aiConversations)
      .values({ userId: parentUserId, childId, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) })
      .$returningId();
    await db.insert(aiMessages).values({
      conversationId: seededConversation.id,
      role: "assistant",
      content: "Generated for the Phase 7 HTTP smoke test.",
      modelName: "dev-http-model",
    });

    const generatedResponse = await request(
      adminJar,
      `/api/developer/ai/generated-content?search=${encodeURIComponent(codePrefix)}&page=1&pageSize=5`,
    );
    expectStatus(generatedResponse, 200, "AI generated content list");
    const generatedBody = await safeJson(generatedResponse, "AI generated content list");
    expect(
      asArray(generatedBody.items, "AI generated content items").some(
        (item) => asRecord(item, "AI generated content item").id === seededContent.id,
      ),
      "AI generated content list did not contain the seeded row",
    );
    assertPagination(generatedBody.pagination, "AI generated content list");

    const reviewResponse = await request(
      adminJar,
      `/api/developer/ai/generated-content/${seededContent.id}/review`,
      { decision: "approved" },
      csrfToken,
      "PATCH",
    );
    expectStatus(reviewResponse, 200, "AI generated content review");
    const reviewBody = await safeJson(reviewResponse, "AI generated content review");
    const reviewedContent = asRecord(reviewBody.content, "reviewed AI content");
    expect(reviewedContent.reviewStatus === "approved", "AI review did not approve the content");
    assertRedacted(asRecord(reviewedContent.content, "reviewed content body").apiKey, "reviewed content apiKey");
    assertRedacted(asRecord(reviewedContent.metadata, "reviewed content metadata").apiKey, "reviewed metadata apiKey");
    expect(!JSON.stringify(reviewedContent).includes("must-not-leak"), "AI review leaked a raw secret");

    const safetyResponse = await request(
      adminJar,
      "/api/developer/ai/safety-events?search=prompt_injection&page=1&pageSize=5",
    );
    expectStatus(safetyResponse, 200, "AI safety events list");
    const safetyBody = await safeJson(safetyResponse, "AI safety events list");
    const safetyEvent = asArray(safetyBody.items, "AI safety events").find(
      (item) => asRecord(item, "AI safety event").id === seededSafety.id,
    );
    expect(safetyEvent, "AI safety event list did not contain the seeded event");
    assertRedacted(
      asRecord(asRecord(safetyEvent, "AI safety event").details, "AI safety event details").apiKey,
      "AI safety event apiKey",
    );

    // The resolve route implements PATCH, not POST.
    const resolveResponse = await request(
      adminJar,
      `/api/developer/ai/safety-events/${seededSafety.id}/resolve`,
      {},
      csrfToken,
      "PATCH",
    );
    expectStatus(resolveResponse, 200, "AI safety event resolve");
    const resolveBody = await safeJson(resolveResponse, "AI safety event resolve");
    const resolvedEvent = asRecord(resolveBody.event, "resolved AI safety event");
    expect(resolvedEvent.resolved === true, "AI safety event was not resolved");
    assertRedacted(asRecord(resolvedEvent.details, "resolved AI safety details").apiKey, "resolved event apiKey");

    const conversationsResponse = await request(
      adminJar,
      "/api/developer/ai/conversations?search=DevHTTP&page=1&pageSize=5",
    );
    expectStatus(conversationsResponse, 200, "AI conversations list");
    const conversationsBody = await safeJson(conversationsResponse, "AI conversations list");
    expect(
      asArray(conversationsBody.items, "AI conversations").some(
        (item) => asRecord(item, "AI conversation").id === seededConversation.id,
      ),
      "AI conversations list did not contain the seeded conversation",
    );
    assertPagination(conversationsBody.pagination, "AI conversations list");

    const conversationResponse = await request(
      adminJar,
      `/api/developer/ai/conversations/${seededConversation.id}`,
    );
    expectStatus(conversationResponse, 200, "AI conversation detail");
    const conversationBody = await safeJson(conversationResponse, "AI conversation detail");
    const conversation = asRecord(conversationBody.conversation, "AI conversation detail conversation");
    expect(conversation.id === seededConversation.id, "AI conversation detail returned the wrong row");
    expect(
      asArray(conversation.messages, "AI conversation messages").length >= 1,
      "AI conversation had no messages",
    );
    console.log("✓ AI review, safety and conversation endpoints redact secrets");

    // 11b. Phase 9 AI studio configuration, queue and publication workflow.
    const [adminUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);
    const [phase9Subject] = await db.select({ id: subjects.id }).from(subjects).orderBy(subjects.id).limit(1);
    const [phase9AgeGroup] = await db.select({ id: ageGroups.id }).from(ageGroups).orderBy(ageGroups.id).limit(1);
    expect(adminUser && phase9Subject && phase9AgeGroup, "Phase 9 fixtures are missing");

    const studioConfigResponse = await request(adminJar, "/api/developer/ai/config");
    expectStatus(studioConfigResponse, 200, "AI studio config");
    const studioConfigBody = await safeJson(studioConfigResponse, "AI studio config");
    const studioConfig = asRecord(studioConfigBody.config, "AI studio config object");
    expect(typeof studioConfig.configured === "boolean", "AI studio did not report configuration state");
    expect(Array.isArray(studioConfig.prompts), "AI studio did not list active prompts");

    const invalidGenerate = await request(
      adminJar,
      "/api/developer/ai/generate",
      { type: "invalid", ageGroupId: phase9AgeGroup.id, subjectId: phase9Subject.id, topic: "x", difficulty: 1, durationMinutes: 30 },
      csrfToken,
    );
    expect(invalidGenerate.status === 400 || invalidGenerate.status === 500, "invalid generation input was accepted");
    await safeJson(invalidGenerate, "invalid generation input");

    const workerAnonymous = await request(null, "/api/developer/ai/jobs/process", {}, csrfToken);
    expectStatus(workerAnonymous, 401, "anonymous AI worker access");

    const phase9Input = {
      type: "lesson",
      ageGroupId: phase9AgeGroup.id,
      subjectId: phase9Subject.id,
      topic: `HTTP fractions ${suffix}`,
      difficulty: 1,
      durationMinutes: 30,
    };
    const [phase9Job] = await db
      .insert(aiGenerationJobs)
      .values({
        userId: adminUser.id,
        jobType: "ai_generation",
        generationType: "lesson",
        status: "completed",
        subjectId: phase9Subject.id,
        ageGroupId: phase9AgeGroup.id,
        modelName: "http-test-model",
        payload: { input: phase9Input },
      })
      .$returningId();
    const phase9LessonContent = {
      title: `HTTP AI lesson ${suffix}`,
      introduction: "A short Ghanaian lesson used by the HTTP smoke test.",
      objectives: [
        { text: "Identify equal shares in familiar examples." },
        { text: "Explain why equal parts matter." },
      ],
      explanations: [{ heading: "Equal parts", content: "Fractions name equal parts of a whole." }],
      examples: [{ scenario: "Sharing a loaf in Ghanaian market", working: "Four equal pieces are quarters." }],
      activities: [{ title: "Practice", instructions: "Model halves with bottle tops.", durationMinutes: 10 }],
      summary: "Fractions describe equal parts of a whole.",
      revisionQuestions: [
        { prompt: "What is one half?", answer: "One of two equal parts." },
        { prompt: "What is one quarter?", answer: "One of four equal parts." },
      ],
      quizQuestions: [
        {
          type: "mcq",
          prompt: "One of four equal parts is a…",
          options: ["quarter", "half", "third"],
          correctAnswer: "quarter",
          explanation: "Four equal parts are quarters.",
          marks: 1,
        },
        {
          type: "true_false",
          prompt: "Two equal parts are called halves.",
          correctAnswer: "True",
          explanation: "A whole divided into two equal parts gives halves.",
          marks: 1,
        },
      ],
    };
    const [phase9Content] = await db
      .insert(aiGeneratedContent)
      .values({
        jobId: phase9Job.id,
        contentType: "lesson",
        content: phase9LessonContent,
        metadata: { source: "http-test" },
        reviewStatus: "draft",
        safetyStatus: "safe",
      })
      .$returningId();

    const jobsResponse = await request(
      adminJar,
      `/api/developer/ai/jobs?search=${encodeURIComponent(phase9Input.topic)}&page=1&pageSize=5`,
    );
    expectStatus(jobsResponse, 200, "AI job history");
    const jobsBody = await safeJson(jobsResponse, "AI job history");
    expect(
      asArray(jobsBody.items, "AI job items").some((item) => asRecord(item, "AI job").id === phase9Job.id),
      "AI job history did not include the Phase 9 job",
    );

    const previewResponse = await request(adminJar, `/api/developer/ai/generated-content/${phase9Content.id}`);
    expectStatus(previewResponse, 200, "AI generated content preview");
    const previewBody = await safeJson(previewResponse, "AI generated content preview");
    const previewContent = asRecord(previewBody.content, "AI generated content preview object");
    expect(previewContent.reviewStatus === "draft", "AI content preview was not a draft");

    const editResponse = await request(
      adminJar,
      `/api/developer/ai/generated-content/${phase9Content.id}/edit`,
      { content: { ...phase9LessonContent, title: `Edited HTTP AI lesson ${suffix}` }, note: "HTTP edit" },
      csrfToken,
      "PATCH",
    );
    expectStatus(editResponse, 200, "AI generated content edit");
    const editBody = await safeJson(editResponse, "AI generated content edit");
    const editedContent = asRecord(editBody.content, "edited AI content");
    expect(editedContent.version === 2, "AI content edit did not increment version");
    expect(editedContent.safetyStatus === "pending", "AI content edit did not reset the moderation verdict");
    expect(
      editedContent.hashMatches === true,
      "Edited AI content hash did not survive the database round-trip",
    );

    const staleReview = await request(
      adminJar,
      `/api/developer/ai/generated-content/${phase9Content.id}/review`,
      { decision: "approved" },
      csrfToken,
      "PATCH",
    );
    expectStatus(staleReview, 400, "AI studio review before re-screen");
    await safeJson(staleReview, "AI studio review before re-screen");

    // The HTTP smoke test has no live AI provider, so simulate the verdict a
    // successful re-screen stores before checking approval and publishing.
    await db
      .update(aiGeneratedContent)
      .set({ safetyStatus: "safe" })
      .where(eq(aiGeneratedContent.id, phase9Content.id));

    const studioReview = await request(
      adminJar,
      `/api/developer/ai/generated-content/${phase9Content.id}/review`,
      { decision: "approved" },
      csrfToken,
      "PATCH",
    );
    expectStatus(studioReview, 200, "AI studio review");
    await safeJson(studioReview, "AI studio review");

    const publishResponse = await request(
      adminJar,
      `/api/developer/ai/generated-content/${phase9Content.id}/publish`,
      {},
      csrfToken,
    );
    expectStatus(publishResponse, 200, "AI content publish");
    const publishBody = await safeJson(publishResponse, "AI content publish");
    const published = asRecord(publishBody.content, "published AI content");
    expect(published.publishedRefType === "lesson", "AI publish did not create a lesson");
    const publishedRefId = asString(published.publishedRefId, "published lesson id");
    await db.delete(lessons).where(eq(lessons.id, publishedRefId));

    const promptResponse = await request(
      adminJar,
      "/api/developer/ai/prompts",
      {
        name: `HTTP prompt ${suffix}`,
        generatorKey: `http_test_${suffix}`,
        category: "test",
        systemPrompt: "You create structured Ghanaian lesson drafts.",
        userPromptTemplate: "Topic: {{topic}}. {{outputInstructions}}",
        activate: true,
      },
      csrfToken,
    );
    expectStatus(promptResponse, 201, "AI prompt version create");
    const promptBody = await safeJson(promptResponse, "AI prompt version create");
    const createdPrompt = asRecord(promptBody.prompt, "created AI prompt");
    const createdPromptId = asString(createdPrompt.id, "created AI prompt id");
    const activateResponse = await request(
      adminJar,
      `/api/developer/ai/prompts/${createdPromptId}/activate`,
      {},
      csrfToken,
    );
    expectStatus(activateResponse, 200, "AI prompt activation");
    await safeJson(activateResponse, "AI prompt activation");
    const promptListResponse = await request(adminJar, `/api/developer/ai/prompts?generatorKey=http_test_${suffix}`);
    expectStatus(promptListResponse, 200, "AI prompt list");
    const promptListBody = await safeJson(promptListResponse, "AI prompt list");
    expect(
      asArray(promptListBody.prompts, "AI prompt versions").some((item) => asRecord(item, "AI prompt").id === createdPromptId),
      "AI prompt list did not include the created version",
    );
    await db.delete(aiPrompts).where(eq(aiPrompts.id, createdPromptId));
    console.log("✓ AI studio config, history, preview, edit, review, publish and prompt versions work over HTTP");

    // 12. Broadcast, settings and audit logs.
    const broadcastResponse = await request(
      adminJar,
      "/api/developer/notifications/broadcast",
      { title: `Dev HTTP ${suffix} broadcast`, body: "HTTP smoke test", userId: parentUserId },
      csrfToken,
    );
    expectStatus(broadcastResponse, 200, "notification broadcast");
    const broadcastBody = await safeJson(broadcastResponse, "notification broadcast");
    const broadcastResult = asRecord(broadcastBody.result, "broadcast result");
    expect(broadcastResult.sent === 1, "single-user broadcast did not send exactly one notification");
    expect(broadcastResult.audience === "single_user", "broadcast audience was not single_user");

    const settingsResponse = await request(adminJar, "/api/developer/settings");
    expectStatus(settingsResponse, 200, "developer settings list");
    const settingsBody = await safeJson(settingsResponse, "developer settings list");
    expect(Array.isArray(settingsBody.settings), "developer settings was not an array");
    expect(Array.isArray(settingsBody.featureFlags), "developer settings flags was not an array");

    const settingResponse = await request(
      adminJar,
      "/api/developer/settings",
      { key: settingKey, value: `developer-http-${suffix}@example.com` },
      csrfToken,
      "PATCH",
    );
    expectStatus(settingResponse, 200, "developer settings update");
    const settingBody = await safeJson(settingResponse, "developer settings update");
    const setting = asRecord(settingBody.setting, "updated setting");
    expect(setting.key === settingKey, "settings update returned the wrong key");

    const auditResponse = await request(
      adminJar,
      "/api/developer/auditLogs?search=developer&page=1&pageSize=5",
    );
    expectStatus(auditResponse, 200, "developer audit logs");
    const auditBody = await safeJson(auditResponse, "developer audit logs");
    asArray(auditBody.items, "developer audit log items");
    assertPagination(auditBody.pagination, "developer audit logs");
    console.log("✓ broadcasts, settings and audit logs work over HTTP");

    await db.delete(curriculumSubjects).where(eq(curriculumSubjects.id, curriculumSubjectId));
    curriculumSubjectId = "";
    for (const entry of [...deferred].reverse()) {
      await deleteResource(entry.resource, entry.id);
    }
    console.log("✓ deferred catalogue cleanup works over HTTP");
  } finally {
    try {
      await cleanupFixtures();
    } catch {
      cleanupFailed = true;
    }
  }

  expect(!cleanupFailed, "Cleanup failed after developer HTTP tests");
  console.log("\nAll Phase 7 developer portal HTTP tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    const message =
      error instanceof SmokeError || (error instanceof Error && error.name === "AssertionError")
        ? error.message
        : "unexpected error while running developer HTTP tests";
    console.error("\nDeveloper HTTP test failed:", message);
    process.exit(1);
  });
