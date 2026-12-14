"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { RefreshCw } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { CountBadge } from "@/components/shared/CountBadge";

type NavCounts = {
  pendingDeletionRequests: number;
  aiPendingReview: number;
  unresolvedSafetyEvents: number;
  unreadNotifications: number;
  draftLessons: number;
  auditLogsTotal: number;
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
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false) {
        throw new Error(data.error?.message ?? "Unable to load dashboard data.");
      }
      setStats(data.stats ?? {});
      setCounts(data.counts ?? null);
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
    <div className="space-y-4 sm:space-y-6">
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
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
            <div key={index} className="h-24 animate-pulse rounded-2xl bg-foreground/5 sm:h-28" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {Object.entries(stats).map(([key, value]) => (
            <DeveloperCard key={key} className="min-h-20 sm:min-h-24">
              <p className="text-xl font-bold text-foreground sm:text-2xl">{Number(value).toLocaleString()}</p>
              <p className="mt-1 text-sm text-foreground/55">{STAT_LABELS[key] ?? key.replaceAll(/([A-Z])/g, " $1")}</p>
            </DeveloperCard>
          ))}
        </div>
      )}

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
              className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-card px-4 py-3 text-sm text-foreground/75 transition hover:border-emerald-400/40 hover:text-emerald-600"
            >
              <span className="min-w-0 flex-1 truncate">{label}</span>
              {quickActionBadges[href] ? <CountBadge {...quickActionBadges[href]!} /> : null}
            </Link>
          ))}
        </div>
      </DeveloperCard>
    </div>
  );
}
