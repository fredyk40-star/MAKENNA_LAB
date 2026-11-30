import { NextResponse } from "next/server";

import { getCurrentChildId } from "@/lib/auth/child-session";
import { listLettersWithExamples } from "@/services/alphabet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/learning/letters – list all letters with their examples
export async function GET() {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json({ ok: false, error: { code: "unauthenticated", message: "Child session required" } }, { status: 401 });
  }

  const payload = await listLettersWithExamples();

  return NextResponse.json({ ok: true, letters: payload });
}
