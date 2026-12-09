import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { QuizClient } from "@/components/student/QuizClient";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getChildLanguage } from "@/services/localization";
import { getStudentQuiz } from "@/services/student";

export const metadata: Metadata = { title: "Quiz" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function StudentQuizPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { id } = await params;
  const [quiz, language] = await Promise.all([
    getStudentQuiz(identity.id, id),
    getChildLanguage(identity.id),
  ]);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Quiz"
      title={quiz.title}
      description={`${quiz.subjectName} · Answer each question and see how you did.`}
    >
      <Link
        href={`/student/subjects/${quiz.subjectId}`}
        className="inline-flex w-fit items-center gap-2 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to subject
      </Link>
      <QuizClient quiz={quiz} ageGroup={identity.ageGroup} language={language} />
    </StudentShell>
  );
}
