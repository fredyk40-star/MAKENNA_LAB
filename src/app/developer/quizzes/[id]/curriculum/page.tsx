import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { QuizCurriculumEditor } from "@/components/developer/QuizCurriculumEditor";

export const metadata: Metadata = { title: "Quiz curriculum | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function QuizCurriculumPage({ params }: Context) {
  const { id } = await params;
  return (
    <DeveloperPage
      eyebrow="Assessment"
      title="Quiz curriculum topic"
      description="Link this quiz to a topic in the source-backed curriculum taxonomy."
      permission="developer.content.read"
    >
      <QuizCurriculumEditor quizId={id} />
    </DeveloperPage>
  );
}
