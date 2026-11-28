import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireStudentUser();
    return NextResponse.json({ ok: true, identity });
  } catch (error) {
    return authErrorResponse(error);
  }
}
