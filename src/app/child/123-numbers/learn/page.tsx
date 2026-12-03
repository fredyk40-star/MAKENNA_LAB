import type { Metadata } from "next";

import { GuidedNumberLearning } from "@/components/child/GuidedNumberLearning";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { listChildNumberProgress } from "@/services/numbers";

export const metadata: Metadata = {
  title: "Number Mastery Path – 123 Numbers World",
  description: "Learn, trace, write, say and practise numbers 0 to 20 one step at a time.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LearnNumbersPage() {
  const childId = await requireChildPageUser();
  const progress = await listChildNumberProgress(childId);
  return (
    <GuidedNumberLearning
      initialProgress={progress.map(({ activityKey, completionCount }) => ({ activityKey, completionCount }))}
    />
  );
}
