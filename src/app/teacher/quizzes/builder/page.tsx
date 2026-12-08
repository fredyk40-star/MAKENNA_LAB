import type { Metadata } from "next";

import { QuizBuilder } from "@/components/developer/QuizBuilder";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { requireTeacherPageUser } from "@/lib/teacher/context";

export const metadata: Metadata = { title: "Quiz Builder | Teacher" };
export const dynamic = "force-dynamic";

export default async function TeacherQuizBuilderPage() {
  const user = await requireTeacherPageUser();
  return (
    <TeacherShell
      user={user}
      title="Quiz builder"
      description="Build a quiz fast with structured questions, then assign it to your class."
    >
      <QuizBuilder
        builderApi="/api/teacher/content/quizzes/builder"
        suggestCodeApi="/api/teacher/content/quizzes/suggest-code"
        questionsHrefBase="/teacher/quizzes"
        listHref="/teacher/quizzes"
      />
    </TeacherShell>
  );
}
