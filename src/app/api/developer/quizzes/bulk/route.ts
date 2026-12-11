import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { bulkIdsSchema } from "@/lib/validation/developer";
import { deleteCrudResource, updateCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-quizzes-bulk", 60, 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = bulkIdsSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const { action, ids } = parsed.data;
    let affected = 0;
    let failed = 0;

    if (action === "publish" || action === "unpublish") {
      for (const id of ids) {
        try {
          await updateCrudResource("quizzes", id, { isPublished: action === "publish" });
          affected += 1;
        } catch {
          failed += 1;
        }
      }
    } else if (action === "delete") {
      for (const id of ids) {
        try {
          await deleteCrudResource("quizzes", id);
          affected += 1;
        } catch {
          failed += 1;
        }
      }
    } else {
      return NextResponse.json({ ok: false, error: { message: "Unsupported bulk action." } }, { status: 400 });
    }

    return NextResponse.json({ ok: true, affected, failed });
  } catch (error) {
    return authErrorResponse(error);
  }
}
