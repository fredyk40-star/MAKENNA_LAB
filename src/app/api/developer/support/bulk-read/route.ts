import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { bulkIdsSchema } from "@/lib/validation/developer";
import { markSupportMessagesReadByIds } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.notifications.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-support-bulk-read", 60, 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = bulkIdsSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    if (parsed.data.action !== "mark_read") {
      return NextResponse.json({ ok: false, error: { message: "Unsupported bulk action." } }, { status: 400 });
    }

    const affected = await markSupportMessagesReadByIds(context.user.id, parsed.data.ids);
    return NextResponse.json({ ok: true, affected }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
