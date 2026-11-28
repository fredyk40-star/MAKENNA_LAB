import "server-only";

import { and, asc, desc, eq, or, sql, type SQL } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { lessons } from "@/lib/db/schema";
import type { DeveloperContext } from "@/lib/developer/dto";
import { buildValues, columnsOf, getCrudResource, mapRow, type CrudResource } from "@/lib/developer/registry";
import type { ListResult, Pagination } from "@/lib/developer/dto";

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

/**
 * Publishing is deliberately not available through bulk CRUD writes. Only a
 * verified super-admin context may change a lesson into the published state,
 * and only after it has passed review.
 */
async function assertLessonPublishAllowed(
  key: string,
  values: Record<string, unknown>,
  id?: string,
  context?: DeveloperContext,
): Promise<void> {
  if (key !== "lessons") return;
  const wantsPublish = values.status === "published" || values.isPublished === true;
  if (!wantsPublish) return;
  if (!context?.user.roles.includes("super_admin")) {
    throw new AuthError("unauthorized", "Only verified super administrators may publish content.");
  }
  if (!id) {
    throw new AuthError("invalid_input", "Create lessons as drafts and use the review workflow to publish.");
  }
  const [current] = await db
    .select({ status: lessons.status })
    .from(lessons)
    .where(eq(lessons.id, id))
    .limit(1);
  if (!current) {
    throw new AuthError("not_found", "Lesson not found.");
  }
  if (current.status !== "approved") {
    throw new AuthError(
      "invalid_input",
      "Only approved lessons can be published. Use the lesson workflow.",
    );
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

  return {
    items: rows.map((row) => mapRow(resource, row as Record<string, unknown>)),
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
  return mapRow(resource, row as Record<string, unknown>);
}

export async function createCrudResource(
  key: string,
  input: Record<string, unknown>,
  context?: DeveloperContext,
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const values = buildValues(resource, input);
  await assertLessonPublishAllowed(key, values, undefined, context);
  try {
    const [inserted] = await db
      .insert(resource.table)
      .values(values as never)
      .$returningId();
    return getCrudResourceById(key, (inserted as { id: string }).id);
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
  context?: DeveloperContext,
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const columns = columnsOf(resource);
  const values = buildValues(resource, input);
  await assertLessonPublishAllowed(key, values, id, context);
  if (columns.updatedAt) {
    values.updatedAt = new Date();
  }
  try {
    await db
      .update(resource.table)
      .set(values as never)
      .where(eq(columns.id, id));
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
