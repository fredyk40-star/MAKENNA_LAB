import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { createStudentSupportChat, listStudentSupportChats } from "@/services/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  subject: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(2000),
});

export async function GET() {
  try {
    const student = await requireStudentUser();
    const chats = await listStudentSupportChats(student.id);
    return NextResponse.json({ ok: true, chats });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const student = await requireStudentUser();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "student-support-chat", 20, 60 * 60 * 1000, student.id));
    if (guarded) return guarded;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return apiError("invalid_input", "Please enter a subject and message.", 400);
    const chatId = await createStudentSupportChat({
      childId: student.id,
      childName: student.firstName || "Student",
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
    return NextResponse.json({ ok: true, chatId }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
