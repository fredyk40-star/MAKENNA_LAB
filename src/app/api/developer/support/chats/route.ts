import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { listDeveloperSupportChats } from "@/services/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const chats = await listDeveloperSupportChats();
    return NextResponse.json({ ok: true, chats });
  } catch (error) {
    return authErrorResponse(error);
  }
}
