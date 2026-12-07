"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { Modal } from "@/components/shared/Modal";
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
type RoleOption = { id: string; code: string; name: string };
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
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [roleOptionsError, setRoleOptionsError] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [rolesSaving, setRolesSaving] = useState(false);
  const [rolesMessage, setRolesMessage] = useState<Message>(null);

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

  useEffect(() => {
    if (!detail) return;
    let active = true;
    fetch("/api/developer/roles?pageSize=100", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as {
          ok?: boolean;
          items?: RoleOption[];
          error?: { message?: string };
        };
        if (!response.ok || data.ok === false || !data.items) {
          throw new Error(
            response.status === 403
              ? "You do not have permission to manage roles."
              : data.error?.message ?? "Unable to load roles.",
          );
        }
        if (!active) return;
        setRoleOptions(data.items);
        setRoleOptionsError("");
      })
      .catch((caught) => {
        if (!active) return;
        setRoleOptions([]);
        setRoleOptionsError(caught instanceof Error ? caught.message : "Unable to load roles.");
      });
    return () => {
      active = false;
    };
  }, [detail]);

  async function openDetail(id: string) {
    setMessage(null);
    setRolesMessage(null);
    setRoleOptionsError("");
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
      setSelectedRoles(data.user.roles ?? []);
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

  async function saveRoles() {
    if (!detail || !ready || rolesSaving) return;
    if (selectedRoles.length === 0) {
      setRolesMessage({ tone: "error", text: "Select at least one role." });
      return;
    }
    setRolesSaving(true);
    setRolesMessage(null);
    try {
      const result = await patch(`/api/developer/users/${encodeURIComponent(detail.id)}/roles`, {
        roleCodes: selectedRoles,
      });
      if (!result.ok) {
        setRolesMessage({ tone: "error", text: result.error?.message ?? "Unable to update roles." });
        return;
      }
      const updated = result.user as Detail | undefined;
      if (updated) setDetail(updated);
      setRolesMessage({ tone: "success", text: "Roles updated." });
      await load();
    } catch (caught) {
      setRolesMessage({
        tone: "error",
        text: caught instanceof Error ? caught.message : "Unable to update roles.",
      });
    } finally {
      setRolesSaving(false);
    }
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

  const rolesDirty = detail
    ? [...selectedRoles].sort().join("|") !== [...(detail.roles ?? [])].sort().join("|")
    : false;

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
        <label className="relative w-full min-w-0 flex-1 basis-full sm:w-auto sm:min-w-[220px] sm:basis-auto">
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
          className="min-w-0 max-w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground"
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
            <table className="responsive-table w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-white/[0.04] text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  <th className="px-4 py-3">Account</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((user) => (
                  <tr key={user.id} className="hover:bg-white/[0.03]">
                    <td data-label="Account" className="px-4 py-3">
                      <button type="button" onClick={() => void openDetail(user.id)} className="font-medium text-foreground hover:text-emerald-200">{user.fullName || "Unnamed account"}</button>
                      <p className="text-xs text-foreground/45">{user.email}</p>
                    </td>
                    <td data-label="Roles" className="px-4 py-3 text-foreground/60">{(user.roles ?? []).join(", ") || "—"}</td>
                    <td data-label="Status" className="px-4 py-3"><span className="rounded-full border border-foreground/15 px-2.5 py-1 text-xs capitalize text-foreground/70">{user.status}</span></td>
                    <td data-label="Actions" className="px-4 py-3 text-right">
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
        <Modal onClose={() => setDetail(null)}>
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-6">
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

            <div className="mt-5 rounded-xl border border-foreground/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground/80">Role assignments</h3>
                <span className="text-xs text-foreground/45">
                  {selectedRoles.length} selected
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-foreground/50">
                Choose the roles this account should hold. Role changes apply immediately and are audited.
              </p>

              {roleOptionsError ? (
                <div className="mt-3">
                  <Alert tone="error">{roleOptionsError}</Alert>
                </div>
              ) : roleOptions.length === 0 ? (
                <p className="mt-3 text-xs text-foreground/45">Loading roles…</p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {roleOptions.map((role) => {
                    const checked = selectedRoles.includes(role.code);
                    return (
                      <label
                        key={role.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition ${
                          checked
                            ? "border-emerald-400/30 bg-emerald-400/10"
                            : "border-foreground/10 bg-foreground/[0.03] hover:border-foreground/25"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            setSelectedRoles((current) =>
                              event.target.checked
                                ? [...new Set([...current, role.code])]
                                : current.filter((code) => code !== role.code),
                            )
                          }
                          className="mt-0.5 size-4 shrink-0 rounded border-foreground/30 accent-emerald-400"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground/85">{role.name}</span>
                          <span className="block truncate font-mono text-[10px] text-foreground/40">{role.code}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              {rolesMessage && (
                <p
                  role="status"
                  className={`mt-3 text-xs ${rolesMessage.tone === "error" ? "text-rose-300" : "text-emerald-300"}`}
                >
                  {rolesMessage.text}
                </p>
              )}

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => void saveRoles()}
                  disabled={!ready || rolesSaving || !rolesDirty || Boolean(roleOptionsError)}
                  className="rounded-lg bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-foreground disabled:opacity-40"
                >
                  {rolesSaving ? "Saving roles…" : "Save roles"}
                </button>
              </div>
            </div>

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
        </Modal>
      )}
    </div>
  );
}
