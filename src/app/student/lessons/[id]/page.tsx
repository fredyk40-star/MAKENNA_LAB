import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { LessonClient } from "@/components/student/LessonClient";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getChildLanguage, localizeLessonForChild } from "@/services/localization";
import { getStudentLesson } from "@/services/student";

export const metadata: Metadata = { title: "Lesson" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function StudentLessonPage({ params }: Context) {
  const identity = await requireStudentPageUser();
  const { id } = await params;
  const [lesson, language] = await Promise.all([
    getStudentLesson(identity.id, id).then((loaded) => localizeLessonForChild(identity.id, loaded)),
    getChildLanguage(identity.id),
  ]);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Lesson"
      title={lesson.title}
      description={`${lesson.subjectName} · ${lesson.description ?? "Learn something new today."}`}
    >
      <Link
        href={`/student/subjects/${lesson.subjectId}`}
        className="inline-flex w-fit items-center gap-2 rounded-full border border-card-border px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-surface sm:px-4 sm:py-2 sm:text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to subject
      </Link>
      <LessonClient lesson={lesson} ageGroup={identity.ageGroup} language={language} />
    </StudentShell>
  );
}
