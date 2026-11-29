import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { developerListInput } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { listDeveloperUsers } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.users.read");
    const guarded = await rateLimitGuard(request, "developer-users-list", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await listDeveloperUsers(developerListInput(request))) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
