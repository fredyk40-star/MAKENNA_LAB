import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors } from "@/lib/validation/student";
import { gameSessionSubmitSchema } from "@/lib/validation/assessment";
import { submitGameSession } from "@/services/games";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "student-game-submit", 120, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    const { sessionId } = await params;
    const body = await readJson(request);
    const parsed = gameSessionSubmitSchema.safeParse({ ...(body as Record<string, unknown>), sessionId });
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    return NextResponse.json({ ok: true, result: await submitGameSession(identity, parsed.data) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
