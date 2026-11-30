import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { childRewards } from "@/lib/db/schema/alphabet";
import { eq } from "drizzle-orm";
import { getCurrentChildId } from "@/lib/auth/child-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/learning/rewards – list rewards earned by the authenticated child
export async function GET() {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json({ ok: false, error: { code: "unauthenticated", message: "Child session required" } }, { status: 401 });
  }
  const rows = await db.select().from(childRewards).where(eq(childRewards.childId, childId));
  return NextResponse.json({ ok: true, rewards: rows });
}
