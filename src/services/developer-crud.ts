import "server-only";

import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { publishedContentChildUrl } from "@/lib/notifications/publish";
import { publishEventKey } from "@/lib/notifications/idempotency";
import {
  aiModelConfigs,
  contentStandards,
  curricula,
  curriculumIndicators,
  curriculumSubjects,
  lessons,
  quizzes,
  strands,
  subjects,
  subStrands,
} from "@/lib/db/schema";
import { assertLessonStateEditAllowed as assertLessonStateEditAllowedCore } from "@/lib/developer/lesson-state";
import { buildValues, columnsOf, getCrudResource, mapRow, type CrudResource } from "@/lib/developer/registry";
import type { ListResult, Pagination } from "@/lib/developer/dto";
import { validateQuizTaxonomyForSubject } from "@/services/assessment";
import { notifyPublishedContent, resolveAllParentAudience } from "@/services/content-notifications";

type ListInput = {
  page: number;
  pageSize: number;
  search: string;
  filter: string;
};

function safeResource(key: string): CrudResource {
  try {
    return getCrudResource(key);
  } catch {
    throw new AuthError("not_found", "Unknown developer resource.");
  }
}

function duplicateError(error: unknown): never {
  const code = (error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code;
  if (code === "ER_DUP_ENTRY") {
    throw new AuthError("invalid_input", "A record with that code or key already exists.");
  }
  throw error;
}

async function notifyPublishedQuiz(id: string, version?: number): Promise<void> {
  try {
    const [quiz] = await db
      .select({
        title: quizzes.title,
        minAge: quizzes.minAge,
        maxAge: quizzes.maxAge,
        subjectId: curriculumSubjects.subjectId,
        subjectMinAge: subjects.minAge,
        subjectMaxAge: subjects.maxAge,
      })
      .from(quizzes)
      .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
      .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
      .where(and(eq(quizzes.id, id), eq(subjects.isActive, true)))
      .limit(1);
    if (!quiz) return;
    await notifyPublishedContent({
      kind: "quiz",
      contentTitle: quiz.title,
      recipients: await resolveAllParentAudience(),
      childUrl: publishedContentChildUrl("quiz", id),
      subjectId: quiz.subjectId,
      contentId: id,
      minAge: Math.max(quiz.minAge, quiz.subjectMinAge),
      maxAge: Math.min(quiz.maxAge, quiz.subjectMaxAge),
      notifyParents: false,
      eventKey: publishEventKey("quiz", id, version),
    });
  } catch (error) {
    console.error("[content-notifications] quiz publish dispatch failed", error);
  }
}

/**
 * Publishing and workflow transitions are deliberately not available through
 * bulk catalogue CRUD writes. They must go through setLessonWorkflow so that
 * transitions, MFA and audit logging are enforced in one place.
 */
async function assertLessonStateEditAllowed(
  key: string,
  values: Record<string, unknown>,
  id?: string,
): Promise<void> {
  if (key !== "lessons") return;

  if (!id) {
    assertLessonStateEditAllowedCore(key, values);
    return;
  }

  const [current] = await db
    .select({ status: lessons.status, isPublished: lessons.isPublished })
    .from(lessons)
    .where(eq(lessons.id, id))
    .limit(1);
  if (!current) {
    throw new AuthError("not_found", "Lesson not found.");
  }
  assertLessonStateEditAllowedCore(key, values, current);
}

async function validateQuizTaxonomyValues(
  key: string,
  values: Record<string, unknown>,
  id?: string,
): Promise<void> {
  if (key !== "quizzes") return;

  const [current] = id
    ? await db
        .select({
          curriculumSubjectId: quizzes.curriculumSubjectId,
          curriculumTopicId: quizzes.curriculumTopicId,
          curriculumTopicType: quizzes.curriculumTopicType,
          topic: quizzes.topic,
        })
        .from(quizzes)
        .where(eq(quizzes.id, id))
        .limit(1)
    : [];
  if (id && !current) throw new AuthError("not_found", "Quiz not found.");

  const subjectValue = values.curriculumSubjectId ?? current?.curriculumSubjectId;
  if (typeof subjectValue !== "string") {
    throw new AuthError("invalid_input", "Select a curriculum subject.");
  }

  const rawTopicId = values.curriculumTopicId !== undefined
    ? values.curriculumTopicId
    : current?.curriculumTopicId;
  const rawTopicType = values.curriculumTopicType !== undefined
    ? values.curriculumTopicType
    : current?.curriculumTopicType;
  if (rawTopicId !== null && rawTopicId !== undefined && typeof rawTopicId !== "string") {
    throw new AuthError("invalid_input", "Select a valid curriculum topic.");
  }
  if (
    rawTopicType !== null &&
    rawTopicType !== undefined &&
    rawTopicType !== "strand" &&
    rawTopicType !== "sub_strand" &&
    rawTopicType !== "indicator"
  ) {
    throw new AuthError("invalid_input", "Select a valid curriculum topic type.");
  }

  const topic = await validateQuizTaxonomyForSubject(
    subjectValue,
    typeof rawTopicId === "string" ? rawTopicId : null,
    rawTopicType === "strand" || rawTopicType === "sub_strand" || rawTopicType === "indicator"
      ? rawTopicType
      : null,
  );
  if ((rawTopicId || rawTopicType) && !topic) {
    throw new AuthError("invalid_input", "The curriculum topic must belong to the selected curriculum subject.");
  }
  if (topic) {
    const topicText = values.topic;
    if (typeof topicText === "string" && topicText.trim() && topicText.trim() !== topic.name) {
      throw new AuthError("invalid_input", "Edit the curriculum topic using the taxonomy editor.");
    }
    values.curriculumTopicId = topic.id;
    values.curriculumTopicType = topic.type;
    values.topic = topic.name;
  }
}

function conditionsFor(resource: CrudResource, input: ListInput): SQL | undefined {
  const columns = columnsOf(resource);
  const conditions: SQL[] = [];

  if (input.search) {
    const term = `%${input.search.toLowerCase()}%`;
    const searchConditions = resource.searchFields
      .map((field) => columns[field])
      .filter(Boolean)
      .map((column) => sql`lower(cast(${column} as char)) like ${term}`);
    if (searchConditions.length) {
      conditions.push(or(...searchConditions)!);
    }
  }

  if (input.filter && resource.filterField && columns[resource.filterField]) {
    const value = resource.filterParser ? resource.filterParser(input.filter) : input.filter;
    conditions.push(eq(columns[resource.filterField], value));
  }

  return conditions.length ? and(...conditions) : undefined;
}

function gradeLabel(code: string | null | undefined): string {
  const grade = code?.match(/^B([1-9])(?:\.|$)/)?.[1];
  if (!grade) return "Not specified";
  const number = Number(grade);
  if (number >= 7 && number <= 9) {
    return `JHS ${number - 6} (B${number})`;
  }
  if (number >= 1 && number <= 6) {
    return `Basic ${number} (B${number})`;
  }
  return `B${number}`;
}

async function enrichTaxonomyRows(
  key: string,
  rows: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  if (key !== "contentStandards" && key !== "curriculumIndicators") return rows;

  if (key === "contentStandards") {
    const ids = [...new Set(rows.map((row) => String(row.id)).filter(Boolean))];
    if (!ids.length) return rows;
    const metadata = await db
      .select({
        id: contentStandards.id,
        code: contentStandards.indicatorCode,
        description: contentStandards.description,
        subjectName: subjects.name,
        curriculumName: curricula.name,
        strandName: strands.name,
        subStrandName: subStrands.name,
        subStrandCode: subStrands.code,
      })
      .from(contentStandards)
      .innerJoin(subStrands, eq(subStrands.id, contentStandards.subStrandId))
      .innerJoin(strands, eq(strands.id, subStrands.strandId))
      .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, strands.curriculumSubjectId))
      .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
      .innerJoin(curricula, eq(curricula.id, curriculumSubjects.curriculumId))
      .where(inArray(contentStandards.id, ids));
    const byId = new Map(metadata.map((item) => [item.id, item]));
    return rows.map((row) => {
      const item = byId.get(String(row.id));
      if (!item) return row;
      const grade = gradeLabel(item.code);
      const name = [
        item.subjectName,
        grade,
        item.strandName,
        item.subStrandName,
        item.code ?? "No code",
      ].join(" · ");
      return {
        ...row,
        subjectName: item.subjectName,
        curriculumName: item.curriculumName,
        gradeLabel: grade,
        strandName: item.strandName,
        subStrandName: item.subStrandName,
        name,
      };
    });
  }

  const ids = [...new Set(rows.map((row) => String(row.id)).filter(Boolean))];
  if (!ids.length) return rows;
  const metadata = await db
    .select({
      id: curriculumIndicators.id,
      code: curriculumIndicators.code,
      description: curriculumIndicators.description,
      standardCode: contentStandards.indicatorCode,
      standardDescription: contentStandards.description,
      subjectName: subjects.name,
      curriculumName: curricula.name,
      strandName: strands.name,
      subStrandName: subStrands.name,
    })
    .from(curriculumIndicators)
    .innerJoin(contentStandards, eq(contentStandards.id, curriculumIndicators.contentStandardId))
    .innerJoin(subStrands, eq(subStrands.id, contentStandards.subStrandId))
    .innerJoin(strands, eq(strands.id, subStrands.strandId))
    .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, strands.curriculumSubjectId))
    .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
    .innerJoin(curricula, eq(curricula.id, curriculumSubjects.curriculumId))
    .where(inArray(curriculumIndicators.id, ids));
  const byId = new Map(metadata.map((item) => [item.id, item]));
  return rows.map((row) => {
    const item = byId.get(String(row.id));
    if (!item) return row;
    const grade = gradeLabel(item.code ?? item.standardCode);
    const name = [
      item.subjectName,
      grade,
      item.strandName,
      item.subStrandName,
      item.standardCode ?? "No standard",
      item.code ?? "No indicator code",
    ].join(" · ");
    return {
      ...row,
      subjectName: item.subjectName,
      curriculumName: item.curriculumName,
      gradeLabel: grade,
      strandName: item.strandName,
      subStrandName: item.subStrandName,
      standardCode: item.standardCode,
      standardDescription: item.standardDescription,
      name,
    };
  });
}

export async function listCrudResource(
  key: string,
  input: ListInput,
): Promise<ListResult<Record<string, unknown>>> {
  const resource = safeResource(key);
  const where = conditionsFor(resource, input);
  const columns = columnsOf(resource);

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(resource.table)
    .where(where);
  const total = Number(countRow?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
  const page = Math.min(input.page, totalPages);
  const pagination: Pagination = { page, pageSize: input.pageSize, total, totalPages };

  const orderField = resource.orderField ?? "createdAt";
  const orderColumn = columns[orderField] ?? columns.id;
  const direction = orderField === "createdAt" || orderField === "issuedAt" ? desc : asc;
  const rows = await db
    .select()
    .from(resource.table)
    .where(where)
    .orderBy(direction(orderColumn), desc(columns.id))
    .limit(input.pageSize)
    .offset((page - 1) * input.pageSize);

  const enrichedRows = await enrichTaxonomyRows(
    key,
    rows.map((row) => row as Record<string, unknown>),
  );
  return {
    items: enrichedRows.map((row) => mapRow(resource, row)),
    pagination,
  };
}

export async function getCrudResourceById(
  key: string,
  id: string,
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  const columns = columnsOf(resource);
  const [row] = await db
    .select()
    .from(resource.table)
    .where(eq(columns.id, id))
    .limit(1);
  if (!row) {
    throw new AuthError("not_found", `${resource.label} not found.`);
  }
  const [enrichedRow] = await enrichTaxonomyRows(
    key,
    [row as Record<string, unknown>],
  );
  return mapRow(resource, enrichedRow);
}

export async function createCrudResource(
  key: string,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const values = buildValues(resource, input);
  await validateQuizTaxonomyValues(key, values);
  await assertLessonStateEditAllowed(key, values);
  try {
    const [inserted] = await db
      .insert(resource.table)
      .values(values as never)
      .$returningId();
    const id = (inserted as { id: string }).id;
    if (key === "quizzes" && values.isPublished === true) await notifyPublishedQuiz(id);
    return getCrudResourceById(key, id);
  } catch (error) {
    if (error instanceof AuthError) throw error;
    if (error instanceof Error && error.message.startsWith("Enter valid JSON")) {
      throw new AuthError("invalid_input", error.message);
    }
    return duplicateError(error);
  }
}

export async function updateCrudResource(
  key: string,
  id: string,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const columns = columnsOf(resource);
  if (key === "aiModels" && typeof input.config === "string" && input.config.includes("[redacted]")) {
    // The catalogue masks secret-looking config values on read. Put the stored
    // values back before saving so an untouched edit never overwrites them.
    const [current] = await db
      .select({ config: aiModelConfigs.config })
      .from(aiModelConfigs)
      .where(eq(aiModelConfigs.id, id))
      .limit(1);
    if (current) {
      try {
        const incoming = JSON.parse(input.config) as Record<string, unknown>;
        const existing = (current.config ?? {}) as Record<string, unknown>;
        const merged = { ...incoming };
        for (const [field, value] of Object.entries(incoming)) {
          if (value === "[redacted]" && existing[field] !== undefined) {
            merged[field] = existing[field];
          }
        }
        input = { ...input, config: JSON.stringify(merged) };
      } catch {
        // Leave malformed JSON to the schema so the developer sees the error.
      }
    }
  }
  const values = buildValues(resource, input);
  const [quizBefore] = key === "quizzes"
    ? await db.select({ isPublished: quizzes.isPublished }).from(quizzes).where(eq(quizzes.id, id)).limit(1)
    : [];
  await validateQuizTaxonomyValues(key, values, id);
  await assertLessonStateEditAllowed(key, values, id);
  const publishVersion = key === "quizzes" && !quizBefore?.isPublished && values.isPublished === true
    ? Date.now()
    : undefined;
  if (columns.updatedAt) {
    values.updatedAt = publishVersion !== undefined ? new Date(publishVersion) : new Date();
  }
  try {
    await db
      .update(resource.table)
      .set(values as never)
      .where(eq(columns.id, id));
    if (key === "quizzes" && quizBefore && !quizBefore.isPublished && values.isPublished === true) {
      await notifyPublishedQuiz(id, publishVersion);
    }
    return getCrudResourceById(key, id);
  } catch (error) {
    if (error instanceof AuthError) throw error;
    if (error instanceof Error && error.message.startsWith("Enter valid JSON")) {
      throw new AuthError("invalid_input", error.message);
    }
    return duplicateError(error);
  }
}

export async function deleteCrudResource(key: string, id: string): Promise<void> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const columns = columnsOf(resource);
  await db.delete(resource.table).where(eq(columns.id, id));
}
