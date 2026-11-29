import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { ParentShell } from "@/components/parent/ParentShell";
import { requireParentPageUser } from "@/lib/parent/page";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { getProgressData } from "@/services/parent";

export const metadata: Metadata = {
  title: "Learning progress",
};

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const user = await requireParentPageUser();
  const rows = await getProgressData(user.id);

  return (
    <ParentShell
      user={user}
      eyebrow="Learning insights"
      title="Progress overview"
      description="Follow each child's lesson journey and see where they are making the most progress."
      wide
    >
      <ParentCard title="Lesson progress" description="Most recently updated lessons across your children." icon={BarChart3} tone="emerald">
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center">
            <p className="font-semibold text-foreground">No lesson activity yet</p>
            <p className="mt-1 text-sm text-foreground/55">Progress will appear here once a child starts a lesson.</p>
            <Link href="/parent/children" className="mt-4 inline-block text-sm font-semibold text-emerald-300 hover:underline">
              Review child profiles
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => {
              const look = avatarLook(row.avatarId);
              return (
                <li key={`${row.childId}-${row.lessonTitle}-${row.updatedAt ?? ""}`} className="rounded-xl border border-foreground/10 bg-black/20 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`flex size-10 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-lg`}>{look.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">{row.lessonTitle}</p>
                      <p className="text-xs text-foreground/50">{row.childName} · Updated {formatDate(row.updatedAt)}</p>
                    </div>
                    <span className="rounded-full border border-foreground/15 px-3 py-1 text-xs capitalize text-foreground/60">{row.status.replace(/-/g, " ")}</span>
                    <span className="text-sm font-bold text-emerald-300">{row.progressPercent}%</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-linear-to-r from-emerald-500 to-cyan-300" style={{ width: `${Math.min(100, Math.max(0, row.progressPercent))}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </ParentCard>
    </ParentShell>
  );
}
