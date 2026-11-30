"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { Modal } from "@/components/shared/Modal";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { Pagination } from "@/lib/developer/dto";
import { KeyRound, Pause, Play, Plus, RefreshCw, Search, X } from "lucide-react";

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

  const [createOpen, setCreateOpen] = useState(false);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classesError, setClassesError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedChild | null>(null);
  const [pinReset, setPinReset] = useState<PinReset | null>(null);
  const [resettingPin, setResettingPin] = useState(false);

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

  async function openCreate() {
    setCreateOpen(true);
    setCreated(null);
    setFormErrors({});
    setClassesError("");
    if (classes.length === 0) {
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
  }

  async function submitChild(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || creating) return;
    setCreating(true);
    setFormErrors({});
    const result = await post("/api/developer/students", {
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
    setForm(emptyForm);
    setMessage({ tone: "success", text: "Child account created. Login details were sent to the parent." });
    await load();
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
        <button
          type="button"
          onClick={() => void openCreate()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#1e3a5f] bg-[#0b1b33] px-3 py-2.5 text-sm font-medium text-slate-100 hover:bg-[#123054]"
        >
          <Plus className="size-4" aria-hidden /> Create child account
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

      {createOpen && (
        <Modal onClose={() => setCreateOpen(false)} labelledBy="child-customization-title">
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#0b1b33] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Child customization</p>
                <h2 id="child-customization-title" className="mt-1 text-xl font-semibold">Create a child account</h2>
                <p className="mt-1 text-sm text-slate-400">
                  We generate a kid- ID and 8-digit PIN, then email both to the parent.
                </p>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close" className="rounded-lg border border-white/15 p-2 text-slate-300">
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {created ? (
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-white/15 bg-white/5 p-5">
                  <p className="text-sm text-slate-300">Account created for <span className="font-semibold text-white">{created.firstName}</span>.</p>
                  <p className="mt-3 text-xs uppercase tracking-wide text-slate-400">Child ID</p>
                  <p className="font-mono text-2xl font-semibold text-white">{created.username}</p>
                  <p className="mt-3 text-sm text-slate-300">
                    {created.emailDelivered
                      ? `The 8-digit PIN was emailed to ${created.parentEmail}.`
                      : `Email delivery is not configured, so share the PIN below with ${created.parentEmail}.`}
                  </p>
                  {!created.emailDelivered && created.pinPreview && (
                    <p className="mt-2 font-mono text-2xl font-semibold tracking-widest text-white">{created.pinPreview}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => setCreated(null)} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm text-slate-200">Create another</button>
                  <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0b1b33]">Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitChild} className="mt-6 space-y-4" noValidate>
                {classesError && <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{classesError}</p>}

                <label className="block space-y-2">
                  <span className="text-sm font-medium text-slate-200">Child full name</span>
                  <input
                    value={form.fullName}
                    onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                    placeholder="e.g. Ama Mensah"
                    className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-slate-300"
                    required
                  />
                  {formErrors.fullName && <span className="text-xs text-rose-300">{formErrors.fullName}</span>}
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-slate-200">Gender</span>
                    <select
                      value={form.gender}
                      onChange={(event) => setForm({ ...form, gender: event.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#10233d] px-4 py-3 text-sm text-white outline-none focus:border-slate-300"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {formErrors.gender && <span className="text-xs text-rose-300">{formErrors.gender}</span>}
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-slate-200">Age</span>
                    <input
                      type="number"
                      min={3}
                      max={18}
                      value={form.age}
                      onChange={(event) => setForm({ ...form, age: event.target.value })}
                      placeholder="e.g. 8"
                      className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-slate-300"
                      required
                    />
                    {formErrors.age && <span className="text-xs text-rose-300">{formErrors.age}</span>}
                  </label>
                </div>

                <label className="block space-y-2">
                  <span className="text-sm font-medium text-slate-200">Class</span>
                  <select
                    value={form.classId}
                    onChange={(event) => setForm({ ...form, classId: event.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-[#10233d] px-4 py-3 text-sm text-white outline-none focus:border-slate-300"
                    required
                  >
                    <option value="">Choose a class…</option>
                    {classes.map((schoolClass) => (
                      <option key={schoolClass.id} value={schoolClass.id}>
                        {schoolClass.name}{schoolClass.levelName ? ` · ${schoolClass.levelName}` : ""}
                      </option>
                    ))}
                  </select>
                  {formErrors.classId && <span className="text-xs text-rose-300">{formErrors.classId}</span>}
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-slate-200">Parent name</span>
                    <input
                      value={form.parentName}
                      onChange={(event) => setForm({ ...form, parentName: event.target.value })}
                      placeholder="Parent's full name"
                      className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-slate-300"
                      required
                    />
                    {formErrors.parentName && <span className="text-xs text-rose-300">{formErrors.parentName}</span>}
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-slate-200">Parent email</span>
                    <input
                      type="email"
                      value={form.parentEmail}
                      onChange={(event) => setForm({ ...form, parentEmail: event.target.value })}
                      placeholder="parent@example.com"
                      className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-slate-300"
                      required
                    />
                    {formErrors.parentEmail && <span className="text-xs text-rose-300">{formErrors.parentEmail}</span>}
                  </label>
                </div>

                <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs leading-relaxed text-slate-400">
                  The parent must already have a verified account. The child signs in from the parent login page using
                  the kid- ID digits and the 8-digit PIN.
                </p>

                <div className="flex justify-end gap-3 pt-1">
                  <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm text-slate-200">Cancel</button>
                  <button
                    type="submit"
                    disabled={!ready || creating}
                    className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0b1b33] disabled:opacity-50"
                  >
                    {creating ? "Creating…" : "Create account"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}

      {detail && (
        <Modal onClose={() => { setDetail(null); setPinReset(null); }}>
          <div className="max-h-[calc(100dvh-4rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-foreground/15 bg-card p-6">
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
              <div className="mt-5 rounded-2xl border border-white/10 bg-[#0b1b33] p-4 text-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Reset PIN</p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
                      Generates a new 8-digit PIN, emails it to the parent, and signs out any active child sessions.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!ready || resettingPin}
                    onClick={() => void resetPin()}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0b1b33] disabled:opacity-50"
                  >
                    <KeyRound className="size-4" aria-hidden />
                    {resettingPin ? "Resetting…" : "Reset PIN"}
                  </button>
                </div>
                {pinReset && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">New PIN for {pinReset.username}</p>
                    {pinReset.emailDelivered ? (
                      <p className="mt-2 text-sm text-slate-200">Emailed to {pinReset.parentEmail}.</p>
                    ) : (
                      <>
                        <p className="mt-2 font-mono text-2xl font-semibold tracking-widest text-white">{pinReset.pinPreview}</p>
                        <p className="mt-2 text-xs text-slate-400">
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
