import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.analytics.read");
    return NextResponse.json({ ok: true, user: context.user });
  } catch (error) {
    return authErrorResponse(error);
  }
}
