import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Achievements | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function AchievementsPage() {
  return (
    <DeveloperPage
      eyebrow="Engagement"
      title="Achievements"
      description="Manage the badges students can unlock through real learning activity."
    >
      <ResourceManager config={resourceConfigs.achievements} />
    </DeveloperPage>
  );
}
