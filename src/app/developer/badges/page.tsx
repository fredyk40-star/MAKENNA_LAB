import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Badges | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function BadgesPage() {
  return (
    <DeveloperPage
      eyebrow="Engagement"
      title="Badges"
      description="Configure server-evaluated badge criteria and their XP and star rewards."
    >
      <ResourceManager config={resourceConfigs.badges} />
    </DeveloperPage>
  );
}
