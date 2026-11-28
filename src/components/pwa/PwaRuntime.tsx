"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudUpload, WifiOff } from "lucide-react";

import { registerPwa } from "@/lib/pwa/register";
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

    function onConnectivity(event: Event) {
      const detail = (event as CustomEvent<ConnectivityDetail>).detail;
      if (detail?.online) void refreshPending();
    }

    function onSync(event: Event) {
      const detail = (event as CustomEvent<SyncResult>).detail;
      setSyncing(false);
      setSynced(detail.sent);
      void refreshPending();
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      noticeTimer.current = window.setTimeout(() => setSynced(null), 5000);
    }

    void refreshPending();
    window.addEventListener("makenna:connectivity", onConnectivity);
    window.addEventListener("makenna:pwa-sync", onSync);
    window.addEventListener("online", refreshPending);
    return () => {
      window.removeEventListener("makenna:connectivity", onConnectivity);
      window.removeEventListener("makenna:pwa-sync", onSync);
      window.removeEventListener("online", refreshPending);
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    };
  }, []);

  async function syncNow() {
    setSyncing(true);
    await syncPendingQueue();
    setSyncing(false);
  }

  const showOffline = !online;
  const showSynced = online && synced !== null;
  const showPending = online && pending > 0 && synced === null;

  if (!showOffline && !showSynced && !showPending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-[80] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-foreground/15 bg-background/95 px-4 py-3 text-sm text-foreground shadow-2xl shadow-black/40 backdrop-blur-xl md:bottom-4"
    >
      {showOffline ? (
        <>
          <WifiOff className="size-4 shrink-0 text-amber-300" aria-hidden />
          <span className="flex-1 leading-snug">
            You&apos;re offline. Saved lessons still work and answers will sync later.
          </span>
        </>
      ) : showSynced ? (
        <>
          <CheckCircle2 className="size-4 shrink-0 text-emerald-300" aria-hidden />
          <span className="flex-1 leading-snug">
            {synced > 0 ? `${synced} answer${synced === 1 ? "" : "s"} synced.` : "You're back online."}
          </span>
        </>
      ) : (
        <>
          <CloudUpload className="size-4 shrink-0 text-sky-300" aria-hidden />
          <span className="flex-1 leading-snug">
            {pending} answer{pending === 1 ? "" : "s"} waiting to sync.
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
