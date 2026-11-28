"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { Pagination } from "@/lib/developer/dto";
import { RefreshCw, Search, ShieldBan, ShieldCheck, X } from "lucide-react";

type UserRow = {
  id: string;
  email: string;
  fullName?: string | null;
  status: string;
  roles?: string[];
  children?: Array<{ id: string; username?: string }>;
  deletionRequests?: Array<{ id: string; status: string; reason?: string }>;
};
type Detail = UserRow & Record<string, unknown>;
type Message = { tone: "success" | "error"; text: string } | null;

export function UserManager() {
  const { patch, ready, csrfError } = useAuthFetch();
  const [items, setItems] = useState<UserRow[]>([]);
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
      const response = await fetch(`/api/developer/users?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        items?: UserRow[];
        pagination?: Pagination;
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load users.");
      }
      setItems(data.items);
      setPagination(data.pagination ?? { page: 1, pageSize: 20, total: 0, totalPages: 1 });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load users.");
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
      const response = await fetch(`/api/developer/users/${encodeURIComponent(id)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as { ok?: boolean; user?: Detail; error?: { message?: string } };
      if (!response.ok || data.ok === false || !data.user) {
        throw new Error(data.error?.message ?? "Unable to load account details.");
      }
      setDetail(data.user);
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Unable to load account." });
    }
  }

  async function setStatus(user: UserRow, status: "active" | "suspended") {
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await patch(`/api/developer/users/${encodeURIComponent(user.id)}/status`, { status });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to update account status." });
      return;
    }
    setMessage({ tone: "success", text: `Account ${status}.` });
    await load();
  }

  async function decideDeletion(requestId: string, decision: "approved" | "rejected") {
    if (!detail || !ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await patch(
      `/api/developer/users/${encodeURIComponent(detail.id)}/deletion-requests/${encodeURIComponent(requestId)}`,
      { decision },
    );
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to process request." });
      return;
    }
    setMessage({ tone: "success", text: `Deletion request ${decision}.` });
    setDetail(null);
    await load();
  }

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/35" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search email or name…"
            className="w-full rounded-xl border border-foreground/15 bg-card py-2.5 pl-10 pr-3 text-sm text-foreground outline-none focus:border-emerald-400/50"
          />
        </label>
        <select
          value={filter}
          onChange={(event) => { setFilter(event.target.value); setPage(1); }}
          aria-label="Filter by status"
          className="rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="pending">Pending</option>
          <option value="inactive">Inactive</option>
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
          <div className="p-5"><DeveloperEmptyState title="No accounts found" description="Adjust your search or filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-white/[0.04] text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  <th className="px-4 py-3">Account</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((user) => (
                  <tr key={user.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => void openDetail(user.id)} className="font-medium text-foreground hover:text-emerald-200">{user.fullName || "Unnamed account"}</button>
                      <p className="text-xs text-foreground/45">{user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-foreground/60">{(user.roles ?? []).join(", ") || "—"}</td>
                    <td className="px-4 py-3"><span className="rounded-full border border-foreground/15 px-2.5 py-1 text-xs capitalize text-foreground/70">{user.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          disabled={!ready || busy}
                          onClick={() => void setStatus(user, user.status === "suspended" ? "active" : "suspended")}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70 disabled:opacity-40"
                        >
                          {user.status === "suspended" ? <ShieldCheck className="size-3.5" aria-hidden /> : <ShieldBan className="size-3.5" aria-hidden />}
                          {user.status === "suspended" ? "Restore" : "Suspend"}
                        </button>
                      </div>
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
          <span>Page {pagination.page} of {pagination.totalPages} · {pagination.total} accounts</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40">Previous</button>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-foreground/15 px-3 py-2 disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">{String(detail.fullName ?? "Account")}</h2>
                <p className="text-sm text-foreground/50">{detail.email}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Close" className="rounded-lg border border-foreground/15 p-2 text-foreground/60"><X className="size-4" aria-hidden /></button>
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-foreground/10 p-3"><dt className="text-xs text-foreground/45">Status</dt><dd className="text-sm text-foreground/85">{detail.status}</dd></div>
              <div className="rounded-xl border border-foreground/10 p-3"><dt className="text-xs text-foreground/45">Roles</dt><dd className="text-sm text-foreground/85">{(detail.roles ?? []).join(", ") || "—"}</dd></div>
              <div className="rounded-xl border border-foreground/10 p-3"><dt className="text-xs text-foreground/45">Children</dt><dd className="text-sm text-foreground/85">{(detail.children ?? []).length}</dd></div>
              <div className="rounded-xl border border-foreground/10 p-3"><dt className="text-xs text-foreground/45">Deletion requests</dt><dd className="text-sm text-foreground/85">{(detail.deletionRequests ?? []).length}</dd></div>
            </dl>
            {(detail.deletionRequests ?? []).length > 0 && (
              <div className="mt-5 space-y-3">
                <h3 className="text-sm font-semibold text-foreground/80">Deletion requests</h3>
                {detail.deletionRequests?.map((request) => (
                  <div key={request.id} className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-3">
                    <p className="text-xs text-foreground/50">Status: {request.status}</p>
                    {request.reason && <p className="mt-1 text-sm text-foreground/75">{request.reason}</p>}
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={!ready || busy}
                        onClick={() => void decideDeletion(request.id, "approved")}
                        className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-40"
                      >
                        Approve and delete
                      </button>
                      <button
                        type="button"
                        disabled={!ready || busy}
                        onClick={() => void decideDeletion(request.id, "rejected")}
                        className="rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70 disabled:opacity-40"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
