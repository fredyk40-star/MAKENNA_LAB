import { authErrorResponse, csrfGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { markNotificationRead } from "@/services/parent";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded = csrfGuard(request);
    if (guarded) return guarded;

    const { id } = await params;
    await markNotificationRead(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
