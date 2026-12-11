import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { bulkIdsSchema } from "@/lib/validation/developer";
import { setDeveloperStudentStatus } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-students-bulk", 60, 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = bulkIdsSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const { action, ids } = parsed.data;
    const status = action === "pause" ? "paused" : action === "restore" ? "active" : null;
    if (!status) {
      return NextResponse.json({ ok: false, error: { message: "Unsupported bulk action." } }, { status: 400 });
    }

    let affected = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        await setDeveloperStudentStatus(id, status, context);
        affected += 1;
      } catch {
        failed += 1;
      }
    }

    return NextResponse.json({ ok: true, affected, failed });
  } catch (error) {
    return authErrorResponse(error);
  }
}
