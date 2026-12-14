import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen, Target } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { StudentSubjectLessonsList } from "@/components/student/StudentSubjectLessonsList";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentSubject } from "@/services/student";

export const metadata: Metadata = { title: "Subject" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function StudentSubjectPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { id } = await params;
  const data = await getStudentSubject(identity.id, id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Subject"
      title={data.subject.name}
      description={data.subject.description ?? "Explore the activities prepared for you."}
    >
      <div className="flex flex-wrap gap-2 sm:gap-3">
        <Link
          href="/student/subjects"
          className="inline-flex items-center gap-2 rounded-full border border-card-border px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-surface sm:px-4 sm:py-2 sm:text-sm"
        >
          <ArrowLeft className="size-4" aria-hidden /> All subjects
        </Link>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 sm:px-4 sm:py-2 sm:text-sm">
          {data.subject.completedLessons}/{data.subject.lessonCount} lessons complete
        </span>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <StudentCard title="Lessons" description="Learn one step at a time." icon={BookOpen} tone="sky">
          <StudentSubjectLessonsList
            lessons={data.lessons}
            subjectName={data.subject.name}
            lessonsEnabled={identity.permissions.lessonsEnabled}
          />
        </StudentCard>

        <StudentCard title="Quizzes" description="Check what you have learned." icon={Target} tone="violet">
          {data.quizzes.length === 0 ? (
            <EmptyState icon={Target}>
              {identity.permissions.quizzesEnabled
                ? "No quizzes are published for this subject and age group yet."
                : "Quizzes are currently paused by your parent."}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {data.quizzes.map((quiz) => (
                <li key={quiz.id}>
                  <Link
                    href={`/student/quizzes/${quiz.id}`}
                    className="flex items-center gap-3 rounded-xl border border-card-border bg-card p-3 transition hover:bg-surface"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-600">
                      <Target className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{quiz.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {quiz.questionCount} questions · pass at {quiz.passingScore}%
                      </p>
                    </div>
                    <span className="text-xs font-bold text-emerald-600">
                      {quiz.isNew ? "New" : quiz.bestScore === null ? "Start" : `${quiz.bestScore}%`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </StudentCard>
      </div>
    </StudentShell>
  );
}
