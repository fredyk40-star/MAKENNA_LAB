import type { Metadata } from "next";

import { QuizQuestionEditor } from "@/components/developer/QuizQuestionEditor";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { requireTeacherPageUser } from "@/lib/teacher/context";

export const metadata: Metadata = { title: "Quiz questions | Teacher" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function TeacherQuizQuestionsPage({ params }: Context) {
  const user = await requireTeacherPageUser();
  const { id } = await params;
  return (
    <TeacherShell
      user={user}
      title="Quiz questions"
      description="Edit the prompts, answers, marks and matching pairs on your quiz."
    >
      <QuizQuestionEditor
        quizId={id}
        basePath="/api/teacher/content/quizzes"
        backHref="/teacher/quizzes"
        manageHrefBase="/teacher/quizzes"
      />
    </TeacherShell>
  );
}
