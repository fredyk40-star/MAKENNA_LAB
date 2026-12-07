"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck2, CheckCircle2, Flame, Sparkles, Volume2 } from "lucide-react";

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
function getOnlineSnapshot() { return navigator.onLine; }
function getServerOnlineSnapshot() { return true; }

function subscribeAssignmentCache(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(ASSIGNMENT_CACHE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(ASSIGNMENT_CACHE_EVENT, listener);
  };
}
function getAssignmentCacheSnapshot() {
  try { return localStorage.getItem(DAILY_LEARNING_CACHE_KEY) ?? ""; } catch { return ""; }
}
function getServerAssignmentCacheSnapshot() { return ""; }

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
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf.csrfToken },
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

function speakMission(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Speech is optional; ignore unsupported browsers.
  }
}

function friendlyWorld(world: string): string {
  return world.replaceAll("_", " ");
}

export function DailyMissionCard({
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
  const today = getUtcDateKey();
  const todayCachedAssignment = cachedAssignments.find((item) => item.assignedDate === today) ?? null;
  const [completedOverride, setCompletedOverride] = useState<Assignment | null>(null);
  const serverAssignment = initialAssignment?.assignedDate === today ? initialAssignment : null;
  const assignment = completedOverride?.assignedDate === today
    ? completedOverride
    : todayCachedAssignment?.completed
      ? todayCachedAssignment
      : serverAssignment ?? todayCachedAssignment;
  const [completedCountLocal, setCompletedCountLocal] = useState(completedCount);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [celebrating, setCelebrating] = useState(false);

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

  // Auto-speak today's mission once on mount (child-friendly).
  useEffect(() => {
    if (!assignment || assignment.completed) return;
    const key = `makenna:mission-spoken:${assignment.id}`;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch {
      // ignore storage issues
    }
    const timer = window.setTimeout(() => {
      speakMission(`Today's 5 minute mission. ${assignment.title}. ${assignment.description}`);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [assignment]);

  const upcoming = useMemo(() => {
    const source = offlineAssignments.length > 0 ? offlineAssignments : cachedAssignments;
    return source
      .filter((item) => item.assignedDate >= today)
      .sort((a, b) => a.assignedDate.localeCompare(b.assignedDate))
      .slice(0, 3);
  }, [cachedAssignments, offlineAssignments, today]);

  async function markComplete() {
    if (!assignment || assignment.completed || working) return;
    setWorking(true);
    setMessage("");
    try {
      if (!online) {
        await queueCompletion(assignment.id);
        setMessage("Saved on this device. It will sync when you're back online.");
      } else {
        try {
          await postCompletion(assignment.id);
          setMessage("Great work! Today's mission is done.");
        } catch (error) {
          if (!(error instanceof TypeError)) throw error;
          await queueCompletion(assignment.id);
          setMessage("Connection lost. Saved on this device and will sync when you're back online.");
        }
      }

      const completed = { ...assignment, completed: true };
      setCompletedOverride(completed);
      setCompletedCountLocal((count) => count + 1);
      setCelebrating(true);
      window.setTimeout(() => setCelebrating(false), 1800);
      try {
        const assignments = cachedAssignments.filter((item) => item.id !== completed.id);
        localStorage.setItem(DAILY_LEARNING_CACHE_KEY, JSON.stringify([...assignments, completed]));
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

  const missionText = assignment ? `${assignment.title}. ${assignment.description}` : "";

  return (
    <section className="overflow-hidden rounded-[2rem] border border-emerald-300/25 bg-gradient-to-br from-emerald-500/12 via-cyan-500/10 to-amber-500/10 p-6 shadow-xl shadow-emerald-950/10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-100/90">
            <Sparkles className="size-3.5" aria-hidden /> Today&apos;s 5-minute mission
          </p>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-foreground">A small mission, every day</h2>
          <p className="mt-2 max-w-2xl text-sm text-foreground/72">
            Do one fun activity. Keep your streak growing!
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-2xl border border-orange-300/25 bg-black/10 px-3 py-2">
            <p className="flex items-center justify-center gap-1 font-bold text-orange-200">
              <Flame className="size-3.5" aria-hidden /> {currentStreak}
            </p>
            <p className="mt-1 text-foreground/60">Day streak</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2">
            <p className="font-bold text-foreground">{longestStreak}</p>
            <p className="mt-1 text-foreground/60">Best</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/10 px-3 py-2">
            <p className="font-bold text-foreground">{completedCountLocal}</p>
            <p className="mt-1 text-foreground/60">Done</p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className={`rounded-2xl border p-4 ${celebrating ? "animate-scale-in border-amber-300/40 bg-amber-400/10" : "border-white/10 bg-black/10"}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-foreground/55">Today&apos;s mission</p>
          {assignment ? (
            <>
              <div className="mt-2 flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-bold text-foreground">{assignment.title}</p>
                  <p className="mt-1 text-sm text-foreground/72">{assignment.description}</p>
                  <p className="mt-2 text-xs text-foreground/50">World: {friendlyWorld(assignment.world)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakMission(missionText)}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-foreground/80 transition hover:bg-white/10"
                  aria-label="Read mission aloud"
                  title="Read mission aloud"
                >
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href={assignment.href}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-400 px-5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
                >
                  {assignment.completed ? "Play again" : "Start mission"}
                </Link>
                <button
                  type="button"
                  onClick={() => void markComplete()}
                  disabled={assignment.completed || working}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 text-sm font-semibold text-foreground transition hover:bg-white/10 disabled:opacity-50"
                >
                  <CheckCircle2 className="size-4" aria-hidden />
                  {assignment.completed ? "Mission done" : working ? "Saving..." : "I did it!"}
                </button>
              </div>

              {celebrating && (
                <p className="mt-3 text-sm font-semibold text-amber-200">🎉 Great job! You completed today&apos;s mission!</p>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-foreground/72">
              Your next mission is getting ready. Check back in a moment.
            </p>
          )}

          {message ? <p className="mt-3 text-sm text-foreground/75">{message}</p> : null}
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-foreground/55">
            <CalendarCheck2 className="size-3.5" aria-hidden /> Your missions
          </p>
          <ul className="mt-3 space-y-2">
            {(upcoming.length ? upcoming : assignment ? [assignment] : []).map((item, index) => {
              const isToday = item.assignedDate === today;
              return (
                <li key={item.id} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${item.completed ? "bg-emerald-400/20 text-emerald-200" : "bg-white/10 text-foreground/70"}`}>
                    {item.completed ? "✓" : index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {item.title}
                      {isToday ? <span className="ml-2 text-[10px] font-bold uppercase tracking-wide text-emerald-200">Today</span> : null}
                    </p>
                    <p className="text-xs text-foreground/55">{item.completed ? "Completed" : isToday ? "Ready for you" : "Coming up"}</p>
                  </div>
                </li>
              );
            })}
            {upcoming.length === 0 && !assignment ? (
              <li className="text-sm text-foreground/60">No missions loaded yet.</li>
            ) : null}
          </ul>
          <p className="mt-4 text-xs text-foreground/45">
            {catalogSize.toLocaleString()} activities available now (goal: {catalogTarget.toLocaleString()}).
          </p>
        </div>
      </div>
    </section>
  );
}

// Backward-compatible export for existing imports.
export { DailyMissionCard as DailyLearningCard };
