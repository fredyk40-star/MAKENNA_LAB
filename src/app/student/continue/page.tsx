import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Clock3 } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentDashboard } from "@/services/student";

export const metadata: Metadata = { title: "Continue learning" };
export const dynamic = "force-dynamic";

export default async function StudentContinuePage() {
  const identity = await requireStudentPageUser();
  const data = await getStudentDashboard(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Pick up where you left off"
      title="Continue learning"
      description="Jump back into your latest lessons."
    >
      <StudentCard title="Your lessons in progress" description="Keep going — you're doing great." icon={Clock3} tone="sky">
        {data.continueLearning.length === 0 ? (
          <EmptyState icon={BookOpen}>
            {identity.permissions.lessonsEnabled
              ? "No lessons started yet. Choose a subject to begin."
              : "Lessons are currently paused by your parent."}
          </EmptyState>
        ) : (
          <ul className="space-y-2.5">
            {data.continueLearning.map((lesson) => (
              <li key={lesson.id}>
                <Link href={`/student/lessons/${lesson.id}`} className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3 transition hover:bg-foreground/10 sm:p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600"><BookOpen className="size-4" aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{lesson.title}</p>
                    <p className="text-xs text-foreground/45">{lesson.subjectName} · {lesson.xpReward} XP</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-emerald-600">{lesson.progressPercent}%</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
