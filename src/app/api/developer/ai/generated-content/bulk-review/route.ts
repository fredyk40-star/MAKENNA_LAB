import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { bulkIdsSchema } from "@/lib/validation/developer";
import { reviewGeneratedContent } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-ai-bulk-review", 60, 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = bulkIdsSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const { action, ids } = parsed.data;
    const decision = action === "approve" ? "approved" : action === "reject" ? "rejected" : null;
    if (!decision) {
      return NextResponse.json({ ok: false, error: { message: "Unsupported bulk action." } }, { status: 400 });
    }

    let affected = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        await reviewGeneratedContent(id, decision, context);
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
