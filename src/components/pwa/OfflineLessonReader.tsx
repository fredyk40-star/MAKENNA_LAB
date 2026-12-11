"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, Download, HardDrive, LibraryBig, RefreshCw, Trash2, WifiOff } from "lucide-react";

import { clearCachedLessons, listCachedLessons, removeCachedLesson, type CachedLessonSummary } from "@/lib/pwa/offline-library";

type ChildPackStatus = { cached: number; total: number; abcReady: boolean; numbersReady: boolean };
type OfflineStatus = { lessonCount: number; childPack: ChildPackStatus; version: string };

async function askSw<T>(type: string): Promise<T | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    const worker = reg.active;
    if (!worker) return null;
    return await new Promise<T | null>((resolve) => {
      const channel = new MessageChannel();
      const timeout = window.setTimeout(() => resolve(null), 4000);
      channel.port1.onmessage = (event) => {
        window.clearTimeout(timeout);
        resolve((event.data?.result as T) ?? null);
      };
      worker.postMessage({ type }, [channel.port2]);
    });
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OfflineLessonReader() {
  const [lessons, setLessons] = useState<CachedLessonSummary[]>([]);
  const [status, setStatus] = useState<OfflineStatus | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const [cached, swStatus, estimate] = await Promise.all([
        listCachedLessons(),
        askSw<OfflineStatus>("GET_OFFLINE_STATUS"),
        typeof navigator !== "undefined" && navigator.storage?.estimate
          ? navigator.storage.estimate().catch(() => null)
          : Promise.resolve(null),
      ]);
      setLessons(cached);
      setStatus(swStatus);
      if (estimate && typeof estimate.usage === "number" && typeof estimate.quota === "number") {
        setStorage({ usage: estimate.usage, quota: estimate.quota });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function downloadChildPack() {
    setBusy("pack");
    setMessage(null);
    const result = await askSw<{ saved: number; failed: number; total: number }>("PREFETCH_CHILD_PACK");
    if (result) {
      setMessage(result.failed > 0 ? `Saved ${result.saved} of ${result.total} items. Try again for the rest.` : "ABC/123 learning pack saved for offline use.");
    } else {
      setMessage("Could not save the learning pack right now.");
    }
    setBusy(null);
    await refresh();
  }

  async function removeLesson(id: string) {
    setBusy(id);
    await removeCachedLesson(id);
    setBusy(null);
    await refresh();
  }

  async function clearLessons() {
    if (!window.confirm("Remove all saved lessons from this device?")) return;
    setBusy("clear-lessons");
    await clearCachedLessons();
    await askSw("CLEAR_LESSON_CACHE");
    setBusy(null);
    await refresh();
  }

  async function clearChildPages() {
    if (!window.confirm("Remove cached child pages from this device? Saved lessons will stay.")) return;
    setBusy("clear-child");
    await askSw("CLEAR_CHILD_PAGES");
    setMessage("Cached child pages removed.");
    setBusy(null);
    await refresh();
  }

  const pack = status?.childPack;
  const packPercent = pack ? Math.round((pack.cached / Math.max(pack.total, 1)) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-foreground/10 bg-foreground/5 p-6 backdrop-blur-xl sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
              <LibraryBig className="size-3.5" aria-hidden /> Offline library
            </p>
            <h1 className="mt-4 text-2xl font-bold text-foreground sm:text-3xl">Saved on this device</h1>
            <p className="mt-2 max-w-2xl text-sm text-foreground/65">
              Download lessons while online, then open them here without internet. Private account data is never stored in the app cache.
            </p>
          </div>
          <button type="button" onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2 text-sm font-semibold text-foreground/80 hover:bg-foreground/10">
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden /> Refresh
          </button>
        </div>

        {message && <p className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">{message}</p>}

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Saved lessons</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{lessons.length}</p>
            <p className="mt-1 text-xs text-foreground/55">Available to read offline.</p>
          </div>
          <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">ABC/123 pack</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{packPercent}%</p>
            <p className="mt-1 text-xs text-foreground/55">{pack ? `${pack.cached}/${pack.total} assets cached` : "Checking..."}</p>
          </div>
          <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-foreground/45">Storage used</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{storage ? formatBytes(storage.usage) : "—"}</p>
            <p className="mt-1 text-xs text-foreground/55">{storage ? `of about ${formatBytes(storage.quota)} available` : "Storage estimate unavailable."}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => void downloadChildPack()} disabled={busy === "pack"} className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            <Download className="size-4" aria-hidden /> {busy === "pack" ? "Saving pack..." : "Save ABC/123 pack"}
          </button>
          <button type="button" onClick={() => void clearLessons()} disabled={busy === "clear-lessons" || lessons.length === 0} className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-foreground/10 disabled:opacity-50">
            <Trash2 className="size-4" aria-hidden /> Remove saved lessons
          </button>
          <button type="button" onClick={() => void clearChildPages()} disabled={busy === "clear-child"} className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-foreground/10 disabled:opacity-50">
            <HardDrive className="size-4" aria-hidden /> Clear cached child pages
          </button>
          <Link href="/offline/tutor" className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-4 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-foreground/10">
            <BookOpen className="size-4" aria-hidden /> Offline tutor
          </Link>
        </div>
      </div>

      <div className="mt-6 rounded-3xl border border-foreground/10 bg-foreground/5 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">Downloaded lessons</h2>
          <span className="text-xs text-foreground/50">{lessons.length} item{lessons.length === 1 ? "" : "s"}</span>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-foreground/60">Checking this device...</p>
        ) : lessons.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-foreground/15 p-6 text-sm text-foreground/65">
            <p className="font-medium text-foreground">No lessons saved yet.</p>
            <p className="mt-2">Open a lesson while online and tap <span className="font-semibold">Save for offline</span>. You can also download a subject pack from the subject page.</p>
            <Link href="/student/subjects" className="mt-4 inline-flex items-center gap-2 rounded-full bg-foreground/10 px-4 py-2 text-sm font-semibold text-foreground hover:bg-foreground/15">
              Go to subjects
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{lesson.title}</p>
                  <p className="mt-1 text-xs text-foreground/55">
                    {lesson.subjectName}{lesson.estimatedMinutes ? ` · ${lesson.estimatedMinutes} min` : ""} · <span className="inline-flex items-center gap-1 text-emerald-300"><CheckCircle2 className="size-3" aria-hidden /> Available offline</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/offline/lessons/read?id=${encodeURIComponent(lesson.id)}`} className="rounded-full bg-foreground/10 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-foreground/15">
                    Open
                  </Link>
                  <button type="button" onClick={() => void removeLesson(lesson.id)} disabled={busy === lesson.id} className="rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-semibold text-foreground/70 hover:bg-foreground/10 disabled:opacity-50">
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-xs leading-relaxed text-amber-100/85">
          <p className="flex items-start gap-2"><WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />When offline, private pages may ask you to reconnect. Use this page, saved lesson pages, and the offline tutor.</p>
        </div>
      </div>
    </div>
  );
}
