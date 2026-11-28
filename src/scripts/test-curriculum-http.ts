import "../lib/db/env";

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import { eq, inArray, like, or } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  auditLogs,
  classes,
  curricula,
  curriculumImports,
  educationLevels,
  lessonClasses,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonResources,
  lessonSections,
  lessons,
  users,
} from "@/lib/db/schema";
import { registerParent, verifyEmail } from "@/services/auth";
import { bootstrapDeveloper } from "@/services/developer-auth";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";
// The dev server must be started with this same AUTH_SECRET so it can decrypt
// the authenticator secret enrolled by this script.
const previousAuthSecret = process.env.AUTH_SECRET;
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = "curriculum-http-local-test-auth-secret-2026";
}

/**
 * End-to-end Phase 8 curriculum checks against a running dev server.
 *
 *   npm run dev -- -p 3100
 *   TEST_BASE_URL=http://localhost:3100 npm run test:curriculum:http
 */
const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const suffix = Date.now().toString(36);
const emailPrefix = `curriculum-http-test-${suffix}`;
const underscorePrefix = `cur_http_${suffix}`;
const dashPrefix = `cur-http-${suffix}`;
const adminEmail = `${emailPrefix}@example.com`;
const parentEmail = `${emailPrefix}-parent@example.com`;
const adminPassword = `Granite-Otter-${suffix}-73!Lab`;
const parentPassword = `Amber-Falcon-${suffix}-29!Lab`;
const sourceReference = `Curriculum HTTP test ${suffix}`;
const sourceUrl = `https://example.org/curriculum/${suffix}`;

const importFramework = `curriculum_http_${suffix}`;
const importVersion = "1.0";
const importCurriculumCode = `${importFramework}-${importVersion}`
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")
  .slice(0, 40);
const importLevelCode = `imp_lvl_${suffix}`;
const importClassCode = `imp-class-${suffix}`;
const importSubjectCode = `imp-subject-${suffix}`;
const importStrandCode = `imp_strand_${suffix}`;
const importSubStrandCode = `imp_substrand_${suffix}`;
const importStandardCode = `imp_standard_${suffix}`;
const importIndicatorCode = `imp_indicator_${suffix}`;
const importObjectiveCode = `imp_objective_${suffix}`;

// Local-only bootstrap credential; the dev server never needs to know it because
// bootstrapDeveloper is called directly from this script.
const bootstrapToken = `${underscorePrefix}-local-bootstrap-token`;
const previousBootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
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
  const headers: Record<string, string> = { ...extraHeaders };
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

async function jsonRequest(
  jar: Jar | null,
  csrfToken: string | undefined,
  path: string,
  body: unknown,
  method: "POST" | "PATCH" | "DELETE",
  label: string,
  expectedStatus = 200,
): Promise<Record<string, unknown>> {
  const response = await request(jar, path, body, csrfToken, method);
  expectStatus(response, expectedStatus, label);
  return safeJson(response, label);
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

function assertPagination(value: unknown, label: string): void {
  const pagination = asRecord(value, `${label} pagination`);
  for (const key of ["page", "pageSize", "total", "totalPages"]) {
    expect(
      typeof pagination[key] === "number" && Number.isFinite(pagination[key]),
      `${label} pagination.${key} must be numeric`,
    );
  }
  expect(pagination.page === 1, `${label}: expected page 1`);
  expect(pagination.pageSize === 5, `${label}: expected pageSize 5`);
}

function expectErrorCode(body: Record<string, unknown>, code: string, label: string): void {
  const error = asRecord(body.error, `${label} error`);
  expect(asString(error.code, `${label} error code`) === code, `${label}: expected ${code}`);
}

async function createCrudHttp(
  jar: Jar,
  csrfToken: string,
  resource: string,
  input: Record<string, unknown>,
  label: string,
): Promise<string> {
  const body = await jsonRequest(
    jar,
    csrfToken,
    `/api/developer/${resource}`,
    input,
    "POST",
    `create ${label}`,
    201,
  );
  expect(body.ok === true, `create ${label}: response was not ok`);
  const item = asRecord(body.item, `create ${label} item`);
  return asString(item.id, `create ${label} id`);
}

async function listCrudHttp(
  jar: Jar,
  resource: string,
  params: Record<string, string>,
  createdId: string,
  label: string,
): Promise<void> {
  const query = new URLSearchParams(params).toString();
  const body = await safeJson(await request(jar, `/api/developer/${resource}?${query}`), `list ${label}`);
  expect(body.ok === true, `list ${label}: response was not ok`);
  assertPagination(body.pagination, label);
  const items = asArray(body.items, `list ${label} items`);
  expect(
    items.some((item) => asRecord(item, `list ${label} item`).id === createdId),
    `list ${label}: created row ${createdId} was not returned`,
  );
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// The importer normalises human-readable headers (for example, "Source Url")
// into camelCase keys, so use spaced labels rather than pre-camelCased names.
const importHeaders = [
  "framework",
  "version",
  "Source Reference",
  "Source Url",
  "Education Level Code",
  "Education Level Name",
  "Class Code",
  "Class Name",
  "Subject Code",
  "Subject Name",
  "Strand Code",
  "Strand Name",
  "Sub Strand Code",
  "Sub Strand Name",
  "Content Standard Code",
  "Content Standard",
  "Indicator Code",
  "Indicator",
  "Learning Objective Code",
  "Learning Objective",
];

function importRow(overrides: Partial<Record<string, string>> = {}): string {
  const row: Record<string, string> = {
    framework: importFramework,
    version: importVersion,
    "Source Reference": sourceReference,
    "Source Url": sourceUrl,
    "Education Level Code": importLevelCode,
    "Education Level Name": "Imported basic level",
    "Class Code": importClassCode,
    "Class Name": "Basic 3",
    "Subject Code": importSubjectCode,
    "Subject Name": "Imported mathematics",
    "Strand Code": importStrandCode,
    "Strand Name": "Imported number strand",
    "Sub Strand Code": importSubStrandCode,
    "Sub Strand Name": "Imported counting sub-strand",
    "Content Standard Code": importStandardCode,
    "Content Standard": "Count and represent numbers up to one hundred.",
    "Indicator Code": importIndicatorCode,
    Indicator: "Demonstrates counting to one hundred.",
    "Learning Objective Code": importObjectiveCode,
    "Learning Objective": "Counts objects accurately in tens and ones.",
    ...overrides,
  };
  return importHeaders.map((header) => csvCell(row[header] ?? "")).join(",");
}

function importCsv(...rows: string[]): string {
  return [importHeaders.join(","), ...rows].join("\n");
}

async function main() {
  console.log("Running Phase 8 curriculum HTTP tests…\n");

  async function cleanupFixtures(): Promise<void> {
    const existingUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.email, `${emailPrefix}%`));
    if (existingUsers.length) {
      await db
        .delete(auditLogs)
        .where(inArray(auditLogs.actorId, existingUsers.map((row) => row.id)));
    }

    // Reverse dependency order so foreign keys never block cleanup.
    await db.delete(lessons).where(like(lessons.code, `${dashPrefix}%`));
    const curriculumCodes = [
      like(curricula.code, `${dashPrefix}%`),
      eq(curricula.code, importCurriculumCode),
    ];
    await db.delete(curricula).where(or(...curriculumCodes)!);
    await db
      .delete(educationLevels)
      .where(or(like(educationLevels.code, `${underscorePrefix}%`), eq(educationLevels.code, importLevelCode))!);
    await db
      .delete(classes)
      .where(or(like(classes.code, `${dashPrefix}%`), eq(classes.code, importClassCode))!);
    // Cascades sessions, MFA state, setup tokens, parent profiles and audit rows.
    await db.delete(users).where(like(users.email, `${emailPrefix}%`));
  }

  try {
    await cleanupFixtures();

    // 1. CSRF cookie, direct bootstrap and MFA enrollment over HTTP.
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
        fullName: "Curriculum HTTP Admin",
      }),
    );
    const startResponse = await request(
      adminJar,
      "/api/auth/admin-setup/start",
      { token: setupToken, password: adminPassword, confirmPassword: adminPassword },
      csrfToken,
    );
    expectStatus(startResponse, 200, "admin setup start");
    // This response intentionally carries the enrollment secret; never log it.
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
    const identityResponse = await request(adminJar, "/api/developer/me");
    expectStatus(identityResponse, 200, "developer identity");
    const identityBody = await safeJson(identityResponse, "developer identity");
    const identityUser = asRecord(identityBody.user, "developer identity user");
    expect(
      asArray(identityUser.roles, "developer roles").includes("super_admin"),
      "developer user is missing super_admin",
    );
    console.log("✓ developer bootstrap, MFA enrollment and login succeed over HTTP");

    // 2. Build the full curriculum taxonomy through generic CRUD endpoints.
    const educationLevelId = await createCrudHttp(
      adminJar,
      csrfToken,
      "educationLevels",
      { code: underscorePrefix, name: `${dashPrefix} basic level`, displayOrder: 1 },
      "education level",
    );
    const classId = await createCrudHttp(
      adminJar,
      csrfToken,
      "classes",
      {
        code: `${dashPrefix}-class`,
        name: "Basic 3",
        educationLevelId,
        minAge: 5,
        maxAge: 12,
      },
      "class",
    );
    const curriculumId = await createCrudHttp(
      adminJar,
      csrfToken,
      "curriculum",
      {
        code: `${dashPrefix}-curriculum`,
        name: `${dashPrefix} curriculum`,
        framework: "makenna_test",
        version: "1.0",
        status: "draft",
        description: "Phase 8 HTTP test curriculum",
        sourceReference,
        sourceUrl,
      },
      "curriculum",
    );
    const subjectId = await createCrudHttp(
      adminJar,
      csrfToken,
      "subjects",
      {
        curriculumId,
        code: `${dashPrefix}-subject`,
        name: `${dashPrefix} subject`,
        displayOrder: 1,
        isActive: true,
        minAge: 5,
        maxAge: 15,
      },
      "subject",
    );
    const curriculumSubjectId = await createCrudHttp(
      adminJar,
      csrfToken,
      "curriculumSubjects",
      { curriculumId, subjectId },
      "curriculum subject",
    );
    const strandId = await createCrudHttp(
      adminJar,
      csrfToken,
      "strands",
      {
        curriculumSubjectId,
        code: `${dashPrefix}-strand`,
        name: `${dashPrefix} strand`,
        sourceReference,
        sourceUrl,
      },
      "strand",
    );
    const subStrandId = await createCrudHttp(
      adminJar,
      csrfToken,
      "subStrands",
      {
        strandId,
        code: `${dashPrefix}-substrand`,
        name: `${dashPrefix} sub-strand`,
        sourceReference,
        sourceUrl,
      },
      "sub-strand",
    );
    const contentStandardId = await createCrudHttp(
      adminJar,
      csrfToken,
      "contentStandards",
      {
        subStrandId,
        indicatorCode: `${dashPrefix}-standard`,
        description: `${dashPrefix} content standard`,
        sourceReference,
        sourceUrl,
      },
      "content standard",
    );
    const indicatorId = await createCrudHttp(
      adminJar,
      csrfToken,
      "curriculumIndicators",
      {
        contentStandardId,
        code: `${dashPrefix}-indicator`,
        description: `${dashPrefix} indicator`,
        sourceReference,
        sourceUrl,
      },
      "curriculum indicator",
    );
    const objectiveId = await createCrudHttp(
      adminJar,
      csrfToken,
      "learningObjectives",
      {
        curriculumIndicatorId: indicatorId,
        code: `${dashPrefix}-objective`,
        description: `${dashPrefix} learning objective`,
        sourceReference,
        sourceUrl,
      },
      "learning objective",
    );
    console.log("✓ curriculum hierarchy rows are created through the generic CRUD endpoints");

    // 3. GET endpoints support search, filters and pagination.
    await listCrudHttp(
      adminJar,
      "educationLevels",
      { page: "1", pageSize: "5", search: underscorePrefix, filter: "" },
      educationLevelId,
      "education levels",
    );
    await listCrudHttp(
      adminJar,
      "classes",
      { page: "1", pageSize: "5", search: `${dashPrefix}-class`, filter: educationLevelId },
      classId,
      "classes",
    );
    await listCrudHttp(
      adminJar,
      "strands",
      { page: "1", pageSize: "5", search: `${dashPrefix}-strand`, filter: "" },
      strandId,
      "strands",
    );
    await listCrudHttp(
      adminJar,
      "curriculumIndicators",
      { page: "1", pageSize: "5", search: `${dashPrefix}-indicator`, filter: "" },
      indicatorId,
      "curriculum indicators",
    );
    console.log("✓ educationLevels, classes, strands and indicators list with search/filter/pagination");

    // 4. Lesson builder endpoint persists the full Phase 8 lesson shape.
    const lessonInput = {
      code: `${dashPrefix}-lesson`,
      title: "Phase 8 HTTP lesson",
      description: "Created through the lesson builder endpoint.",
      subjectId,
      classIds: [classId],
      minAge: 5,
      maxAge: 12,
      difficulty: 2,
      estimatedMinutes: 25,
      xpReward: 40,
      sortOrder: 1,
      objectives: [
        {
          description: "Describe the mapped learning objective.",
          curriculumIndicatorId: indicatorId,
          learningObjectiveId: objectiveId,
        },
        { description: "Apply the worked example.", curriculumIndicatorId: indicatorId },
      ],
      mappings: [
        {
          curriculumSubjectId,
          strandId,
          subStrandId,
          contentStandardId,
          curriculumIndicatorId: indicatorId,
          learningObjectiveId: objectiveId,
          sourceReference,
        },
      ],
      sections: [
        {
          position: 1,
          title: "Explore",
          content: "Read the example, then answer the exercise.",
          examples: ["Example one", "Example two"],
          resources: [
            { type: "text", url: `https://example.org/lessons/${suffix}`, title: "Class notes" },
          ],
          exercises: [{ prompt: "What did you learn?", expectedAnswer: "A mapped answer." }],
        },
      ],
    };
    const builderBody = await jsonRequest(
      adminJar,
      csrfToken,
      "/api/developer/lessons/builder",
      lessonInput,
      "POST",
      "lesson builder",
      201,
    );
    expect(builderBody.ok === true, "lesson builder: response was not ok");
    const lesson = asRecord(builderBody.lesson, "lesson builder lesson");
    const lessonId = asString(lesson.id, "lesson builder lesson id");
    expect(lesson.status === "draft", "lesson builder did not create a draft lesson");
    expect(lesson.objectiveCount === 2, "lesson builder objective count was wrong");
    expect(lesson.mappingCount === 1, "lesson builder mapping count was wrong");
    expect(lesson.sectionCount === 1, "lesson builder section count was wrong");

    const [lessonRow] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    expect(lessonRow?.subjectId === subjectId, "lesson subject was not persisted");
    expect(
      (await db.select().from(lessonObjectives).where(eq(lessonObjectives.lessonId, lessonId))).length === 2,
      "lesson objectives were not persisted",
    );
    const mappingRows = await db
      .select()
      .from(lessonCurriculumMappings)
      .where(eq(lessonCurriculumMappings.lessonId, lessonId));
    expect(mappingRows.length === 1, "lesson curriculum mapping was not persisted");
    expect(mappingRows[0]?.learningObjectiveId === objectiveId, "mapping objective was not persisted");
    expect(mappingRows[0]?.sourceReference === sourceReference, "mapping source reference was not persisted");
    const [sectionRow] = await db
      .select()
      .from(lessonSections)
      .where(eq(lessonSections.lessonId, lessonId))
      .limit(1);
    expect(sectionRow, "lesson section was not persisted");
    expect(
      (await db.select().from(lessonResources).where(eq(lessonResources.lessonSectionId, sectionRow!.id)))
        .length === 1,
      "lesson resource was not persisted",
    );
    expect(
      (await db.select().from(lessonExercises).where(eq(lessonExercises.lessonId, lessonId))).length === 1,
      "lesson exercise was not persisted",
    );
    const classRows = await db.select().from(lessonClasses).where(eq(lessonClasses.lessonId, lessonId));
    expect(classRows.length === 1 && classRows[0]?.classId === classId, "lesson class was not persisted");
    console.log("✓ lesson builder persists objectives, mappings, classes, sections, resources and exercises");

    // 5. Subject status endpoint toggles the active flag.
    const deactivatedBody = await jsonRequest(
      adminJar,
      csrfToken,
      `/api/developer/subjects/${subjectId}/status`,
      { isActive: false },
      "PATCH",
      "deactivate subject",
    );
    const deactivated = asRecord(deactivatedBody.subject, "deactivated subject");
    expect(deactivated.id === subjectId, "deactivate subject returned the wrong id");
    expect(deactivated.isActive === false, "subject was not deactivated");
    const reactivatedBody = await jsonRequest(
      adminJar,
      csrfToken,
      `/api/developer/subjects/${subjectId}/status`,
      { isActive: true },
      "PATCH",
      "reactivate subject",
    );
    const reactivated = asRecord(reactivatedBody.subject, "reactivated subject");
    expect(reactivated.isActive === true, "subject was not reactivated");
    console.log("✓ subject status endpoint toggles isActive");

    // 6. Curriculum import endpoint supports a dry run and a real import.
    const dryRunBody = await jsonRequest(
      adminJar,
      csrfToken,
      "/api/developer/curriculum/import",
      { csv: importCsv(importRow()), dryRun: true },
      "POST",
      "curriculum import dry run",
    );
    const dryRun = asRecord(dryRunBody.result, "curriculum import dry run result");
    expect(dryRun.importId === null, "dry run must not create an import audit row");
    expect(dryRun.curriculumId === "dry-run", "dry run must not create a curriculum");
    expect(dryRun.errorCount === 0, "dry run reported validation errors");
    const [noCurriculum] = await db
      .select({ id: curricula.id })
      .from(curricula)
      .where(eq(curricula.code, importCurriculumCode))
      .limit(1);
    expect(noCurriculum === undefined, "dry run created a curriculum");

    const importBody = await jsonRequest(
      adminJar,
      csrfToken,
      "/api/developer/curriculum/import",
      { csv: importCsv(importRow()), dryRun: false },
      "POST",
      "real curriculum import",
    );
    const result = asRecord(importBody.result, "curriculum import result");
    const importId = asString(result.importId, "curriculum import id");
    const importedCurriculumId = asString(result.curriculumId, "imported curriculum id");
    expect(result.rowCount === 1, "import row count was wrong");
    expect(result.errorCount === 0, "import reported validation errors");
    expect(typeof result.createdCount === "number" && result.createdCount > 0, "import created no rows");
    const [auditRow] = await db
      .select()
      .from(curriculumImports)
      .where(eq(curriculumImports.id, importId))
      .limit(1);
    expect(auditRow, "import audit row was not created");
    expect(auditRow?.curriculumId === importedCurriculumId, "import audit curriculum was wrong");
    expect(auditRow?.sourceReference === sourceReference, "import audit source reference was wrong");
    const [importedCurriculum] = await db
      .select()
      .from(curricula)
      .where(eq(curricula.id, importedCurriculumId))
      .limit(1);
    expect(importedCurriculum?.framework === importFramework, "imported framework was wrong");
    expect(importedCurriculum?.version === importVersion, "imported version was wrong");
    expect(importedCurriculum?.sourceReference === sourceReference, "imported source reference was wrong");
    console.log("✓ curriculum import endpoint dry run and real import keep source/version audit data");

    // 7. A verified parent session cannot drive the lesson workflow.
    const parentVerificationToken = await captureLink(() =>
      registerParent({
        fullName: "Curriculum HTTP Parent",
        email: parentEmail,
        password: parentPassword,
        confirmPassword: parentPassword,
        acceptTerms: true,
        guardianConfirmation: true,
        privacyConsent: true,
      }),
    );
    await verifyEmail(parentVerificationToken);
    const parentCsrfResponse = await request(null, "/api/auth/csrf");
    expectStatus(parentCsrfResponse, 200, "parent csrf issue");
    const parentJar = new Jar();
    parentJar.absorb(parentCsrfResponse);
    const parentCsrfBody = await safeJson(parentCsrfResponse, "parent csrf issue");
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
    const unauthorizedBody = await jsonRequest(
      parentJar,
      parentCsrfToken,
      `/api/developer/lessons/${lessonId}/workflow`,
      { action: "publish" },
      "PATCH",
      "parent lesson workflow",
      401,
    );
    expectErrorCode(unauthorizedBody, "unauthorized", "parent lesson workflow");
    console.log("✓ parent session cannot change lesson workflow state");

    // 8. Workflow endpoint enforces transitions for the verified admin.
    const invalidDraftBody = await jsonRequest(
      adminJar,
      csrfToken,
      `/api/developer/lessons/${lessonId}/workflow`,
      { action: "publish" },
      "PATCH",
      "invalid draft publish",
      400,
    );
    expectErrorCode(invalidDraftBody, "invalid_input", "invalid draft publish");

    for (const action of ["submit", "approve", "publish", "archive"] as const) {
      const body = await jsonRequest(
        adminJar,
        csrfToken,
        `/api/developer/lessons/${lessonId}/workflow`,
        { action, note: `Phase 8 HTTP ${action}` },
        "PATCH",
        `${action} lesson`,
      );
      const workflowLesson = asRecord(body.lesson, `${action} lesson result`);
      const expectedStatus = {
        submit: "in_review",
        approve: "approved",
        publish: "published",
        archive: "archived",
      }[action];
      expect(workflowLesson.status === expectedStatus, `${action} returned the wrong status`);
    }
    const [archivedLesson] = await db
      .select({ status: lessons.status, isPublished: lessons.isPublished })
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .limit(1);
    expect(archivedLesson?.status === "archived", "lesson was not archived");
    expect(archivedLesson?.isPublished === false, "archived lesson is still published");
    const invalidArchivedBody = await jsonRequest(
      adminJar,
      csrfToken,
      `/api/developer/lessons/${lessonId}/workflow`,
      { action: "publish" },
      "PATCH",
      "invalid archived publish",
      400,
    );
    expectErrorCode(invalidArchivedBody, "invalid_input", "invalid archived publish");
    console.log("✓ workflow endpoint enforces Draft → Review → Approved → Published → Archived");

    console.log("\nAll Phase 8 curriculum HTTP tests passed.");
  } finally {
    await cleanupFixtures();
    if (previousBootstrapToken === undefined) delete process.env.ADMIN_BOOTSTRAP_TOKEN;
    else process.env.ADMIN_BOOTSTRAP_TOKEN = previousBootstrapToken;
    if (previousAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = previousAuthSecret;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    const message =
      error instanceof SmokeError || (error instanceof Error && error.name === "AssertionError")
        ? error.message
        : "unexpected error while running curriculum HTTP tests";
    console.error("\nCurriculum HTTP test failed:", message);
    process.exit(1);
  });
