"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { Modal } from "@/components/shared/Modal";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { Pagination } from "@/lib/developer/dto";
import { Check, Inbox, KeyRound, Pause, Play, Plus, RefreshCw, Search, X } from "lucide-react";

type StudentRow = {
  id: string;
  username: string | null;
  fullName?: string | null;
  firstName?: string;
  lastName?: string | null;
  ageGroupCode?: string | null;
  ageYears?: number;
  gender?: string | null;
  status: string;
  schoolClass?: string | null;
};
type Detail = StudentRow & Record<string, unknown>;
type Message = { tone: "success" | "error"; text: string } | null;
type SchoolClass = { id: string; name: string; levelName: string | null };
type CreatedChild = {
  username: string;
  firstName: string;
  parentEmail: string;
  emailDelivered: boolean;
  pinPreview?: string;
};
type PinReset = {
  username: string;
  parentEmail: string;
  emailDelivered: boolean;
  pinPreview?: string;
};
type ChildRequest = {
  id: string;
  fullName: string;
  gender: string;
  ageYears: number;
  classId: string | null;
  className: string;
  status: "pending" | "approved" | "rejected";
  parentName: string;
  parentEmail: string;
  createdAt: string;
};

const emptyForm = {
  fullName: "",
  gender: "male",
  age: "",
  classId: "",
  parentName: "",
  parentEmail: "",
};

export function StudentManager() {
  const { post, patch, ready, csrfError } = useAuthFetch();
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classesError, setClassesError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedChild | null>(null);
  const [pinReset, setPinReset] = useState<PinReset | null>(null);
  const [resettingPin, setResettingPin] = useState(false);
  const [requests, setRequests] = useState<ChildRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState("");
  const [activeRequest, setActiveRequest] = useState<ChildRequest | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [rejecting, setRejecting] = useState(false);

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
      setSelectedIds((current) => current.filter((id) => data.items!.some((row) => row.id === id)));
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

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true);
    setRequestsError("");
    try {
      const response = await fetch("/api/developer/child-requests", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean; items?: ChildRequest[]; error?: { message?: string };
      };
      if (!response.ok || !data.items) {
        throw new Error(data.error?.message ?? "Unable to load child account requests.");
      }
      setRequests(data.items);
    } catch (caught) {
      setRequestsError(caught instanceof Error ? caught.message : "Unable to load child account requests.");
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadRequests());
  }, [loadRequests]);

  async function loadClasses() {
    setClassesError("");
    if (classes.length > 0) return;
    try {
      const response = await fetch("/api/developer/students/classes", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as { ok?: boolean; classes?: SchoolClass[]; error?: { message?: string } };
      if (!response.ok || !data.classes) {
        throw new Error(data.error?.message ?? "Unable to load classes.");
      }
      setClasses(data.classes);
    } catch (caught) {
      setClassesError(caught instanceof Error ? caught.message : "Unable to load classes.");
    }
  }

  function closeCreate() {
    setCreateOpen(false);
    setActiveRequest(null);
    setShowReject(false);
    setRejectNote("");
  }

  async function openCreate() {
    setCreateOpen(true);
    setActiveRequest(null);
    setShowReject(false);
    setRejectNote("");
    setCreated(null);
    setForm(emptyForm);
    setFormErrors({});
    await loadClasses();
  }

  function openRequest(request: ChildRequest) {
    setCreateOpen(true);
    setActiveRequest(request);
    setShowReject(false);
    setRejectNote("");
    setCreated(null);
    setForm({
      fullName: request.fullName,
      gender: request.gender,
      age: String(request.ageYears),
      classId: request.classId ?? "",
      parentName: request.parentName,
      parentEmail: request.parentEmail,
    });
    setFormErrors({});
    void loadClasses();
  }

  async function submitChild(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || creating) return;
    if (!form.classId) {
      setFormErrors({ classId: "Choose a class." });
      setMessage({ tone: "error", text: "Choose a class before creating the account." });
      return;
    }
    setCreating(true);
    setFormErrors({});
    const result = activeRequest
      ? await post(`/api/developer/child-requests/${encodeURIComponent(activeRequest.id)}/approve`, {
          fullName: form.fullName,
          gender: form.gender,
          age: Number(form.age),
          classId: form.classId,
        })
      : await post("/api/developer/students", {
          ...form,
          age: Number(form.age),
        });
    setCreating(false);
    if (!result.ok) {
      setFormErrors((result.error?.fields ?? {}) as Record<string, string>);
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to create the child account." });
      return;
    }
    const child = result.child as CreatedChild | undefined;
    if (child) setCreated(child);
    if (activeRequest) {
      setRequests((current) => current.filter((item) => item.id !== activeRequest.id));
      setActiveRequest(null);
      setShowReject(false);
    }
    setForm(emptyForm);
    setMessage({
      tone: "success",
      text: activeRequest
        ? "Request approved. Child account created and login details sent to the parent."
        : "Child account created. Login details were sent to the parent.",
    });
    await Promise.all([load(), loadRequests()]);
  }

  async function rejectRequest() {
    if (!activeRequest || !ready || rejecting) return;
    setRejecting(true);
    setMessage(null);
    const result = await post(`/api/developer/child-requests/${encodeURIComponent(activeRequest.id)}/reject`, {
      note: rejectNote.trim() || undefined,
    });
    setRejecting(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to reject the request." });
      return;
    }
    setRequests((current) => current.filter((item) => item.id !== activeRequest.id));
    closeCreate();
    setMessage({
      tone: "success",
      text: "Request rejected. The parent will see the decision on the Child portal page.",
    });
  }

  async function openDetail(id: string) {
    setMessage(null);
    setPinReset(null);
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

  async function resetPin() {
    if (!detail || !ready || resettingPin) return;
    setResettingPin(true);
    setMessage(null);
    const result = await post(
      `/api/developer/students/${encodeURIComponent(detail.id)}/reset-pin`,
      {},
    );
    setResettingPin(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to reset the PIN." });
      return;
    }
    const reset = result.reset as PinReset | undefined;
    if (reset) setPinReset(reset);
    setMessage({
      tone: "success",
      text: reset?.emailDelivered
        ? "New PIN emailed to the parent. Existing child sessions were signed out."
        : "New PIN generated. Share it with the parent.",
    });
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

  async function bulkStatus(action: "pause" | "restore") {
    if (!ready || bulkBusy || selectedIds.length === 0) return;
    const verb = action === "pause" ? "Pause" : "Restore";
    if (!window.confirm(`${verb} ${selectedIds.length} selected student(s)?`)) return;
    setBulkBusy(true);
    setMessage(null);
    const result = await post("/api/developer/students/bulk", { action, ids: selectedIds });
    setBulkBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? `Unable to ${action} the selected students.` });
      return;
    }
    setMessage({ tone: "success", text: `${verb}: ${typeof result.affected === "number" ? result.affected : selectedIds.length} student(s) updated.` });
    setSelectedIds([]);
    await load();
  }

  function toggleRow(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function toggleAll() {
    setSelectedIds((current) => current.length === items.length ? [] : items.map((row) => row.id));
  }

  return (
    <div className="space-y-5">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <DeveloperCsrfNotice csrfError={csrfError} />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
        <label className="relative w-full min-w-0 flex-1 basis-full sm:w-auto sm:min-w-[220px] sm:basis-auto">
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
          className="min-w-0 max-w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground"
        >
          <option value="">All age groups</option>
          {["young", "middle", "older", "young_learners", "middle_learners", "older_learners"].map((value) => (
            <option key={value} value={value}>{value.replaceAll("_", " ")}</option>
          ))}
        </select>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-foreground/15 bg-foreground/5 px-3 py-2.5 text-sm text-foreground/70">
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </button>
        <button
          type="button"
          onClick={() => void openCreate()}
          className="inline-flex items-center gap-2 rounded-xl border border-card-border bg-surface px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface"
        >
          <Plus className="size-4" aria-hidden /> Create child account
        </button>
      </div>

      <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-600">
              <Inbox className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-semibold text-foreground">Child account requests</p>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-foreground/55">
                Parents submit these from the Child portal page. Open a request to review the prefilled details, then
                create the account or reject it with a reason.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {requests.length > 0 && (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-600">
                {requests.length} waiting
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadRequests()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/65"
            >
              <RefreshCw className={`size-3.5 ${requestsLoading ? "animate-spin" : ""}`} aria-hidden /> Refresh
            </button>
          </div>
        </div>

        {requestsError && <p className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-600">{requestsError}</p>}

        {requestsLoading ? (
          <div className="mt-4 space-y-2">
            {Array.from({ length: 2 }, (_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-foreground/5" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-foreground/15 px-3 py-3 text-xs text-foreground/50">
            <Check className="size-4 text-emerald-600" aria-hidden /> No pending requests. New parent submissions appear here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-foreground/10 rounded-xl border border-foreground/10 bg-surface">
            {requests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {request.fullName}
                    <span className="ml-2 text-xs font-normal text-foreground/45">
                      {request.className} · {request.gender} · age {request.ageYears}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-foreground/50">
                    {request.parentName} · {request.parentEmail} ·{" "}
                    {new Date(request.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openRequest(request)}
                  className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-600"
                >
                  Review request
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-3">
          <span className="text-sm font-medium text-foreground/80">{selectedIds.length} selected</span>
          <button type="button" disabled={!ready || bulkBusy} onClick={() => void bulkStatus("pause")} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-600 disabled:opacity-40">
            <Pause className="size-3.5" aria-hidden /> {bulkBusy ? "Working…" : "Pause selected"}
          </button>
          <button type="button" disabled={!ready || bulkBusy} onClick={() => void bulkStatus("restore")} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-600 disabled:opacity-40">
            <Play className="size-3.5" aria-hidden /> {bulkBusy ? "Working…" : "Restore selected"}
          </button>
          <button type="button" onClick={() => setSelectedIds([])} className="ml-auto text-xs text-foreground/50 underline">Clear selection</button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-foreground/10 bg-card">
        {loading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-10 animate-pulse rounded-lg bg-foreground/5" />)}</div>
        ) : items.length === 0 ? (
          <div className="p-5"><DeveloperEmptyState title="No students found" description="Adjust your search or age-group filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-foreground/10 bg-card text-xs uppercase tracking-wide text-foreground/45">
                <tr><th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select all students on this page" checked={items.length > 0 && selectedIds.length === items.length} onChange={toggleAll} className="size-4 accent-emerald-400" /></th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Age group</th><th className="px-4 py-3">Class</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((student) => (
                  <tr key={student.id} className="hover:bg-surface">
                    <td data-label="Select" className="px-4 py-3 align-top">
                      <input type="checkbox" aria-label={`Select ${student.fullName ?? student.username ?? "student"}`} checked={selectedIds.includes(student.id)} onChange={() => toggleRow(student.id)} className="size-4 accent-emerald-400" />
                    </td>
                    <td data-label="Student" className="px-4 py-3">
                      <button type="button" onClick={() => void openDetail(student.id)} className="font-medium text-foreground hover:text-emerald-600">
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

      {createOpen && (
        <Modal onClose={closeCreate} labelledBy="child-customization-title">
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-2xl overflow-y-auto rounded-3xl border border-card-border bg-surface p-4 text-foreground shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {activeRequest ? "Parent request" : "Child customization"}
                </p>
                <h2 id="child-customization-title" className="mt-1 text-xl font-semibold">
                  {activeRequest ? "Review child account request" : "Create a child account"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {activeRequest
                    ? `${activeRequest.parentName} · ${activeRequest.parentEmail}`
                    : "We generate a kid- ID and 8-digit PIN, then email both to the parent."}
                </p>
              </div>
              <button type="button" onClick={closeCreate} aria-label="Close" className="rounded-lg border border-card-border p-2 text-foreground">
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {created ? (
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-card-border bg-card p-5">
                  <p className="text-sm text-foreground">Account created for <span className="font-semibold text-foreground">{created.firstName}</span>.</p>
                  <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">Child ID</p>
                  <p className="font-mono text-2xl font-semibold text-foreground">{created.username}</p>
                  <p className="mt-3 text-sm text-foreground">
                    {created.emailDelivered
                      ? `The 8-digit PIN was emailed to ${created.parentEmail}.`
                      : `Email delivery is not configured, so share the PIN below with ${created.parentEmail}.`}
                  </p>
                  {!created.emailDelivered && created.pinPreview && (
                    <p className="mt-2 font-mono text-2xl font-semibold tracking-widest text-foreground">{created.pinPreview}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => { setCreated(null); setActiveRequest(null); setShowReject(false); setRejectNote(""); setForm(emptyForm); }} className="rounded-xl border border-card-border px-4 py-2.5 text-sm text-foreground">Create another</button>
                  <button type="button" onClick={closeCreate} className="rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background">Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitChild} className="mt-6 space-y-4" noValidate>
                {classesError && <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-600">{classesError}</p>}

                <label className="block space-y-2">
                  <span className="text-sm font-medium text-foreground">Child full name</span>
                  <input
                    value={form.fullName}
                    onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                    placeholder="e.g. Ama Mensah"
                    className="w-full rounded-xl border border-card-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-card-border"
                    required
                  />
                  {formErrors.fullName && <span className="text-xs text-rose-600">{formErrors.fullName}</span>}
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-foreground">Gender</span>
                    <select
                      value={form.gender}
                      onChange={(event) => setForm({ ...form, gender: event.target.value })}
                      className="w-full rounded-xl border border-card-border bg-surface px-4 py-3 text-sm text-foreground outline-none focus:border-card-border"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {formErrors.gender && <span className="text-xs text-rose-600">{formErrors.gender}</span>}
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-foreground">Age</span>
                    <input
                      type="number"
                      min={3}
                      max={18}
                      value={form.age}
                      onChange={(event) => setForm({ ...form, age: event.target.value })}
                      placeholder="e.g. 8"
                      className="w-full rounded-xl border border-card-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-card-border"
                      required
                    />
                    {formErrors.age && <span className="text-xs text-rose-600">{formErrors.age}</span>}
                  </label>
                </div>

                <label className="block space-y-2">
                  <span className="text-sm font-medium text-foreground">Class</span>
                  <AdaptiveSelect
                    id="developer-student-class"
                    label="Class"
                    value={form.classId}
                    onChange={(value) => setForm({ ...form, classId: value })}
                    options={classes.map((schoolClass) => ({
                      id: schoolClass.id,
                      label: `${schoolClass.name}${schoolClass.levelName ? ` · ${schoolClass.levelName}` : ""}`,
                    }))}
                    placeholder="Choose a class…"
                    className="w-full rounded-xl border border-card-border bg-surface px-4 py-3 text-sm text-foreground outline-none focus:border-card-border"
                    required
                  />
                  {formErrors.classId && <span className="text-xs text-rose-600">{formErrors.classId}</span>}
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-foreground">Parent name</span>
                    <input
                      value={form.parentName}
                      onChange={(event) => setForm({ ...form, parentName: event.target.value })}
                      placeholder="Parent's full name"
                      readOnly={Boolean(activeRequest)}
                      className={`w-full rounded-xl border border-card-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-card-border ${activeRequest ? "bg-card text-foreground" : "bg-card"}`}
                      required
                    />
                    {formErrors.parentName && <span className="text-xs text-rose-600">{formErrors.parentName}</span>}
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-foreground">Parent email</span>
                    <input
                      type="email"
                      value={form.parentEmail}
                      onChange={(event) => setForm({ ...form, parentEmail: event.target.value })}
                      placeholder="parent@example.com"
                      readOnly={Boolean(activeRequest)}
                      className={`w-full rounded-xl border border-card-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-card-border ${activeRequest ? "bg-card text-foreground" : "bg-card"}`}
                      required
                    />
                    {formErrors.parentEmail && <span className="text-xs text-rose-600">{formErrors.parentEmail}</span>}
                  </label>
                </div>

                <p className="rounded-xl border border-card-border bg-card px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  {activeRequest
                    ? "These details were submitted by the parent and are prefilled. Adjust the child details if needed; the parent name and email stay tied to the verified parent account."
                    : "The parent must already have a verified account. The child signs in from the child login page using the kid- ID digits and the 8-digit PIN."}
                </p>

                {activeRequest && showReject && (
                  <div className="space-y-3 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4">
                    <label className="block space-y-2">
                      <span className="text-sm font-medium text-rose-600">Reason for rejection (optional)</span>
                      <textarea
                        value={rejectNote}
                        onChange={(event) => setRejectNote(event.target.value)}
                        maxLength={1000}
                        rows={2}
                        placeholder="e.g. The class or age needs correcting."
                        className="w-full rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-rose-300"
                      />
                    </label>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button type="button" onClick={() => setShowReject(false)} className="rounded-lg border border-card-border px-3 py-2 text-xs text-foreground">
                        Keep reviewing
                      </button>
                      <button
                        type="button"
                        disabled={!ready || rejecting}
                        onClick={() => void rejectRequest()}
                        className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                      >
                        {rejecting ? "Rejecting…" : "Confirm rejection"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div>
                    {activeRequest && (
                      <button
                        type="button"
                        onClick={() => setShowReject((current) => !current)}
                        className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-2.5 text-sm font-medium text-rose-600"
                      >
                        Reject request
                      </button>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={closeCreate} className="rounded-xl border border-card-border px-4 py-2.5 text-sm text-foreground">Cancel</button>
                    <button
                      type="submit"
                      disabled={!ready || creating || showReject}
                      className="rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background disabled:opacity-50"
                    >
                      {creating ? "Creating…" : activeRequest ? "Create account & approve" : "Create account"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}

      {detail && (
        <Modal onClose={() => { setDetail(null); setPinReset(null); }}>
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">{String(detail.fullName ?? detail.firstName ?? detail.username ?? "Student")}</h2>
                <p className="text-sm text-foreground/50">{detail.username ? `@${detail.username}` : "No username"}</p>
              </div>
              <button type="button" onClick={() => { setDetail(null); setPinReset(null); }} aria-label="Close" className="rounded-lg border border-foreground/15 p-2 text-foreground/60"><X className="size-4" aria-hidden /></button>
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              {([
                ["Status", detail.status],
                ["Gender", detail.gender ?? "—"],
                ["Age", detail.ageYears ?? "—"],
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

            {String(detail.username ?? "").startsWith("kid-") && (
              <div className="mt-5 rounded-2xl border border-card-border bg-surface p-4 text-foreground">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Reset PIN</p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                      Generates a new 8-digit PIN, emails it to the parent, and signs out any active child sessions.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!ready || resettingPin}
                    onClick={() => void resetPin()}
                    className="inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background disabled:opacity-50"
                  >
                    <KeyRound className="size-4" aria-hidden />
                    {resettingPin ? "Resetting…" : "Reset PIN"}
                  </button>
                </div>
                {pinReset && (
                  <div className="mt-4 rounded-xl border border-card-border bg-card p-4">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">New PIN for {pinReset.username}</p>
                    {pinReset.emailDelivered ? (
                      <p className="mt-2 text-sm text-foreground">Emailed to {pinReset.parentEmail}.</p>
                    ) : (
                      <>
                        <p className="mt-2 font-mono text-2xl font-semibold tracking-widest text-foreground">{pinReset.pinPreview}</p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          Email delivery is not configured, so share this PIN with {pinReset.parentEmail}.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
