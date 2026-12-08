import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { getDeveloperSupportChat, sendDeveloperSupportMessage } from "@/services/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const sendSchema = z.object({ body: z.string().trim().min(1).max(2000) });

export async function GET(request: Request, { params }: Ctx) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const { id } = await params;
    const data = await getDeveloperSupportChat(id);
    if (!data) return apiError("not_found", "Chat not found.", 404);
    return NextResponse.json({ ok: true, ...data });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: Ctx) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "developer-support-msg", 120, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;
    const { id } = await params;
    const parsed = sendSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return apiError("invalid_input", "Message is required.", 400);
    await sendDeveloperSupportMessage({ chatId: id, body: parsed.data.body, developerName: context.user.fullName || "Developer" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
