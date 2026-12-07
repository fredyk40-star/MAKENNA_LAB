import type { Metadata } from "next";

import { ResourceManager } from "@/components/developer/ResourceManager";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { requireTeacherPageUser } from "@/lib/teacher/context";

export const metadata: Metadata = { title: "Quizzes | Teacher" };
export const dynamic = "force-dynamic";

export default async function TeacherQuizzesPage() {
  const user = await requireTeacherPageUser();
  const base = resourceConfigs.quizzes;
  const config = {
    ...base,
    api: "/api/teacher/content/quizzes",
    allowCreate: true,
    rowLink: { label: "Edit questions", hrefTemplate: "/teacher/quizzes/{id}/questions" },
    additionalRowLink: undefined,
    fields: base.fields.map((f) =>
      f.name === "curriculumSubjectId"
        ? { ...f, optionsEndpoint: "/api/teacher/content/options/curriculum-subject-options" }
        : f,
    ),
  };
  return (
    <TeacherShell
      user={user}
      title="Quizzes"
      description="Create quizzes, then open each quiz to edit its questions and answers."
    >
      <ResourceManager config={config} />
    </TeacherShell>
  );
}
