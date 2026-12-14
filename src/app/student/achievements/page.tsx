import type { Metadata } from "next";
import { Award, CheckCircle2, LockKeyhole } from "lucide-react";

import { AchievementsCelebration } from "@/components/student/AchievementsCelebration";
import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { formatDate } from "@/lib/parent/format";
import { tidyLearnerCopy } from "@/lib/student/copy";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentAchievements } from "@/services/student";

export const metadata: Metadata = { title: "My achievements" };
export const dynamic = "force-dynamic";

function achievementGoal(criteria: Record<string, unknown> | null): string {
  const type = typeof criteria?.type === "string" ? criteria.type : "";
  const threshold = typeof criteria?.threshold === "number" ? criteria.threshold : 1;
  const subject = typeof criteria?.subjectName === "string" ? `${criteria.subjectName}: ` : "";
  const plural = threshold === 1 ? "" : "s";
  switch (type) {
    case "lesson_count":
      return `${subject}complete ${threshold} lesson${plural}`;
    case "quiz_count":
      return `${subject}finish ${threshold} quiz${plural}`;
    case "perfect_score":
      return `${subject}earn ${threshold} perfect assessment score${plural}`;
    default:
      return "Keep learning to unlock this achievement.";
  }
}

export default async function StudentAchievementsPage() {
  const identity = await requireStudentPageUser();
  const achievements = await getStudentAchievements(identity.id);
  const unlocked = achievements.filter((item) => item.unlockedAt !== null).length;
  const newlyEarned = achievements
    .filter((item) => item.unlockedAt !== null)
    .map((item) => ({ id: item.id, title: item.title, description: item.description ?? "" }));

  return (
    <StudentShell
      identity={identity}
      eyebrow="Milestones"
      title="My achievements"
      description="Achievements are earned from real learning activity and clearly show which subject milestone to reach."
    >
      <AchievementsCelebration earned={newlyEarned} />
      <StudentCard
        title={`${unlocked} of ${achievements.length} achievements unlocked`}
        description="Keep learning to fill your collection."
        icon={Award}
        tone="amber"
      >
        {achievements.length === 0 ? (
          <EmptyState icon={Award}>No badges are available for your age group yet.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {achievements.map((achievement) => {
              const earned = achievement.unlockedAt !== null;
              return (
                <li
                  key={achievement.id}
                  className={`student-card-lift rounded-2xl border p-4 ${earned ? "border-amber-400/30 bg-amber-400/10" : "border-foreground/10 bg-surface opacity-70"}`}
                >
                  <div className="flex items-start gap-3">
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${earned ? "bg-amber-400/20 text-amber-600" : "bg-foreground/5 text-foreground/35"}`}>
                      {earned ? <Award className="size-5" aria-hidden /> : <LockKeyhole className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground sm:text-base">{achievement.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-foreground/50">{tidyLearnerCopy(achievement.description)}</p>
                      <p className="mt-1.5 text-xs text-foreground/60">{achievementGoal(achievement.criteria)}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-amber-600">+{achievement.rewardXp} XP · +{achievement.rewardStars} ★</p>
                  <p className={`mt-2.5 inline-flex items-center gap-1.5 text-xs ${earned ? "text-emerald-600" : "text-foreground/40"}`}>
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
