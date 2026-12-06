import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { SubjectStatusPanel } from "@/components/developer/SubjectStatusPanel";
import { SubjectEducationLevelPanel } from "@/components/developer/SubjectEducationLevelPanel";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Subjects | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function SubjectsPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Subjects"
      description="Configure the subject catalogue shown to parents and students."
    >
      <div className="space-y-5">
        <SubjectStatusPanel />
        <SubjectEducationLevelPanel />
        <ResourceManager config={resourceConfigs.subjects} />
      </div>
    </DeveloperPage>
  );
}
