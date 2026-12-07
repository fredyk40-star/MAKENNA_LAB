import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";

import { authErrorResponse } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { db } from "@/lib/db";
import { subjects } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireTeacherApiUser();
    const items = await db.select().from(subjects).orderBy(asc(subjects.name)).limit(500);
    return NextResponse.json({ ok: true, items, pagination: { page: 1, pageSize: items.length, total: items.length, totalPages: 1 } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
