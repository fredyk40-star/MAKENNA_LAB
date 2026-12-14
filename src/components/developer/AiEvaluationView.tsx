"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { RefreshCw } from "lucide-react";

type Check = { id: string; label: string; passed: number; total: number; passRate: number };
type IntentRow = { intent: string; replies: number; averageScore: number; needsAttention: number };
type AgeRow = { ageBand: string; replies: number; averageScore: number; needsAttention: number };
type DayRow = { date: string; label: string; replies: number; averageScore: number; needsAttention: number };
type ProviderRow = {
  modelName: string;
  calls: number;
  successRate: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};
type AttentionRow = {
  messageId: string;
  conversationId: string;
  createdAt: string;
  intent: string;
  score: number;
  verdict: string;
  excerpt: string;
};

type Report = {
  windowDays: number;
  generatedAt: string;
  providerStatus: { provider: string; backendProvider: string; modelName: string; configured: boolean };
  totals: {
    replies: number;
    conversations: number;
    safetyBlocked: number;
    safetyBlockRate: number;
    averageScore: number;
    excellent: number;
    good: number;
    needsAttention: number;
  };
  checks: Check[];
  byIntent: IntentRow[];
  byAgeBand: AgeRow[];
  daily: DayRow[];
  providers: ProviderRow[];
  recentNeedsAttention: AttentionRow[];
};

function scoreTone(score: number): string {
  if (score >= 85) return "text-emerald-600";
  if (score >= 65) return "text-amber-600";
  return "text-rose-600";
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <DeveloperCard>
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-sm text-foreground/55">{label}</p>
      {hint && <p className="mt-2 text-xs text-foreground/40">{hint}</p>}
    </DeveloperCard>
  );
}

export function AiEvaluationView() {
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/developer/ai/evaluation", { credentials: "include", cache: "no-store" });
      const body = (await response.json()) as { ok?: boolean; error?: { message?: string } } & Partial<Report>;
      if (!response.ok || body.ok === false || !body.totals) {
        throw new Error(body.error?.message ?? "Unable to load the Makenna AI evaluation report.");
      }
      setData(body as Report);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load the Makenna AI evaluation report.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl bg-foreground/5" />
        ))}
      </div>
    );
  }
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <DeveloperEmptyState title="No evaluation data" description="Try refreshing the page." />;

  const maxReplies = Math.max(1, ...data.daily.map((day) => day.replies));
  const status = data.providerStatus;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-foreground/40">
          Last {data.windowDays} days · updated {new Date(data.generatedAt).toLocaleString()}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-sm text-foreground/70"
        >
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
      </div>

      <DeveloperCard title="In-house backend" description="Provider actually serving Makenna AI tutor requests.">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-emerald-600">
            {status.provider}
          </span>
          <span className="text-foreground/55">delegates to</span>
          <span className="rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1 text-foreground/75">
            {status.backendProvider}
          </span>
          <span className="text-foreground/55">model</span>
          <span className="font-mono text-xs text-foreground/75">{status.modelName}</span>
          <span
            className={
              status.configured
                ? "ml-auto rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-emerald-600"
                : "ml-auto rounded-full border border-rose-400/25 bg-rose-400/10 px-3 py-1 text-rose-600"
            }
          >
            {status.configured ? "configured" : "not configured"}
          </span>
        </div>
      </DeveloperCard>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Average quality score"
          value={`${data.totals.averageScore}`}
          hint={`${data.totals.excellent} excellent · ${data.totals.good} good · ${data.totals.needsAttention} need attention`}
        />
        <Stat label="Tutor replies evaluated" value={data.totals.replies.toLocaleString()} hint={`${data.totals.conversations} conversations`} />
        <Stat label="Safety blocks" value={`${data.totals.safetyBlockRate}%`} hint={`${data.totals.safetyBlocked} blocked replies`} />
        <Stat
          label="Grounded replies"
          value={`${data.checks.find((check) => check.id === "grounded")?.passRate ?? 0}%`}
          hint="Reply cites an approved lesson or states the topic is outside the approved set"
        />
      </div>

      <DeveloperCard title="Quality checks" description="Deterministic checks applied to every stored reply.">
        {data.checks.length === 0 ? (
          <DeveloperEmptyState title="No replies in this window" description="Tutor activity will appear here once students start chatting." />
        ) : (
          <div className="space-y-3">
            {data.checks.map((check) => (
              <div key={check.id}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground/75">{check.label}</span>
                  <span className={scoreTone(check.passRate)}>
                    {check.passRate}% <span className="text-xs text-foreground/40">({check.passed}/{check.total})</span>
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-foreground/10">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-emerald-500/70 to-emerald-300"
                    style={{ width: `${check.passRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </DeveloperCard>

      <DeveloperCard title={`Daily quality · last ${data.windowDays} days`} description="Bars show replies; the number above each bar is that day's average score.">
        {data.daily.every((day) => day.replies === 0) ? (
          <DeveloperEmptyState title="No tutor activity in this period" description="Replies will appear here as learners use Makenna AI." />
        ) : (
          <div className="flex h-56 items-end gap-1 overflow-x-auto px-1">
            {data.daily.map((day) => (
              <div key={day.date} className="group flex min-w-9 flex-1 flex-col items-center justify-end gap-1">
                <span className={`text-[10px] ${scoreTone(day.averageScore)}`}>{day.replies > 0 ? day.averageScore : ""}</span>
                <div
                  className="w-full rounded-t-md bg-linear-to-t from-indigo-500/60 to-emerald-400/80 transition group-hover:from-indigo-400 group-hover:to-emerald-300"
                  style={{ height: `${Math.max(4, (day.replies / maxReplies) * 160)}px` }}
                  title={`${day.label}: ${day.replies} replies, average score ${day.averageScore}, ${day.needsAttention} need attention`}
                />
                <span className="text-[9px] text-foreground/35">{day.label}</span>
              </div>
            ))}
          </div>
        )}
      </DeveloperCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <DeveloperCard title="By learning intent" description="Where the assistant is strongest and weakest.">
          {data.byIntent.length === 0 ? (
            <DeveloperEmptyState title="No intents recorded" description="Intents are classified from each student message." />
          ) : (
            <div className="overflow-x-auto">
              <table className="responsive-table w-full min-w-[360px] text-left text-sm">
                <thead className="border-b border-foreground/10 text-xs uppercase tracking-wide text-foreground/45">
                  <tr>
                    <th className="px-3 py-2">Intent</th>
                    <th className="px-3 py-2">Replies</th>
                    <th className="px-3 py-2">Avg score</th>
                    <th className="px-3 py-2">Attention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.byIntent.map((row) => (
                    <tr key={row.intent}>
                      <td data-label="Intent" className="px-3 py-2 capitalize text-foreground/85">{row.intent}</td>
                      <td data-label="Replies" className="px-3 py-2 text-foreground/60">{row.replies}</td>
                      <td data-label="Avg score" className={`px-3 py-2 font-semibold ${scoreTone(row.averageScore)}`}>{row.averageScore}</td>
                      <td data-label="Attention" className="px-3 py-2 text-foreground/60">{row.needsAttention}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DeveloperCard>

        <DeveloperCard title="By age band" description="Age-appropriate length and reading load.">
          {data.byAgeBand.length === 0 ? (
            <DeveloperEmptyState title="No age bands recorded" description="Replies are grouped by the child's age." />
          ) : (
            <div className="overflow-x-auto">
              <table className="responsive-table w-full min-w-[360px] text-left text-sm">
                <thead className="border-b border-foreground/10 text-xs uppercase tracking-wide text-foreground/45">
                  <tr>
                    <th className="px-3 py-2">Age band</th>
                    <th className="px-3 py-2">Replies</th>
                    <th className="px-3 py-2">Avg score</th>
                    <th className="px-3 py-2">Attention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.byAgeBand.map((row) => (
                    <tr key={row.ageBand}>
                      <td data-label="Age band" className="px-3 py-2 text-foreground/85">{row.ageBand}</td>
                      <td data-label="Replies" className="px-3 py-2 text-foreground/60">{row.replies}</td>
                      <td data-label="Avg score" className={`px-3 py-2 font-semibold ${scoreTone(row.averageScore)}`}>{row.averageScore}</td>
                      <td data-label="Attention" className="px-3 py-2 text-foreground/60">{row.needsAttention}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DeveloperCard>
      </div>

      <DeveloperCard title="Provider and model usage" description="Tutor calls, reliability and token consumption from the usage log.">
        {data.providers.length === 0 ? (
          <DeveloperEmptyState title="No provider usage recorded" description="Calls will appear after the tutor answers a student." />
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-foreground/10 text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  <th className="px-3 py-2">Model</th>
                  <th className="px-3 py-2">Calls</th>
                  <th className="px-3 py-2">Success</th>
                  <th className="px-3 py-2">Input tokens</th>
                  <th className="px-3 py-2">Output tokens</th>
                  <th className="px-3 py-2">Total tokens</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.providers.map((row) => (
                  <tr key={row.modelName}>
                    <td data-label="Model" className="px-3 py-2 font-mono text-xs text-foreground/80">{row.modelName}</td>
                    <td data-label="Calls" className="px-3 py-2 text-foreground/60">{row.calls.toLocaleString()}</td>
                    <td data-label="Success" className={`px-3 py-2 font-semibold ${scoreTone(row.successRate)}`}>{row.successRate}%</td>
                    <td data-label="Input tokens" className="px-3 py-2 text-foreground/60">{row.inputTokens.toLocaleString()}</td>
                    <td data-label="Output tokens" className="px-3 py-2 text-foreground/60">{row.outputTokens.toLocaleString()}</td>
                    <td data-label="Total tokens" className="px-3 py-2 text-foreground/60">{row.totalTokens.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DeveloperCard>

      <DeveloperCard title="Replies needing attention" description="Lowest-scoring stored replies in the window, for moderation review.">
        {data.recentNeedsAttention.length === 0 ? (
          <DeveloperEmptyState title="Nothing flagged" description="No stored reply fell below the quality threshold." />
        ) : (
          <div className="space-y-2">
            {data.recentNeedsAttention.map((row) => (
              <div key={row.messageId} className="rounded-xl border border-foreground/10 bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/45">
                  <span className="capitalize">{row.intent} · {new Date(row.createdAt).toLocaleString()}</span>
                  <span className={`font-semibold ${scoreTone(row.score)}`}>{row.score} · {row.verdict.replaceAll("_", " ")}</span>
                </div>
                <p className="mt-2 text-sm text-foreground/70">{row.excerpt}</p>
                <p className="mt-2 font-mono text-[11px] text-foreground/30">conversation {row.conversationId}</p>
              </div>
            ))}
          </div>
        )}
      </DeveloperCard>
    </div>
  );
}
