import type { Metadata } from "next";
import Link from "next/link";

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
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/teacher/quizzes/builder" className="inline-flex items-center rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-emerald-400">
          Open Quiz Builder
        </Link>
        <p className="text-sm text-foreground/55">Use the builder for a faster setup, or create/edit manually below.</p>
      </div>
      <ResourceManager config={config} />
    </TeacherShell>
  );
}
