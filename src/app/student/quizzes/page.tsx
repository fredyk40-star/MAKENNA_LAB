import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentQuizzes } from "@/services/student";

export const metadata: Metadata = { title: "Quizzes" };
export const dynamic = "force-dynamic";

export default async function StudentQuizzesPage() {
  const identity = await requireStudentPageUser();
  const quizzes = await getStudentQuizzes(identity.id);
  const pending = quizzes.filter((q) => q.attempts === 0);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Practice & test"
      title="Quizzes"
      description="Take quizzes to test what you know. New quizzes are marked for you."
      wide
    >
      <StudentCard
        title="Your quizzes"
        description="Choose a quiz to start or try again to improve your score."
        icon={ClipboardCheck}
        tone="violet"
        action={pending.length > 0 ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-600">
            <span className="size-2 rounded-full bg-rose-400 animate-pulse" aria-hidden />
            {pending.length} new
          </span>
        ) : undefined}
      >
        {quizzes.length === 0 ? (
          <EmptyState icon={ClipboardCheck}>No quizzes available for you yet. Check back soon.</EmptyState>
        ) : (
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {quizzes.map((quiz) => {
              const isNew = quiz.isNew || quiz.attempts === 0;
              return (
                <li key={quiz.id} className="min-w-0">
                  <Link
                    href={`/student/quizzes/${quiz.id}`}
                    className={`block rounded-xl border p-3 transition hover:bg-foreground/10 sm:p-4 ${isNew ? "border-rose-400/35 bg-rose-500/10" : "border-foreground/10 bg-foreground/5"}`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="min-w-0 break-words text-sm font-semibold text-foreground">{quiz.title}</p>
                          {isNew && <span className="shrink-0 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600 ring-1 ring-rose-400/30">New</span>}
                        </div>
                        <p className="mt-1 break-words text-xs text-foreground/50">{quiz.subjectName} · {quiz.questionCount} question{quiz.questionCount === 1 ? "" : "s"}</p>
                      </div>
                      <span className={`self-start shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${quiz.bestScore !== null ? "bg-emerald-500/15 text-emerald-600" : "bg-foreground/10 text-foreground/55"}`}>
                        {quiz.bestScore !== null ? `${quiz.bestScore}% best` : "Not tried"}
                      </span>
                    </div>
                    {quiz.description && <p className="mt-1.5 line-clamp-2 break-words text-xs text-foreground/55">{quiz.description}</p>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
