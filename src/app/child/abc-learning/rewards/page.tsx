import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listChildRewards } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "My Rewards – ABC Learning World",
  description: "See the badges and rewards you have earned",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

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
        <div className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          <p>No rewards earned yet. Finish the matching game to earn your first badge!</p>
          <Link
            href="/child/abc-learning/games"
            className="mt-2 inline-block rounded bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Go to games
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rewards.map((reward) => (
            <li key={reward.id} className="rounded-lg bg-white bg-opacity-80 p-4 shadow">
              <p className="text-3xl" aria-hidden="true">
                🏅
              </p>
              <p className="mt-1 font-semibold text-indigo-700">{rewardLabel(reward.rewardKey)}</p>
              <p className="text-xs text-gray-500">Earned {dateFormatter.format(reward.earnedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
