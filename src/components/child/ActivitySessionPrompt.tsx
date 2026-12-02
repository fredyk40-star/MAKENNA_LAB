"use client";

import { Modal } from "@/components/shared/Modal";

type Props = {
  title: string;
  loading: boolean;
  hasSavedSession: boolean;
  busy: boolean;
  message: string;
  onContinue: () => void;
  onStartFresh: () => void;
};

export function ActivitySessionPrompt({
  title,
  loading,
  hasSavedSession,
  busy,
  message,
  onContinue,
  onStartFresh,
}: Props) {
  if (loading) {
    return (
      <Modal labelledBy="activity-session-loading">
        <div className="w-full max-w-md rounded-3xl border border-card-border bg-card p-6 text-center shadow-xl">
          <p id="activity-session-loading" role="status" className="text-lg font-bold text-foreground">
            Checking for saved {title.toLowerCase()}…
          </p>
        </div>
      </Modal>
    );
  }

  if (!hasSavedSession) return null;

  return (
    <Modal labelledBy="activity-session-title">
      <section className="w-full max-w-md rounded-3xl border border-card-border bg-card p-6 shadow-xl sm:p-8">
        <p className="text-4xl" aria-hidden="true">👋</p>
        <h2 id="activity-session-title" className="mt-3 text-2xl font-extrabold text-foreground">
          Pick up where you left off?
        </h2>
        <p className="mt-2 text-foreground/70">
          We saved your {title.toLowerCase()}. Would you like to continue, or start again?
        </p>
        {message ? <p role="status" className="mt-3 text-sm font-semibold text-rose-700">{message}</p> : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={onContinue}
            className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            Continue
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onStartFresh}
            className="min-h-12 rounded-xl border border-card-border bg-background px-4 font-bold text-foreground hover:bg-foreground/5 disabled:opacity-50"
          >
            {busy ? "Starting…" : "Start fresh"}
          </button>
        </div>
      </section>
    </Modal>
  );
}

export function ActivitySessionStatus({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="status" aria-live="polite" className="text-center text-sm font-semibold text-foreground/65">
      {message}
    </p>
  );
}
