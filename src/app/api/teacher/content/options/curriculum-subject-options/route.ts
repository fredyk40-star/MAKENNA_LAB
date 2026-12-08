import { NextResponse } from "next/server";
import { and, asc, eq, or, sql } from "drizzle-orm";

import { authErrorResponse } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { db } from "@/lib/db";
import { curricula, curriculumSubjects, subjects } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireTeacherApiUser();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const filter = searchParams.get("filter")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? "100") || 100));
    const conds = [filter ? eq(curriculumSubjects.curriculumId, filter) : undefined, search ? or(
      sql`lower(${subjects.name}) like ${`%${search.toLowerCase()}%`}`,
      sql`lower(${subjects.code}) like ${`%${search.toLowerCase()}%`}`,
      sql`lower(${curricula.name}) like ${`%${search.toLowerCase()}%`}`,
    ) : undefined].filter((v): v is NonNullable<typeof v> => Boolean(v));
    const finalWhere = conds.length === 0 ? undefined : conds.length === 1 ? conds[0] : and(...conds);

    const all = await db
      .select({
        id: curriculumSubjects.id,
        subjectId: subjects.id,
        code: subjects.code,
        subjectName: subjects.name,
        curriculumId: curriculumSubjects.curriculumId,
        curriculumName: curricula.name,
        framework: curricula.framework,
        name: subjects.name,
        isActive: subjects.isActive,
      })
      .from(curriculumSubjects)
      .innerJoin(subjects, eq(curriculumSubjects.subjectId, subjects.id))
      .innerJoin(curricula, eq(curriculumSubjects.curriculumId, curricula.id))
      .where(finalWhere)
      .orderBy(asc(subjects.name));
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const items = all.slice((page - 1) * pageSize, page * pageSize);
    return NextResponse.json({ ok: true, items, pagination: { page, pageSize, total, totalPages } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
