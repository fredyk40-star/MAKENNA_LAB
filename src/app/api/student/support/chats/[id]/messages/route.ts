import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { getStudentSupportChat, sendStudentSupportMessage } from "@/services/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const sendSchema = z.object({ body: z.string().trim().min(1).max(2000) });

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const student = await requireStudentUser();
    const { id } = await params;
    const data = await getStudentSupportChat(student.id, id);
    if (!data) return apiError("not_found", "Chat not found.", 404);
    return NextResponse.json({ ok: true, ...data });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: Ctx) {
  try {
    const student = await requireStudentUser();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "student-support-msg", 60, 60 * 60 * 1000, student.id));
    if (guarded) return guarded;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) return apiError("invalid_input", "Message is required.", 400);
    await sendStudentSupportMessage({ childId: student.id, chatId: id, body: parsed.data.body, childName: student.firstName || "Student" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
