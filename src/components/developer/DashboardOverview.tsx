"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { RefreshCw } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { CountBadge } from "@/components/shared/CountBadge";

type NavCounts = {
  pendingDeletionRequests: number;
  aiPendingReview: number;
  unresolvedSafetyEvents: number;
  unreadNotifications: number;
  draftLessons: number;
  auditLogsTotal: number;
};

type Activity = {
  id: string;
  actorType: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  summary: string;
};

const STAT_LABELS: Record<string, string> = {
  parentAccounts: "Parent accounts",
  studentProfiles: "Student profiles",
  activeStudents: "Active students",
  suspendedAccounts: "Suspended accounts",
  totalLessons: "Lessons",
  publishedLessons: "Published lessons",
  draftLessons: "Draft lessons",
  totalQuizzes: "Quizzes",
  aiGenerationJobs: "AI generation jobs",
};

export function DashboardOverview() {
  const [stats, setStats] = useState<Record<string, number>>({});
  const [counts, setCounts] = useState<NavCounts | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/developer/dashboard", { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as {
        ok?: boolean;
        stats?: Record<string, number>;
        counts?: NavCounts;
        recentActivity?: Activity[];
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false) {
        throw new Error(data.error?.message ?? "Unable to load dashboard data.");
      }
      setStats(data.stats ?? {});
      setCounts(data.counts ?? null);
      setActivity(data.recentActivity ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  type QuickBadge = { count: number; label: string; tone: "rose" | "amber" | "sky" };
  const quickActionBadges: Record<string, QuickBadge | null> = {
    "/developer/users": counts
      ? { count: counts.pendingDeletionRequests, label: "pending deletion requests", tone: "rose" }
      : null,
    "/developer/lessons": counts
      ? { count: counts.draftLessons, label: "draft lessons", tone: "amber" }
      : null,
    "/developer/ai-review": counts
      ? {
          count: counts.aiPendingReview + counts.unresolvedSafetyEvents,
          label: "items awaiting AI review",
          tone: "sky",
        }
      : null,
    "/developer/notifications": counts
      ? { count: counts.unreadNotifications, label: "unread notifications", tone: "rose" }
      : null,
  };

  return (
    <div className="space-y-6">
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-sm text-foreground/70 transition hover:text-foreground"
        >
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
            <div key={index} className="h-28 animate-pulse rounded-2xl bg-foreground/5" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(stats).map(([key, value]) => (
            <DeveloperCard key={key} className="min-h-24">
              <p className="text-2xl font-bold text-foreground">{Number(value).toLocaleString()}</p>
              <p className="mt-1 text-sm text-foreground/55">{STAT_LABELS[key] ?? key.replaceAll(/([A-Z])/g, " $1")}</p>
            </DeveloperCard>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <DeveloperCard
          className="relative z-10"
          title="Recent administrative activity"
          description="The latest sensitive operations recorded by the platform."
          action={<CountBadge count={activity.length} label="recent events" tone="sky" />}
        >
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-foreground/5" />
          ) : activity.length === 0 ? (
            <DeveloperEmptyState title="No activity yet" description="Administrative actions will appear here once recorded." />
          ) : (
            <div className="space-y-2">
              {activity.map((item) => (
                <div key={item.id} className="rounded-xl border border-foreground/10 bg-white/[0.03] px-4 py-3">
                  <p className="text-sm font-medium text-foreground/85">{item.summary || item.action}</p>
                  <p className="mt-1 text-xs text-foreground/40">
                    {item.entityType} · {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </DeveloperCard>

        <DeveloperCard title="Quick actions" description="Jump into the main administrative areas.">
          <div className="grid gap-2">
            {[
              ["/developer/users", "Manage parent accounts"],
              ["/developer/students", "Manage student profiles"],
              ["/developer/lessons", "Review lesson workflow"],
              ["/developer/ai-review", "Review AI output"],
              ["/developer/notifications", "Review notifications"],
              ["/developer/audit-logs", "Inspect audit trail"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-white/[0.03] px-4 py-3 text-sm text-foreground/75 transition hover:border-emerald-400/40 hover:text-emerald-200"
              >
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {quickActionBadges[href] ? <CountBadge {...quickActionBadges[href]!} /> : null}
              </Link>
            ))}
          </div>
        </DeveloperCard>
      </div>
    </div>
  );
}
