import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { LessonBuilder } from "@/components/developer/LessonBuilder";

export const metadata: Metadata = { title: "Lesson builder | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function LessonBuilderPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Lesson builder"
      description="Create a draft lesson with objectives, curriculum mapping, sections, media, examples and exercises."
    >
      <LessonBuilder />
    </DeveloperPage>
  );
}
