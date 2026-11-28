import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Reward rules | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function RewardRulesPage() {
  return (
    <DeveloperPage
      eyebrow="Engagement"
      title="Reward rules"
      description="Set the backend XP and star amounts issued for each learning action."
    >
      <ResourceManager config={resourceConfigs.rewardRules} />
    </DeveloperPage>
  );
}
