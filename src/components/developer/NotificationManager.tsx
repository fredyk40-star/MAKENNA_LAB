"use client";

import { useState } from "react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperCsrfNotice } from "@/components/developer/DeveloperAccountBar";
import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { ResourceManager } from "@/components/developer/ResourceManager";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { resourceConfigs } from "@/lib/developer/ui-config";
import { CheckCheck, Send } from "lucide-react";

type Audience = "all_active_parents" | "all_active_students" | "all_families";

const AUDIENCE_OPTIONS: Array<{ value: Audience; label: string }> = [
  { value: "all_active_parents", label: "All active parents" },
  { value: "all_active_students", label: "All active learners" },
  { value: "all_families", label: "Parents and learners" },
];

export function NotificationManager() {
  const { post, ready, csrfError } = useAuthFetch();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [userId, setUserId] = useState("");
  const [audience, setAudience] = useState<Audience>("all_active_parents");
  const [busy, setBusy] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [markAllFeedback, setMarkAllFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [readAllSignal, setReadAllSignal] = useState(0);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function markAllRead() {
    if (markingAll) return;
    setMarkingAll(true);
    setMarkAllFeedback(null);
    const result = await post("/api/developer/notifications/mark-all-read", {});
    setMarkingAll(false);
    if (result.ok) {
      setMarkAllFeedback({ tone: "success", text: "All notifications marked as read." });
      setReadAllSignal((value) => value + 1);
      window.dispatchEvent(new Event("makenna:developer-notifications-read"));
    } else {
      setMarkAllFeedback({
        tone: "error",
        text: result.error?.message ?? "Could not mark notifications as read. Please try again.",
      });
    }
  }

  async function broadcast(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await post("/api/developer/notifications/broadcast", {
      title,
      body,
      // An explicit account ID takes precedence over the audience on the server.
      ...(userId ? { userId } : { audience }),
    });
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error?.message ?? "Unable to broadcast notification." });
      return;
    }
    setTitle("");
    setBody("");
    setUserId("");
    const delivery = (result.result ?? {}) as { sent?: number; parentCount?: number; childCount?: number };
    const parts: string[] = [];
    if (delivery.parentCount) {
      parts.push(`${delivery.parentCount} parent${delivery.parentCount === 1 ? "" : "s"}`);
    }
    if (delivery.childCount) {
      parts.push(`${delivery.childCount} learner${delivery.childCount === 1 ? "" : "s"}`);
    }
    setMessage({
      tone: "success",
      text: parts.length
        ? `Notification delivered to ${parts.join(" and ")}.`
        : `Notification delivered to ${delivery.sent ?? "the selected accounts"} account(s).`,
    });
  }

  return (
    <div className="space-y-6">
      <DeveloperCard title="Broadcast a notification" description="Send a message to every active parent, every active learner, both, or one account by ID.">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <DeveloperCsrfNotice csrfError={csrfError} />
        <form onSubmit={broadcast} className="grid gap-4 sm:grid-cols-2" suppressHydrationWarning>
          <label className="text-sm text-foreground/60">
            Title
            <input
              required
              maxLength={150}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
          </label>
          <label className="text-sm text-foreground/60">
            Audience
            <select
              value={audience}
              onChange={(event) => setAudience(event.target.value as Audience)}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            >
              {AUDIENCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-foreground/60 sm:col-span-2">
            Specific user ID (optional)
            <input
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              placeholder="Leave blank to use the audience above"
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
            <span className="mt-1 block text-xs text-foreground/45">
              Entering an ID overrides the audience and targets only that account.
            </span>
          </label>
          <label className="text-sm text-foreground/60 sm:col-span-2">
            Message
            <textarea
              required
              rows={3}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!ready || busy}
              className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
            >
              <Send className="size-4" aria-hidden /> Send notification
            </button>
          </div>
        </form>
      </DeveloperCard>

      <DeveloperCard
        title="Notification records"
        description="Parent-account notifications stored in the platform database."
        action={
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={markingAll}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCheck className="size-4" aria-hidden />
            {markingAll ? "Marking…" : "Mark all as read"}
          </button>
        }
      >
        {markAllFeedback ? <Alert tone={markAllFeedback.tone}>{markAllFeedback.text}</Alert> : null}
        <ResourceManager config={resourceConfigs.notifications} refreshSignal={readAllSignal} />
      </DeveloperCard>
    </div>
  );
}
