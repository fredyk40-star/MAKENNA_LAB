import { NextResponse } from "next/server";
import { asc, eq, or, sql } from "drizzle-orm";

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
    const where = search
      ? or(
          sql`lower(${subjects.name}) like ${`%${search.toLowerCase()}%`}`,
          sql`lower(${subjects.code}) like ${`%${search.toLowerCase()}%`}`,
          sql`lower(${curricula.name}) like ${`%${search.toLowerCase()}%`}`,
        )
      : undefined;
    const items = await db
      .select({
        id: curriculumSubjects.id,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        curriculumName: curricula.name,
        framework: curricula.framework,
        name: sql<string>`concat(${subjects.name}, ' (', ${curricula.framework}, ')')`,
        label: sql<string>`concat(${subjects.name}, ' (', ${curricula.framework}, ')')`,
      })
      .from(curriculumSubjects)
      .innerJoin(subjects, eq(curriculumSubjects.subjectId, subjects.id))
      .innerJoin(curricula, eq(curriculumSubjects.curriculumId, curricula.id))
      .where(where)
      .orderBy(asc(subjects.name))
      .limit(500);
    return NextResponse.json({ ok: true, items, pagination: { page: 1, pageSize: items.length, total: items.length, totalPages: 1 } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
