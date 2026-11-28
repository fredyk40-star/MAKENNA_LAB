import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { QuizBuilder } from "@/components/developer/QuizBuilder";

export const metadata: Metadata = { title: "Quiz builder | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function QuizBuilderPage() {
  return (
    <DeveloperPage
      eyebrow="Assessment"
      title="Quiz builder"
      description="Author a timed quiz, practice test or topic assessment with validated question formats."
    >
      <QuizBuilder />
    </DeveloperPage>
  );
}
