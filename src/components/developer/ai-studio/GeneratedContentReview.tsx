"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, RefreshCw, RotateCcw, Save, Search, Send, ShieldCheck, XCircle } from "lucide-react";

import { Alert, Field, inputClass } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import {
  controlClass,
  formatDate,
  getJson,
  listUrl,
  messageFrom,
  sectionsFor,
  statusClass,
} from "./api";
import type { AiGeneratedContent, ApiError, AuthFetch, ListEnvelope, Pagination } from "./types";

type Action = "edit" | "approve" | "reject" | "publish" | "regenerate" | "rescreen";
type Message = { tone: "success" | "error"; text: string } | null;

const defaultPagination: Pagination = { page: 1, pageSize: 20, total: 0, totalPages: 1 };

const filters = [
  { value: "draft", label: "Pending review" },
  { value: "rejected", label: "Rejected" },
  { value: "approved", label: "Approved" },
  { value: "", label: "All content" },
];

function badge(label: string, className: string) {
  return (
    <span key={label} className={`rounded-full border px-2.5 py-1 text-xs capitalize ${className}`}>
      {label.replaceAll("_", " ")}
    </span>
  );
}

export function GeneratedContentReview({
  auth,
  refreshToken,
  configured,
  onChanged,
}: {
  auth: AuthFetch;
  refreshToken: number;
  configured: boolean;
  onChanged: () => void;
}) {
  const [items, setItems] = useState<AiGeneratedContent[]>([]);
  const [pagination, setPagination] = useState<Pagination>(defaultPagination);
  const [filter, setFilter] = useState("draft");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<AiGeneratedContent | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editorText, setEditorText] = useState("");
  const [note, setNote] = useState("");
  const [section, setSection] = useState("");
  const [busy, setBusy] = useState<Action | "">("");
  const [notifyFamilies, setNotifyFamilies] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const url = useMemo(
    () => listUrl("/api/developer/ai/generated-content", { page, pageSize: 20, search: debouncedSearch, filter }),
    [debouncedSearch, filter, page],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getJson<ListEnvelope<AiGeneratedContent>>(url);
      setItems(data.items ?? []);
      setPagination(data.pagination ?? defaultPagination);
      setLoadError("");
    } catch (error) {
      setLoadError(messageFrom(error, "Unable to load generated content."));
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshToken]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const data = await getJson<{ ok?: boolean; content?: AiGeneratedContent; error?: ApiError }>(
        `/api/developer/ai/generated-content/${encodeURIComponent(id)}`,
      );
      const content = data.content ?? null;
      setDetail(content);
      setEditorText(content ? JSON.stringify(content.content, null, 2) : "");
      setSection(content ? sectionsFor(content.content)[0] ?? "" : "");
      setNotifyFamilies(content?.audience?.scope === "classes");
      return content;
    } catch (error) {
      setMessage({ tone: "error", text: messageFrom(error, "Unable to preview this content.") });
      return null;
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    queueMicrotask(() => void loadDetail(selectedId));
  }, [loadDetail, selectedId]);

  function selectContent(id: string) {
    setSelectedId(id);
    setDetail(null);
    setEditorText("");
    setNote("");
    setSection("");
    setNotifyFamilies(false);
    setMessage(null);
  }

  const sections = useMemo(() => (detail ? sectionsFor(detail.content) : []), [detail]);
  const published = Boolean(detail?.publishedAt);
  const editable = Boolean(detail && ["draft", "rejected"].includes(detail.reviewStatus) && !published && detail.safetyStatus !== "blocked");
  // Approval reuses the stored moderation verdict, so it is only allowed while
  // that verdict still describes the stored content.
  const needsRescreen = Boolean(
    detail &&
      (detail.safetyStatus === "blocked" ||
        (detail.contentHash &&
          (detail.safetyStatus === "pending" || detail.hashMatches === false))),
  );
  const approvable = Boolean(
    detail && ["draft", "rejected"].includes(detail.reviewStatus) && !published && !needsRescreen,
  );
  const rejectable = Boolean(detail && ["draft", "rejected"].includes(detail.reviewStatus) && !published);
  const publishable = Boolean(detail && detail.reviewStatus === "approved" && !published);

  function parsedEditor(): Record<string, unknown> | null {
    try {
      const parsed: unknown = JSON.parse(editorText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("The editor must contain a JSON object.");
      }
      return parsed as Record<string, unknown>;
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error && error.message ? error.message : "The editor must contain valid JSON.",
      });
      return null;
    }
  }

  function applyContent(value: unknown) {
    if (!value || typeof value !== "object" || !("content" in value)) return;
    const updated = (value as { content?: AiGeneratedContent }).content;
    if (!updated) return;
    // Review responses omit moderation/hash fields; merge so the current
    // detail is not replaced with a partial object while the refetch runs.
    setDetail((current) => (current ? { ...current, ...updated } : updated));
    setEditorText(JSON.stringify(updated.content, null, 2));
  }

  async function runAction(action: Action, url: string, body: Record<string, unknown>, method: "patch" | "post") {
    if (!selectedId || busy) return;
    if (action === "edit" && !parsedEditor()) return;
    if (action === "regenerate" && !section) return;
    setBusy(action);
    setMessage(null);
    const result = method === "patch" ? await auth.patch(url, body) : await auth.post(url, body);
    setBusy("");
    if (!result.ok) {
      setMessage({ tone: "error", text: messageFrom(result, "Unable to complete this action.") });
      return;
    }
    if (action === "regenerate") {
      setMessage({ tone: "success", text: "Section regeneration queued. Watch the job queue for progress." });
    } else {
      applyContent(result.content);
      const labels: Record<Exclude<Action, "regenerate">, string> = {
        edit: "Edits saved as a new draft version.",
        approve: "Content approved. You can publish it now.",
        reject: "Content rejected and returned to draft status.",
        publish: "Content published to the learning catalogue.",
        rescreen: "Content re-screened. Check the updated moderation verdict before approving.",
      };
      setMessage({ tone: "success", text: labels[action] });
      if (action === "publish") setNote("");
    }
    void load();
    void loadDetail(selectedId);
    onChanged();
  }

  return (
    <DeveloperCard
      title="Generated content review"
      description="Inspect real drafts, edit the JSON, approve or reject them, then publish approved content."
      icon={ClipboardCheck}
      action={
        <button
          type="button"
          onClick={() => {
            void load();
            if (selectedId) void loadDetail(selectedId);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs text-foreground/70 transition hover:text-foreground"
        >
          <RefreshCw className="size-3.5" aria-hidden /> Refresh
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-3">
        <label className="relative min-w-0 flex-1 sm:min-w-[200px]">
          <span className="sr-only">Search generated content</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by type or job ID…"
            className="w-full rounded-xl border border-foreground/15 bg-card py-2.5 pl-10 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/50"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-foreground/50">
          <span className="sr-only">Filter generated content by review status</span>
          <select
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
            className={`${controlClass} w-auto py-2`}
          >
            {filters.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loadError && (
        <div className="mb-4">
          <Alert tone="error">{loadError}</Alert>
        </div>
      )}
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)] [&>*]:min-w-0">
        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-foreground/10 bg-white/[0.03]">
          {loading ? (
            <div className="space-y-3 p-4">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-12 animate-pulse rounded-lg bg-foreground/5" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <DeveloperEmptyState
                title="No content awaiting review"
                description="Completed generation jobs appear here as drafts. Change the filter to see reviewed content."
              />
            </div>
          ) : (
            <ul className="divide-y divide-white/5">
              {items.map((item) => {
                const selected = item.id === selectedId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectContent(item.id)}
                      aria-pressed={selected}
                      className={`w-full px-4 py-3 text-left transition ${selected ? "bg-emerald-400/10" : "hover:bg-white/[0.04]"}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium capitalize text-foreground">{item.contentType}</span>
                        {badge(item.reviewStatus, statusClass(item.reviewStatus))}
                        {badge(item.safetyStatus, statusClass(item.safetyStatus))}
                      </div>
                      <p className="mt-1.5 font-mono text-[10px] text-foreground/35" title={item.id}>
                        {item.id}
                      </p>
                      <p className="mt-1 text-xs text-foreground/45">
                        v{item.version} · created {formatDate(item.createdAt)}
                        {item.publishedAt ? ` · published ${formatDate(item.publishedAt)}` : ""}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-foreground/10 px-4 py-3 text-xs text-foreground/55">
              <span>
                {pagination.page}/{pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={pagination.page <= 1}
                  className="rounded-lg border border-foreground/15 px-2 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                  disabled={pagination.page >= pagination.totalPages}
                  className="rounded-lg border border-foreground/15 px-2 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-foreground/10 bg-white/[0.03] p-4">
          {!selectedId ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
              <ClipboardCheck className="size-8 text-foreground/20" aria-hidden />
              <p className="mt-3 text-sm font-medium text-foreground/75">Select a content item</p>
              <p className="mt-1 text-xs text-foreground/45">The stored JSON will open here for review and editing.</p>
            </div>
          ) : detailLoading && !detail ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-9 animate-pulse rounded-lg bg-foreground/5" />
              ))}
            </div>
          ) : !detail ? (
            <Alert tone="error">This content could not be loaded.</Alert>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Draft preview</h3>
                  <p className="mt-1 font-mono text-[10px] text-foreground/35" title={detail.id}>
                    {detail.id}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {badge(detail.reviewStatus, statusClass(detail.reviewStatus))}
                  {badge(detail.safetyStatus, statusClass(detail.safetyStatus))}
                  {published && badge("published", statusClass("published"))}
                </div>
              </div>
              <p className="text-xs text-foreground/45">
                Job {detail.jobId.slice(0, 8)}… · version {detail.version} · updated {formatDate(detail.updatedAt)}
              </p>

              <Field
                label="Content JSON editor"
                htmlFor="ai-content-editor"
                hint="Edits are validated against the generation schema before being stored as a new draft version."
              >
                <textarea
                  id="ai-content-editor"
                  value={editorText}
                  onChange={(event) => setEditorText(event.target.value)}
                  rows={14}
                  spellCheck={false}
                  disabled={busy !== "" || published}
                  aria-label="Generated content JSON editor"
                  className="w-full rounded-xl border border-foreground/15 bg-card px-3 py-3 font-mono text-xs leading-relaxed text-foreground outline-none focus:border-emerald-400/50 disabled:opacity-60"
                />
              </Field>

              <Field label="Review / regeneration note (optional)" htmlFor="ai-content-note">
                <input
                  id="ai-content-note"
                  type="text"
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Explain the edit or what the regenerated section should improve…"
                  className={inputClass}
                  disabled={busy !== ""}
                />
              </Field>

              <div className="flex flex-wrap gap-2 border-t border-foreground/10 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      "edit",
                      `/api/developer/ai/generated-content/${encodeURIComponent(detail.id)}/edit`,
                      { content: parsedEditor(), note: note.trim() || undefined },
                      "patch",
                    )
                  }
                  disabled={!auth.ready || !editable || busy !== ""}
                  className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs text-foreground/75 transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Save className="size-3.5" aria-hidden /> Save edits
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      "approve",
                      `/api/developer/ai/generated-content/${encodeURIComponent(detail.id)}/review`,
                      { decision: "approved", note: note.trim() || undefined },
                      "patch",
                    )
                  }
                  disabled={!auth.ready || !approvable || busy !== ""}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CheckCircle2 className="size-3.5" aria-hidden /> Approve
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      "reject",
                      `/api/developer/ai/generated-content/${encodeURIComponent(detail.id)}/review`,
                      { decision: "rejected", note: note.trim() || undefined },
                      "patch",
                    )
                  }
                  disabled={!auth.ready || !rejectable || busy !== ""}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200 transition hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <XCircle className="size-3.5" aria-hidden /> Reject
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      "rescreen",
                      `/api/developer/ai/generated-content/${encodeURIComponent(detail.id)}/rescreen`,
                      {},
                      "post",
                    )
                  }
                  disabled={!auth.ready || !configured || published || busy !== ""}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200 transition hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldCheck className="size-3.5" aria-hidden /> {busy === "rescreen" ? "Re-screening…" : "Re-screen"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      "publish",
                      `/api/developer/ai/generated-content/${encodeURIComponent(detail.id)}/publish`,
                      { notifyFamilies },
                      "post",
                    )
                  }
                  disabled={!auth.ready || !publishable || busy !== ""}
                  className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-3 py-2 text-xs font-semibold text-foreground transition disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="size-3.5" aria-hidden /> Publish
                </button>
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-3">
                <input
                  type="checkbox"
                  checked={notifyFamilies}
                  onChange={(event) => setNotifyFamilies(event.target.checked)}
                  disabled={busy !== ""}
                  className="mt-0.5 size-4 accent-emerald-400"
                  aria-label="Notify families about this publish"
                />
                <span className="text-xs text-foreground/60">
                  {detail.audience?.scope === "classes" ? (
                    <>
                      <span className="font-medium text-foreground/80">Notify families</span>
                      {detail.audience.classNames.length > 0
                        ? ` in ${detail.audience.classNames.join(", ")} (${detail.audience.familyCount} families, ${detail.audience.childCount} children).`
                        : ""}
                    </>
                  ) : (
                    <>
                      <span className="font-medium text-foreground/80">Notify all active families</span> about this publish.
                    </>
                  )}
                  Notifications are best-effort and never block publication.
                </span>
              </label>
              {needsRescreen && (
                <p className="text-xs text-amber-200/80">
                  {detail.safetyStatus === "blocked"
                    ? "Moderation blocked this content. Edit it and re-screen before approving."
                    : "Content changed after moderation. Re-screen it before approving."}
                </p>
              )}
              {!configured && (
                <p className="text-xs text-rose-300">Re-screening is disabled until the AI provider is configured.</p>
              )}
              {!publishable && !published && (
                <p className="text-xs text-foreground/40">Publishing is available only after approval.</p>
              )}

              <div className="rounded-2xl border border-foreground/10 bg-white/[0.02] p-4">
                <h4 className="text-sm font-medium text-foreground">Regenerate a section</h4>
                <p className="mt-1 text-xs text-foreground/45">
                  Queues a new job that replaces only the selected section, then returns the content to draft.
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label className="min-w-0 flex-1 sm:min-w-[200px]">
                    <span className="mb-1.5 block text-xs font-medium text-foreground/70">Section *</span>
                    <AdaptiveSelect
                      id="generated-content-section"
                      label="Section to regenerate"
                      value={section}
                      onChange={setSection}
                      options={sections.map((key) => ({
                        id: key,
                        label: key.replace(/([A-Z])/g, " $1"),
                      }))}
                      placeholder={sections.length ? "Select a section…" : "No regeneratable sections"}
                      className={controlClass}
                      disabled={published || busy !== ""}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(
                        "regenerate",
                        `/api/developer/ai/generated-content/${encodeURIComponent(detail.id)}/regenerate`,
                        { section, note: note.trim() || undefined },
                        "post",
                      )
                    }
                    disabled={!auth.ready || !configured || !section || published || busy !== ""}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-400/10 px-4 py-2.5 text-xs text-sky-200 transition hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RotateCcw className="size-3.5" aria-hidden /> {busy === "regenerate" ? "Queuing…" : "Regenerate section"}
                  </button>
                </div>
                {!configured && (
                  <p className="mt-2 text-xs text-rose-300">Regeneration is disabled until the AI provider is configured.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </DeveloperCard>
  );
}
