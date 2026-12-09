"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  Clock3,
  KeyRound,
  Loader2,
  MonitorSmartphone,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { AdaptiveSelect } from "@/components/developer/SearchableSelect";
import { ParentCard } from "@/components/parent/ParentCard";
import { Modal } from "@/components/shared/Modal";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { formatDate } from "@/lib/parent/format";

type RequestStatus = "pending" | "approved" | "rejected";

type ChildRequest = {
  id: string;
  fullName: string;
  gender: string;
  ageYears: number;
  classId: string | null;
  className: string;
  status: RequestStatus;
  reviewNote: string | null;
  childUsername: string | null;
  hasPin: boolean;
  pinViewedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

type SchoolClass = { id: string; name: string; levelName: string | null };
type Message = { tone: "success" | "error"; text: string } | null;

const emptyForm = { fullName: "", gender: "male", age: "", classId: "" };

const statusStyles: Record<RequestStatus, string> = {
  pending: "border-amber-400/30 bg-amber-400/10 text-amber-600",
  approved: "border-emerald-400/30 bg-emerald-400/10 text-emerald-600",
  rejected: "border-rose-400/30 bg-rose-400/10 text-rose-600",
};

const statusLabels: Record<RequestStatus, string> = {
  pending: "Waiting for approval",
  approved: "Account created",
  rejected: "Needs attention",
};

export function ChildPortalRequests({
  parentName,
  parentEmail,
  initialRequests,
  classes,
  minAge,
  maxAge,
}: {
  parentName: string;
  parentEmail: string;
  initialRequests: ChildRequest[];
  classes: SchoolClass[];
  minAge: number;
  maxAge: number;
}) {
  const { post, ready } = useAuthFetch();
  const [items, setItems] = useState<ChildRequest[]>(initialRequests);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Message>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState<ChildRequest | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);

  async function refresh() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/parent/child-requests", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await response.json()) as { ok?: boolean; items?: ChildRequest[]; error?: { message?: string } };
      if (!response.ok || !data.items) {
        throw new Error(data.error?.message ?? "Unable to check your requests.");
      }
      setItems(data.items);
      setMessage(null);
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Unable to check your requests." });
    } finally {
      setRefreshing(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || submitting) return;
    if (!form.classId) {
      setFormErrors({ classId: "Choose a class." });
      setMessage({ tone: "error", text: "Choose a class before submitting the request." });
      return;
    }
    setSubmitting(true);
    setFormErrors({});
    setMessage(null);
    const result = await post("/api/parent/child-requests", {
      fullName: form.fullName,
      gender: form.gender,
      age: Number(form.age),
      classId: form.classId,
    });
    setSubmitting(false);
    if (!result.ok) {
      setFormErrors((result.error?.fields ?? {}) as Record<string, string>);
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to submit the request." });
      return;
    }
    const item = result.item as ChildRequest | undefined;
    if (item) {
      setItems((current) => [item, ...current.filter((entry) => entry.id !== item.id)]);
      setJustSubmitted(item);
    }
    setForm(emptyForm);
  }

  async function revealPin(item: ChildRequest) {
    if (!ready || revealingId) return;
    setRevealingId(item.id);
    setMessage(null);
    const result = await post(`/api/parent/child-requests/${encodeURIComponent(item.id)}/credentials`, {});
    setRevealingId(null);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to show the PIN." });
      return;
    }
    const credentials = result.credentials as { username: string; pin: string } | undefined;
    if (credentials) {
      setRevealed((current) => ({ ...current, [item.id]: credentials.pin }));
    }
  }

  return (
    <div className="space-y-6">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <ParentCard
        title="A dedicated space for your child"
        description="The MAKENNA LAB child portal gives your child their own A–Z learning world, with a kid- ID and an 8-digit PIN. It is separate from your parent account, so your email and password are never used by your child."
        icon={MonitorSmartphone}
        tone="emerald"
        action={
          <Link
            href="/child/login"
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-600"
          >
            <Sparkles className="size-3.5" aria-hidden /> Open child login
          </Link>
        }
      >
        <ul className="grid gap-3 text-sm text-foreground/65 sm:grid-cols-3">
          {[
            ["Letters A–Z", "Letter sounds, example words and tracing practice."],
            ["Rewards", "Stars, badges and progress saved per child."],
            ["Parent control", "You approve the account and can pause access anytime."],
          ].map(([title, body]) => (
            <li key={title} className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
              <p className="flex items-center gap-2 font-semibold text-foreground">
                <Check className="size-4 text-emerald-600" aria-hidden /> {title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground/55">{body}</p>
            </li>
          ))}
        </ul>
      </ParentCard>

      <ParentCard
        title="Request a child account"
        description="Send your child's details for review. A developer checks the request, creates the account, and your Child ID and PIN appear here and in your email."
        icon={Send}
        tone="violet"
      >
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <label className="block space-y-2 sm:col-span-2">
            <span className="text-sm font-medium text-foreground/80">Child full name</span>
            <input
              value={form.fullName}
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              placeholder="e.g. Ama Mensah"
              className="w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/35 outline-none focus:border-emerald-400/50"
              required
            />
            {formErrors.fullName && <span className="text-xs text-rose-600">{formErrors.fullName}</span>}
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground/80">Gender</span>
            <select
              value={form.gender}
              onChange={(event) => setForm({ ...form, gender: event.target.value })}
              className="w-full rounded-xl border border-foreground/15 bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-emerald-400/50"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            {formErrors.gender && <span className="text-xs text-rose-600">{formErrors.gender}</span>}
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground/80">Age</span>
            <input
              type="number"
              min={minAge}
              max={maxAge}
              value={form.age}
              onChange={(event) => setForm({ ...form, age: event.target.value })}
              placeholder={`${minAge}–${maxAge}`}
              className="w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/35 outline-none focus:border-emerald-400/50"
              required
            />
            {formErrors.age && <span className="text-xs text-rose-600">{formErrors.age}</span>}
          </label>

          <label className="block space-y-2 sm:col-span-2">
            <span className="text-sm font-medium text-foreground/80">Class</span>
            <AdaptiveSelect
              id="child-request-class"
              label="Class"
              value={form.classId}
              onChange={(value) => setForm({ ...form, classId: value })}
              options={classes.map((schoolClass) => ({
                id: schoolClass.id,
                label: `${schoolClass.name}${schoolClass.levelName ? ` · ${schoolClass.levelName}` : ""}`,
              }))}
              placeholder="Choose a class…"
              className="w-full rounded-xl border border-foreground/15 bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-emerald-400/50"
              required
            />
            {formErrors.classId && <span className="text-xs text-rose-600">{formErrors.classId}</span>}
          </label>

          <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground/80">Parent name</span>
              <input
                value={parentName}
                readOnly
                className="w-full rounded-xl border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground/60 outline-none"
              />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground/80">Parent email</span>
              <input
                value={parentEmail}
                readOnly
                className="w-full rounded-xl border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground/60 outline-none"
              />
            </label>
          </div>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-foreground/50 sm:col-span-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
            We use the name and email already on your verified parent profile. You will be notified here and by email
            once a developer reviews the request.
          </p>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!ready || submitting}
              className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              {submitting ? "Submitting…" : "Submit request"}
            </button>
          </div>
        </form>
      </ParentCard>

      <ParentCard
        title="Your requests"
        description="Approved requests show the Child ID and PIN here. The PIN is stored encrypted and only shown when you ask for it."
        icon={BadgeCheck}
        action={
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/70 disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
            Check status
          </button>
        }
      >
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center">
            <Clock3 className="mx-auto size-6 text-foreground/40" aria-hidden />
            <p className="mt-3 font-semibold text-foreground">No requests yet</p>
            <p className="mt-1 text-sm text-foreground/55">
              Submit the form above and this page will update when a developer reviews it.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {items.map((item) => {
              const pin = revealed[item.id];
              return (
                <li key={item.id} className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">{item.fullName}</p>
                      <p className="mt-1 text-xs text-foreground/50">
                        {item.className} · {item.gender} · Age {item.ageYears} · Requested {formatDate(item.createdAt)}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${statusStyles[item.status]}`}>
                      {item.status === "pending" ? <Clock3 className="size-3" aria-hidden /> : null}
                      {item.status === "approved" ? <Check className="size-3" aria-hidden /> : null}
                      {item.status === "rejected" ? <X className="size-3" aria-hidden /> : null}
                      {statusLabels[item.status]}
                    </span>
                  </div>

                  {item.status === "pending" && (
                    <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-sm text-amber-600/80">
                      Your request is in the developer review queue. Keep this page bookmarked — you can tap
                      “Check status” to refresh.
                    </p>
                  )}

                  {item.status === "rejected" && (
                    <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-sm text-rose-600/80">
                      {item.reviewNote
                        ? <>The developer could not approve this request: {item.reviewNote}</>
                        : "The developer could not approve this request. You can submit a new request with updated details."}
                    </div>
                  )}

                  {item.status === "approved" && item.childUsername && (
                    <div className="mt-4 space-y-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600/70">Child ID</p>
                          <p className="font-mono text-xl font-semibold text-foreground">{item.childUsername}</p>
                        </div>
                        <Link
                          href="/child/login"
                          className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-600"
                        >
                          Go to child login
                        </Link>
                      </div>

                      <div className="border-t border-emerald-400/15 pt-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600/70">8-digit PIN</p>
                        {pin ? (
                          <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.2em] text-foreground">{pin}</p>
                        ) : item.hasPin ? (
                          <button
                            type="button"
                            disabled={!ready || revealingId === item.id}
                            onClick={() => void revealPin(item)}
                            className="mt-2 inline-flex items-center gap-2 rounded-full border border-foreground/20 bg-foreground/5 px-4 py-2 text-xs font-semibold text-foreground/80 disabled:opacity-50"
                          >
                            {revealingId === item.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <KeyRound className="size-3.5" aria-hidden />}
                            {revealingId === item.id ? "Opening…" : "Show PIN"}
                          </button>
                        ) : (
                          <p className="mt-1 text-xs text-foreground/60">
                            The PIN was emailed to {parentEmail}. If you cannot find it, ask support to reset it.
                          </p>
                        )}
                      </div>

                      <p className="text-xs text-foreground/50">
                        We also emailed these details to {parentEmail}. Keep the PIN private — it signs your child in.
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </ParentCard>

      {justSubmitted && (
        <Modal onClose={() => setJustSubmitted(null)} labelledBy="child-request-pop-title">
          <div className="child-request-pop w-full max-w-md rounded-3xl border border-emerald-400/25 bg-surface p-7 text-center text-foreground shadow-2xl">
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-600">
              <Clock3 className="size-8" aria-hidden />
            </span>
            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600">Request submitted</p>
            <h2 id="child-request-pop-title" className="mt-2 text-2xl font-semibold">
              Please wait for approval
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              A developer will review {justSubmitted.fullName}&apos;s request. When the account is approved, the Child
              ID and PIN will appear on this page and be sent to <span className="font-semibold text-foreground">{parentEmail}</span>.
            </p>
            <div className="mt-5 rounded-xl border border-card-border bg-foreground/5 px-4 py-3 text-left text-xs text-muted-foreground">
              <p><span className="text-foreground">Child:</span> {justSubmitted.fullName}</p>
              <p className="mt-1"><span className="text-foreground">Class:</span> {justSubmitted.className}</p>
              <p className="mt-1"><span className="text-foreground">Status:</span> Waiting for approval</p>
            </div>
            <button
              type="button"
              onClick={() => setJustSubmitted(null)}
              className="mt-6 w-full rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background"
            >
              Got it
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
