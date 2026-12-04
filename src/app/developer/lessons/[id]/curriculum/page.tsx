import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { LessonCurriculumEditor } from "@/components/developer/LessonCurriculumEditor";

export const metadata: Metadata = { title: "Lesson curriculum | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function LessonCurriculumPage({ params }: Context) {
  const { id } = await params;
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Lesson curriculum mapping"
      description="Link lesson objectives to the source-backed curriculum taxonomy."
      permission="developer.content.read"
    >
      <LessonCurriculumEditor lessonId={id} />
    </DeveloperPage>
  );
}
