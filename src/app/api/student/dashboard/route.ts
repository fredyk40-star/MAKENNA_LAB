import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { getStudentDashboard } from "@/services/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const identity = await requireStudentUser();
    return NextResponse.json({ ok: true, dashboard: await getStudentDashboard(identity.id) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
