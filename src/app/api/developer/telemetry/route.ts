import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { listClientEvents } from "@/lib/telemetry/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.analytics.read");
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind") ?? undefined;
    const events = await listClientEvents({ kind, limit: 100 });
    return NextResponse.json({ ok: true, events }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
