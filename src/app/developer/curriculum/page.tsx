import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Curriculum | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function CurriculumPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Curriculum"
      description="Create and publish the curricula that organise subjects, lessons and quizzes."
    >
      <ResourceManager config={resourceConfigs.curriculum} />
    </DeveloperPage>
  );
}
