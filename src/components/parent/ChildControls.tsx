"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, KeyRound, Pause, Play, ShieldAlert, ShieldCheck, Trash2, Trophy } from "lucide-react";

import { Alert, CheckboxField, Field, TextInput } from "@/components/auth/AuthFields";
import { ParentCard } from "@/components/parent/ParentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { ChildDto } from "@/lib/parent/dto";
import { formatDate } from "@/lib/parent/format";
import { pinSafetyError } from "@/lib/parent/pin-rules";

type Permissions = {
  aiTutorEnabled: boolean;
  lessonsEnabled: boolean;
  quizzesEnabled: boolean;
  gamesEnabled: boolean;
};

export function ChildControls({ child }: { child: ChildDto }) {
  const router = useRouter();
  const { post, patch, ready } = useAuthFetch();
  const [permissions, setPermissions] = useState<Permissions>({
    aiTutorEnabled: child.aiTutorEnabled,
    lessonsEnabled: child.lessonsEnabled,
    quizzesEnabled: child.quizzesEnabled,
    gamesEnabled: child.gamesEnabled,
  });
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(child.leaderboardOptIn);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  function updatePermission(key: keyof Permissions, value: boolean) {
    setPermissions((current) => ({ ...current, [key]: value }));
  }

  async function savePermissions() {
    setBusy("permissions");
    setMessage(null);
    try {
      const result = await patch(`/api/parent/children/${child.id}/permissions`, permissions);
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? "Learning permissions updated." : (result.error?.message ?? "Could not update permissions."),
      });
      if (result.ok) router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function saveChallengeParticipation() {
    setBusy("challenge");
    setMessage(null);
    try {
      const result = await patch(`/api/parent/children/${child.id}/preferences`, { leaderboardOptIn });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok
          ? leaderboardOptIn
            ? "Weekly challenge participation enabled."
            : "Weekly challenge participation disabled."
          : (result.error?.message ?? "Could not update challenge participation."),
      });
      if (result.ok) router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function toggleStatus() {
    setBusy("status");
    setMessage(null);
    const status = child.status === "active" ? "paused" : "active";
    try {
      const result = await post(`/api/parent/children/${child.id}/status`, { status });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? `${child.firstName}'s access is now ${status}.` : (result.error?.message ?? "Could not update access."),
      });
      if (result.ok) router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function updateConsent(action: "grant" | "revoke") {
    setBusy("consent");
    setMessage(null);
    try {
      const result = await post(`/api/parent/children/${child.id}/consent`, { action });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? (result.message as string) : (result.error?.message ?? "Could not update consent."),
      });
      if (result.ok) router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function resetPin() {
    setBusy("pin");
    setMessage(null);
    const safetyError = pinSafetyError(pin, child.dateOfBirth);
    if (safetyError) {
      setMessage({ tone: "error", text: safetyError });
      setBusy(null);
      return;
    }
    try {
      const result = await post(`/api/parent/children/${child.id}/pin`, { pin, confirmPin });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? "PIN reset successfully. Share the new PIN privately with your child." : (result.error?.message ?? "Could not reset PIN."),
      });
      if (result.ok) {
        setPin("");
        setConfirmPin("");
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  async function submitDeletionRequest() {
    setBusy("delete");
    setMessage(null);
    try {
      const result = await post(`/api/parent/children/${child.id}/deletion-request`, { reason });
      setMessage({
        tone: result.ok ? "success" : "error",
        text: result.ok ? (result.message as string) : (result.error?.message ?? "Could not submit the request."),
      });
      if (result.ok) setReason("");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <ParentCard
        title="Access & learning permissions"
        description="Pause access or choose which learning areas are available."
        icon={ShieldAlert}
      >
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/5 p-4">
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">Account access</p>
            <p className="text-xs text-foreground/50">
              {child.status === "active" ? "Child can sign in with their username and PIN." : "Access is paused. Sign-in is blocked."}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleStatus}
            disabled={busy === "status"}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${child.status === "active" ? "border-amber-400/30 text-amber-600 hover:bg-amber-400/10" : "border-emerald-400/30 text-emerald-600 hover:bg-emerald-400/10"}`}
          >
            {child.status === "active" ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
            {child.status === "active" ? "Pause access" : "Resume access"}
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <CheckboxField id="permission-ai" checked={permissions.aiTutorEnabled} onChange={(value) => updatePermission("aiTutorEnabled", value)}>
            <span className="inline-flex items-center gap-1.5 font-medium"><Bot className="size-3.5 text-emerald-600" aria-hidden /> AI Tutor access</span>
            <span className="mt-0.5 block text-xs text-foreground/45">Off by default. Enable only when you are comfortable with AI-assisted learning.</span>
          </CheckboxField>
          <CheckboxField id="permission-lessons" checked={permissions.lessonsEnabled} onChange={(value) => updatePermission("lessonsEnabled", value)}>
            Lessons and learning paths
          </CheckboxField>
          <CheckboxField id="permission-quizzes" checked={permissions.quizzesEnabled} onChange={(value) => updatePermission("quizzesEnabled", value)}>
            Quizzes and assessments
          </CheckboxField>
          <CheckboxField id="permission-games" checked={permissions.gamesEnabled} onChange={(value) => updatePermission("gamesEnabled", value)}>
            Learning games
          </CheckboxField>
        </div>

        <button
          type="button"
          onClick={savePermissions}
          disabled={busy === "permissions" || !ready}
          className="mt-5 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-50"
        >
          {busy === "permissions" ? "Saving…" : "Save permissions"}
        </button>
      </ParentCard>

      <ParentCard
        title="Weekly challenge"
        description="An optional, age-group challenge that compares only first names and weekly XP."
        icon={Trophy}
        tone="default"
      >
        <p className="text-xs leading-relaxed text-foreground/50">
          When enabled, {child.firstName}&apos;s first name, avatar and XP earned this week appear on an
          age-group list visible only to signed-in learners in the same age band. Usernames, school class
          and full names are never shown.
        </p>
        <div className="mt-4">
          <CheckboxField id="challenge-opt-in" checked={leaderboardOptIn} onChange={setLeaderboardOptIn}>
            Include {child.firstName} in the weekly challenge
          </CheckboxField>
        </div>
        <button
          type="button"
          onClick={saveChallengeParticipation}
          disabled={busy === "challenge" || !ready}
          className="mt-4 rounded-full border border-amber-400/40 px-5 py-2.5 text-sm font-semibold text-amber-600 transition hover:bg-amber-400/10 disabled:opacity-50"
        >
          {busy === "challenge" ? "Saving…" : "Save challenge setting"}
        </button>
      </ParentCard>

      <ParentCard title="Reset child PIN" description="Only the Argon2id hash is stored; the raw PIN is never saved." icon={KeyRound} tone="violet" collapsible>
        <p className="mb-4 text-xs text-foreground/45">Last PIN change: {formatDate(child.pinUpdatedAt)}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="New PIN" htmlFor="reset-pin" hint="4–6 digits; never the child's birth date.">
            <TextInput id="reset-pin" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} autoComplete="new-password" />
          </Field>
          <Field label="Confirm PIN" htmlFor="reset-confirm">
            <TextInput id="reset-confirm" type="password" inputMode="numeric" maxLength={6} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))} autoComplete="new-password" />
          </Field>
        </div>
        <button
          type="button"
          onClick={resetPin}
          disabled={busy === "pin" || !ready}
          className="mt-4 rounded-full border border-emerald-400/40 px-5 py-2.5 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-400/10 disabled:opacity-50"
        >
          {busy === "pin" ? "Resetting…" : "Reset PIN"}
        </button>
      </ParentCard>

      <ParentCard title="Parent consent" description="Consent is required for child sign-in. Withdrawing it immediately revokes child sessions." icon={ShieldCheck} tone="emerald" collapsible>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-foreground/10 bg-foreground/5 p-4">
          <div>
            <p className="text-sm font-medium text-foreground">
              Status: {child.consentStatus === "granted" ? "Granted" : child.consentStatus === "revoked" ? "Withdrawn" : "Not granted"}
            </p>
            <p className="mt-1 text-xs text-foreground/50">
              Version {child.consentVersion ?? "—"}
              {child.consentGrantedAt ? ` · granted ${formatDate(child.consentGrantedAt)}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => updateConsent(child.consentStatus === "granted" ? "revoke" : "grant")}
            disabled={busy === "consent" || !ready}
            className="rounded-full border border-emerald-400/40 px-5 py-2.5 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-400/10 disabled:opacity-50"
          >
            {busy === "consent"
              ? "Updating…"
              : child.consentStatus === "granted"
                ? "Withdraw consent"
                : "Grant consent"}
          </button>
        </div>
      </ParentCard>

      <ParentCard title="Request profile deletion" description="Requests are reviewed by an administrator; nothing is deleted automatically." icon={Trash2} tone="rose" collapsible>
        <Field label="Reason" htmlFor="delete-reason">
          <textarea
            id="delete-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            placeholder="Explain why this child profile should be removed"
            className="w-full rounded-xl border border-foreground/15 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/30 outline-none focus:border-rose-400/60"
            required
            suppressHydrationWarning
          />
        </Field>
        <button
          type="button"
          onClick={submitDeletionRequest}
          disabled={busy === "delete" || !ready || reason.trim().length < 10}
          className="mt-4 rounded-full border border-rose-400/40 px-5 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-400/10 disabled:opacity-50"
        >
          {busy === "delete" ? "Submitting…" : "Submit deletion request"}
        </button>
      </ParentCard>
    </div>
  );
}
