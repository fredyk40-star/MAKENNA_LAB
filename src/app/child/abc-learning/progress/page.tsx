import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listChildProgress, listChildRewards } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "My Progress – ABC Learning World",
  description: "View your alphabet learning progress and earned rewards",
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

export default async function ProgressPage() {
  const childId = await requireChildPageUser();
  const [progress, rewards] = await Promise.all([
    listChildProgress(childId),
    listChildRewards(childId),
  ]);

  const lettersExplored = progress.length;
  const completedLetters = progress.filter((item) => item.completedFlags > 0).length;
  const totalPoints = progress.reduce((sum, item) => sum + item.pointsEarned, 0);

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-indigo-800">My Progress</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-indigo-700 hover:underline">
          Back to portal
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded bg-white bg-opacity-80 p-4 shadow">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Letters Explored</h2>
          <p className="text-3xl font-bold text-indigo-800">{lettersExplored}</p>
        </div>
        <div className="rounded bg-white bg-opacity-80 p-4 shadow">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Activity Completed</h2>
          <p className="text-3xl font-bold text-indigo-800">{completedLetters}</p>
        </div>
        <div className="rounded bg-white bg-opacity-80 p-4 shadow">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Points Earned</h2>
          <p className="text-3xl font-bold text-indigo-800">{totalPoints}</p>
        </div>
      </div>

      <h2 className="mt-6 mb-2 text-xl font-semibold text-indigo-700">Letters You Have Visited</h2>
      {progress.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">
          You have not started any letters yet. <Link href="/child/abc-learning/learn-letters" className="font-medium text-indigo-700 hover:underline">Pick a letter to begin.</Link>
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {progress.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 rounded bg-white bg-opacity-80 p-3 shadow">
              <div className="flex items-center gap-2">
                <Link
                  href={`/child/abc-learning/letter/${item.letterId}`}
                  className="text-lg font-semibold text-indigo-700 hover:underline"
                >
                  {item.uppercase}/{item.lowercase}
                </Link>
                <span className="text-xs text-gray-600">{item.name}</span>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium text-indigo-700">{item.pointsEarned} pts</p>
                <p className="text-xs text-gray-500">{dateFormatter.format(item.lastActivityAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 mb-2 flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold text-indigo-700">Rewards &amp; Badges</h2>
        <Link href="/child/abc-learning/rewards" className="text-sm font-medium text-indigo-700 hover:underline">
          See all rewards
        </Link>
      </div>
      {rewards.length === 0 ? (
        <p className="rounded bg-white bg-opacity-80 p-4 text-gray-700 shadow">No rewards earned yet.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {rewards.slice(0, 3).map((reward) => (
            <li key={reward.id} className="rounded bg-white bg-opacity-80 p-3 shadow">
              <p className="font-medium text-indigo-700">{rewardLabel(reward.rewardKey)}</p>
              <p className="text-xs text-gray-500">Earned {dateFormatter.format(reward.earnedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
