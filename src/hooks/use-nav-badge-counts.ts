"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Keeps a navigation badge count fresh without a full page reload.
 *
 * Badges are supplementary, so every failure is silent and the previous value
 * is kept. Counts refresh when:
 * - the component mounts or `refreshKey` changes (usually the pathname),
 * - the tab regains focus or becomes visible again,
 * - a portal dispatches one of the `events` after marking things read,
 * - a low-frequency poll runs while the tab is visible.
 */
export function useNavBadgeCounts<T>({
  url,
  select,
  events = [],
  pollMs = 60_000,
  refreshKey,
}: {
  url: string;
  /** Extracts the badge value from the endpoint payload; return null to ignore. */
  select: (data: unknown) => T | null;
  /** Window event names that should trigger an immediate refresh. */
  events?: readonly string[];
  /** Background poll interval while the tab is visible. */
  pollMs?: number;
  /** Any value that should trigger a refetch (typically the pathname). */
  refreshKey?: string;
}): T | null {
  const [value, setValue] = useState<T | null>(null);
  const selectRef = useRef(select);
  const eventsKey = events.join("|");

  useEffect(() => {
    selectRef.current = select;
  }, [select]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(url, { credentials: "include", cache: "no-store" });
      if (!response.ok) return;
      const data: unknown = await response.json();
      const next = selectRef.current(data);
      if (next !== null) setValue(next);
    } catch {
      // Badges are supplementary; navigation still works without counts.
    }
  }, [url]);

  useEffect(() => {
    void refresh();
    const handleFocus = () => void refresh();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(handleVisibility, pollMs);

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    const names = eventsKey ? eventsKey.split("|").filter(Boolean) : [];
    for (const name of names) window.addEventListener(name, handleFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      for (const name of names) window.removeEventListener(name, handleFocus);
    };
  }, [refresh, refreshKey, eventsKey, pollMs]);

  return value;
}
