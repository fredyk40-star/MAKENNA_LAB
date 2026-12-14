import type { Metadata } from "next";
import Link from "next/link";
import { Award, CheckCircle2, Coins, Flame, LockKeyhole, ShieldCheck, Star } from "lucide-react";

import { ShareButton } from "@/components/shared/ShareButton";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { WeeklyChallengeCard } from "@/components/student/WeeklyChallengeCard";
import { formatDate } from "@/lib/parent/format";
import { tidyLearnerCopy } from "@/lib/student/copy";
import { requireStudentPageUser } from "@/lib/student/page";
import { getWeeklyChallenge } from "@/services/challenge";
import { getRewardDashboard } from "@/services/rewards";
import { getStudentDashboard } from "@/services/student";

export const metadata: Metadata = { title: "My rewards" };
export const dynamic = "force-dynamic";

function criteriaLabel(criteria: unknown): string {
  if (!criteria || typeof criteria !== "object") return "Keep learning to unlock this badge.";
  const { type, threshold, subjectName } = criteria as { type?: string; threshold?: number; subjectName?: string };
  const prefix = subjectName ? `${subjectName}: ` : "";
  const labels: Record<string, string> = {
    lesson_count: `${prefix}complete ${threshold ?? 1} lesson${threshold === 1 ? "" : "s"}`,
    quiz_count: `${prefix}finish ${threshold ?? 1} assessments`,
    game_count: `Play ${threshold ?? 1} games`,
    streak: `Reach a ${threshold ?? 1}-day streak`,
    xp_total: `Earn ${threshold ?? 1} XP`,
    perfect_score: `${prefix}score 100% on ${threshold ?? 1} assessment${threshold === 1 ? "" : "s"}`,
  };
  return labels[type ?? ""] ?? "Keep learning to unlock this badge.";
}

type XpTransaction = {
  id: string;
  amount: number;
  reason: string;
  balanceAfter: number;
  createdAt: string;
};

function TransactionRow({ transaction }: { transaction: XpTransaction }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
      <div className="min-w-0">
        <p className="font-medium capitalize text-foreground">{transaction.reason.replaceAll("_", " ")}</p>
        <p className="text-xs text-foreground/45">{formatDate(transaction.createdAt)}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`font-bold ${transaction.amount >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
          {transaction.amount >= 0 ? "+" : ""}{transaction.amount} XP
        </p>
        <p className="text-xs text-foreground/45">Balance {transaction.balanceAfter}</p>
      </div>
    </li>
  );
}

export default async function StudentRewardsPage() {
  const identity = await requireStudentPageUser();
  const [rewards, dashboard, challenge] = await Promise.all([
    getRewardDashboard(identity),
    getStudentDashboard(identity.id),
    getWeeklyChallenge(identity.id),
  ]);
  const unlocked = rewards.badges.filter((badge) => badge.unlockedAt !== null).length;
  const progressPercent = Math.min(100, Math.round(((100 - rewards.xpToNext) / 100) * 100));

  return (
    <StudentShell
      identity={identity}
      eyebrow="Learning rewards"
      title="My rewards"
      description="XP, stars, streaks and badges are issued by Makenna Lab when you complete real learning activities."
      stats={{ level: rewards.level, xpTotal: rewards.xpTotal, stars: rewards.stars }}
      wide
    >
      <StudentCard
        title={`Level ${rewards.level}`}
        description="Earn XP from lessons, assessments and games. Perfect scores add stars, and learning daily builds your streak."
        icon={Coins}
        tone="violet"
        action={<ShareButton title="My MAKENNA LAB rewards" text={`Level ${rewards.level} · ${rewards.xpTotal} XP · ${rewards.stars} stars`} />}
      >
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 p-2.5 sm:p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-violet-500/80">
              <Coins className="size-3" aria-hidden /> XP
            </span>
            <p className="mt-0.5 text-lg font-bold text-foreground sm:text-xl">{rewards.xpTotal}</p>
          </div>
          <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-2.5 sm:p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-600/80">
              <Star className="size-3" aria-hidden /> Stars
            </span>
            <p className="mt-0.5 text-lg font-bold text-amber-600 sm:text-xl">{rewards.stars}</p>
          </div>
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-2.5 sm:p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-600/80">
              <Flame className="size-3" aria-hidden /> Streak
            </span>
            <p className="mt-0.5 text-lg font-bold text-emerald-600 sm:text-xl">{rewards.currentStreak}d</p>
            <p className="text-[10px] text-foreground/45">Best {rewards.longestStreak}d</p>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/10 sm:h-2">
          <div className="h-full rounded-full bg-linear-to-r from-emerald-500 to-cyan-300" style={{ width: `${progressPercent}%` }} />
        </div>
        <p className="mt-2 text-xs text-foreground/50">{rewards.xpToNext} XP until your next level</p>
      </StudentCard>

      <WeeklyChallengeCard data={challenge} />

      <StudentCard
        title="Daily challenges"
        description="Small goals that refresh every day."
        icon={CheckCircle2}
        tone="sky"
        action={<Link href="/student/dashboard" className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10">Go to dashboard</Link>}
      >
        {dashboard.dailyChallenges.length === 0 ? (
          <EmptyState icon={CheckCircle2}>No daily challenges are available for your age group yet.</EmptyState>
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">
            {dashboard.dailyChallenges.map((challenge) => (
              <li key={challenge.id} className={`rounded-2xl border p-3 sm:p-4 ${challenge.completed ? "border-emerald-400/30 bg-emerald-400/10" : "border-foreground/10 bg-surface"}`}>
                <p className="text-sm font-semibold text-foreground sm:text-base">{challenge.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-foreground/50">{challenge.description}</p>
                <p className="mt-2 text-xs text-emerald-600">
                  {challenge.progress}/{challenge.targetValue} · +{challenge.rewardXp} XP · +{challenge.rewardStars} ★
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, (challenge.progress / challenge.targetValue) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </StudentCard>

      <StudentCard
        title={`${unlocked} of ${rewards.badges.length} badges unlocked`}
        description="Badges are checked on the server after every learning activity."
        icon={Award}
        tone="amber"
      >
        {rewards.badges.length === 0 ? (
          <EmptyState icon={Award}>No badges are configured for your age group yet.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {rewards.badges.map((badge) => {
              const earned = badge.unlockedAt !== null;
              return (
                <li key={badge.code} className={`rounded-2xl border p-4 ${earned ? "border-amber-400/30 bg-amber-400/10" : "border-foreground/10 bg-surface opacity-75"}`}>
                  <div className="flex items-start gap-3">
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${earned ? "bg-amber-400/20 text-amber-600" : "bg-foreground/5 text-foreground/35"}`}>
                      {earned ? <Award className="size-5" aria-hidden /> : <LockKeyhole className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground sm:text-base">{badge.title}</h3>
                      <p className="mt-1 text-xs text-foreground/50">{tidyLearnerCopy(badge.description)}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-foreground/45">{criteriaLabel(badge.criteria)}</p>
                  <p className={`mt-2.5 inline-flex items-center gap-1.5 text-xs ${earned ? "text-emerald-600" : "text-foreground/40"}`}>
                    {earned ? <CheckCircle2 className="size-3.5" aria-hidden /> : <LockKeyhole className="size-3.5" aria-hidden />}
                    {earned ? `Unlocked ${formatDate(badge.unlockedAt)}` : `+${badge.rewardXp} XP · +${badge.rewardStars} ★`}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </StudentCard>

      <StudentCard
        title="XP history"
        description="A permanent, tamper-evident record of every XP change."
        icon={ShieldCheck}
        tone="emerald"
        action={
          <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${rewards.ledger.valid ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-600" : "border-rose-400/25 bg-rose-400/10 text-rose-600"}`}>
            {rewards.ledger.valid ? `Verified · ${rewards.ledger.checked} entries` : "Verification failed"}
          </span>
        }
      >
        {rewards.transactions.length === 0 ? (
          <EmptyState icon={ShieldCheck}>Your XP history will appear after your first activity.</EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-white/8">
              {rewards.transactions.slice(0, 6).map((transaction) => (
                <TransactionRow key={transaction.id} transaction={transaction} />
              ))}
            </ul>
            {rewards.transactions.length > 6 ? (
              <details className="mt-2">
                <summary className="cursor-pointer select-none py-1 text-xs font-semibold text-foreground/60 hover:text-foreground">
                  Show all {rewards.transactions.length} entries
                </summary>
                <ul className="divide-y divide-white/8">
                  {rewards.transactions.slice(6).map((transaction) => (
                    <TransactionRow key={transaction.id} transaction={transaction} />
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        )}
      </StudentCard>
    </StudentShell>
  );
}
