import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { classAssignmentSchema } from "@/lib/validation/teacher";
import { assignLessonToClass } from "@/services/teacher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireTeacherApiUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-assign", 60, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: { code: "invalid_input", message: "Invalid request body." } }, { status: 400 });
    }
    const parsed = classAssignmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "validation_error", message: "Check the lesson and due date." } },
        { status: 400 },
      );
    }

    const { id } = await params;
    await assignLessonToClass(user.id, id, parsed.data);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
