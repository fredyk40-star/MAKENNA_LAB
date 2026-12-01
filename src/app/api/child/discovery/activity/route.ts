import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentChildId } from "@/lib/auth/child-session";
import { isCorrectDiscoveryAnswer } from "@/lib/discovery-world";
import { touchStreak } from "@/services/rewards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const activitySchema = z.object({
  topicId: z.string().trim().min(1).max(64),
  answer: z.string().trim().min(1).max(100),
});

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
      { ok: false, error: { code: "validation", message: "Invalid discovery activity" } },
      { status: 400 },
    );
  }

  if (!isCorrectDiscoveryAnswer(parsed.data.topicId, parsed.data.answer)) {
    return NextResponse.json(
      { ok: false, error: { code: "incorrect_answer", message: "Try the question again." } },
      { status: 400 },
    );
  }

  await touchStreak(childId);
  return NextResponse.json({ ok: true });
}
