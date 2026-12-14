import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Target } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentDashboard } from "@/services/student";

export const metadata: Metadata = { title: "Daily challenges" };
export const dynamic = "force-dynamic";

export default async function StudentChallengesPage() {
  const identity = await requireStudentPageUser();
  const data = await getStudentDashboard(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Small missions"
      title="Daily challenges"
      description="Complete small missions to earn XP and stars."
    >
      <StudentCard title="Today's challenges" description="Do one at a time. Every bit counts." icon={Target} tone="violet">
        {data.dailyChallenges.length === 0 ? (
          <EmptyState>No challenges are set for your age group yet.</EmptyState>
        ) : (
          <ul className="space-y-2.5">
            {data.dailyChallenges.map((challenge) => (
              <li key={challenge.id} className="rounded-xl border border-foreground/10 bg-surface p-3 sm:p-4">
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${challenge.completed ? "bg-emerald-400/20 text-emerald-600" : "bg-foreground/10 text-foreground/50"}`}>
                    {challenge.completed ? <CheckCircle2 className="size-4" aria-hidden /> : <Target className="size-3.5" aria-hidden />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{challenge.title}</p>
                    <p className="mt-1 text-xs text-foreground/45">{challenge.progress}/{challenge.targetValue} · +{challenge.rewardXp} XP · +{challenge.rewardStars} ★</p>
                    {!challenge.completed && (
                      <Link
                        href={challenge.type === "game" ? "/student/games" : "/student/subjects"}
                        className="mt-3 inline-flex rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 hover:bg-emerald-400/15"
                      >
                        Find an activity
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
