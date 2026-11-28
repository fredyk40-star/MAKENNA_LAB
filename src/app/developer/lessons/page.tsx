import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { LessonManager } from "@/components/developer/LessonManager";

export const metadata: Metadata = { title: "Lessons | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function LessonsPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Lessons"
      description="Draft, submit, approve, publish and archive lessons with a full audit trail."
    >
      <LessonManager />
    </DeveloperPage>
  );
}
