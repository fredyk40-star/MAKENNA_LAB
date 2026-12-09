"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Mail } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { DeveloperEmptyState } from "@/components/developer/DeveloperCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { playSound } from "@/lib/pwa/sound";

export type SupportMessage = {
  id: string;
  title: string;
  body: string | null;
  read: boolean;
  createdAt: string;
};

export function SupportInbox({ messages }: { messages: SupportMessage[] }) {
  const router = useRouter();
  const { post } = useAuthFetch();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const unread = messages.filter((message) => !message.read).length;

  async function markAllRead() {
    if (busy || unread === 0) return;
    setBusy(true);
    setFeedback(null);
    const result = await post("/api/developer/support/read", {});
    if (result.ok) {
      playSound("success");
      setFeedback({ tone: "success", text: "Support messages marked as read." });
      window.dispatchEvent(new Event("makenna:support-read"));
      router.refresh();
    } else {
      playSound("error");
      setFeedback({
        tone: "error",
        text: result.error?.message ?? "Could not update the inbox. Please try again.",
      });
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-foreground/55">
          {messages.length} message{messages.length === 1 ? "" : "s"} · {unread} unread
        </p>
        <button
          type="button"
          onClick={() => void markAllRead()}
          disabled={busy || unread === 0}
          className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck className="size-4" aria-hidden />
          {busy ? "Updating…" : "Mark all as read"}
        </button>
      </div>

      {messages.length === 0 ? (
        <DeveloperEmptyState
          title="No messages yet"
          description="Contact form submissions will appear here as soon as someone writes in."
        />
      ) : (
        <ul className="space-y-3">
          {messages.map((message) => (
            <li
              key={message.id}
              className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600">
                  <Mail className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{message.title}</p>
                    {!message.read && (
                      <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-600">
                        New
                      </span>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/65">
                    {message.body}
                  </p>
                  <p className="mt-2 text-xs text-foreground/40">
                    {new Date(message.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
