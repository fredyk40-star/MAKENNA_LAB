import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors, aiTutorSchema } from "@/lib/validation/student";
import { sendStudentAiMessage } from "@/services/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ??
      rateLimitGuard(request, "student-ai-tutor", 40, 60 * 60 * 1000, identity.id);
    if (guarded) return guarded;

    const parsed = aiTutorSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return validationError(fieldErrors(parsed.error));
    }

    return NextResponse.json({
      ok: true,
      conversation: await sendStudentAiMessage(identity.id, parsed.data),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
