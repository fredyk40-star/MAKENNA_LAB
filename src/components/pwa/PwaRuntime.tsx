"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, CloudUpload, Download, RefreshCw, WifiOff, X } from "lucide-react";

import { applyPwaUpdate, registerPwa } from "@/lib/pwa/register";
import { playSound } from "@/lib/pwa/sound";
import {
  clearBlockedSubmissions,
  listPendingSubmissions,
  pendingSubmissionCount,
  syncPendingQueue,
  type QueuedSubmission,
  type SyncResult,
} from "@/lib/pwa/offline-queue";

type ConnectivityDetail = { online: boolean };
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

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

function kindLabel(kind: QueuedSubmission["kind"]): string {
  if (kind === "lesson") return "Lesson";
  if (kind === "quiz") return "Quiz";
  if (kind === "game") return "Game";
  return "Activity";
}

/** Registers the service worker and surfaces offline/sync/install/update state. */
export function PwaRuntime() {
  const pathname = usePathname();
  const isDeveloperPortal = pathname.startsWith("/developer");
  const online = useSyncExternalStore(subscribeToConnectivity, getOnlineSnapshot, () => true);
  const [pending, setPending] = useState(0);
  const [pendingItems, setPendingItems] = useState<QueuedSubmission[]>([]);
  const [showPending, setShowPending] = useState(false);
  const [synced, setSynced] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);
  const noticeTimer = useRef<number | null>(null);

  useEffect(() => {
    void registerPwa();

    async function refreshPending() {
      try {
        const items = await listPendingSubmissions();
        setPendingItems(items);
        setPending(items.filter((item) => !item.blocked).length);
      } catch {
        setPending(await pendingSubmissionCount());
      }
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
      if (event.data?.type === "PWA_SYNC_RESULT" && event.data.detail) {
        window.dispatchEvent(new CustomEvent("makenna:pwa-sync", { detail: event.data.detail as SyncResult }));
      }
    }

    function onUpdateReady() {
      setUpdateReady(true);
    }
    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setInstallEvent(null);
    }

    void refreshPending();
    void refreshBadge();
    window.addEventListener("makenna:connectivity", onConnectivity);
    window.addEventListener("makenna:pwa-sync", onSync);
    window.addEventListener("makenna:pwa-update-ready", onUpdateReady);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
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
      window.removeEventListener("makenna:pwa-update-ready", onUpdateReady);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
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

  async function installApp() {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstallEvent(null);
  }

  async function clearBlocked() {
    await clearBlockedSubmissions();
    const items = await listPendingSubmissions().catch(() => []);
    setPendingItems(items);
    setPending(items.filter((item) => !item.blocked).length);
  }

  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  const showOffline = !online;
  const showSynced = !isDeveloperPortal && online && synced !== null && synced > 0;
  const showPendingBanner = !isDeveloperPortal && online && pendingItems.length > 0 && synced === null;
  const showInstall = Boolean(installEvent) && !installDismissed && !isStandalone && !showOffline;
  const hasBlocked = pendingItems.some((item) => item.blocked);

  return (
    <>
      {updateReady && !isDeveloperPortal && (
        <div className="fixed inset-x-3 top-[calc(var(--makenna-safe-top)+4.5rem)] z-[85] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-sky-400/25 bg-background/95 px-4 py-3 text-sm text-foreground shadow-2xl backdrop-blur-xl">
          <RefreshCw className="size-4 shrink-0 text-sky-300" aria-hidden />
          <span className="flex-1">A new version of Makenna Lab is ready.</span>
          <button type="button" onClick={() => void applyPwaUpdate()} className="rounded-full bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white">Refresh</button>
        </div>
      )}

      {showInstall && (
        <div className="fixed inset-x-3 bottom-[calc(var(--makenna-safe-bottom)+5.25rem)] z-[80] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-foreground/15 bg-background/95 px-4 py-3 text-sm text-foreground shadow-2xl backdrop-blur-xl md:bottom-4">
          <Download className="size-4 shrink-0 text-emerald-300" aria-hidden />
          <span className="flex-1 leading-snug">
            {isDeveloperPortal
              ? "Install Makenna Dev for secure access to your online admin workspace."
              : "Install Makenna Lab for faster access and offline learning."}
          </span>
          <button type="button" onClick={() => void installApp()} className="rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">Install</button>
          <button type="button" onClick={() => setInstallDismissed(true)} aria-label="Dismiss install prompt" className="rounded-full p-1 text-foreground/60 hover:bg-foreground/10"><X className="size-4" aria-hidden /></button>
        </div>
      )}

      {(showOffline || showSynced || showPendingBanner) && !showInstall && !isDeveloperPortal && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-3 bottom-[calc(var(--makenna-safe-bottom)+5.25rem)] z-[80] mx-auto max-w-sm rounded-2xl border border-foreground/15 bg-background/95 px-4 py-3 text-sm text-foreground shadow-2xl shadow-black/40 backdrop-blur-xl md:bottom-4"
        >
          <div className="flex items-center gap-3">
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
                  {synced} learning update{synced === 1 ? "" : "s"} synced.
                </span>
              </>
            ) : (
              <>
                <CloudUpload className="size-4 shrink-0 text-sky-300" aria-hidden />
                <span className="flex-1 leading-snug">
                  {pendingItems.length} learning update{pendingItems.length === 1 ? "" : "s"} waiting to sync.
                </span>
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  disabled={syncing}
                  className="rounded-full border border-foreground/20 px-3 py-1.5 text-xs font-semibold text-foreground/85 transition hover:bg-foreground/10 disabled:opacity-40"
                >
                  {syncing ? "Syncing." : "Sync now"}
                </button>
              </>
            )}
          </div>

          {showPendingBanner && (
            <div className="mt-2 border-t border-foreground/10 pt-2">
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => setShowPending((v) => !v)} className="text-xs font-semibold text-foreground/70 underline underline-offset-2">
                  {showPending ? "Hide details" : "View pending uploads"}
                </button>
                <Link href="/offline/lessons" className="text-xs font-semibold text-emerald-500 underline underline-offset-2">Saved lessons</Link>
              </div>
              {showPending && (
                <div className="mt-2 space-y-2">
                  <ul className="space-y-1.5 text-xs text-foreground/70">
                    {pendingItems.slice(0, 8).map((item) => (
                      <li key={item.id} className="flex items-start justify-between gap-2 rounded-lg bg-foreground/5 px-2 py-1.5">
                        <span>
                          <span className="font-medium text-foreground/85">{kindLabel(item.kind)}</span>
                          {item.blocked ? <span className="ml-2 text-amber-500">Needs sign-in</span> : <span className="ml-2 text-foreground/45">Queued</span>}
                          {item.lastError ? <span className="block text-[11px] text-foreground/45">{item.lastError}</span> : null}
                        </span>
                        <span className="shrink-0 text-foreground/40">{new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      </li>
                    ))}
                  </ul>
                  {hasBlocked && (
                    <button type="button" onClick={() => void clearBlocked()} className="text-[11px] font-semibold text-rose-400 underline underline-offset-2">
                      Clear blocked uploads
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

