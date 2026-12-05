import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen, Target } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { OfflinePackButton } from "@/components/student/OfflinePackButton";
import { StudentShell } from "@/components/student/StudentShell";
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
      <div className="flex flex-wrap gap-3">
        <Link
          href="/student/subjects"
          className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/75 transition hover:bg-white/10"
        >
          <ArrowLeft className="size-4" aria-hidden /> All subjects
        </Link>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-100">
          {data.subject.completedLessons}/{data.subject.lessonCount} lessons complete
        </span>
        <OfflinePackButton
          subjectName={data.subject.name}
          lessons={data.lessons.map((lesson) => ({ id: lesson.id, title: lesson.title }))}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <StudentCard title="Lessons" description="Learn one step at a time." icon={BookOpen} tone="sky">
          {data.lessons.length === 0 ? (
            <EmptyState icon={BookOpen}>
              {identity.permissions.lessonsEnabled
                ? "No lessons are published for this subject and age group yet."
                : "Lessons are currently paused by your parent."}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {data.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={`/student/lessons/${lesson.id}`}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3 transition hover:bg-white/10"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                      <BookOpen className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{lesson.title}</p>
                      <p className="text-xs text-white/45">{lesson.estimatedMinutes} min · {lesson.xpReward} XP · {lesson.status.replace("_", " ")}</p>
                    </div>
                    {lesson.isNew && (
                      <span className="rounded-full bg-amber-400/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-200">
                        New
                      </span>
                    )}
                    <span className="text-xs font-bold text-emerald-300">{lesson.progressPercent}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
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
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3 transition hover:bg-white/10"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
                      <Target className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{quiz.title}</p>
                      <p className="text-xs text-white/45">{quiz.questionCount} questions · pass at {quiz.passingScore}%</p>
                    </div>
                    <span className="text-xs font-bold text-emerald-300">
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
