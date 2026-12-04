import type { Metadata } from "next";

import { AiEvaluationView } from "@/components/developer/AiEvaluationView";
import { DeveloperPage } from "@/components/developer/DeveloperPage";

export const metadata: Metadata = { title: "AI Evaluation | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function DeveloperAiEvaluationPage() {
  return (
    <DeveloperPage
      eyebrow="Makenna AI"
      title="Evaluation & visibility"
      description="Quality scores, safety blocks, grounding, age fit and provider usage for every stored tutor reply."
      permission="developer.ai.read"
    >
      <AiEvaluationView />
    </DeveloperPage>
  );
}
