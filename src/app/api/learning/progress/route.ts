import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { learningProgress, childRewards } from "@/lib/db/schema/alphabet";
import { and, eq } from "drizzle-orm";
import { getCurrentChildId } from "@/lib/auth/child-session";
import { touchStreak } from "@/services/rewards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_REWARD_KEYS = new Set([
  "beginning_sound_game_completed",
  "listen_pick_game_completed",
  "match_game_completed",
  "picture_word_game_completed",
  "phoneme_pop_champion",
  "memory_match_master",
  "word_builder_completed",
  "letter_pop_champion",
  "rhyme_blender_completed",
  "brain_puzzle_star",
  "alphabet_mastery_path_completed",
]);

// GET /api/learning/progress – return all progress rows for the authenticated child
export async function GET() {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json({ ok: false, error: { code: "unauthenticated", message: "Child session required" } }, { status: 401 });
  }
  const rows = await db.select().from(learningProgress).where(eq(learningProgress.childId, childId));
  return NextResponse.json({ ok: true, progress: rows });
}

/**
 * POST /api/learning/progress
 * Body: { letterId: string, completedFlags?: number, pointsEarned?: number, rewardKey?: string }
 * Updates or creates a progress record and optionally awards a reward.
 */
export async function POST(request: Request) {
  const childId = await getCurrentChildId();
  if (!childId) {
    return NextResponse.json({ ok: false, error: { code: "unauthenticated", message: "Child session required" } }, { status: 401 });
  }
  const body = await request.json();
  const { letterId, completedFlags = 0, pointsEarned = 0, rewardKey } = body as {
    letterId: string;
    completedFlags?: number;
    pointsEarned?: number;
    rewardKey?: string;
  };
  if (!letterId) {
    return NextResponse.json({ ok: false, error: { code: "validation", message: "letterId required" } }, { status: 400 });
  }
  if (rewardKey !== undefined && (typeof rewardKey !== "string" || !ALLOWED_REWARD_KEYS.has(rewardKey))) {
    return NextResponse.json({ ok: false, error: { code: "validation", message: "Unsupported rewardKey" } }, { status: 400 });
  }
  // Upsert progress – simple approach: try update, if zero rows then insert
  const existing = await db
    .select()
    .from(learningProgress)
    .where(and(eq(learningProgress.childId, childId), eq(learningProgress.letterId, letterId)));
  if (existing.length) {
    await db
      .update(learningProgress)
      .set({
        completedFlags: existing[0].completedFlags | completedFlags,
        pointsEarned: Math.max(existing[0].pointsEarned, pointsEarned),
        lastActivityAt: new Date(),
      })
      .where(eq(learningProgress.id, existing[0].id));
  } else {
    await db.insert(learningProgress).values({
      childId,
      letterId,
      completedFlags,
      pointsEarned,
      lastActivityAt: new Date(),
    });
  }
  // Optionally create reward
  if (rewardKey) {
    // Ensure unique per child+key
    const already = await db
      .select()
      .from(childRewards)
      .where(and(eq(childRewards.childId, childId), eq(childRewards.rewardKey, rewardKey)));
    if (!already.length) {
      await db.insert(childRewards).values({ childId, rewardKey, earnedAt: new Date() });
    }
  }
  if (Number.isInteger(completedFlags) && completedFlags > 0) {
    await touchStreak(childId);
  }
  return NextResponse.json({ ok: true });
}
