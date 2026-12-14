"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { TutorLimitsForm } from "@/components/developer/TutorLimitsForm";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { RefreshCw } from "lucide-react";

type Conversation = {
  id: string;
  userId: string;
  childId: string;
  createdAt: string;
  updatedAt?: string;
  messageCount?: number;
};
type Message = { id: string; role: string; content: string; createdAt?: string; modelName?: string | null };
type Detail = { conversation?: Conversation; messages?: Message[] } & Record<string, unknown>;

export function AiTutorManager() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (search) params.set("search", search);
    try {
      const response = await fetch(`/api/developer/ai/conversations?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean; items?: Conversation[]; pagination?: { totalPages?: number }; error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load AI conversations.");
      }
      setItems(data.items);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load AI conversations.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function open(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/developer/ai/conversations/${encodeURIComponent(id)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean; conversation?: Detail; error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.conversation) {
        throw new Error(data.error?.message ?? "Unable to load conversation.");
      }
      setDetail(data.conversation);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load conversation.");
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <DeveloperCard title="Tutor conversations" description="Inspect real AI tutor conversations for safety and quality.">
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search conversations…"
            aria-label="Search conversations"
            className="w-full min-w-0 flex-1 basis-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50 sm:w-auto sm:min-w-[220px] sm:basis-auto"
          />
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-sm text-foreground/70">
            <RefreshCw className="size-4" aria-hidden /> Refresh
          </button>
        </div>

        <div className="mt-4">
          {loading ? (
            <div className="h-32 animate-pulse rounded-xl bg-foreground/5" />
          ) : items.length === 0 ? (
            <DeveloperEmptyState title="No conversations yet" description="Student tutor conversations will appear here." />
          ) : (
            <div className="space-y-2">
              {items.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => void open(conversation.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground/10 bg-card px-4 py-3 text-left transition hover:border-emerald-400/30"
                >
                  <span className="text-sm text-foreground/80">{conversation.id}</span>
                  <span className="text-xs text-foreground/40">
                    {new Date(conversation.createdAt).toLocaleString()} · {conversation.messageCount ?? "—"} messages
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm text-foreground/55">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40">Previous</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </DeveloperCard>

      {detail && (
        <DeveloperCard title="Conversation detail" description="Message content is displayed for moderation only.">
          <div className="space-y-2">
            <p className="text-xs text-foreground/55">
              Tutor responses are served by the Makenna AI backend via provider{" "}
              <span className="font-semibold text-foreground/80">{String(detail.provider ?? "unknown")}</span>
            </p>
            {(detail.messages ?? []).map((message) => (
              <div key={message.id} className="rounded-xl border border-foreground/10 bg-card p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">{message.role}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/75">{message.content}</p>
              </div>
            ))}
            {(detail.messages ?? []).length === 0 && (
              <DeveloperEmptyState title="No messages" description="This conversation has no stored messages." />
            )}
          </div>
        </DeveloperCard>
      )}

      <DeveloperCard title="Tutor configuration" description="Prompts, models and job history are managed in AI Studio.">
        <div className="space-y-4 sm:space-y-6">
          <TutorLimitsForm />
          <ResourceManager config={resourceConfigs.aiPrompts} />
          <ResourceManager config={resourceConfigs.aiModels} />
          <ResourceManager config={resourceConfigs.aiJobs} />
        </div>
      </DeveloperCard>
    </div>
  );
}
