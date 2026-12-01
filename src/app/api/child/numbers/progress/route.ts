import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentChildId } from "@/lib/auth/child-session";
import { listChildNumberProgress, recordChildNumberActivity } from "@/services/numbers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const activitySchema = z.object({
  activityKey: z
    .string()
    .regex(
      /^(?:learn-number-(?:[0-9]|[1-9]\d{1,2}|1000)|count-objects|number-names|number-tracing|number-matching|compare-numbers|number-ordering|number-operations|number-patterns|shapes-measurement|everyday-mathematics|everyday-money|everyday-time|everyday-days|number-game-(?:bubbles|detective|ten-frame|market)|number-practice-(?:counting|names|operations|shapes|money))$/,
    ),
  score: z.number().int().min(0).max(100),
});

export async function GET() {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Child session required" } },
      { status: 401 },
    );
  }

  const progress = await listChildNumberProgress(childId);
  return NextResponse.json({ ok: true, progress });
}

export async function POST(request: Request) {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Child session required" } },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "validation", message: "A valid JSON body is required" } },
      { status: 400 },
    );
  }

  const parsed = activitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation", message: "Invalid number activity progress" } },
      { status: 400 },
    );
  }

  const newlyUnlockedBadges = await recordChildNumberActivity(
    childId,
    parsed.data.activityKey,
    parsed.data.score,
  );
  return NextResponse.json({ ok: true, newlyUnlockedBadges });
}
