import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { QuizQuestionEditor } from "@/components/developer/QuizQuestionEditor";

export const metadata: Metadata = { title: "Quiz questions | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export default async function QuizQuestionsPage({ params }: Context) {
  const { id } = await params;
  return (
    <DeveloperPage
      eyebrow="Assessment"
      title="Quiz questions"
      description="Edit the prompts, answers, marks and matching pairs on an existing quiz."
      permission="developer.content.read"
    >
      <QuizQuestionEditor quizId={id} />
    </DeveloperPage>
  );
}
