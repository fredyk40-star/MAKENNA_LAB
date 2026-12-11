"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BookOpen, CloudOff, Wifi } from "lucide-react";

import { rememberOfflineTutorLesson } from "@/lib/pwa/offline-tutor-pack";

type OfflineLesson = {
  id: string;
  title: string;
  subjectName: string;
  description: string | null;
  estimatedMinutes: number;
  objectives: string[];
  sections: Array<{
    id: string;
    title: string;
    content: string | null;
    examples: string[];
    exercises: Array<{ id: string; prompt: string }>;
    resources: Array<{ title: string; type: string; url: string }>;
  }>;
};

type ResponseBody = { ok?: boolean; lesson?: OfflineLesson; error?: { message?: string } };

function subscribeToConnectivity(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

/** Reads an explicitly cached lesson from the service worker; no private DTOs are stored. */
export function OfflineLessonReadClient() {
  const [lesson, setLesson] = useState<OfflineLesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lessonId] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("id"),
  );
  const online = useSyncExternalStore(subscribeToConnectivity, getOnlineSnapshot, () => true);

  useEffect(() => {
    if (!lessonId || !/^[a-zA-Z0-9_-]{1,120}$/.test(lessonId)) {
      queueMicrotask(() => {
        setError("Choose a saved lesson from your saved lessons list.");
        setLoading(false);
      });
      return;
    }

    let active = true;
    fetch(`/api/offline/lessons/${encodeURIComponent(lessonId)}`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        const body = (await response.json()) as ResponseBody;
        if (!active) return;
        if (!response.ok || !body.ok || !body.lesson) {
          setError(body.error?.message ?? "This lesson is not available offline yet.");
          return;
        }
        setLesson(body.lesson);
        rememberOfflineTutorLesson(body.lesson.id);
      })
      .catch(() => {
        if (active) setError("This lesson has not been saved on this device.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lessonId]);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-10 sm:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/offline/lessons" className="text-sm text-emerald-300 hover:underline">
          ← Saved lessons
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          {lesson && (
            <Link
              href={`/offline/tutor?lesson=${encodeURIComponent(lesson.id)}`}
              className="text-sm font-semibold text-emerald-300 hover:underline"
            >
              Ask the offline tutor →
            </Link>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/60">
            {online ? <Wifi className="size-3.5" aria-hidden /> : <CloudOff className="size-3.5 text-amber-300" aria-hidden />}
            {online ? "Online" : "Offline"}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-foreground/10 bg-foreground/5 p-8 text-sm text-foreground/60">
          Opening your saved lesson.
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-amber-400/25 bg-amber-400/10 p-8">
          <h1 className="text-xl font-bold text-amber-100">Lesson unavailable</h1>
          <p className="mt-2 text-sm text-amber-100/75">{error}</p>
          <p className="mt-3 text-xs text-amber-100/55">
            Sign in and use <strong>Save for offline</strong> while connected, then try again.
          </p>
        </div>
      ) : lesson ? (
        <>
          <header className="rounded-3xl border border-foreground/10 bg-linear-to-br from-white/10 to-white/[0.03] p-6 sm:p-8">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-300">
              <BookOpen className="size-4" aria-hidden /> {lesson.subjectName} · {lesson.estimatedMinutes} min
            </p>
            <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">{lesson.title}</h1>
            {lesson.description && <p className="mt-2 text-sm text-foreground/65">{lesson.description}</p>}
          </header>

          {lesson.objectives.length > 0 && (
            <section className="rounded-3xl border border-foreground/10 bg-foreground/5 p-6">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-foreground/45">What you will learn</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground/75">
                {lesson.objectives.map((objective, index) => (
                  <li key={`${objective}-${index}`}>{objective}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            {lesson.sections.map((section) => (
              <section key={section.id} className="rounded-3xl border border-foreground/10 bg-foreground/5 p-6">
                <h2 className="text-lg font-bold text-foreground">{section.title}</h2>
                {section.content && (
                  <p className="mt-3 text-sm leading-relaxed text-foreground/75">{section.content}</p>
                )}
                {section.examples.length > 0 && (
                  <div className="mt-4 border-t border-foreground/10 pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Examples</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/70">
                      {section.examples.map((example, index) => (
                        <li key={`${section.id}-example-${index}`}>{example}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {section.exercises.length > 0 && (
                  <div className="mt-4 border-t border-foreground/10 pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Try it</h3>
                    <ol className="mt-2 space-y-2 text-sm text-foreground/75">
                      {section.exercises.map((exercise, index) => (
                        <li key={exercise.id}>
                          <span className="font-semibold text-foreground/90">{index + 1}. </span>
                          {exercise.prompt}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {section.resources.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-foreground/10 pt-4">
                    {section.resources.map((resource, index) => (
                      <li key={`${resource.url}-${index}`}>
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm text-emerald-300 hover:underline"
                        >
                          {resource.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
