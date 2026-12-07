import type { Metadata } from "next";

import { LessonManager } from "@/components/developer/LessonManager";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { requireTeacherPageUser } from "@/lib/teacher/context";

export const metadata: Metadata = { title: "Lessons | Teacher" };
export const dynamic = "force-dynamic";

export default async function TeacherLessonsPage() {
  const user = await requireTeacherPageUser();
  return (
    <TeacherShell
      user={user}
      title="Lessons"
      description="Create lessons, add sections, review readiness, and publish for your students."
    >
      <LessonManager
        basePath="/api/teacher/content/lessons"
        resourceApi="/api/teacher/content/lessons"
        subjectOptionsEndpoint="/api/teacher/content/options/subjects"
      />
    </TeacherShell>
  );
}
