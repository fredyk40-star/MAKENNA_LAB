import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors } from "@/lib/validation/student";
import { tutorMessageSchema, tutorResetSchema } from "@/lib/validation/ai-tutor";
import {
  getStudentAiTutorData,
  resetStudentAiConversation,
  sendStudentAiMessage,
} from "@/services/ai-tutor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded = await rateLimitGuard(request, "student-ai-tutor-read", 120, 60 * 60 * 1000, identity.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, tutor: await getStudentAiTutorData(identity.id) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "student-ai-tutor", 100, 60 * 60 * 1000, identity.id));
    if (guarded) {
      const blockedBody = await guarded.json().catch(() => ({}));
      console.log("[ai-tutor] blocked", { identityId: identity.id, status: guarded.status, body: blockedBody });
      return guarded;
    }

    const parsed = tutorMessageSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    return NextResponse.json({
      ok: true,
      conversation: await sendStudentAiMessage(identity.id, parsed.data),
    });
  } catch (error) {
    console.log("[ai-tutor] error", { message: error instanceof Error ? error.message : String(error) });
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "student-ai-tutor-reset", 20, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    const parsed = tutorResetSchema.safeParse(body);
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    return NextResponse.json({
      ok: true,
      result: await resetStudentAiConversation(identity.id, parsed.data),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
