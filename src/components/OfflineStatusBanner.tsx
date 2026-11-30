"use client";

import React from "react";
import { useOfflineSync } from "@/hooks/useOfflineSync";

/**
 * A small banner that shows the child whether they're online or offline,
 * how many activities are pending sync, and the last sync message.
 * Place this inside the ABC Learning World layout.
 */
export default function OfflineStatusBanner() {
  const { isOnline, syncState, syncMessage, triggerSync, prefetchAlphabet } =
    useOfflineSync();

  return (
    <div
      className={`mx-auto mb-4 flex max-w-2xl items-center justify-between rounded-lg px-4 py-2 text-sm shadow ${
        isOnline
          ? "bg-green-100 text-green-800"
          : "bg-amber-100 text-amber-800"
      }`}
    >
      <div className="flex items-center gap-2">
        {/* Status dot */}
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${
            isOnline ? "bg-green-500" : "bg-amber-500"
          }`}
        />
        <span>{isOnline ? "Online" : "Offline"}</span>
        {syncState.pending > 0 && (
          <span className="ml-2 rounded bg-white bg-opacity-60 px-2 py-0.5 text-xs font-medium">
            {syncState.pending} unsaved
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {syncMessage && (
          <span className="hidden text-xs sm:inline">{syncMessage}</span>
        )}
        {isOnline && syncState.pending > 0 && (
          <button
            onClick={triggerSync}
            className="rounded bg-green-600 px-2 py-1 text-xs text-white hover:bg-green-700"
          >
            Sync Now
          </button>
        )}
        {isOnline && (
          <button
            onClick={prefetchAlphabet}
            className="rounded bg-indigo-600 px-2 py-1 text-xs text-white hover:bg-indigo-700"
            title="Download alphabet content for offline use"
          >
            📥 Save for Offline
          </button>
        )}
      </div>
    </div>
  );
}
