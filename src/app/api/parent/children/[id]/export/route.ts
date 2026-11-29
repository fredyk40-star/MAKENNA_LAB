import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { getChildDataExport } from "@/services/parent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Downloads a parent-owned JSON copy of one child's learning data. */
export async function GET(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded = await rateLimitGuard(request, "parent-child-export", 10, 60 * 60 * 1000, user.id);
    if (guarded) return guarded;

    const { id } = await params;
    const data = await getChildDataExport(user.id, id);
    const payload = JSON.stringify(data, null, 2);
    const safeName = String((data.child as { firstName?: string }).firstName ?? "child")
      .replace(/[^a-z0-9_-]+/gi, "-")
      .slice(0, 40) || "child";

    return new NextResponse(payload, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="makenna-${safeName}-data.json"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
