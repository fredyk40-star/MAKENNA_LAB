"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert, TextInput } from "@/components/auth/AuthFields";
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
type ClassOption = { id: string; code: string; name: string };
type Message = { tone: "success" | "error"; text: string } | null;

const CREATABLE_ROLES = new Set(["super_admin", "admin", "teacher", "parent"]);

export function UserManager() {
  const { post, patch, ready, csrfError } = useAuthFetch();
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [roleOptionsError, setRoleOptionsError] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [rolesSaving, setRolesSaving] = useState(false);
  const [rolesMessage, setRolesMessage] = useState<Message>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createMessage, setCreateMessage] = useState<Message>(null);
  const [classOptions, setClassOptions] = useState<ClassOption[]>([]);
  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    roleCodes: ["teacher"] as string[],
    classIds: [] as string[],
    password: "",
    confirmPassword: "",
  });

  const createRoles = roleOptions.filter((r) => CREATABLE_ROLES.has(r.code));
  const isSuperAdminOnly = createForm.roleCodes.length === 1 && createForm.roleCodes[0] === "super_admin";
  const needsTeacherClass = createForm.roleCodes.includes("teacher");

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
      setSelectedIds((current) => current.filter((id) => data.items!.some((row) => row.id === id)));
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
    if (!detail && !createOpen) return;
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
  }, [detail, createOpen]);

  useEffect(() => {
    if (!createOpen) return;
    let active = true;
    fetch("/api/developer/classes?pageSize=100", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as { ok?: boolean; items?: ClassOption[] };
        if (!active) return;
        if (response.ok && data.ok !== false && data.items) setClassOptions(data.items);
      })
      .catch(() => {
        if (active) setClassOptions([]);
      });
    return () => {
      active = false;
    };
  }, [createOpen]);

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

  async function bulkStatus(action: "suspend" | "activate") {
    if (!ready || bulkBusy || selectedIds.length === 0) return;
    const verb = action === "suspend" ? "Suspend" : "Activate";
    if (!window.confirm(`${verb} ${selectedIds.length} selected account(s)?`)) return;
    setBulkBusy(true);
    setMessage(null);
    const result = await post("/api/developer/users/bulk", { action, ids: selectedIds });
    setBulkBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? `Unable to ${action} the selected accounts.` });
      return;
    }
    setMessage({ tone: "success", text: `${verb}: ${typeof result.affected === "number" ? result.affected : selectedIds.length} account(s) updated.` });
    setSelectedIds([]);
    await load();
  }

  function toggleRow(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function toggleAll() {
    setSelectedIds((current) => current.length === items.length ? [] : items.map((row) => row.id));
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

  function toggleCreateRole(code: string) {
    setCreateForm((current) => {
      const has = current.roleCodes.includes(code);
      let next = has ? current.roleCodes.filter((r) => r !== code) : [...current.roleCodes, code];
      if (code === "super_admin" && !has) next = ["super_admin"];
      if (code !== "super_admin" && next.includes("super_admin")) next = next.filter((r) => r !== "super_admin");
      return { ...current, roleCodes: next };
    });
  }

  function toggleCreateClass(id: string) {
    setCreateForm((current) => ({
      ...current,
      classIds: current.classIds.includes(id) ? current.classIds.filter((v) => v !== id) : [...current.classIds, id],
    }));
  }

  async function createManagedUser() {
    if (!ready || createBusy) return;
    setCreateBusy(true);
    setCreateMessage(null);
    const isSuperAdminOnly = createForm.roleCodes.length === 1 && createForm.roleCodes[0] === "super_admin";
    const payload: Record<string, unknown> = {
      fullName: createForm.fullName.trim(),
      email: createForm.email.trim(),
      roleCodes: createForm.roleCodes,
      classIds: createForm.classIds,
    };
    if (!isSuperAdminOnly) {
      payload.password = createForm.password;
      payload.confirmPassword = createForm.confirmPassword;
    }
    const result = await post("/api/developer/users", payload);
    setCreateBusy(false);
    if (!result.ok) {
      setCreateMessage({ tone: "error", text: result.error?.message ?? "Unable to create account." });
      return;
    }
    const user = (result.data as { user?: { email?: string; setupLinkSent?: boolean; emailDelivered?: boolean } })?.user;
    const note = user?.setupLinkSent
      ? user.emailDelivered
        ? `Super admin account created for ${user.email ?? "the user"}. A one-time setup email was sent.`
        : `Super admin account created for ${user.email ?? "the user"}, but the setup email could not be delivered.`
      : `Account created for ${user?.email ?? "the user"}.`;
    setMessage({ tone: "success", text: note });
    setCreateOpen(false);
    setCreateForm({ fullName: "", email: "", roleCodes: ["teacher"], classIds: [], password: "", confirmPassword: "" });
    await load();
  }

  const rolesDirty = detail
    ? [...selectedRoles].sort().join("|") !== [...(detail.roles ?? [])].sort().join("|")
    : false;

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-foreground/80">Accounts & access</p>
          <p className="text-xs text-foreground/45">Create staff/admin accounts and assign roles without CLI scripts.</p>
        </div>
        <button
          type="button"
          onClick={() => { setCreateMessage(null); setCreateOpen(true); }}
          className="inline-flex items-center justify-center rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-foreground"
        >
          Create account
        </button>
      </div>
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

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-3">
          <span className="text-sm font-medium text-foreground/80">{selectedIds.length} selected</span>
          <button type="button" disabled={!ready || bulkBusy} onClick={() => void bulkStatus("suspend")} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-600 disabled:opacity-40">
            <ShieldBan className="size-3.5" aria-hidden /> {bulkBusy ? "Working…" : "Suspend selected"}
          </button>
          <button type="button" disabled={!ready || bulkBusy} onClick={() => void bulkStatus("activate")} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-600 disabled:opacity-40">
            <ShieldCheck className="size-3.5" aria-hidden /> {bulkBusy ? "Working…" : "Activate selected"}
          </button>
          <button type="button" onClick={() => setSelectedIds([])} className="ml-auto text-xs text-foreground/50 underline">Clear selection</button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-foreground/10 bg-card">
        {loading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-10 animate-pulse rounded-lg bg-foreground/5" />)}</div>
        ) : items.length === 0 ? (
          <div className="p-5"><DeveloperEmptyState title="No accounts found" description="Adjust your search or filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-card text-xs uppercase tracking-wide text-foreground/45">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Select all accounts on this page" checked={items.length > 0 && selectedIds.length === items.length} onChange={toggleAll} className="size-4 accent-emerald-400" />
                  </th>
                  <th className="px-4 py-3">Account</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((user) => (
                  <tr key={user.id} className="hover:bg-surface">
                    <td data-label="Select" className="px-4 py-3 align-top">
                      <input type="checkbox" aria-label={`Select ${user.email}`} checked={selectedIds.includes(user.id)} onChange={() => toggleRow(user.id)} className="size-4 accent-emerald-400" />
                    </td>
                    <td data-label="Account" className="px-4 py-3">
                      <button type="button" onClick={() => void openDetail(user.id)} className="font-medium text-foreground hover:text-emerald-600">{user.fullName || "Unnamed account"}</button>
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

      {createOpen && (
      <Modal onClose={() => { if (!createBusy) setCreateOpen(false); }}>
        <div className="max-h-[calc(100dvh-4rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Create account</h2>
              <p className="text-sm text-foreground/50">Provision a developer-managed staff or administrator account.</p>
            </div>
            <button type="button" onClick={() => setCreateOpen(false)} disabled={createBusy} aria-label="Close" className="rounded-lg border border-foreground/15 p-2 text-foreground/60 disabled:opacity-40"><X className="size-4" aria-hidden /></button>
          </div>

          {createMessage && <Alert tone={createMessage.tone}>{createMessage.text}</Alert>}
          <p className="mt-4 text-xs text-foreground/50">
            Super admin accounts receive a one-time setup email for password and authenticator enrolment. Teacher, admin and parent accounts are created active with the password you set.
          </p>

          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-foreground/60">Full name</span>
              <input value={createForm.fullName} onChange={(event) => setCreateForm((current) => ({ ...current, fullName: event.target.value }))} className="w-full rounded-xl border border-foreground/15 bg-background px-3 py-2.5 text-sm text-foreground outline-none" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-foreground/60">Email</span>
              <input type="email" value={createForm.email} onChange={(event) => setCreateForm((current) => ({ ...current, email: event.target.value }))} className="w-full rounded-xl border border-foreground/15 bg-background px-3 py-2.5 text-sm text-foreground outline-none" />
            </label>

            <div>
              <p className="mb-2 text-xs font-medium text-foreground/60">Roles</p>
              {roleOptionsError ? (
                <Alert tone="error">{roleOptionsError}</Alert>
              ) : createRoles.length === 0 ? (
                <p className="text-xs text-foreground/45">No creatable roles loaded.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {createRoles.map((role) => {
                    const checked = createForm.roleCodes.includes(role.code);
                    return (
                      <label key={role.code} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition ${checked ? 'border-emerald-400/30 bg-emerald-400/10' : 'border-foreground/10 bg-foreground/[0.03] hover:border-foreground/25'}`}>
                        <input type="checkbox" checked={checked} onChange={() => toggleCreateRole(role.code)} className="mt-0.5 size-4 shrink-0 rounded border-foreground/30 accent-emerald-400" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground/85">{role.name}</span>
                          <span className="block truncate font-mono text-[10px] text-foreground/40">{role.code}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              <p className="mt-2 text-[11px] text-foreground/40">Super admin accounts cannot be combined with other roles and use the secure setup link.</p>
            </div>

            {needsTeacherClass && (
              <div>
                <p className="mb-2 text-xs font-medium text-foreground/60">Teacher classes</p>
                {classOptions.length === 0 ? (
                  <p className="text-xs text-foreground/45">No classes loaded yet. Create classes first, then assign the teacher.</p>
                ) : (
                  <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-foreground/10 p-3">
                    {classOptions.map((schoolClass) => (
                      <label key={schoolClass.id} className="flex items-center gap-2 text-xs text-foreground/75">
                        <input type="checkbox" checked={createForm.classIds.includes(schoolClass.id)} onChange={() => toggleCreateClass(schoolClass.id)} className="size-3.5" />
                        <span>{schoolClass.name} <span className="text-foreground/40">({schoolClass.code})</span></span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!isSuperAdminOnly && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-foreground/60">Password</span>
                  <TextInput type="password" value={createForm.password} onChange={(event) => setCreateForm((current) => ({ ...current, password: event.target.value }))} autoComplete="new-password" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-foreground/60">Confirm password</span>
                  <TextInput type="password" value={createForm.confirmPassword} onChange={(event) => setCreateForm((current) => ({ ...current, confirmPassword: event.target.value }))} autoComplete="new-password" />
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} disabled={createBusy} className="rounded-lg border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/70 disabled:opacity-40">Cancel</button>
              <button type="button" onClick={() => void createManagedUser()} disabled={!ready || createBusy || createForm.roleCodes.length === 0 || (needsTeacherClass && createForm.classIds.length === 0)} className="rounded-lg bg-linear-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-foreground disabled:opacity-40">
                {createBusy ? 'Creating...' : isSuperAdminOnly ? 'Create & send setup link' : 'Create account'}
              </button>
            </div>
          </div>
        </div>
      </Modal>
      )}

      {detail && (
        <Modal onClose={() => setDetail(null)}>
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-4 sm:p-6">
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
                  className={`mt-3 text-xs ${rolesMessage.tone === "error" ? "text-rose-600" : "text-emerald-600"}`}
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
