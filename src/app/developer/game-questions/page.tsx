import type { Metadata } from "next";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Game questions | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function GameQuestionsPage() {
  return (
    <DeveloperPage
      eyebrow="Learning content"
      title="Game questions"
      description="Author custom question banks for learning games. Active questions replace a game's generated round."
    >
      <ResourceManager config={resourceConfigs.gameQuestions} />
    </DeveloperPage>
  );
}
