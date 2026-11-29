"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCard, DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { controlClass, formatDate, getJson, listUrl, messageFrom, statusClass } from "./api";
import type { AiJob, ListEnvelope, Pagination } from "./types";

const defaultPagination: Pagination = { page: 1, pageSize: 20, total: 0, totalPages: 1 };

const filters = [
  { value: "", label: "All jobs" },
  { value: "queued", label: "Queued" },
  { value: "running", label: "Running" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Failed" },
];

export function JobQueue({ refreshToken }: { refreshToken: number }) {
  const [items, setItems] = useState<AiJob[]>([]);
  const [pagination, setPagination] = useState<Pagination>(defaultPagination);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const url = useMemo(
    () => listUrl("/api/developer/ai/jobs", { page, pageSize: 20, search: debouncedSearch, filter }),
    [debouncedSearch, filter, page],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getJson<ListEnvelope<AiJob>>(url);
      setItems(data.items ?? []);
      setPagination(data.pagination ?? defaultPagination);
      setLoadError("");
    } catch (error) {
      setLoadError(messageFrom(error, "Unable to load generation jobs."));
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshToken]);

  const hasActiveJobs = items.some((job) => job.status === "queued" || job.status === "running");

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = window.setInterval(() => {
      void load();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [hasActiveJobs, load]);

  return (
    <DeveloperCard
      title="Generation queue & history"
      description="Queued and running jobs refresh every 3 seconds. All records come from the platform database."
      action={
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2 text-xs text-foreground/70 transition hover:text-foreground"
        >
          <RefreshCw className="size-3.5" aria-hidden /> Refresh
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-3">
        <label className="relative min-w-0 flex-1 sm:min-w-[200px]">
          <span className="sr-only">Search jobs</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search jobs, models or errors…"
            className="w-full rounded-xl border border-foreground/15 bg-card py-2.5 pl-10 pr-3 text-sm text-foreground outline-none placeholder:text-foreground/30 focus:border-emerald-400/50"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-foreground/50">
          <span className="sr-only">Filter jobs by status</span>
          <select
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
            className={`${controlClass} w-auto py-2`}
          >
            {filters.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {hasActiveJobs && <span className="text-xs text-emerald-300">Live updates on</span>}
      </div>

      {loadError && (
        <div className="mb-4">
          <Alert tone="error">{loadError}</Alert>
        </div>
      )}

      <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-foreground/10 bg-white/[0.03]">
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-10 animate-pulse rounded-lg bg-foreground/5" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <DeveloperEmptyState title="No generation jobs found" description="Submit a generation request to see its progress here." />
          </div>
        ) : (
          <div className="w-full min-w-0 max-w-full overflow-x-auto">
            <table className="responsive-table w-full min-w-[1080px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-white/[0.04] text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Model / prompt</th>
                  <th className="px-4 py-3 font-medium">Tokens</th>
                  <th className="px-4 py-3 font-medium">Progress</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium">Started / completed</th>
                  <th className="px-4 py-3 font-medium">Error details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((job) => (
                  <tr key={job.id} className="align-top transition hover:bg-white/[0.03]">
                    <td data-label="Status" className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full border px-2.5 py-1 text-xs capitalize ${statusClass(job.status)}`}>
                          {job.status.replaceAll("_", " ")}
                        </span>
                        {job.duplicate && (
                          <span className="rounded-full border border-foreground/15 bg-foreground/5 px-2 py-1 text-[10px] text-foreground/50">
                            deduplicated
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 font-mono text-[10px] text-foreground/35" title={job.id}>
                        {job.id.slice(0, 8)}…
                      </p>
                    </td>
                    <td data-label="Type" className="px-4 py-3 text-foreground/75">
                      <span className="capitalize">{job.generationType}</span>
                      <p className="mt-1 text-[11px] text-foreground/40">{job.jobType.replaceAll("_", " ")}</p>
                    </td>
                    <td data-label="Model / prompt" className="px-4 py-3 text-foreground/75">
                      <span className="block max-w-[180px] truncate" title={job.modelName ?? ""}>
                        {job.modelName ?? "—"}
                      </span>
                      <span className="block max-w-[180px] truncate text-[11px] text-foreground/40" title={job.promptCode ?? ""}>
                        {job.promptCode ? `${job.promptCode} · v${job.promptVersion ?? "?"}` : "—"}
                      </span>
                    </td>
                    <td data-label="Tokens" className="px-4 py-3 text-foreground/75">
                      <span>{job.tokensTotal.toLocaleString()}</span>
                      <span className="block text-[11px] text-foreground/40">
                        {job.tokensInput.toLocaleString()} in / {job.tokensOutput.toLocaleString()} out
                      </span>
                    </td>
                    <td data-label="Progress" className="px-4 py-3 text-foreground/75">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-foreground/10">
                        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }} />
                      </div>
                      <span className="mt-1 block text-[11px] text-foreground/40">
                        {job.progress}% · {job.attempts} attempt{job.attempts === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td data-label="Created" className="px-4 py-3 text-xs text-foreground/60">{formatDate(job.createdAt)}</td>
                    <td data-label="Started / completed" className="px-4 py-3 text-xs text-foreground/60">
                      <span className="block">{formatDate(job.startedAt)}</span>
                      <span className="block">{formatDate(job.completedAt)}</span>
                    </td>
                    <td data-label="Error details" className="max-w-[260px] px-4 py-3 text-xs text-foreground/60">
                      {job.errorDetails ? (
                        <span className="block break-words text-rose-300" title={job.errorDetails}>
                          {job.errorDetails.slice(0, 140)}
                          {job.errorDetails.length > 140 ? "…" : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-foreground/55">
          <span>
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} jobs
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={pagination.page <= 1}
              className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
              disabled={pagination.page >= pagination.totalPages}
              className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </DeveloperCard>
  );
}
