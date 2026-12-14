"use client";

import { useState } from "react";
import { Bell, BellOff, Check, CheckCheck } from "lucide-react";

import { ParentCard } from "@/components/parent/ParentCard";
import { NotificationAttachmentList } from "@/components/notifications/NotificationAttachmentList";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { NotificationItem } from "@/lib/parent/dto";
import { formatDate } from "@/lib/parent/format";

export function ParentNotificationsInbox({ initialItems }: { initialItems: NotificationItem[] }) {
  const { post } = useAuthFetch();
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function markRead(id: string) {
    const target = items.find((item) => item.id === id);
    if (!target || target.read) return;
    const result = await post(`/api/parent/notifications/${encodeURIComponent(id)}/read`, {});
    if (!result.ok) {
      setNotice({ tone: "error", text: result.error?.message ?? "Unable to mark this notification read." });
      return;
    }
    setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
    setNotice(null);
    window.dispatchEvent(new Event("makenna:parent-notifications-read"));
  }

  async function markAllRead() {
    setBusy(true);
    const result = await post("/api/parent/notifications/read-all", {});
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.error?.message ?? "Unable to mark notifications read." });
      return;
    }
    setItems((current) => current.map((item) => ({ ...item, read: true })));
    setNotice({ tone: "success", text: "All notifications marked as read." });
    window.dispatchEvent(new Event("makenna:parent-notifications-read"));
  }

  const unreadCount = items.filter((item) => !item.read).length;

  return (
    <ParentCard
      title="Notifications"
      description="Updates about your children's learning activity."
      icon={Bell}
      tone="rose"
      action={
        items.length > 0 ? (
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={busy || unreadCount === 0}
            className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 disabled:opacity-40"
          >
            <CheckCheck className="size-3.5" aria-hidden /> Mark all read
          </button>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-foreground/15 p-6">
          <span className="flex size-12 items-center justify-center rounded-xl border border-foreground/10 bg-foreground/5 text-foreground/40">
            <BellOff className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">No notifications yet</p>
            <p className="mt-1 text-sm text-foreground/55">
              Lesson publishes, quiz results, badges and rewards will land here for your family.
            </p>
          </div>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const unread = !item.read;
            return (
              <li key={item.id}>
                <div
                  className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                    unread
                      ? "border-sky-400/20 bg-sky-400/5"
                      : "border-foreground/10 bg-foreground/3"
                  }`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600">
                    <Bell className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    {item.senderName && (
                      <p className="mb-1 text-[11px] font-bold tracking-wide text-emerald-700">
                        {item.senderName}
                      </p>
                    )}
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    {item.body ? (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground/65">{item.body}</p>
                    ) : null}
                    <NotificationAttachmentList attachments={item.attachments} />
                    {item.actionUrl && (
                      <a
                        href={item.actionUrl}
                        target={item.actionUrl.startsWith("https://") ? "_blank" : undefined}
                        rel={item.actionUrl.startsWith("https://") ? "noreferrer" : undefined}
                        className="mt-3 inline-flex min-h-9 items-center rounded-full bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
                      >
                        {item.actionLabel || "Open"}
                      </a>
                    )}
                    <p className="mt-1 text-xs text-foreground/35">{formatDate(item.createdAt)}</p>
                  </div>
                  {unread ? (
                    <button
                      type="button"
                      onClick={() => void markRead(item.id)}
                      disabled={busy}
                      aria-label={`Mark notification as read: ${item.title}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-400/10 disabled:opacity-50 sm:px-3 sm:text-xs"
                    >
                      <Check className="size-3.5" aria-hidden /> Read
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-foreground/10 px-2.5 py-1.5 text-[11px] font-semibold text-foreground/40 sm:px-3 sm:text-xs">
                      <Check className="size-3.5" aria-hidden /> Read
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {notice ? <p className="mt-4 text-xs text-foreground/55">{notice.text}</p> : null}
    </ParentCard>
  );
}
