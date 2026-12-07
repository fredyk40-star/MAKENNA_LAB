import Link from "next/link";
import type { Metadata } from "next";

import { ChildCustomization } from "@/components/child/ChildCustomization";
import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import { getChildCustomization } from "@/services/child-customization";
import { getChildDailyLearningSummary } from "@/services/child-daily-learning";

export const metadata: Metadata = {
  title: "Make It Yours",
  description: "Choose a child-safe avatar and colour theme for your learning space.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CustomizeChildPortalPage() {
  const childId = await requireChildPageUser();
  const [customization, dailyLearning] = await Promise.all([
    getChildCustomization(childId),
    getChildDailyLearningSummary(childId).catch(() => null),
  ]);

  if (!customization) {
    return (
      <main className="mx-auto max-w-xl rounded-2xl border border-card-border bg-card p-6 text-center">
        <h1 className="text-2xl font-bold text-foreground">Profile unavailable</h1>
        <p className="mt-2 text-foreground/70">We could not load your learning profile. Please try again later.</p>
        <Link href="/child/123-numbers" className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">
          Back to learning
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl py-4">
      <ChildCustomization
        avatarId={customization.avatarId}
        firstName={customization.firstName}
        theme={customization.theme}
        completedMissions={dailyLearning?.completedCount ?? 0}
        currentStreak={dailyLearning?.currentStreak ?? 0}
      />
    </main>
  );
}
