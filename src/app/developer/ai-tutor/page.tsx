import type { Metadata } from "next";

import { AiTutorManager } from "@/components/developer/AiTutorManager";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "AI Tutor | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperAiTutorPage() {
  return (
    <DeveloperPage
      eyebrow="AI tutor"
      title="Tutor oversight"
      description="Inspect tutor conversations and control the prompts, models and jobs behind them."
    >
      <AiTutorManager />
    </DeveloperPage>
  );
}
