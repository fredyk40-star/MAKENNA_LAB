"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { StudentCelebration } from "@/components/student/StudentCelebration";

const STORAGE_KEY = "makenna.celebrated-badges";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function getSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function getServerSnapshot(): string {
  return "";
}

function readCelebrated(raw: string): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

/**
 * Celebrates badges that were unlocked since the learner last visited this page.
 * The list of seen badges lives in localStorage, so a badge popped on the quiz
 * screen is not repeated here, while a badge earned in a lesson still gets its
 * moment the next time the learner opens their badge shelf.
 */
export function AchievementsCelebration({
  earned,
}: {
  earned: { id: string; title: string; description: string }[];
}) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [dismissed, setDismissed] = useState(false);
  const celebrated = readCelebrated(stored);
  const fresh = earned.filter((badge) => !celebrated.has(badge.id)).slice(0, 3);

  useEffect(() => {
    if (fresh.length === 0) return;
    try {
      const merged = Array.from(new Set([...readCelebrated(getSnapshot()), ...fresh.map((badge) => badge.id)]));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Storage unavailable: the celebration still shows this visit.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored, fresh.length]);

  return (
    <StudentCelebration
      open={fresh.length > 0 && !dismissed}
      onClose={() => setDismissed(true)}
      title={fresh.length === 1 ? "New badge unlocked!" : `${fresh.length} new badges!`}
      subtitle={
        fresh.length === 1
          ? "You earned this from real learning activity. Tap below to see it on your shelf."
          : "Your learning is adding up. Here are your latest additions."
      }
      emoji="🏅"
      badges={fresh.map((badge) => ({ code: badge.id, title: badge.title }))}
    />
  );
}
