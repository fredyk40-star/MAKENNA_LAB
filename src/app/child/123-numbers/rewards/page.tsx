import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { tidyLearnerCopy } from "@/lib/student/copy";
import { listChildRewards } from "@/services/alphabet";
import { listChildNumberProgress } from "@/services/numbers";

export const metadata: Metadata = {
  title: "My Maths Rewards – 123 Numbers World",
  description: "See unlocked and upcoming mathematics badges.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const numberBadges = [
  {
    key: "number_explorer_0_10",
    icon: "🔢",
    title: "Number Explorer",
    description: "Learn every number from zero to ten.",
  },
  {
    key: "counting_champion",
    icon: "🍎",
    title: "Counting Champion",
    description: "Complete five object-counting activities.",
  },
  {
    key: "ten_frame_master",
    icon: "🧩",
    title: "Ten-Frame Master",
    description: "Complete three number-matching rounds.",
  },
  {
    key: "pattern_detective",
    icon: "🔍",
    title: "Pattern Detective",
    description: "Solve five number-pattern challenges.",
  },
  {
    key: "cedi_shopper",
    icon: "🪙",
    title: "Cedi Shopper",
    description: "Complete three Ghana cedi money challenges.",
  },
  {
    key: "maths_star",
    icon: "⭐",
    title: "Maths Star",
    description: "Earn twenty points across Numbers World.",
  },
] as const;

export default async function NumberRewardsPage() {
  const childId = await requireChildPageUser();
  const [rewards, progress] = await Promise.all([
    listChildRewards(childId),
    listChildNumberProgress(childId),
  ]);
  const earnedKeys = new Set(rewards.map((reward) => reward.rewardKey));
  const earnedNumberBadges = numberBadges.filter((badge) => earnedKeys.has(badge.key));
  const points = progress.reduce((sum, item) => sum + item.totalPoints, 0);

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5 py-4">
      <header className="rounded-3xl bg-gradient-to-br from-amber-400 to-orange-600 p-6 text-white shadow-lg">
        <p className="text-sm font-bold uppercase tracking-wider text-white/85">123 Numbers World</p>
        <h1 className="mt-1 text-3xl font-extrabold">My Maths Rewards</h1>
        <p className="mt-2 text-white/95">You have {points} Maths points and {earnedNumberBadges.length} of {numberBadges.length} Numbers badges.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Numbers World badges">
        {numberBadges.map((badge) => {
          const earned = earnedKeys.has(badge.key);
          return (
            <article key={badge.key} className={`rounded-2xl border p-5 text-center shadow-sm ${earned ? "border-amber-400 bg-amber-50 dark:bg-amber-950/20" : "border-card-border bg-card opacity-75"}`}>
              <span className="text-4xl" aria-hidden="true">{badge.icon}</span>
              <h2 className="mt-2 font-extrabold text-foreground">{badge.title}</h2>
              <p className="mt-1 text-sm text-foreground/65">{tidyLearnerCopy(badge.description)}</p>
              <p className={`mt-3 text-sm font-bold ${earned ? "text-emerald-700 dark:text-emerald-300" : "text-foreground/50"}`}>
                {earned ? "Unlocked!" : "Keep practising to unlock"}
              </p>
            </article>
          );
        })}
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/child/abc-learning/rewards" className="rounded-full border border-card-border bg-card px-5 py-3 text-sm font-semibold text-primary hover:bg-foreground/5">View all child rewards</Link>
        <Link href="/child/123-numbers" className="rounded-full bg-primary px-5 py-3 text-sm font-bold text-white hover:opacity-90">Back to Numbers World</Link>
      </div>
    </main>
  );
}
