"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { Check, RefreshCw, ShieldAlert, ShieldCheck, X } from "lucide-react";

type Generated = {
  id: string;
  jobId: string;
  contentType: string;
  reviewStatus: string;
  safetyStatus: string;
  contentHash: string | null;
  hashMatches: boolean;
  createdAt: string;
  content?: unknown;
};
type SafetyEvent = {
  id: string;
  eventType: string;
  severity: string;
  resolved: boolean;
  createdAt: string;
  details?: unknown;
};
type Message = { tone: "success" | "error"; text: string } | null;

/** Approval reuses the stored moderation verdict, so stale content must be re-screened first. */
function needsRescreen(item: Generated): boolean {
  if (item.safetyStatus === "blocked") return true;
  if (!item.contentHash) return false;
  return item.safetyStatus === "pending" || item.hashMatches === false;
}

export function AiReviewManager() {
  const { patch, post, ready, csrfError } = useAuthFetch();
  const [generated, setGenerated] = useState<Generated[]>([]);
  const [events, setEvents] = useState<SafetyEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [generatedResponse, safetyResponse] = await Promise.all([
        fetch("/api/developer/ai/generated-content", { credentials: "include", cache: "no-store" }),
        fetch("/api/developer/ai/safety-events", { credentials: "include", cache: "no-store" }),
      ]);
      const generatedData = (await generatedResponse.json()) as { ok?: boolean; items?: Generated[]; error?: { message?: string } };
      const safetyData = (await safetyResponse.json()) as { ok?: boolean; items?: SafetyEvent[]; error?: { message?: string } };
      if (!generatedResponse.ok || generatedData.ok === false) {
        throw new Error(generatedData.error?.message ?? "Unable to load generated content.");
      }
      if (!safetyResponse.ok || safetyData.ok === false) {
        throw new Error(safetyData.error?.message ?? "Unable to load safety events.");
      }
      setGenerated(generatedData.items ?? []);
      setEvents(safetyData.items ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load AI review data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function review(item: Generated, decision: "approved" | "rejected") {
    if (!ready || busyId) return;
    if (decision === "approved" && needsRescreen(item)) {
      setMessage({ tone: "error", text: "Content changed after moderation. Re-screen it before approving." });
      return;
    }
    setBusyId(item.id);
    setMessage(null);
    const result = await patch(`/api/developer/ai/generated-content/${encodeURIComponent(item.id)}/review`, { decision });
    setBusyId("");
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to record review." });
      return;
    }
    setMessage({ tone: "success", text: `Content ${decision}.` });
    await load();
  }

  async function rescreen(item: Generated) {
    if (!ready || busyId) return;
    setBusyId(item.id);
    setMessage(null);
    const result = await post(`/api/developer/ai/generated-content/${encodeURIComponent(item.id)}/rescreen`, {});
    setBusyId("");
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to re-screen content." });
      return;
    }
    setMessage({ tone: "success", text: "Content re-screened. Check the updated verdict before approving." });
    await load();
  }

  async function resolve(event: SafetyEvent) {
    if (!ready || busyId) return;
    setBusyId(event.id);
    setMessage(null);
    const result = await patch(`/api/developer/ai/safety-events/${encodeURIComponent(event.id)}/resolve`, {});
    setBusyId("");
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to resolve event." });
      return;
    }
    setMessage({ tone: "success", text: "Safety event resolved." });
    await load();
  }

  return (
    <div className="space-y-6">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end">
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-sm text-foreground/70">
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
      </div>

      <DeveloperCard title="Generated content" description="Approve or reject generated learning material before it reaches students.">
        {loading ? (
          <div className="h-36 animate-pulse rounded-xl bg-foreground/5" />
        ) : generated.length === 0 ? (
          <DeveloperEmptyState title="Nothing to review" description="Generated content will appear here after an AI job completes." />
        ) : (
          <div className="space-y-3">
            {generated.map((item) => (
              <div key={item.id} className="rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground/85">{item.contentType} · {item.reviewStatus} · {item.safetyStatus}</p>
                    <p className="text-xs text-foreground/40">{new Date(item.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!ready || busyId === item.id}
                      onClick={() => void rescreen(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200 disabled:opacity-40"
                    ><ShieldCheck className="size-3.5" aria-hidden /> Re-screen</button>
                    <button
                      type="button"
                      disabled={!ready || busyId === item.id || needsRescreen(item)}
                      onClick={() => void review(item, "approved")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200 disabled:opacity-40"
                    ><Check className="size-3.5" aria-hidden /> Approve</button>
                    <button
                      type="button"
                      disabled={!ready || busyId === item.id}
                      onClick={() => void review(item, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200 disabled:opacity-40"
                    ><X className="size-3.5" aria-hidden /> Reject</button>
                  </div>
                </div>
                {needsRescreen(item) && (
                  <p className="mt-2 text-xs text-amber-200/80">
                    {item.safetyStatus === "blocked"
                      ? "Moderation blocked this content. Re-screen it before approving."
                      : "Content changed after moderation. Re-screen it before approving."}
                  </p>
                )}
                {item.content !== undefined && (
                  <pre className="mt-3 max-h-40 overflow-auto rounded-xl bg-card p-3 text-xs text-foreground/55">
                    {JSON.stringify(item.content, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </DeveloperCard>

      <DeveloperCard title="Safety events" description="Investigate and resolve flagged AI interactions.">
        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-foreground/5" />
        ) : events.length === 0 ? (
          <DeveloperEmptyState title="No safety events" description="Flagged events will be shown here." />
        ) : (
          <div className="space-y-2">
            {events.map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground/10 bg-white/[0.03] p-3">
                <div>
                  <p className="flex items-center gap-2 text-sm text-foreground/85"><ShieldAlert className="size-4 text-amber-300" aria-hidden /> {event.eventType} · {event.severity}</p>
                  <p className="text-xs text-foreground/40">{new Date(event.createdAt).toLocaleString()}</p>
                </div>
                <button
                  type="button"
                  disabled={event.resolved || !ready || busyId === event.id}
                  onClick={() => void resolve(event)}
                  className="rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70 disabled:opacity-40"
                >
                  {event.resolved ? "Resolved" : "Mark resolved"}
                </button>
              </div>
            ))}
          </div>
        )}
      </DeveloperCard>
    </div>
  );
}
