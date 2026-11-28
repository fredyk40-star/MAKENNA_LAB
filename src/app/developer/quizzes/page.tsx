import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Quizzes | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function QuizzesPage() {
  return (
    <DeveloperPage
      eyebrow="Assessment"
      title="Quizzes"
      description="Manage quiz metadata, publishing state and scoring rules."
    >
      <ResourceManager config={resourceConfigs.quizzes} />
    </DeveloperPage>
  );
}
