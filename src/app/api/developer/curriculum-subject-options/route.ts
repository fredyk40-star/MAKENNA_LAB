import { NextResponse } from "next/server";
import { asc, eq, or, sql } from "drizzle-orm";

import { authErrorResponse } from "@/lib/auth/api";
import { developerListInput } from "@/lib/developer/api";
import { getCurrentUser } from "@/lib/auth/session";
import { requireDeveloperApi } from "@/lib/developer/context";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { db } from "@/lib/db";
import { curricula, curriculumSubjects, subjects } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const role = (user as any)?.role;
    if (role === 'teacher') {
      await requireTeacherApiUser();
    } else {
      await requireDeveloperApi(request, "developer.content.read");
    }
    const input = developerListInput(request);
    const where = input.search
      ? or(
          sql`lower(${subjects.name}) like ${`%${input.search.toLowerCase()}%`}`,
          sql`lower(${subjects.code}) like ${`%${input.search.toLowerCase()}%`}`,
          sql`lower(${curricula.name}) like ${`%${input.search.toLowerCase()}%`}`,
          sql`lower(${curricula.framework}) like ${`%${input.search.toLowerCase()}%`}`,
        )
      : undefined;

    const [countRow] = await db
      .select({ value: sql<number>`count(*)` })
      .from(curriculumSubjects)
      .innerJoin(subjects, eq(curriculumSubjects.subjectId, subjects.id))
      .innerJoin(curricula, eq(curriculumSubjects.curriculumId, curricula.id))
      .where(where);
    const total = Number(countRow?.value ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
    const page = Math.min(input.page, totalPages);
    const items = await db
      .select({
        id: curriculumSubjects.id,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        curriculumId: curricula.id,
        curriculumName: curricula.name,
        framework: curricula.framework,
        version: curricula.version,
      })
      .from(curriculumSubjects)
      .innerJoin(subjects, eq(curriculumSubjects.subjectId, subjects.id))
      .innerJoin(curricula, eq(curriculumSubjects.curriculumId, curricula.id))
      .where(where)
      .orderBy(asc(curricula.name), asc(curricula.version), asc(subjects.displayOrder))
      .limit(input.pageSize)
      .offset((page - 1) * input.pageSize);

    return NextResponse.json({
      ok: true,
      items: items.map((item) => ({
        ...item,
        name: `${item.subjectName} · ${item.curriculumName} (${item.framework} ${item.version})`,
      })),
      pagination: { page, pageSize: input.pageSize, total, totalPages },
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
