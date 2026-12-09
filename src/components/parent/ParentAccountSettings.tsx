"use client";

import { useState } from "react";
import Link from "next/link";
import { MailCheck, ShieldCheck, Trash2 } from "lucide-react";

import { Alert, Field, TextInput } from "@/components/auth/AuthFields";
import { ParentCard } from "@/components/parent/ParentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { PublicUser } from "@/lib/auth/dto";

export function ParentAccountSettings({ user }: { user: PublicUser }) {
  const { post, ready } = useAuthFetch();
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const result = await post("/api/auth/delete-request", { reason, confirmPassword: password });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? (result.message as string) : (result.error?.message ?? "Could not submit the request."),
      });
      if (result.ok) {
        setReason("");
        setPassword("");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <ParentCard title="Account details" description="Your parent account is the only account linked to these child profiles." icon={ShieldCheck}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
            <dt className="text-xs uppercase tracking-widest text-foreground/40">Full name</dt>
            <dd className="mt-1 font-medium text-foreground">{user.fullName ?? "Parent"}</dd>
          </div>
          <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
            <dt className="text-xs uppercase tracking-widest text-foreground/40">Email</dt>
            <dd className="mt-1 font-medium text-foreground">{user.email}</dd>
          </div>
          <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
            <dt className="text-xs uppercase tracking-widest text-foreground/40">Account status</dt>
            <dd className="mt-1 font-medium capitalize text-foreground">{user.status}</dd>
          </div>
          <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
            <dt className="text-xs uppercase tracking-widest text-foreground/40">Email verification</dt>
            <dd className="mt-1 inline-flex items-center gap-2 font-medium text-foreground">
              {user.emailVerified ? <><MailCheck className="size-4 text-emerald-600" aria-hidden /> Verified</> : <Link href="/verify-email" className="text-emerald-600 hover:underline">Verify now</Link>}
            </dd>
          </div>
        </dl>
      </ParentCard>

      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-5 text-sm leading-relaxed text-foreground/60">
        <p className="font-semibold text-foreground">Security reminders</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Public registration can only create parent accounts; administrators are provisioned with a secret bootstrap token.</li>
          <li>Session, verification and reset tokens are opaque random values stored only as hashes.</li>
          <li>Child PINs are hashed with Argon2id and can be reset from each child&apos;s profile page.</li>
        </ul>
      </div>

      <ParentCard title="Request account deletion" description="Administrators review deletion requests. Your account is not removed automatically." icon={Trash2} tone="rose">
        {message && <div className="mb-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
        <form onSubmit={submit} className="space-y-4" suppressHydrationWarning>
          <Field label="Reason" htmlFor="account-delete-reason">
            <textarea
              id="account-delete-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              placeholder="Tell us why you want your account removed"
              className="w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/30 outline-none focus:border-rose-400/60"
              required
              suppressHydrationWarning
            />
          </Field>
          <Field label="Confirm password" htmlFor="account-delete-password">
            <TextInput id="account-delete-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <button
            type="submit"
            disabled={busy || !ready}
            className="rounded-full border border-rose-400/40 px-5 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-400/10 disabled:opacity-50"
          >
            {busy ? "Submitting…" : "Submit deletion request"}
          </button>
        </form>
      </ParentCard>
    </div>
  );
}
