"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { DAILY_LEARNING_CACHE_KEY, getUtcDateKey } from "@/lib/daily-learning";
import { enqueueSubmission, syncPendingQueue } from "@/lib/pwa/offline-queue";

type Assignment = {
  id: string;
  assignedDate: string;
  completed: boolean;
  title: string;
  world: string;
  description: string;
  href: string;
};

type Props = {
  currentStreak: number;
  longestStreak: number;
  completedCount: number;
  catalogSize: number;
  catalogTarget: number;
  assignment: Assignment | null;
  offlineAssignments: Assignment[];
};

const ASSIGNMENT_CACHE_EVENT = "makenna:daily-learning-cache";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

function subscribeAssignmentCache(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(ASSIGNMENT_CACHE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(ASSIGNMENT_CACHE_EVENT, listener);
  };
}

function getAssignmentCacheSnapshot() {
  try {
    return localStorage.getItem(DAILY_LEARNING_CACHE_KEY) ?? "";
  } catch {
    return "";
  }
}

function getServerAssignmentCacheSnapshot() {
  return "";
}

function isCachedAssignment(value: unknown): value is Assignment {
  if (!value || typeof value !== "object") return false;
  const cached = value as Partial<Assignment>;
  return typeof cached.id === "string"
    && typeof cached.assignedDate === "string"
    && typeof cached.completed === "boolean"
    && typeof cached.title === "string"
    && typeof cached.world === "string"
    && typeof cached.description === "string"
    && typeof cached.href === "string"
    && cached.href.startsWith("/child/");
}

function isCachedAssignments(value: unknown): value is Assignment[] {
  return Array.isArray(value) && value.every(isCachedAssignment);
}

async function postCompletion(assignmentId: string): Promise<void> {
  const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
  if (!csrfResponse.ok) throw new Error("Could not verify this activity. Please reconnect and try again.");
  const csrf = (await csrfResponse.json()) as { csrfToken?: string };
  if (!csrf.csrfToken) throw new Error("Could not verify this activity. Please reconnect and try again.");

  const response = await fetch("/api/child/daily-learning/complete", {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf.csrfToken,
    },
    body: JSON.stringify({ assignmentId }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? "Could not save your activity. Please try again.");
  }
}

async function queueCompletion(assignmentId: string): Promise<void> {
  await enqueueSubmission({
    id: `daily-learning:${assignmentId}`,
    kind: "exercise",
    url: "/api/child/daily-learning/complete",
    method: "POST",
    body: { assignmentId },
    idempotencyKey: `daily-learning:${assignmentId}`,
  });
}

export function DailyLearningCard({
  currentStreak,
  longestStreak,
  completedCount,
  catalogSize,
  catalogTarget,
  assignment: initialAssignment,
  offlineAssignments,
}: Props) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getServerOnlineSnapshot);
  const cachedSnapshot = useSyncExternalStore(
    subscribeAssignmentCache,
    getAssignmentCacheSnapshot,
    getServerAssignmentCacheSnapshot,
  );
  const cachedAssignments = useMemo(() => {
    try {
      const parsed: unknown = cachedSnapshot ? JSON.parse(cachedSnapshot) : [];
      return isCachedAssignments(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [cachedSnapshot]);
  const todayCachedAssignment = cachedAssignments.find((item) => item.assignedDate === getUtcDateKey()) ?? null;
  const [completedOverride, setCompletedOverride] = useState<Assignment | null>(null);
  const serverAssignment = initialAssignment?.assignedDate === getUtcDateKey() ? initialAssignment : null;
  const assignment = completedOverride?.assignedDate === getUtcDateKey()
    ? completedOverride
    : todayCachedAssignment?.completed
      ? todayCachedAssignment
      : serverAssignment ?? todayCachedAssignment;
  const [completedCountLocal, setCompletedCountLocal] = useState(completedCount);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (online && offlineAssignments.length) {
      try {
        const cachedById = new Map(cachedAssignments.map((item) => [item.id, item]));
        const merged = offlineAssignments.map((item) => {
          const cached = cachedById.get(item.id);
          return cached?.completed ? cached : item;
        });
        localStorage.setItem(DAILY_LEARNING_CACHE_KEY, JSON.stringify(merged));
        window.dispatchEvent(new Event(ASSIGNMENT_CACHE_EVENT));
      } catch (error) {
        console.error("[daily-learning] could not cache upcoming activities", error);
      }
    }
  }, [cachedAssignments, offlineAssignments, online]);

  useEffect(() => {
    const handleOnline = () => {
      void syncPendingQueue()
        .then(() => router.refresh())
        .catch(() => setMessage("Could not sync your activity yet. It will stay saved on this device."));
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [router]);

  async function markComplete() {
    if (!assignment || assignment.completed || working) return;
    setWorking(true);
    setMessage("");
    try {
      if (!online) {
        await queueCompletion(assignment.id);
        setMessage("Saved on this device. It will sync when you’re back online.");
      } else {
        try {
          await postCompletion(assignment.id);
          setMessage("Great work! Today’s activity is recorded.");
        } catch (error) {
          if (!(error instanceof TypeError)) throw error;
          await queueCompletion(assignment.id);
          setMessage("Connection lost. Saved on this device and will sync when you’re back online.");
        }
      }

      const completed = { ...assignment, completed: true };
      setCompletedOverride(completed);
      setCompletedCountLocal((count) => count + 1);
      try {
        const assignments = cachedAssignments.filter((item) => item.id !== completed.id);
        const cached = [...assignments, completed];
        localStorage.setItem(
          DAILY_LEARNING_CACHE_KEY,
          JSON.stringify(cached),
        );
        window.dispatchEvent(new Event(ASSIGNMENT_CACHE_EVENT));
      } catch {
        setMessage("Activity recorded, but this browser could not keep an offline copy.");
      }
      if (online) router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The activity could not be recorded.");
    } finally {
      setWorking(false);
    }
  }

  const totalCompleted = Math.max(completedCountLocal, completedCount);
  const progress = Math.min(100, Math.round((catalogSize / catalogTarget) * 100));

  return (
    <section className="grid gap-4 rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-400/10 to-rose-400/10 p-5 shadow-sm sm:grid-cols-2 sm:p-6">
      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-amber-200">🔥 Learning streak</p>
        <p className="mt-1 text-2xl font-extrabold text-foreground">
          {currentStreak} {currentStreak === 1 ? "day" : "days"}
        </p>
        <p className="mt-1 text-sm text-foreground/65">
          Longest streak: {longestStreak} {longestStreak === 1 ? "day" : "days"}
        </p>
        <p className="mt-3 text-xs font-semibold text-foreground/65">
          Activity catalog: {catalogSize.toLocaleString()} of {catalogTarget.toLocaleString()} ideas
        </p>
        <progress className="mt-1 h-2 w-full accent-amber-400" value={progress} max={100} aria-label="Activity catalog progress" />
        <p className="mt-1 text-xs text-foreground/65">
          Completed daily activities: {totalCompleted.toLocaleString()}
        </p>
      </div>

      <div className="rounded-xl border border-foreground/10 bg-background/60 p-4">
        <p className="font-bold text-foreground">Today&apos;s learning activity</p>
        {assignment ? (
          <>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-primary">
              {assignment.world.replaceAll("_", " ")}
            </p>
            <p className="mt-1 font-semibold text-foreground">{assignment.title}</p>
            <p className="mt-1 text-sm text-foreground/65">{assignment.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={assignment.href}
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Start activity
              </Link>
              <button
                type="button"
                onClick={() => void markComplete()}
                disabled={working || assignment.completed}
                className="inline-flex min-h-11 items-center rounded-xl border border-foreground/15 px-4 py-2 text-sm font-bold text-foreground transition hover:bg-foreground/5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {assignment.completed ? "Completed today ✓" : working ? "Saving…" : "I finished it"}
              </button>
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm text-foreground/65">
            {online
              ? "Today’s activity is being prepared. Please refresh in a moment."
              : "This device has no saved activity for today yet. Reconnect once to download it."}
          </p>
        )}
        {catalogSize < catalogTarget && (
          <p className="mt-2 text-xs text-foreground/45">
            {catalogSize.toLocaleString()} activities are ready; more can be imported as the catalog grows.
          </p>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-xs text-foreground/65 sm:col-span-2">
        {message || (assignment?.completed
          ? "Today’s activity is recorded to your learning streak."
          : online
            ? "Complete today’s activity to add it to your learning streak."
            : "Offline: today’s saved activity can still be recorded on this device.")}
      </p>
    </section>
  );
}
