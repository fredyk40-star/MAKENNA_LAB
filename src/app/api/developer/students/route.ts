import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerListInput, developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerChildCreateSchema } from "@/lib/validation/developer";
import { listDeveloperStudents } from "@/services/developer-admin";
import { createDeveloperChild } from "@/services/developer-child";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.read");
    const guarded = await rateLimitGuard(request, "developer-students-list", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await listDeveloperStudents(developerListInput(request))) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-child-create", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = developerChildCreateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const { pin: _pin, ...child } = await createDeveloperChild(parsed.data, context);
    return NextResponse.json({ ok: true, child }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
