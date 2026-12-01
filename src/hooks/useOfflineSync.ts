"use client";

import { useState, useEffect, useCallback, useSyncExternalStore } from "react";
import { syncProgress, getSyncStatus, saveProgressOffline } from "@/lib/offline/abc-sync";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

function getOnlineSnapshot() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

/**
 * React hook that tracks online/offline status, manages the sync queue,
 * and provides helpers to save progress (online or offline).
 */
export function useOfflineSync() {
  const isOnline = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getServerOnlineSnapshot);
  const [syncState, setSyncState] = useState<{
    pending: number;
    synced: number;
    total: number;
  }>({ pending: 0, synced: 0, total: 0 });
  const [syncMessage, setSyncMessage] = useState<string>("");

  // Listen for online/offline events
  useEffect(() => {
    const goOnline = async () => {
      setSyncMessage("Internet connection restored. Synchronising your progress...");
      try {
        const result = await syncProgress();
        const status = await getSyncStatus();
        setSyncState(status);
        if (result.synced > 0) {
          setSyncMessage(`Your learning progress is up to date. (${result.synced} activities synced)`);
        } else {
          setSyncMessage("Your learning progress is up to date.");
        }
      } catch {
        setSyncMessage("Could not sync progress. Will try again later.");
      }
    };
    const goOffline = () => {
      setSyncMessage("You are learning offline. Your progress is saved on this device.");
    };

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);

    // Check sync status on mount
    getSyncStatus().then(setSyncState).catch(() => {});

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  /**
   * Save progress – tries the server first; falls back to IndexedDB when offline.
   */
  const saveProgress = useCallback(
    async (data: {
      letterId: string;
      completedFlags: number;
      pointsEarned: number;
      rewardKey?: string;
    }) => {
      if (isOnline) {
        try {
          const res = await fetch("/api/learning/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(data),
          });
          if (res.ok) return { saved: "server" as const };
          // If server fails, fall through to offline save
        } catch {
          // Network error – save offline
        }
      }
      await saveProgressOffline(data);
      const status = await getSyncStatus();
      setSyncState(status);
      setSyncMessage("You are learning offline. Your progress is saved on this device.");
      return { saved: "offline" as const };
    },
    [isOnline]
  );

  /** Trigger a manual sync attempt */
  const triggerSync = useCallback(async () => {
    if (!isOnline) {
      setSyncMessage("You are offline. Sync will happen when connection returns.");
      return;
    }
    setSyncMessage("Synchronising your progress...");
    try {
      const result = await syncProgress();
      const status = await getSyncStatus();
      setSyncState(status);
      setSyncMessage(
        result.synced > 0
          ? `Synced ${result.synced} activities. Your progress is up to date.`
          : "Your learning progress is up to date."
      );
    } catch {
      setSyncMessage("Could not sync progress. Will try again later.");
    }
  }, [isOnline]);

  return {
    isOnline,
    syncState,
    syncMessage,
    saveProgress,
    triggerSync,
  };
}
