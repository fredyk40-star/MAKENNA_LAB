import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listChildRewards } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "My Rewards – ABC Learning World",
  description: "View your earned rewards and badges",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function rewardLabel(rewardKey: string): string {
  return rewardKey
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default async function RewardsPage() {
  const childId = await requireChildPageUser();
  const rewards = await listChildRewards(childId);

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-indigo-800">My Rewards</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>

      {rewards.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          No rewards earned yet. Keep learning to unlock badges!
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {rewards.map((reward) => (
            <div
              key={reward.id}
              className="rounded-lg bg-white bg-opacity-80 p-4 shadow hover:shadow-lg text-center"
            >
              <span className="mb-2 block text-3xl" aria-hidden>
                🏅
              </span>
              <p className="text-sm font-semibold text-indigo-700">{rewardLabel(reward.rewardKey)}</p>
              <p className="text-sm text-gray-700">
                Earned {reward.earnedAt.toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
