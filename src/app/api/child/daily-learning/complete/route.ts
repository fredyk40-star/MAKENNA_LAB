import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { getCurrentChildId } from "@/lib/auth/child-session";
import { completeChildDailyLearningAssignment } from "@/services/child-daily-learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const completionSchema = z.object({
  assignmentId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const childId = await getCurrentChildId();
    if (!childId) {
      return NextResponse.json(
        { ok: false, error: { code: "unauthenticated", message: "Child session required." } },
        { status: 401 },
      );
    }

    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "daily-learning-complete", 20, 60_000, childId));
    if (guarded) return guarded;

    const parsed = completionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "validation", message: "A valid daily assignment is required." } },
        { status: 400 },
      );
    }

    const result = await completeChildDailyLearningAssignment(childId, parsed.data.assignmentId);
    return NextResponse.json({ ok: true, completed: result.completed });
  } catch (error) {
    return authErrorResponse(error);
  }
}
