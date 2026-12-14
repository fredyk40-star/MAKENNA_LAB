import Link from "next/link";
import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { tidyLearnerCopy } from "@/lib/student/copy";
import { listChildRewards } from "@/services/alphabet";

export const metadata: Metadata = {
  title: "My Rewards – ABC Learning World",
  description: "View your earned rewards and badges",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BadgeInfo = {
  icon: string;
  title: string;
  description: string;
};

const REWARD_BADGES: Record<string, BadgeInfo> = {
  match_game_completed: {
    icon: "🔤",
    title: "Letter Matcher",
    description: "Matched uppercase and lowercase letters",
  },
  picture_word_game_completed: {
    icon: "🖼️",
    title: "Picture & Word Pro",
    description: "Matched pictures to their words",
  },
  listen_pick_game_completed: {
    icon: "🎧",
    title: "Super Listener",
    description: "Found the right picture by listening",
  },
  beginning_sound_game_completed: {
    icon: "🌟",
    title: "Phonics Star",
    description: "Mastered beginning letter sounds",
  },
  phoneme_pop_champion: {
    icon: "🎈",
    title: "Phoneme Pop Champion",
    description: "Scored 50 points in Phoneme Pop",
  },
  memory_match_master: {
    icon: "🧠",
    title: "Memory Match Master",
    description: "Matched every picture to its word",
  },
  word_builder_completed: {
    icon: "🧱",
    title: "Word Builder",
    description: "Built five words from their letters",
  },
  letter_pop_champion: {
    icon: "🎉",
    title: "Letter Pop Champion",
    description: "Found ten letters by listening",
  },
  rhyme_blender_completed: {
    icon: "🔡",
    title: "Rhyme Blender",
    description: "Completed the Rhyme Time quiz",
  },
  brain_puzzle_star: {
    icon: "🧩",
    title: "Brain Puzzle Star",
    description: "Solved five brain puzzles",
  },
  alphabet_mastery_path_completed: {
    icon: "🌟",
    title: "Alphabet Master",
    description: "Completed every letter's learn, trace, write, speak and quiz steps",
  },
  number_explorer_0_10: {
    icon: "🔢",
    title: "Number Explorer",
    description: "Learned every number from zero to ten",
  },
  counting_champion: {
    icon: "🍎",
    title: "Counting Champion",
    description: "Completed five object-counting activities",
  },
  ten_frame_master: {
    icon: "🧩",
    title: "Ten-Frame Master",
    description: "Completed three number-matching rounds",
  },
  pattern_detective: {
    icon: "🔍",
    title: "Pattern Detective",
    description: "Solved five number-pattern challenges",
  },
  cedi_shopper: {
    icon: "🪙",
    title: "Cedi Shopper",
    description: "Completed three Ghana cedi money challenges",
  },
  maths_star: {
    icon: "⭐",
    title: "Maths Star",
    description: "Earned twenty points across Numbers World",
  },
};

function getBadgeInfo(rewardKey: string): BadgeInfo {
  const known = REWARD_BADGES[rewardKey];
  if (known) return known;

  const fallbackTitle = rewardKey
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return {
    icon: "🏅",
    title: fallbackTitle,
    description: "Completed a learning milestone",
  };
}

export default async function RewardsPage() {
  const childId = await requireChildPageUser();
  const rewards = await listChildRewards(childId);

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">My Rewards</h1>
        <Link href="/child/abc-learning" className="text-sm font-medium text-primary hover:underline">
          Back to portal
        </Link>
      </div>

      {rewards.length === 0 ? (
        <p className="rounded border border-card-border bg-card p-4 text-foreground/60 shadow">
          No rewards earned yet. Keep learning to unlock badges!
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {rewards.map((reward) => {
            const badge = getBadgeInfo(reward.rewardKey);
            return (
              <div
                key={reward.id}
                className="rounded-lg border border-card-border bg-card p-4 text-center shadow hover:bg-foreground/5"
              >
                <span className="mb-2 block text-4xl" aria-hidden="true">
                  {badge.icon}
                </span>
                <p className="text-sm font-bold text-primary">{badge.title}</p>
                <p className="mt-1 text-xs text-foreground/65">{tidyLearnerCopy(badge.description)}</p>
                <p className="mt-2 text-xs text-foreground/45">
                  Earned {reward.earnedAt.toLocaleDateString()}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}