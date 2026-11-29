"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { Modal } from "@/components/shared/Modal";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { Pagination } from "@/lib/developer/dto";
import { Pause, Play, RefreshCw, Search, X } from "lucide-react";

type StudentRow = {
  id: string;
  username: string | null;
  fullName?: string | null;
  firstName?: string;
  lastName?: string | null;
  ageGroupCode?: string | null;
  status: string;
  schoolClass?: string | null;
};
type Detail = StudentRow & Record<string, unknown>;
type Message = { tone: "success" | "error"; text: string } | null;

export function StudentManager() {
  const { patch, ready, csrfError } = useAuthFetch();
  const [items, setItems] = useState<StudentRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (debounced) params.set("search", debounced);
    if (filter) params.set("filter", filter);
    try {
      const response = await fetch(`/api/developer/students?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean; items?: StudentRow[]; pagination?: Pagination; error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load students.");
      }
      setItems(data.items);
      setPagination(data.pagination ?? { page: 1, pageSize: 20, total: 0, totalPages: 1 });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load students.");
    } finally {
      setLoading(false);
    }
  }, [debounced, filter, page]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function openDetail(id: string) {
    setMessage(null);
    try {
      const response = await fetch(`/api/developer/students/${encodeURIComponent(id)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as { ok?: boolean; student?: Detail; error?: { message?: string } };
      if (!response.ok || data.ok === false || !data.student) {
        throw new Error(data.error?.message ?? "Unable to load student details.");
      }
      setDetail(data.student);
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Unable to load student." });
    }
  }

  async function setStatus(student: StudentRow, status: "active" | "paused") {
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await patch(`/api/developer/students/${encodeURIComponent(student.id)}/status`, { status });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to update student status." });
      return;
    }
    setMessage({ tone: "success", text: status === "paused" ? "Student paused and sessions revoked." : "Student restored." });
    await load();
  }

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search students</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, username or class…"
            className="w-full rounded-xl border border-foreground/15 bg-card py-2.5 pl-10 pr-3 text-sm text-foreground outline-none focus:border-emerald-400/50"
          />
        </label>
        <select
          value={filter}
          onChange={(event) => { setFilter(event.target.value); setPage(1); }}
          aria-label="Filter by age group"
          className="rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground"
        >
          <option value="">All age groups</option>
          {["young", "middle", "older", "young_learners", "middle_learners", "older_learners"].map((value) => (
            <option key={value} value={value}>{value.replaceAll("_", " ")}</option>
          ))}
        </select>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-sm text-foreground/70">
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="overflow-hidden rounded-2xl border border-foreground/10 bg-white/[0.03]">
        {loading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-10 animate-pulse rounded-lg bg-foreground/5" />)}</div>
        ) : items.length === 0 ? (
          <div className="p-5"><DeveloperEmptyState title="No students found" description="Adjust your search or age-group filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-white/[0.04] text-xs uppercase tracking-wide text-foreground/45">
                <tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Age group</th><th className="px-4 py-3">Class</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((student) => (
                  <tr key={student.id} className="hover:bg-white/[0.03]">
                    <td data-label="Student" className="px-4 py-3">
                      <button type="button" onClick={() => void openDetail(student.id)} className="font-medium text-foreground hover:text-emerald-200">
                        {student.fullName || `${student.firstName ?? ""} ${student.lastName ?? ""}`.trim() || student.username || "Student"}
                      </button>
                      <p className="text-xs text-foreground/45">{student.username ? `@${student.username}` : "No username"}</p>
                    </td>
                    <td data-label="Age group" className="px-4 py-3 text-foreground/60">{student.ageGroupCode ?? "—"}</td>
                    <td data-label="Class" className="px-4 py-3 text-foreground/60">{student.schoolClass ?? "—"}</td>
                    <td data-label="Status" className="px-4 py-3"><span className="rounded-full border border-foreground/15 px-2.5 py-1 text-xs capitalize text-foreground/70">{student.status}</span></td>
                    <td data-label="Actions" className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={!ready || busy}
                        onClick={() => void setStatus(student, student.status === "paused" ? "active" : "paused")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70 disabled:opacity-40"
                      >
                        {student.status === "paused" ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
                        {student.status === "paused" ? "Restore" : "Pause"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-foreground/55">
          <span>Page {pagination.page} of {pagination.totalPages} · {pagination.total} students</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40">Previous</button>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {detail && (
        <Modal onClose={() => setDetail(null)}>
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">{String(detail.fullName ?? detail.firstName ?? detail.username ?? "Student")}</h2>
                <p className="text-sm text-foreground/50">{detail.username ? `@${detail.username}` : "No username"}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Close" className="rounded-lg border border-foreground/15 p-2 text-foreground/60"><X className="size-4" aria-hidden /></button>
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              {([
                ["Status", detail.status],
                ["Age group", detail.ageGroupCode ?? "—"],
                ["Level", detail.level ?? "—"],
                ["XP", detail.xpTotal ?? "—"],
                ["Stars", detail.stars ?? "—"],
                ["Achievements", Array.isArray(detail.achievements) ? detail.achievements.length : "—"],
              ] as Array<[string, unknown]>).map(([label, value]) => (
                <div key={label} className="rounded-xl border border-foreground/10 p-3">
                  <dt className="text-xs text-foreground/45">{label}</dt>
                  <dd className="text-sm text-foreground/85">{String(value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Modal>
      )}
    </div>
  );
}
