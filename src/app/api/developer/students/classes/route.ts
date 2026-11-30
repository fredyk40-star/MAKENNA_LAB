import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { listSchoolClasses } from "@/services/parent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.students.read");
    const classes = await listSchoolClasses();
    return NextResponse.json({ ok: true, classes });
  } catch (error) {
    return authErrorResponse(error);
  }
}
