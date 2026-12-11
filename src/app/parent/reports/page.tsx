import type { Metadata } from "next";
import Link from "next/link";
import { Award, FileBarChart, Flame, ShieldCheck, Star, Target } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { ParentShell } from "@/components/parent/ParentShell";
import { PrintButton } from "@/components/parent/PrintButton";
import { ReportFilters } from "@/components/parent/ReportFilters";
import { requireParentPageUser } from "@/lib/parent/page";
import { avatarLook, formatDate } from "@/lib/parent/format";
import { parseReportPeriod, periodLabel, periodStart, singleParam } from "@/lib/parent/report-filters";
import { getLearningReportData, getReportsData, listChildren } from "@/services/parent";

export const metadata: Metadata = {
  title: "Learning reports",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ childId?: string | string[]; period?: string | string[] }>;
};

export default async function ReportsPage({ searchParams }: Props) {
  const user = await requireParentPageUser();
  const query = await searchParams;
  const period = parseReportPeriod(query.period);
  const childId = singleParam(query.childId) ?? "";
  const options = { childId: childId || null, since: periodStart(period) };

  const [children, rows, insights] = await Promise.all([
    listChildren(user.id),
    getReportsData(user.id, options),
    getLearningReportData(user.id, options),
  ]);

  const selectedChild = children.find((child) => child.id === childId) ?? null;
  const scopeLabel = selectedChild ? selectedChild.firstName : childId ? "Selected child" : "All children";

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
      <div className="no-print space-y-3">
        <ReportFilters action="/parent/reports" childOptions={children} childId={childId} period={period} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-foreground/50">
            Showing {scopeLabel.toLowerCase()} · {periodLabel(period)} · {rows.length}{" "}
            {rows.length === 1 ? "assessment" : "assessments"}
          </p>
          <PrintButton label="Download PDF" />
        </div>
      </div>

      <div className="print-sheet space-y-6">
        <div className="hidden print:block">
          <p className="text-lg font-bold">MAKENNA LAB · Learning report</p>
          <p className="text-xs">
            {scopeLabel} · {periodLabel(period)} · Generated {formatDate(new Date().toISOString())}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:p-4">
            <Target className="size-4 text-emerald-600 sm:size-5" aria-hidden />
            <p className="mt-2 text-lg font-bold leading-tight text-foreground sm:mt-4 sm:text-2xl">{average === null ? "—" : `${average}%`}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-foreground/55 sm:mt-1 sm:text-xs">Average quiz score</p>
          </div>
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:p-4">
            <Award className="size-4 text-amber-600 sm:size-5" aria-hidden />
            <p className="mt-2 text-lg font-bold leading-tight text-foreground sm:mt-4 sm:text-2xl">{rows.reduce((sum, row) => Math.max(sum, row.achievements), 0)}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-foreground/55 sm:mt-1 sm:text-xs">Most badges by one child</p>
          </div>
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-3 sm:p-4">
            <Flame className="size-4 text-emerald-600 sm:size-5" aria-hidden />
            <p className="mt-2 text-lg font-bold leading-tight text-foreground sm:mt-4 sm:text-2xl">{rows.reduce((sum, row) => Math.max(sum, row.xpTotal), 0)}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-foreground/55 sm:mt-1 sm:text-xs">Highest XP total</p>
          </div>
        </div>

        <ParentCard title="Assessment history" description="Quiz attempts from the selected child and period." icon={FileBarChart} tone="emerald">
          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center">
              <p className="font-semibold text-foreground">No reports in this period</p>
              <p className="mt-1 text-sm text-foreground/55">
                Reports appear after children complete quizzes. Try a longer period.
              </p>
              <Link href="/parent/progress" className="mt-4 inline-block text-sm font-semibold text-emerald-600 hover:underline">
                View progress instead
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-foreground/10">
              <table className="responsive-table w-full min-w-[620px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-foreground/40">
                  <tr>
                    <th className="px-3 py-3 sm:px-0">Child</th>
                    <th className="px-3 py-3 sm:px-0">Quiz</th>
                    <th className="px-3 py-3 sm:px-0">Score</th>
                    <th className="px-3 py-3 sm:px-0">Status</th>
                    <th className="px-3 py-3 sm:px-0">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {rows.map((row) => {
                    const look = avatarLook(row.avatarId);
                    return (
                      <tr key={`${row.childId}-${row.quizTitle}-${row.completedAt ?? ""}`}>
                        <td data-label="Child" className="px-3 py-3 sm:px-0">
                          <span className="inline-flex items-center gap-2">
                            <span className={`flex size-8 items-center justify-center rounded-full bg-linear-to-br ${look.gradient} text-sm`}>{look.emoji}</span>
                            <span className="text-foreground/80">{row.childName}</span>
                          </span>
                        </td>
                        <td data-label="Quiz" className="px-3 py-3 text-foreground/70 sm:px-0">{row.quizTitle}</td>
                        <td data-label="Score" className="px-3 py-3 font-semibold text-foreground sm:px-0">{row.score}%</td>
                        <td data-label="Status" className="px-3 py-3 sm:px-0">
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${row.status === "completed" ? "bg-emerald-400/15 text-emerald-600" : "bg-amber-400/15 text-amber-600"}`}>
                            {row.status.replace(/-/g, " ")}
                          </span>
                        </td>
                        <td data-label="Completed" className="px-3 py-3 text-foreground/45 sm:px-0">{formatDate(row.completedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ParentCard>

        <ParentCard title="Rewards snapshot" description="Levels, stars, streaks and badges earned through real activity." icon={Star} tone="violet" collapsible>
          {insights.length === 0 ? (
            <p className="text-sm text-foreground/50">Add a child profile to start tracking rewards.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {insights.map((insight) => (
                <li key={insight.childId} className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
                  <p className="font-semibold text-foreground">{insight.childName}</p>
                  <p className="mt-1 text-xs text-foreground/45">
                    Level {insight.level} · {insight.xpTotal} XP · {insight.stars} ★ · {insight.currentStreak}-day streak
                  </p>
                  <p className="mt-1 text-xs text-foreground/35">
                    Longest streak: {insight.longestStreak}{" "}
                    {insight.longestStreak === 1 ? "day" : "days"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {insight.badges.length === 0 ? (
                      <span className="text-xs text-foreground/40">No badges yet</span>
                    ) : (
                      insight.badges.slice(0, 8).map((badge) => (
                        <span key={`${insight.childId}-${badge.title}`} className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-600">
                          {badge.title}
                        </span>
                      ))
                    )}
                  </div>
                  {insight.certificates.length > 0 && (
                    <p className="mt-3 flex items-start gap-1.5 text-xs text-emerald-600">
                      <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {insight.certificates.length} certificate{insight.certificates.length === 1 ? "" : "s"} · latest {insight.certificates[0]!.code}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ParentCard>

        <ParentCard title="Assessment details" description="Graded results with correct-answer counts and revision guidance." icon={FileBarChart} tone="violet" collapsible>
          {insights.every((insight) => insight.quizResults.length === 0) ? (
            <p className="text-sm text-foreground/50">Detailed results will appear after an assessment is submitted.</p>
          ) : (
            <ul className="space-y-3">
              {insights.flatMap((insight) =>
                insight.quizResults.slice(0, 10).map((quiz) => (
                  <li key={quiz.attemptId} className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-foreground">{quiz.quizTitle}</p>
                        <p className="text-xs text-foreground/45">
                          {insight.childName} · {quiz.topic ?? quiz.mode} · {formatDate(quiz.completedAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-foreground">{quiz.score}%</p>
                        <p className="text-xs text-foreground/45">{quiz.correctAnswers}/{quiz.totalQuestions} correct</p>
                      </div>
                    </div>
                    <p className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${quiz.passed ? "bg-emerald-400/15 text-emerald-600" : "bg-amber-400/15 text-amber-600"}`}>
                      {quiz.timedOut ? "Time expired" : quiz.passed ? "Passed" : "Needs practice"}
                    </p>
                    {quiz.recommendations.length > 0 && (
                      <p className="mt-2 text-xs text-sky-600/75">Next: {quiz.recommendations[0]}</p>
                    )}
                  </li>
                )),
              )}
            </ul>
          )}
        </ParentCard>
      </div>
    </ParentShell>
  );
}
