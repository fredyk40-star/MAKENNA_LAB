import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { ParentShell } from "@/components/parent/ParentShell";
import { PrintButton } from "@/components/parent/PrintButton";
import { ReportFilters } from "@/components/parent/ReportFilters";
import { requireParentPageUser } from "@/lib/parent/page";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { parseReportPeriod, periodLabel, periodStart, singleParam } from "@/lib/parent/report-filters";
import { getProgressData, listChildren } from "@/services/parent";

export const metadata: Metadata = {
  title: "Learning progress",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ childId?: string | string[]; period?: string | string[] }>;
};

export default async function ProgressPage({ searchParams }: Props) {
  const user = await requireParentPageUser();
  const query = await searchParams;
  const period = parseReportPeriod(query.period);
  const childId = singleParam(query.childId) ?? "";
  const [children, rows] = await Promise.all([
    listChildren(user.id),
    getProgressData(user.id, { childId: childId || null, since: periodStart(period) }),
  ]);
  const selectedChild = children.find((child) => child.id === childId) ?? null;
  const scopeLabel = selectedChild ? selectedChild.firstName : childId ? "Selected child" : "All children";
  const completed = rows.filter((row) => row.status === "completed").length;

  return (
    <ParentShell
      user={user}
      eyebrow="Learning insights"
      title="Progress overview"
      description="Follow each child's lesson journey and see where they are making the most progress."
      wide
    >
      <div className="no-print space-y-3">
        <ReportFilters action="/parent/progress" childOptions={children} childId={childId} period={period} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-foreground/50">
            Showing {scopeLabel.toLowerCase()} · {periodLabel(period)} · {rows.length}{" "}
            {rows.length === 1 ? "lesson" : "lessons"}, {completed} completed
          </p>
          <PrintButton label="Download PDF" />
        </div>
      </div>

      <div className="print-sheet space-y-6">
        <div className="hidden print:block">
          <p className="text-lg font-bold">MAKENNA LAB · Learning progress</p>
          <p className="text-xs">
            {scopeLabel} · {periodLabel(period)} · Generated {formatDate(new Date().toISOString())}
          </p>
        </div>

        <ParentCard
          title="Lesson progress"
          description="Most recently updated lessons in the selected period."
          icon={BarChart3}
          tone="emerald"
        >
          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center">
              <p className="font-semibold text-foreground">No lesson activity in this period</p>
              <p className="mt-1 text-sm text-foreground/55">
                Try a longer period, or pick a different child.
              </p>
              <Link href="/parent/children" className="mt-4 inline-block text-sm font-semibold text-emerald-600 hover:underline">
                Review child profiles
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {rows.map((row) => {
                const look = avatarLook(row.avatarId);
                return (
                  <li key={`${row.childId}-${row.lessonTitle}-${row.updatedAt ?? ""}`} className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`flex size-10 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-lg`}>{look.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">{row.lessonTitle}</p>
                        <p className="text-xs text-foreground/50">{row.childName} · Updated {formatDate(row.updatedAt)}</p>
                      </div>
                      <span className="rounded-full border border-foreground/15 px-3 py-1 text-xs capitalize text-foreground/60">{row.status.replace(/-/g, " ")}</span>
                      <span className="text-sm font-bold text-emerald-600">{row.progressPercent}%</span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10">
                      <div className="print-fill h-full rounded-full bg-linear-to-r from-emerald-500 to-cyan-300" style={{ width: `${Math.min(100, Math.max(0, row.progressPercent))}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </ParentCard>
      </div>
    </ParentShell>
  );
}
