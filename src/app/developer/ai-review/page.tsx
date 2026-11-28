import type { Metadata } from "next";

import { AiReviewManager } from "@/components/developer/AiReviewManager";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "AI Review | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperAiReviewPage() {
  return (
    <DeveloperPage
      eyebrow="AI governance"
      title="AI review"
      description="Review generated learning content and resolve AI safety events with audited decisions."
    >
      <AiReviewManager />
    </DeveloperPage>
  );
}
