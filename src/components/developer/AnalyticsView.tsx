"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { RefreshCw } from "lucide-react";

type Day = { date: string; label: string; parents: number; children: number; lessons: number; aiJobs: number };
type Subject = { id: string; name: string; lessons: number; completedLessons: number };
type Data = {
  totals: Record<string, number>;
  byDay: Day[];
  topSubjects: Subject[];
};

export function AnalyticsView() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/developer/analytics", { credentials: "include", cache: "no-store" });
      const body = (await response.json()) as { ok?: boolean; error?: { message?: string } } & Partial<Data>;
      if (!response.ok || body.ok === false) {
        throw new Error(body.error?.message ?? "Unable to load analytics.");
      }
      setData({ totals: body.totals ?? {}, byDay: body.byDay ?? [], topSubjects: body.topSubjects ?? [] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  if (loading) {
    return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-foreground/5" />)}</div>;
  }
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <DeveloperEmptyState title="No analytics available" description="Try refreshing the page." />;

  const maxDay = Math.max(1, ...data.byDay.map((day) => day.parents + day.children + day.lessons + day.aiJobs));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex justify-end">
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-sm text-foreground/70">
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(data.totals).map(([key, value]) => (
          <DeveloperCard key={key}>
            <p className="text-2xl font-bold text-foreground">{Number(value).toLocaleString()}</p>
            <p className="mt-1 text-sm capitalize text-foreground/55">{key.replaceAll(/([A-Z])/g, " $1")}</p>
          </DeveloperCard>
        ))}
      </div>

      <DeveloperCard title="Last 14 days" description="Daily platform activity derived from database records.">
        {data.byDay.length === 0 ? (
          <DeveloperEmptyState title="No activity in this period" description="New accounts and content will appear here." />
        ) : (
          <div className="flex h-64 items-end gap-1 overflow-x-auto px-1">
            {data.byDay.map((day) => {
              const total = day.parents + day.children + day.lessons + day.aiJobs;
              return (
                <div key={day.date} className="group flex min-w-9 flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[10px] text-foreground/55">{total}</span>
                  <div
                    className="w-full rounded-t-md bg-linear-to-t from-indigo-500/60 to-emerald-400/80 transition group-hover:from-indigo-400 group-hover:to-emerald-300"
                    style={{ height: `${Math.max(4, (total / maxDay) * 180)}px` }}
                    title={`${day.label}: ${day.parents} parents, ${day.children} students, ${day.lessons} lessons, ${day.aiJobs} AI jobs`}
                  />
                  <span className="text-[9px] text-foreground/35">{day.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </DeveloperCard>

      <DeveloperCard title="Top subjects" description="Subjects ordered by lesson and completion counts.">
        {data.topSubjects.length === 0 ? (
          <DeveloperEmptyState title="No subjects found" description="Create subjects to see learning analytics." />
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-foreground/10 text-xs uppercase tracking-wide text-foreground/45">
                <tr><th className="px-3 py-2">Subject</th><th className="px-3 py-2">Lessons</th><th className="px-3 py-2">Completed</th></tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.topSubjects.map((subject) => (
                  <tr key={subject.id}><td data-label="Subject" className="px-3 py-2 text-foreground/85">{subject.name}</td><td data-label="Lessons" className="px-3 py-2 text-foreground/60">{subject.lessons}</td><td data-label="Completed" className="px-3 py-2 text-foreground/60">{subject.completedLessons}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DeveloperCard>
    </div>
  );
}
