"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bell, Check, CheckCheck } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { NotificationAttachmentList } from "@/components/notifications/NotificationAttachmentList";
import { EmptyState } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { playSound } from "@/lib/pwa/sound";
import type { StudentNotificationItem } from "@/lib/student/dto";

type InboxState = {
  notifications: StudentNotificationItem[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
};

type Props = {
  homeHref?: string;
  homeLabel?: string;
};

export function StudentNotificationsInbox({
  homeHref = "/student/dashboard",
  homeLabel = "Back to dashboard",
}: Props = {}) {
  const { post, ready, csrfError } = useAuthFetch();
  const searchParams = useSearchParams();
  const focusId = searchParams.get("nid");
  const previousUnread = useRef(0);
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const [highlightId, setHighlightId] = useState<string | null>(focusId);
  const [markingIds, setMarkingIds] = useState<Set<string>>(() => new Set());
  const [markingAll, setMarkingAll] = useState(false);
  const [state, setState] = useState<InboxState>({
    notifications: [],
    unreadCount: 0,
    loading: true,
    error: null,
  });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const response = await fetch("/api/student/notifications", { credentials: "include", cache: "no-store" });
      const data = (await response.json()) as {
        ok?: boolean;
        notifications?: StudentNotificationItem[];
        unreadCount?: number;
        error?: { message?: string };
      };
      if (!response.ok || data.ok === false) {
        throw new Error(data.error?.message ?? "Unable to load notifications.");
      }
      const nextUnread = data.unreadCount ?? 0;
      if (nextUnread > previousUnread.current && previousUnread.current !== 0) {
        playSound("notify");
      }
      previousUnread.current = nextUnread;
      setState({
        notifications: data.notifications ?? [],
        unreadCount: nextUnread,
        loading: false,
        error: null,
      });
    } catch (caught) {
      setState((current) => ({
        ...current,
        loading: false,
        error: caught instanceof Error ? caught.message : "Unable to load notifications.",
      }));
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  useEffect(() => {
    if (!focusId || state.loading) return;
    setHighlightId(focusId);
    const el = itemRefs.current[focusId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const t = window.setTimeout(() => setHighlightId((curr) => (curr === focusId ? null : curr)), 5000);
    return () => window.clearTimeout(t);
  }, [focusId, state.loading, state.notifications.length]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type !== "NOTIFICATION_OPEN" || typeof data.url !== "string") return;
      try {
        const url = new URL(data.url, window.location.origin);
        const nid = url.searchParams.get("nid");
        if (!nid) return;
        setHighlightId(nid);
        const el = itemRefs.current[nid];
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => setHighlightId((curr) => (curr === nid ? null : curr)), 5000);
      } catch {
        // ignore
      }
    }
    navigator.serviceWorker?.addEventListener?.("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener?.("message", onMessage);
  }, []);

  async function markRead(id: string) {
    if (!ready || markingIds.has(id)) return;
    const target = state.notifications.find((item) => item.id === id);
    if (!target || target.read) return;
    setMarkingIds((current) => new Set(current).add(id));
    setState((current) => ({ ...current, error: null }));
    try {
      const result = await post(`/api/student/notifications/${id}/read`, {});
      if (!result.ok) {
        setState((current) => ({
          ...current,
          error: result.error?.message ?? "Could not mark this notification as read. Please try again.",
        }));
        return;
      }
      setState((current) => ({
        ...current,
        unreadCount: Math.max(0, current.unreadCount - 1),
        notifications: current.notifications.map((item) =>
          item.id === id ? { ...item, read: true } : item,
        ),
      }));
      window.dispatchEvent(new Event("makenna:notifications-read"));
    } catch {
      setState((current) => ({
        ...current,
        error: "Could not mark this notification as read. Check your connection and try again.",
      }));
    } finally {
      setMarkingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  async function markAllRead() {
    if (!ready || markingAll || state.unreadCount === 0) return;
    setMarkingAll(true);
    setState((current) => ({ ...current, error: null }));
    try {
      const result = await post("/api/student/notifications/read-all", {});
      if (!result.ok) {
        setState((current) => ({
          ...current,
          error: result.error?.message ?? "Could not mark notifications as read. Please try again.",
        }));
        return;
      }
      setState((current) => ({
        ...current,
        unreadCount: 0,
        notifications: current.notifications.map((item) => ({ ...item, read: true })),
      }));
      window.dispatchEvent(new Event("makenna:notifications-read"));
    } catch {
      setState((current) => ({
        ...current,
        error: "Could not mark notifications as read. Check your connection and try again.",
      }));
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="space-y-4">
      {csrfError && <Alert tone="error">Could not initialise the security token. Refresh the page.</Alert>}
      {state.error && <Alert tone="error">{state.error}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-foreground/60">
          {state.unreadCount > 0
            ? `${state.unreadCount} unread notification${state.unreadCount === 1 ? "" : "s"}`
            : "You're all caught up."}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={!ready || markingAll || state.unreadCount === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-400/10 disabled:opacity-50"
          >
            <CheckCheck className="size-3.5" aria-hidden /> {markingAll ? "Marking…" : "Read all"}
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:bg-foreground/10"
          >
            Refresh
          </button>
        </div>
      </div>

      {state.loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-16 animate-pulse rounded-xl bg-foreground/5" />
          ))}
        </div>
      ) : state.notifications.length === 0 ? (
        <EmptyState icon={Bell}>No notifications yet. Activity from your learning will appear here.</EmptyState>
      ) : (
        <ul className="space-y-2.5">
          {state.notifications.map((item) => {
            const unread = !item.read;
            const focused = highlightId === item.id;
            return (
              <li key={item.id} ref={(el) => { itemRefs.current[item.id] = el; }}>
                <div
                  className={`flex items-start gap-3 rounded-xl border p-3 sm:p-4 transition ${
                    focused
                      ? "border-emerald-400/50 bg-emerald-400/10 ring-2 ring-emerald-400/30"
                      : unread
                        ? "border-sky-400/20 bg-sky-400/5"
                        : "border-foreground/8 bg-foreground/3"
                  }`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-600 sm:size-9">
                    <Bell className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    {item.senderName && (
                      <p className="mb-1 text-[11px] font-bold tracking-wide text-emerald-700">
                        {item.senderName}
                      </p>
                    )}
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    {item.body && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground/65">{item.body}</p>
                    )}
                    <NotificationAttachmentList attachments={item.attachments} />
                    {item.contentId && (item.contentKind === "lesson" || item.contentKind === "quiz") && (
                      <Link
                        href={`/student/${item.contentKind === "quiz" ? "quizzes" : "lessons"}/${encodeURIComponent(item.contentId)}`}
                        onClick={(event) => event.stopPropagation()}
                        className="mt-2 inline-flex text-xs font-semibold text-emerald-600 hover:underline"
                      >
                        Open {item.contentKind}
                      </Link>
                    )}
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
                    <p className="mt-1 text-xs text-foreground/35">{new Date(item.createdAt).toLocaleString()}</p>
                  </div>
                  {unread ? (
                    <button
                      type="button"
                      onClick={() => void markRead(item.id)}
                      disabled={!ready || markingIds.has(item.id) || markingAll}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-400/10 disabled:opacity-50 sm:px-3 sm:text-xs"
                    >
                      <Check className="size-3.5" aria-hidden />
                      {markingIds.has(item.id) ? "Saving…" : "Read"}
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

      <div className="pt-2">
        <Link href={homeHref} className="text-sm font-semibold text-emerald-600 hover:underline">
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
