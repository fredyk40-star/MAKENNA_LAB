import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { removeClassAssignment } from "@/services/teacher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; assignmentId: string }> };

export async function DELETE(request: Request, { params }: Context) {
  try {
    const user = await requireTeacherApiUser();
    const guarded = csrfGuard(request);
    if (guarded) return guarded;

    const { id, assignmentId } = await params;
    await removeClassAssignment(user.id, id, assignmentId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
