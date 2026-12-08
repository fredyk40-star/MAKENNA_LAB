import Link from "next/link";
import { Trophy } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { avatarLook } from "@/lib/parent/format";
import type { WeeklyChallengeData } from "@/services/challenge";

/**
 * Age-group weekly challenge. Rendered on the server so no learner data is
 * fetched from the browser and nothing is cached for another child.
 */
export function WeeklyChallengeCard({ data }: { data: WeeklyChallengeData }) {
  return (
    <StudentCard
      title="Weekly challenge"
      description="XP earned in the last seven days by learners in your age group who chose to join."
      icon={Trophy}
      tone="amber"
      action={
        data.rank ? (
          <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100">
            #{data.rank} of {data.participants}
          </span>
        ) : undefined
      }
    >
      {!data.optIn ? (
        <div className="space-y-3">
          <EmptyState icon={Trophy}>
            You are not in the weekly challenge yet. A parent can turn it on from your child profile page.
          </EmptyState>
          <p className="text-xs text-foreground/45">
            This week you have earned {data.weeklyXp} XP. Your progress is still saved either way.
          </p>
          <Link href="/student/dashboard" className="inline-block text-xs font-semibold text-emerald-300 hover:underline">
            Back to dashboard →
          </Link>
        </div>
      ) : data.leaders.length === 0 ? (
        <EmptyState icon={Trophy}>No one has earned XP this week yet. Start a lesson to lead the group.</EmptyState>
      ) : (
        <ul className="divide-y divide-white/8">
          {data.leaders.map((leader, index) => {
            const look = avatarLook(leader.avatarId);
            const showGap = index > 0 && leader.rank - data.leaders[index - 1]!.rank > 1;
            return (
              <li key={`${leader.rank}-${leader.firstName}-${leader.isMe ? "me" : "other"}`}>
                {showGap && <div className="px-1 pt-2 text-[11px] text-foreground/35">...</div>}
                <div className={`flex items-center gap-3 py-3 ${leader.isMe ? "rounded-xl bg-amber-400/5 px-2 -mx-2" : ""}`}>
                  <span className="w-7 text-sm font-bold text-foreground/40">#{leader.rank}</span>
                  <span className={`flex size-9 items-center justify-center rounded-xl bg-linear-to-br ${look.gradient} text-lg`}>
                    {look.emoji}
                  </span>
                  <span className={`flex-1 text-sm ${leader.isMe ? "font-semibold text-amber-100" : "text-foreground/75"}`}>
                    {leader.firstName}
                    {leader.isMe && <span className="ml-2 text-[11px] uppercase tracking-wide text-amber-200/70">You</span>}
                  </span>
                  <span className="text-sm font-bold text-emerald-300">{leader.weeklyXp} XP</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-xs text-foreground/35">
        Only first names, avatars and weekly XP are shared. A parent can leave the challenge at any time.
      </p>
    </StudentCard>
  );
}
