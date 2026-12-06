"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudUpload, WifiOff } from "lucide-react";

import { registerPwa } from "@/lib/pwa/register";
import { playSound } from "@/lib/pwa/sound";
import {
  pendingSubmissionCount,
  syncPendingQueue,
  type SyncResult,
} from "@/lib/pwa/offline-queue";

type ConnectivityDetail = { online: boolean };

function subscribeToConnectivity(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  window.addEventListener("makenna:connectivity", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
    window.removeEventListener("makenna:connectivity", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

/** Registers the service worker and surfaces offline/sync state without blocking content. */
export function PwaRuntime() {
  const online = useSyncExternalStore(subscribeToConnectivity, getOnlineSnapshot, () => true);
  const [pending, setPending] = useState(0);
  const [synced, setSynced] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const noticeTimer = useRef<number | null>(null);

  useEffect(() => {
    void registerPwa();

    async function refreshPending() {
      setPending(await pendingSubmissionCount());
    }

    async function refreshBadge() {
      if (!("setAppBadge" in navigator)) return;
      try {
        const pathname = window.location.pathname;
        const isLoginRoute = /^\/(child|student|parent)\/login(?:\/|$)/.test(pathname);
        const isChildOrStudentRoute =
          pathname === "/child" ||
          pathname.startsWith("/child/") ||
          pathname === "/student" ||
          pathname.startsWith("/student/");
        const isParentRoute = pathname === "/parent" || pathname.startsWith("/parent/");
        if (isLoginRoute || (!isChildOrStudentRoute && !isParentRoute)) {
          await (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.();
          return;
        }

        let count = 0;
        const response = await fetch(
          isParentRoute ? "/api/parent/nav-counts" : "/api/student/notifications/count",
          {
          credentials: "include",
          cache: "no-store",
          },
        );
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            await (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.();
          }
          return;
        }
        if (isParentRoute) {
          const data = (await response.json()) as { counts?: { unreadNotifications?: number } };
          count = Number(data.counts?.unreadNotifications ?? 0);
        } else {
          const data = (await response.json()) as { count?: number };
          count = Number(data.count ?? 0);
        }
        if (count > 0) {
          await (navigator as Navigator & { setAppBadge?: (n: number) => Promise<void> }).setAppBadge?.(count);
        } else {
          await (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.();
        }
      } catch {
        // Badge updates are supplementary; never break the page.
      }
    }

    function onConnectivity(event: Event) {
      const detail = (event as CustomEvent<ConnectivityDetail>).detail;
      if (detail?.online) void refreshPending();
      if (detail?.online) void refreshBadge();
    }

    function onBrowserOnline() {
      void refreshPending();
      void refreshBadge();
      void syncPendingQueue().catch(() => {
        window.dispatchEvent(new CustomEvent<SyncResult>("makenna:pwa-sync", {
          detail: { sent: 0, failed: 1, blocked: 0, syncedLessons: [] },
        }));
      });
    }

    function onSync(event: Event) {
      const detail = (event as CustomEvent<SyncResult>).detail;
      setSyncing(false);
      setSynced(detail.sent);
      void refreshPending();
      void refreshBadge();
      if (detail.sent > 0) playSound("success");
      if (detail.failed > 0 && detail.sent === 0) playSound("error");
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      noticeTimer.current = window.setTimeout(() => setSynced(null), 5000);
    }

    function onMessage(event: MessageEvent) {
      if (event.data?.type === "PLAY_SOUND") {
        playSound((event.data.name as "success" | "notify" | "error" | "tap") ?? "notify");
      }
    }

    void refreshPending();
    void refreshBadge();
    window.addEventListener("makenna:connectivity", onConnectivity);
    window.addEventListener("makenna:pwa-sync", onSync);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    window.addEventListener("online", onBrowserOnline);
    window.addEventListener("focus", refreshBadge);
    let lastTap = 0;
    function onTap(event: Event) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const button = target.closest("button, [role='button']");
      if (!button) return;
      const now = Date.now();
      if (now - lastTap < 120) return;
      lastTap = now;
      playSound("tap");
    }
    document.addEventListener("click", onTap, { passive: true });
    const badgeInterval = window.setInterval(() => void refreshBadge(), 5 * 60 * 1000);
    return () => {
      window.removeEventListener("makenna:connectivity", onConnectivity);
      window.removeEventListener("makenna:pwa-sync", onSync);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
      window.removeEventListener("online", onBrowserOnline);
      window.removeEventListener("focus", refreshBadge);
      document.removeEventListener("click", onTap);
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      window.clearInterval(badgeInterval);
    };
  }, []);

  async function syncNow() {
    setSyncing(true);
    try {
      await syncPendingQueue();
    } finally {
      setSyncing(false);
    }
  }

  const showOffline = !online;
  // A zero-answer background sync must not raise a "back online" toast: that
  // used to cover content on every ordinary page load.
  const showSynced = online && synced !== null && synced > 0;
  const showPending = online && pending > 0 && synced === null;

  if (!showOffline && !showSynced && !showPending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-[calc(var(--makenna-safe-bottom)+5.25rem)] z-[80] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-foreground/15 bg-background/95 px-4 py-3 text-sm text-foreground shadow-2xl shadow-black/40 backdrop-blur-xl md:bottom-4"
    >
      {showOffline ? (
        <>
          <WifiOff className="size-4 shrink-0 text-amber-300" aria-hidden />
          <span className="flex-1 leading-snug">
            You&apos;re offline. Saved activities still work and your learning progress will sync later.
          </span>
        </>
      ) : showSynced ? (
        <>
          <CheckCircle2 className="size-4 shrink-0 text-emerald-300" aria-hidden />
          <span className="flex-1 leading-snug">
            {synced > 0 ? `${synced} learning update${synced === 1 ? "" : "s"} synced.` : "You're back online."}
          </span>
        </>
      ) : (
        <>
          <CloudUpload className="size-4 shrink-0 text-sky-300" aria-hidden />
          <span className="flex-1 leading-snug">
            {pending} learning update{pending === 1 ? "" : "s"} waiting to sync.
          </span>
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={syncing}
            className="rounded-full border border-foreground/20 px-3 py-1.5 text-xs font-semibold text-foreground/85 transition hover:bg-foreground/10 disabled:opacity-40"
          >
            {syncing ? "Syncing…" : "Sync now"}
          </button>
        </>
      )}
    </div>
  );
}
