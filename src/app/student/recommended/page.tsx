import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Gamepad2, Sparkles, Target } from "lucide-react";

import { EmptyState, StudentCard } from "@/components/student/StudentCard";
import { StudentShell } from "@/components/student/StudentShell";
import { requireStudentPageUser } from "@/lib/student/page";
import { getStudentDashboard } from "@/services/student";

export const metadata: Metadata = { title: "Recommended for you" };
export const dynamic = "force-dynamic";

export default async function StudentRecommendedPage() {
  const identity = await requireStudentPageUser();
  const data = await getStudentDashboard(identity.id);

  return (
    <StudentShell
      identity={identity}
      eyebrow="Chosen for you"
      title="Recommended for you"
      description={`Activities picked for ${identity.ageGroup.name}.`}
    >
      <StudentCard title="Try these next" description="A good next step based on your learning." icon={Sparkles} tone="amber">
        {data.recommendations.length === 0 ? (
          <EmptyState>More recommendations will appear as you learn.</EmptyState>
        ) : (
          <ul className="space-y-2.5">
            {data.recommendations.map((item) => {
              const href = item.type === "lesson"
                ? `/student/lessons/${item.id}`
                : item.type === "quiz"
                  ? `/student/quizzes/${item.id}`
                  : `/student/games?game=${encodeURIComponent(item.id)}`;
              const Icon = item.type === "quiz" ? Target : item.type === "game" ? Gamepad2 : BookOpen;
              return (
                <li key={`${item.type}-${item.id}`}>
                  <Link href={href} className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3 transition hover:bg-foreground/10 sm:p-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-600"><Icon className="size-4" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-foreground/45">{item.reason}</p>
                    </div>
                    <span className="shrink-0 text-[10px] uppercase tracking-wider text-foreground/35">{item.type}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </StudentCard>
    </StudentShell>
  );
}
