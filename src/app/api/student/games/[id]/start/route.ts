import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors } from "@/lib/validation/student";
import { gameSessionStartSchema } from "@/lib/validation/assessment";
import { startGameSession } from "@/services/games";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Starts a round whose questions and answers are authored and stored server-side. */
export async function POST(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "student-game-start", 120, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    const body = (await readJson(request)) as Record<string, unknown> | null;
    const parsed = gameSessionStartSchema.safeParse({
      clientSessionId: body?.clientSessionId ?? randomUUID(),
    });
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    const { id } = await params;
    return NextResponse.json({
      ok: true,
      session: await startGameSession(identity, id, parsed.data),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
