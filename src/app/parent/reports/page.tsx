import type { Metadata } from "next";
import Link from "next/link";
import { Award, FileBarChart, Flame, Target } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { ParentShell } from "@/components/parent/ParentShell";
import { requirePortalUser } from "@/lib/parent/page";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { getReportsData } from "@/services/parent";

export const metadata: Metadata = {
  title: "Learning reports",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await requirePortalUser();
  const rows = await getReportsData(user.id);

  const completed = rows.filter((row) => row.status === "completed");
  const average = completed.length
    ? Math.round((completed.reduce((sum, row) => sum + row.score, 0) / completed.length) * 10) / 10
    : null;

  return (
    <ParentShell
      user={user}
      eyebrow="Parent reports"
      title="Learning reports"
      description="Review quiz scores, achievements and XP earned by each child."
      wide
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <Target className="size-5 text-violet-300" aria-hidden />
          <p className="mt-4 text-2xl font-bold text-white">{average === null ? "—" : `${average}%`}</p>
          <p className="mt-1 text-xs text-white/55">Average quiz score</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <Award className="size-5 text-amber-300" aria-hidden />
          <p className="mt-4 text-2xl font-bold text-white">{rows.reduce((sum, row) => Math.max(sum, row.achievements), 0)}</p>
          <p className="mt-1 text-xs text-white/55">Most badges by one child</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <Flame className="size-5 text-emerald-300" aria-hidden />
          <p className="mt-4 text-2xl font-bold text-white">{rows.reduce((sum, row) => Math.max(sum, row.xpTotal), 0)}</p>
          <p className="mt-1 text-xs text-white/55">Highest XP total</p>
        </div>
      </div>

      <ParentCard title="Assessment history" description="The latest quiz attempts from your children." icon={FileBarChart} tone="violet">
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 p-8 text-center">
            <p className="font-semibold text-white">No reports available yet</p>
            <p className="mt-1 text-sm text-white/55">Reports appear after children complete quizzes.</p>
            <Link href="/parent/progress" className="mt-4 inline-block text-sm font-semibold text-emerald-300 hover:underline">
              View progress instead
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-white/40">
                <tr>
                  <th className="pb-3">Child</th>
                  <th className="pb-3">Quiz</th>
                  <th className="pb-3">Score</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {rows.map((row) => {
                  const look = avatarLook(row.avatarId);
                  return (
                    <tr key={`${row.childId}-${row.quizTitle}-${row.completedAt ?? ""}`}>
                      <td className="py-3">
                        <span className="inline-flex items-center gap-2">
                          <span className={`flex size-8 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-sm`}>{look.emoji}</span>
                          <span className="text-white/80">{row.childName}</span>
                        </span>
                      </td>
                      <td className="py-3 text-white/70">{row.quizTitle}</td>
                      <td className="py-3 font-semibold text-white">{row.score}%</td>
                      <td className="py-3">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${row.status === "completed" ? "bg-emerald-400/15 text-emerald-200" : "bg-amber-400/15 text-amber-200"}`}>
                          {row.status.replace(/-/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 text-white/45">{formatDate(row.completedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ParentCard>
    </ParentShell>
  );
}
