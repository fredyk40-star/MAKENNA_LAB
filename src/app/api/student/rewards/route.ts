import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { getActiveChallenges, getRewardDashboard } from "@/services/rewards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Level, stars, streaks, badges, immutable XP history and daily challenges. */
export async function GET(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded = await rateLimitGuard(request, "student-rewards", 120, 60 * 60 * 1000, identity.id);
    if (guarded) return guarded;

    const [rewards, challenges] = await Promise.all([
      getRewardDashboard(identity),
      getActiveChallenges(identity.ageGroup.code),
    ]);
    return NextResponse.json({
      ok: true,
      rewards,
      challenges: challenges.map((challenge) => ({
        id: challenge.id,
        code: challenge.code,
        title: challenge.title,
        description: challenge.description,
        type: challenge.type,
        targetValue: challenge.targetValue,
        rewardXp: challenge.rewardXp,
        rewardStars: challenge.rewardStars,
      })),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
