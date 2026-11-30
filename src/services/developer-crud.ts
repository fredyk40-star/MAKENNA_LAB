import "server-only";

import { and, asc, desc, eq, or, sql, type SQL } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { lessons } from "@/lib/db/schema";
import { assertLessonStateEditAllowed as assertLessonStateEditAllowedCore } from "@/lib/developer/lesson-state";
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
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const values = buildValues(resource, input);
  await assertLessonStateEditAllowed(key, values);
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
): Promise<Record<string, unknown>> {
  const resource = safeResource(key);
  if (resource.readonly) {
    throw new AuthError("unauthorized", "This catalogue is read-only.");
  }
  const columns = columnsOf(resource);
  const values = buildValues(resource, input);
  await assertLessonStateEditAllowed(key, values, id);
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
