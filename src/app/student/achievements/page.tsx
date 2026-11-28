import type { Metadata } from "next";
import { Award, CheckCircle2, LockKeyhole } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { formatDate } from "@/lib/parent/format";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentAchievements } from "@/services/student";

export const metadata: Metadata = { title: "My achievements" };
export const dynamic = "force-dynamic";

export default async function StudentAchievementsPage() {
  const identity = await requireStudentPageUser();
  const achievements = await getStudentAchievements(identity.id);
  const unlocked = achievements.filter((item) => item.unlockedAt !== null).length;

  return (
    <StudentShell
      identity={identity}
      eyebrow="Milestones"
      title="My achievements"
      description="Badges are earned by real learning activity — lessons, quizzes, games and stars."
    >
      <StudentCard
        title={`${unlocked} of ${achievements.length} badges unlocked`}
        description="Keep learning to fill your collection."
        icon={Award}
        tone="amber"
      >
        {achievements.length === 0 ? (
          <EmptyState icon={Award}>No badges are available for your age group yet.</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {achievements.map((achievement) => {
              const earned = achievement.unlockedAt !== null;
              return (
                <li
                  key={achievement.id}
                  className={`rounded-2xl border p-5 ${earned ? "border-amber-400/30 bg-amber-400/10" : "border-foreground/10 bg-black/20 opacity-70"}`}
                >
                  <div className="flex items-start gap-3">
                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${earned ? "bg-amber-400/20 text-amber-200" : "bg-foreground/5 text-foreground/35"}`}>
                      {earned ? <Award className="size-5" aria-hidden /> : <LockKeyhole className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-foreground">{achievement.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-foreground/50">{achievement.description}</p>
                    </div>
                  </div>
                  <p className={`mt-4 inline-flex items-center gap-1.5 text-xs ${earned ? "text-emerald-200" : "text-foreground/40"}`}>
                    {earned ? <CheckCircle2 className="size-3.5" aria-hidden /> : <LockKeyhole className="size-3.5" aria-hidden />}
                    {earned ? `Unlocked ${formatDate(achievement.unlockedAt)}` : "Not earned yet"}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
