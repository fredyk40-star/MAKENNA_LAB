import type { Metadata } from "next";
import Link from "next/link";
import { PlayCircle } from "lucide-react";

import { ChildWelcomeVoice } from "@/components/student/ChildWelcomeVoice";
import { StudentDashboardOverview } from "@/components/student/StudentDashboardOverview";
import { TeacherAssignmentsCard } from "@/components/student/TeacherAssignmentsCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentDashboard } from "@/services/student";
import { listStudentClassAssignments, listStudentQuizAssignments } from "@/services/teacher";
import { ensureDailyWordNotification } from "@/services/vocabulary";

export const metadata: Metadata = { title: "Student dashboard" };
export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const identity = await requireStudentPageUser();
  const [data, assignments, quizAssignments] = await Promise.all([
    getStudentDashboard(identity.id),
    identity.permissions.lessonsEnabled
      ? listStudentClassAssignments(identity.id)
      : Promise.resolve([]),
    identity.permissions.quizzesEnabled
      ? listStudentQuizAssignments(identity.id)
      : Promise.resolve([]),
  ]);
  void ensureDailyWordNotification(identity.id).catch(() => undefined);

  return (
    <StudentShell
      identity={identity}
      eyebrow="My learning dashboard"
      title={`Hello, ${identity.firstName}!`}
      description="Here is everything you have been working on. Pick up where you left off or try something new."
      stats={{
        level: data.stats.level,
        xpTotal: data.stats.xpTotal,
        stars: data.stats.stars,
        xpToNext: data.stats.xpToNext,
      }}
      heroAction={
        data.continueLearning[0] ? (
          <Link
            href="/student/continue"
            data-student-sound="tap"
            className="inline-flex items-center gap-1.5 rounded-full bg-linear-to-r from-emerald-500 to-cyan-500 px-4 py-1.5 text-xs font-semibold text-foreground transition hover:-translate-y-0.5 active:scale-95"
          >
            <PlayCircle className="size-3.5" aria-hidden /> Continue learning
          </Link>
        ) : undefined
      }
      wide
    >
      <ChildWelcomeVoice childId={identity.id} firstName={identity.firstName} />
      <StudentDashboardOverview
        data={data}
        quizSummary={{
          total: quizAssignments.length,
          pending: quizAssignments.filter((q) => q.status !== "completed").length,
          completed: quizAssignments.filter((q) => q.status === "completed").length,
        }}
      />
      <TeacherAssignmentsCard assignments={assignments} quizAssignments={quizAssignments} />
    </StudentShell>
  );
}
