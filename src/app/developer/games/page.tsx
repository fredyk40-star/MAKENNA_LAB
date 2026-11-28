import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Games | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function GamesPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Games"
      description="Configure learning games, age ranges and XP rewards."
    >
      <ResourceManager config={resourceConfigs.games} />
    </DeveloperPage>
  );
}
