import type { Metadata } from "next";

import { StudentShell } from "@/components/student/StudentShell";
import { SubjectGrid } from "@/components/student/SubjectGrid";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentSubjects } from "@/services/student";

export const metadata: Metadata = { title: "My subjects" };
export const dynamic = "force-dynamic";

export default async function StudentSubjectsPage() {
  const identity = await requireStudentPageUser();
  const subjects = await getStudentSubjects(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Learning paths"
      title="My subjects"
      description="Choose a subject to see the lessons and quizzes prepared for your age group."
    >
      <SubjectGrid subjects={subjects} ageGroup={identity.ageGroup} />
    </StudentShell>
  );
}
