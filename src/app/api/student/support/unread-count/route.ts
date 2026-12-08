import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { getStudentSupportUnreadCount } from "@/services/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const student = await requireStudentUser();
    const count = await getStudentSupportUnreadCount(student.id);
    return NextResponse.json({ ok: true, count });
  } catch (error) {
    return authErrorResponse(error);
  }
}
