import type { Metadata } from "next";

import { AiStudioManager } from "@/components/developer/AiStudioManager";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "AI Studio | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperAiStudioPage() {
  return (
    <DeveloperPage
      eyebrow="AI configuration"
      title="AI Studio"
      description="Manage prompts, models, generation history and safety controls for the learning platform."
    >
      <AiStudioManager />
    </DeveloperPage>
  );
}
