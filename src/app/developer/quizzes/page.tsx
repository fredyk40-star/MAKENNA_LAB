import type { Metadata } from "next";
import Link from "next/link";

import { DeveloperPage } from "@/components/developer/DeveloperPage";
import { QuizAttemptResetPanel } from "@/components/developer/QuizAttemptResetPanel";
import { QuizClassTargetPanel } from "@/components/developer/QuizClassTargetPanel";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { resourceConfigs } from "@/lib/developer/ui-config";

export const metadata: Metadata = { title: "Quizzes | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default function QuizzesPage() {
  return (
    <DeveloperPage
      eyebrow="Assessment"
      title="Quizzes"
      description="Manage quiz metadata, publishing state and scoring rules."
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Link
            href="/developer/quizzes/builder"
            className="rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground"
          >
            Create quiz with curriculum topic
          </Link>
        </div>
        <QuizClassTargetPanel />
        <QuizAttemptResetPanel />
        <ResourceManager config={resourceConfigs.quizzes} />
      </div>
    </DeveloperPage>
  );
}
