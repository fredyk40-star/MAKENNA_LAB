import "../lib/db/env";

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import { eq, inArray, like, or } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  auditLogs,
  children,
  classes,
  curricula,
  curriculumImports,
  curriculumIndicators,
  educationLevels,
  lessonClasses,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonResources,
  lessonSections,
  lessons,
  strands,
  systemSettings,
  users,
} from "@/lib/db/schema";
import type { DeveloperContext } from "@/lib/developer/dto";
import { yearsAgoIso } from "@/lib/parent/age";
import { CHILD_POLICY_SETTING_KEY } from "@/lib/parent/policy";
import { loginParent, registerParent, verifyEmail } from "@/services/auth";
import {
  bootstrapDeveloper,
  confirmDeveloperSetup,
  loginDeveloper,
  startDeveloperSetup,
  verifyDeveloperMfa,
} from "@/services/developer-auth";
import { setLessonWorkflow } from "@/services/developer-admin";
import {
  createCrudResource,
  deleteCrudResource,
  getCrudResourceById,
  listCrudResource,
  updateCrudResource,
} from "@/services/developer-crud";
import { createChild } from "@/services/parent";
import {
  createLesson,
  curriculumImportCount,
  deleteImportedCurriculum,
  importCurriculumCsv,
  setSubjectActive,
} from "@/services/curriculum";
import { getStudentLesson, getStudentSubject, getStudentSubjects, loginStudent } from "@/services/student";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

const previousAuthSecret = process.env.AUTH_SECRET;
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = "curriculum-service-local-test-auth-secret-2026";
}
const previousBootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN;

/**
 * Phase 8 curriculum hierarchy, lesson builder, controlled import and student
 * visibility tests against the real TiDB database. Run with: npm run test:curriculum
 */
const suffix = Date.now().toString(36);
const emailPrefix = `curriculum-service-test-${suffix}`;
const underscorePrefix = `cur_test_${suffix}`;
const dashPrefix = `cur-test-${suffix}`;
const adminEmail = `${emailPrefix}@example.com`;
const parentEmail = `${emailPrefix}-parent@example.com`;

const sensitiveValues: string[] = [];
const bootstrapToken = remember(`curriculum-bootstrap-${suffix}-secret-123456`);
const adminPassword = remember(`Granite-Otter-${suffix}-73!Lab`);
const parentPassword = remember(`Violet-Tiger-${suffix}-42!Lab`);
const childPin = remember("482913");
process.env.ADMIN_BOOTSTRAP_TOKEN = bootstrapToken;

const defaultPolicyValue = JSON.stringify({ minAge: 5, maxAge: 15, updatedBy: null });
const sourceReference = `Curriculum service test ${suffix}`;
const sourceUrl = `https://example.org/curriculum/${suffix}`;

const importFramework = `curriculum_import_${suffix}`;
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

function expectAuthError(error: unknown, code: string): void {
  assert.ok(error instanceof AuthError, `Expected AuthError, got ${String(error)}`);
  assert.equal(error.code, code);
}

function idOf(record: Record<string, unknown>, label: string): string {
  const id = record.id;
  if (typeof id !== "string" || id.length === 0) {
    assert.fail(`${label} must return a non-empty id`);
  }
  return id;
}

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

const createdUserIds: string[] = [];
const createdChildIds: string[] = [];
const createdCrud: Array<{ key: string; id: string }> = [];
const createdLessonIds: string[] = [];
let importedCurriculumId = "";
let adminId = "";
let priorPolicyValue: string | null = null;
let policyPinned = false;

async function pinDefaultPolicy(): Promise<void> {
  const [row] = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY))
    .limit(1);
  priorPolicyValue = row?.value ?? null;
  await db
    .insert(systemSettings)
    .values({ key: CHILD_POLICY_SETTING_KEY, value: defaultPolicyValue })
    .onDuplicateKeyUpdate({ set: { value: defaultPolicyValue } });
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

async function cleanup(): Promise<void> {
  await restorePolicy();

  for (const lessonId of createdLessonIds) {
    await db.delete(lessons).where(eq(lessons.id, lessonId));
  }
  createdLessonIds.length = 0;

  if (importedCurriculumId) {
    await db
      .delete(curriculumImports)
      .where(eq(curriculumImports.curriculumId, importedCurriculumId));
    await deleteImportedCurriculum(importedCurriculumId);
    importedCurriculumId = "";
  }

  for (const entry of [...createdCrud].reverse()) {
    await deleteCrudResource(entry.key, entry.id);
  }
  createdCrud.length = 0;

  // Remove leftovers from an interrupted run with the same unique prefixes.
  await db.delete(lessons).where(like(lessons.code, `${dashPrefix}%`));
  const curriculumCodes = [like(curricula.code, `${dashPrefix}%`), like(curricula.code, importCurriculumCode)];
  await db.delete(curricula).where(or(...curriculumCodes)!);
  await db.delete(educationLevels).where(like(educationLevels.code, `${underscorePrefix}%`));
  await db.delete(educationLevels).where(eq(educationLevels.code, importLevelCode));
  await db.delete(classes).where(like(classes.code, `${dashPrefix}%`));
  await db.delete(classes).where(eq(classes.code, importClassCode));

  const auditConditions = createdUserIds.map((id) => eq(auditLogs.actorId, id));
  if (auditConditions.length) {
    await db.delete(auditLogs).where(or(...auditConditions)!);
  }
  if (createdChildIds.length) {
    await db.delete(children).where(inArray(children.id, createdChildIds));
  }
  if (createdUserIds.length) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await db.delete(users).where(like(users.email, `${emailPrefix}%`));

  if (previousBootstrapToken === undefined) delete process.env.ADMIN_BOOTSTRAP_TOKEN;
  else process.env.ADMIN_BOOTSTRAP_TOKEN = previousBootstrapToken;
  if (previousAuthSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = previousAuthSecret;
}

async function createCrudChecked(
  key: string,
  search: string,
  input: Record<string, unknown>,
  updateInput: Record<string, unknown>,
): Promise<string> {
  const created = await createCrudResource(key, input);
  const id = idOf(created, key);
  createdCrud.push({ key, id });

  const listed = await listCrudResource(key, {
    page: 1,
    pageSize: 5,
    search,
    filter: "",
  });
  assert.ok(
    listed.items.some((item) => item.id === id),
    `${key}: created row ${id} was not returned by list`,
  );
  const fetched = await getCrudResourceById(key, id);
  assert.equal(fetched.id, id);
  const updated = await updateCrudResource(key, id, updateInput);
  assert.equal(updated.id, id);
  for (const [field, value] of Object.entries(updateInput)) {
    assert.deepEqual(updated[field], value, `${key}.${field} was not updated`);
  }
  return id;
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// The importer accepts both human-readable labels and canonical camelCase keys.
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

const canonicalImportHeaders = [
  "framework", "version", "sourceReference", "sourceUrl",
  "educationLevelCode", "educationLevelName", "classCode", "className",
  "subjectCode", "subjectName", "strandCode", "strandName",
  "subStrandCode", "subStrandName", "contentStandardCode", "contentStandard",
  "indicatorCode", "indicator", "learningObjectiveCode", "learningObjective",
] as const;

function canonicalImportRow(): string {
  const row: Record<string, string> = {
    framework: importFramework,
    version: importVersion,
    sourceReference,
    sourceUrl,
    educationLevelCode: importLevelCode,
    educationLevelName: "Imported basic level",
    classCode: importClassCode,
    className: "Basic 3",
    subjectCode: importSubjectCode,
    subjectName: "Imported mathematics",
    strandCode: importStrandCode,
    strandName: "Imported number strand",
    subStrandCode: importSubStrandCode,
    subStrandName: "Imported counting sub-strand",
    contentStandardCode: importStandardCode,
    contentStandard: "Count and represent numbers up to one hundred.",
    indicatorCode: importIndicatorCode,
    indicator: "Demonstrates counting to one hundred.",
    learningObjectiveCode: importObjectiveCode,
    learningObjective: "Counts objects accurately in tens and ones.",
  };
  return canonicalImportHeaders.map((header) => csvCell(row[header] ?? "")).join(",");
}

async function main(): Promise<void> {
  console.log("Running Phase 8 curriculum service tests…\n");

  try {
    // Remove leftovers from an interrupted earlier run.
    await db.delete(users).where(like(users.email, `${emailPrefix}%`));
    await pinDefaultPolicy();

    // 1. Bootstrap a verified super-admin through the real developer services.
    const setupToken = await captureEmailLink(() =>
      bootstrapDeveloper({
        bootstrapToken,
        email: adminEmail,
        fullName: "Curriculum Service Test Admin",
      }),
    );
    const [bootstrapUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);
    assert.ok(bootstrapUser, "Bootstrap did not create the administrator");
    adminId = bootstrapUser.id;
    createdUserIds.push(adminId);

    const setup = await startDeveloperSetup({ token: setupToken, password: adminPassword });
    remember(setup.secret);
    remember(setup.challengeToken);
    for (const code of setup.recoveryCodes) remember(code);
    await confirmDeveloperSetup({
      challengeToken: setup.challengeToken,
      code: totpCode(setup.secret),
    });
    const challenge = await loginDeveloper({ email: adminEmail, password: adminPassword });
    remember(challenge.challengeToken);
    const verified = await verifyDeveloperMfa({
      challengeToken: challenge.challengeToken,
      code: totpCode(setup.secret),
    });
    remember(verified.token);
    assert.ok(verified.user.roles.includes("super_admin"), "Admin is missing super_admin");
    const context: DeveloperContext = {
      user: { ...verified.user, permissions: [] },
      ipAddress: "127.0.0.1",
      userAgent: "curriculum-service-test",
    };
    const nonAdminContext: DeveloperContext = {
      ...context,
      user: { ...context.user, roles: ["parent"] },
    };
    console.log("✓ verified super-admin context is available through bootstrap and MFA");

    // 2. Create the full curriculum taxonomy through the generic CRUD registry.
    const educationLevelId = await createCrudChecked(
      "educationLevels",
      underscorePrefix,
      { code: underscorePrefix, name: `${dashPrefix} basic level`, displayOrder: 1 },
      { displayOrder: 2 },
    );
    const classId = await createCrudChecked(
      "classes",
      `${dashPrefix}-class`,
      {
        code: `${dashPrefix}-class`,
        name: `${dashPrefix} temporary class`,
        educationLevelId,
        minAge: 5,
        maxAge: 12,
      },
      { name: "Basic 3", minAge: 5, maxAge: 12 },
    );
    const otherClassId = await createCrudChecked(
      "classes",
      `${dashPrefix}-other`,
      {
        code: `${dashPrefix}-other`,
        name: `${dashPrefix} temporary other class`,
        educationLevelId,
        minAge: 5,
        maxAge: 12,
      },
      { name: "Basic 4", minAge: 5, maxAge: 12 },
    );
    const curriculumId = await createCrudChecked(
      "curriculum",
      `${dashPrefix}-curriculum`,
      {
        code: `${dashPrefix}-curriculum`,
        name: `${dashPrefix} curriculum`,
        framework: "makenna_test",
        version: "1.0",
        status: "draft",
        description: "Phase 8 service test curriculum",
        sourceReference,
        sourceUrl,
      },
      { name: `${dashPrefix} curriculum updated`, status: "draft" },
    );
    const subjectId = await createCrudChecked(
      "subjects",
      `${dashPrefix}-subject`,
      {
        curriculumId,
        code: `${dashPrefix}-subject`,
        name: `${dashPrefix} subject`,
        displayOrder: 1,
        isActive: true,
        minAge: 5,
        maxAge: 15,
      },
      { name: `${dashPrefix} subject updated`, displayOrder: 2 },
    );
    const curriculumSubjectId = await createCrudChecked(
      "curriculumSubjects",
      curriculumId,
      { curriculumId, subjectId },
      { curriculumId, subjectId },
    );
    const strandId = await createCrudChecked(
      "strands",
      `${dashPrefix}-strand`,
      {
        curriculumSubjectId,
        code: `${dashPrefix}-strand`,
        name: `${dashPrefix} strand`,
        sourceReference,
        sourceUrl,
      },
      { name: `${dashPrefix} strand updated` },
    );
    const subStrandId = await createCrudChecked(
      "subStrands",
      `${dashPrefix}-substrand`,
      {
        strandId,
        code: `${dashPrefix}-substrand`,
        name: `${dashPrefix} sub-strand`,
        sourceReference,
        sourceUrl,
      },
      { name: `${dashPrefix} sub-strand updated` },
    );
    const contentStandardId = await createCrudChecked(
      "contentStandards",
      `${dashPrefix}-standard`,
      {
        subStrandId,
        indicatorCode: `${dashPrefix}-standard`,
        description: `${dashPrefix} content standard`,
        sourceReference,
        sourceUrl,
      },
      { description: `${dashPrefix} content standard updated` },
    );
    const indicatorId = await createCrudChecked(
      "curriculumIndicators",
      `${dashPrefix}-indicator`,
      {
        contentStandardId,
        code: `${dashPrefix}-indicator`,
        description: `${dashPrefix} indicator`,
        sourceReference,
        sourceUrl,
      },
      { description: `${dashPrefix} indicator updated` },
    );
    const objectiveId = await createCrudChecked(
      "learningObjectives",
      `${dashPrefix}-objective`,
      {
        curriculumIndicatorId: indicatorId,
        code: `${dashPrefix}-objective`,
        description: `${dashPrefix} learning objective`,
        sourceReference,
        sourceUrl,
      },
      { description: `${dashPrefix} learning objective updated` },
    );

    const deactivated = await setSubjectActive(subjectId, false, context);
    assert.deepEqual(deactivated, { id: subjectId, isActive: false });
    await assert.rejects(
      setSubjectActive(subjectId, true, nonAdminContext),
      (error: unknown) => {
        expectAuthError(error, "unauthorized");
        return true;
      },
    );
    const reactivated = await setSubjectActive(subjectId, true, context);
    assert.deepEqual(reactivated, { id: subjectId, isActive: true });

    // Student catalogues only expose lessons whose curriculum is published.
    await updateCrudResource("curriculum", curriculumId, { status: "published" });
    console.log("✓ all ten curriculum taxonomy resources support service CRUD and status changes");

    // 3. Rich lesson creation through createLesson().
    const richInput = {
      code: `${dashPrefix}-rich`,
      title: "Phase 8 rich lesson",
      description: "A lesson with objectives, mapping, class, section, resource and exercise.",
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
          description: "Explain the mapped learning objective.",
          curriculumIndicatorId: indicatorId,
          learningObjectiveId: objectiveId,
        },
        { description: "Apply the lesson example.", curriculumIndicatorId: indicatorId },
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
            { type: "text" as const, url: `https://example.org/lessons/${suffix}`, title: "Class notes" },
          ],
          exercises: [{ prompt: "What did you learn?", expectedAnswer: "A mapped answer." }],
        },
      ],
    };
    const richLesson = await createLesson(richInput, context);
    const richLessonId = idOf(richLesson, "rich lesson");
    createdLessonIds.push(richLessonId);
    assert.equal(richLesson.code, richInput.code);
    assert.equal(richLesson.status, "draft");
    assert.equal(richLesson.isPublished, false);
    assert.deepEqual(richLesson.classIds, [classId]);
    assert.equal(richLesson.objectiveCount, 2);
    assert.equal(richLesson.mappingCount, 1);
    assert.equal(richLesson.sectionCount, 1);

    const [richRow] = await db.select().from(lessons).where(eq(lessons.id, richLessonId)).limit(1);
    assert.ok(richRow);
    assert.equal(richRow.status, "draft");
    assert.equal(richRow.minAge, 5);
    assert.equal(richRow.maxAge, 12);
    assert.equal((await db.select().from(lessonObjectives).where(eq(lessonObjectives.lessonId, richLessonId))).length, 2);
    const mappingRows = await db
      .select()
      .from(lessonCurriculumMappings)
      .where(eq(lessonCurriculumMappings.lessonId, richLessonId));
    assert.equal(mappingRows.length, 1);
    assert.equal(mappingRows[0]?.curriculumId, curriculumId);
    assert.equal(mappingRows[0]?.learningObjectiveId, objectiveId);
    assert.equal(mappingRows[0]?.sourceReference, sourceReference);
    const [sectionRow] = await db
      .select()
      .from(lessonSections)
      .where(eq(lessonSections.lessonId, richLessonId))
      .limit(1);
    assert.ok(sectionRow);
    assert.deepEqual(JSON.parse(sectionRow.examples ?? "[]"), ["Example one", "Example two"]);
    assert.equal(
      (await db.select().from(lessonResources).where(eq(lessonResources.lessonSectionId, sectionRow.id))).length,
      1,
    );
    assert.equal(
      (await db.select().from(lessonExercises).where(eq(lessonExercises.lessonId, richLessonId))).length,
      1,
    );
    const classRows = await db.select().from(lessonClasses).where(eq(lessonClasses.lessonId, richLessonId));
    assert.deepEqual(classRows.map((row) => row.classId), [classId]);

    await assert.rejects(
      createLesson(
        {
          ...richInput,
          code: `${dashPrefix}-bad-mapping`,
          mappings: [{ curriculumSubjectId: "not-a-real-curriculum-subject" }],
        },
        context,
      ),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );
    console.log("✓ createLesson persists objectives, mapping, classes, sections, resources and exercises");

    // 4. Workflow authorization and invalid transitions.
    await assert.rejects(
      setLessonWorkflow(richLessonId, "publish", nonAdminContext),
      (error: unknown) => {
        expectAuthError(error, "unauthorized");
        return true;
      },
    );
    for (const invalidAction of ["publish", "approve"] as const) {
      await assert.rejects(
        setLessonWorkflow(richLessonId, invalidAction, context),
        (error: unknown) => {
          expectAuthError(error, "invalid_input");
          return true;
        },
      );
    }
    const submitted = await setLessonWorkflow(richLessonId, "submit", context, "service test submit");
    assert.equal(submitted.status, "in_review");
    assert.equal(submitted.isPublished, false);
    assert.ok(submitted.submittedAt);
    const approved = await setLessonWorkflow(richLessonId, "approve", context);
    assert.equal(approved.status, "approved");
    assert.equal(approved.reviewedBy, adminId);
    const published = await setLessonWorkflow(richLessonId, "publish", context);
    assert.equal(published.status, "published");
    assert.equal(published.isPublished, true);
    const archived = await setLessonWorkflow(richLessonId, "archive", context);
    assert.equal(archived.status, "archived");
    assert.equal(archived.isPublished, false);
    assert.ok(archived.archivedAt);
    await assert.rejects(
      setLessonWorkflow(richLessonId, "publish", context),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );

    // Reopen the rich lesson so students can see the published version.
    await setLessonWorkflow(richLessonId, "draft", context);
    await setLessonWorkflow(richLessonId, "submit", context);
    await setLessonWorkflow(richLessonId, "approve", context);
    await setLessonWorkflow(richLessonId, "publish", context);
    console.log("✓ workflow enforces roles and valid Draft → Review → Approved → Published → Archived transitions");

    // 5. Controlled CSV import: dry run, validation, duplicates and audit trail.
    const dryRun = await importCurriculumCsv({ csv: importCsv(importRow()), dryRun: true }, context);
    assert.equal(dryRun.importId, null);
    assert.equal(dryRun.curriculumId, "dry-run");
    assert.equal(dryRun.rowCount, 1);
    assert.ok(dryRun.createdCount > 0, "Dry run must report the taxonomy rows it would create");
    assert.equal(dryRun.errorCount, 0);

    const canonicalDryRun = await importCurriculumCsv(
      {
        csv: [canonicalImportHeaders.join(","), canonicalImportRow()].join("\n"),
        dryRun: true,
      },
      context,
    );
    assert.equal(canonicalDryRun.errorCount, 0, "Canonical camelCase CSV headers must be accepted");

    const [noCurriculum] = await db
      .select({ id: curricula.id })
      .from(curricula)
      .where(eq(curricula.code, importCurriculumCode))
      .limit(1);
    assert.equal(noCurriculum, undefined, "Dry run must not create a curriculum");

    await assert.rejects(
      importCurriculumCsv(
        {
          csv: importCsv(importRow({ framework: "Invalid framework!" })),
          dryRun: true,
        },
        context,
      ),
      (error: unknown) => {
        expectAuthError(error, "invalid_input");
        return true;
      },
    );

    const duplicateRun = await importCurriculumCsv(
      { csv: importCsv(importRow(), importRow()), dryRun: true },
      context,
    );
    assert.equal(duplicateRun.rowCount, 2);
    assert.equal(duplicateRun.errorCount, 1);
    assert.deepEqual(duplicateRun.errors, [
      { row: 3, message: "Duplicate record in the uploaded file." },
    ]);

    // A dry run must surface nested hierarchy errors with the real row number.
    const missingParentRun = await importCurriculumCsv(
      { csv: importCsv(importRow({ "Strand Code": "" })), dryRun: true },
      context,
    );
    assert.equal(missingParentRun.errorCount, 1);
    assert.deepEqual(missingParentRun.errors, [
      { row: 2, message: "A sub-strand needs a strand code." },
    ]);

    const realImport = await importCurriculumCsv({ csv: importCsv(importRow()), dryRun: false }, context);
    assert.ok(realImport.importId, "Real import must create an audit row");
    assert.notEqual(realImport.curriculumId, "dry-run");
    assert.equal(realImport.rowCount, 1);
    assert.equal(realImport.errorCount, 0);
    assert.ok(realImport.createdCount > 0, "Real import must create taxonomy rows");
    importedCurriculumId = realImport.curriculumId;

    const [auditRow] = await db
      .select()
      .from(curriculumImports)
      .where(eq(curriculumImports.id, realImport.importId))
      .limit(1);
    assert.ok(auditRow, "Import audit row was not created");
    assert.equal(auditRow.curriculumId, realImport.curriculumId);
    assert.equal(auditRow.framework, importFramework);
    assert.equal(auditRow.version, importVersion);
    assert.equal(auditRow.sourceReference, sourceReference);
    assert.equal(auditRow.importedBy, adminId);
    assert.equal(auditRow.status, "completed");
    assert.equal(auditRow.rowCount, 1);
    assert.equal(await curriculumImportCount(realImport.curriculumId), 1);

    const [importedCurriculum] = await db
      .select()
      .from(curricula)
      .where(eq(curricula.id, realImport.curriculumId))
      .limit(1);
    assert.ok(importedCurriculum);
    assert.equal(importedCurriculum.code, importCurriculumCode);
    assert.equal(importedCurriculum.framework, importFramework);
    assert.equal(importedCurriculum.version, importVersion);
    assert.equal(importedCurriculum.sourceReference, sourceReference);
    assert.equal(importedCurriculum.sourceUrl, sourceUrl);

    const [importedStrand] = await db
      .select()
      .from(strands)
      .where(eq(strands.code, importStrandCode))
      .limit(1);
    assert.ok(importedStrand, "Imported strand was not created");
    assert.equal(importedStrand.sourceReference, sourceReference);
    const [importedIndicator] = await db
      .select()
      .from(curriculumIndicators)
      .where(eq(curriculumIndicators.code, importIndicatorCode))
      .limit(1);
    assert.ok(importedIndicator, "Imported indicator was not created");
    assert.equal(importedIndicator.sourceReference, sourceReference);

    const reImport = await importCurriculumCsv({ csv: importCsv(importRow()), dryRun: false }, context);
    assert.equal(reImport.createdCount, 0, "Re-import must not duplicate taxonomy rows");
    assert.equal(reImport.errorCount, 0);
    assert.equal(await curriculumImportCount(realImport.curriculumId), 2);
    console.log("✓ CSV dry run, validation, duplicate detection, source references and import audit work");

    // 6. Parent/child fixture and student visibility filtering.
    const parentToken = await captureEmailLink(() =>
      registerParent({
        fullName: "Curriculum Service Test Parent",
        email: parentEmail,
        password: parentPassword,
        confirmPassword: parentPassword,
        acceptTerms: true,
        guardianConfirmation: true,
        privacyConsent: true,
      }),
    );
    await verifyEmail(parentToken);
    const [parent] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parentEmail))
      .limit(1);
    assert.ok(parent, "Verified parent was not created");
    createdUserIds.push(parent.id);
    const parentLogin = await loginParent({ email: parentEmail, password: parentPassword });
    remember(parentLogin.token);

    const child = await createChild(parent.id, {
      firstName: "Curriculum",
      lastName: "Learner",
      dateOfBirth: yearsAgoIso(8),
      schoolClass: "Basic 3",
      learningInterests: ["science"],
      avatarId: "emerald",
      username: `curstud${suffix}`,
      pin: childPin,
      confirmPin: childPin,
      consent: true,
    });
    createdChildIds.push(child.id);
    const studentLogin = await loginStudent(
      { username: child.username, pin: childPin },
      { ipAddress: "127.0.0.1", userAgent: "curriculum-service-test" },
    );
    remember(studentLogin.token);
    assert.equal(studentLogin.identity.id, child.id);
    assert.equal(studentLogin.identity.ageYears, 8);

    const draftLesson = await createLesson(
      {
        code: `${dashPrefix}-draft`,
        title: "Draft lesson",
        subjectId,
        classIds: [classId],
        minAge: 5,
        maxAge: 12,
      },
      context,
    );
    const draftLessonId = idOf(draftLesson, "draft lesson");
    createdLessonIds.push(draftLessonId);

    const otherClassLesson = await createLesson(
      {
        code: `${dashPrefix}-other-class`,
        title: "Other class lesson",
        subjectId,
        classIds: [otherClassId],
        minAge: 5,
        maxAge: 12,
      },
      context,
    );
    const otherClassLessonId = idOf(otherClassLesson, "other-class lesson");
    createdLessonIds.push(otherClassLessonId);

    const olderLesson = await createLesson(
      {
        code: `${dashPrefix}-older`,
        title: "Older learner lesson",
        subjectId,
        classIds: [classId],
        minAge: 14,
        maxAge: 15,
      },
      context,
    );
    const olderLessonId = idOf(olderLesson, "older lesson");
    createdLessonIds.push(olderLessonId);

    async function publishLesson(id: string): Promise<void> {
      await setLessonWorkflow(id, "submit", context);
      await setLessonWorkflow(id, "approve", context);
      await setLessonWorkflow(id, "publish", context);
    }
    await publishLesson(otherClassLessonId);
    await publishLesson(olderLessonId);

    const subjectsForStudent = await getStudentSubjects(child.id);
    const visibleSubject = subjectsForStudent.find((item) => item.id === subjectId);
    assert.ok(visibleSubject, "Test subject was not visible to the student");
    const subjectPage = await getStudentSubject(child.id, subjectId);
    const visibleLessonIds = subjectPage.lessons.map((lesson) => lesson.id);
    assert.ok(visibleLessonIds.includes(richLessonId), "Published lesson mapped to the child's class is hidden");
    for (const hiddenId of [draftLessonId, otherClassLessonId, olderLessonId]) {
      assert.ok(!visibleLessonIds.includes(hiddenId), `${hiddenId} must not appear in the subject page`);
    }
    assert.ok(visibleSubject.lessonCount >= 1);

    const detail = await getStudentLesson(child.id, richLessonId);
    assert.equal(detail.id, richLessonId);
    assert.equal(detail.objectives.length, 2);
    assert.equal(detail.curriculum.length, 1);
    assert.equal(detail.curriculum[0]?.learningObjectiveId, objectiveId);
    assert.equal(detail.sections.length, 1);
    assert.equal(detail.sections[0]?.examples.length, 2);
    assert.equal(detail.sections[0]?.resources.length, 1);
    assert.equal(detail.sections[0]?.exercises.length, 1);
    for (const hiddenId of [draftLessonId, otherClassLessonId, olderLessonId]) {
      await assert.rejects(
        getStudentLesson(child.id, hiddenId),
        (error: unknown) => {
          expectAuthError(error, "not_found");
          return true;
        },
        `${hiddenId} must not be readable by the student`,
      );
    }
    console.log("✓ students see age- and class-matching published lessons only, with rich lesson detail");

    console.log("\nAll Phase 8 curriculum service tests passed.");
  } finally {
    await cleanup();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nCurriculum service test failed:", sanitizeError(error));
    process.exit(1);
  });
