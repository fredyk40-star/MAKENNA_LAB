"use client";

import type { OfflineTutorLesson, OfflineTutorSection } from "@/lib/ai/offline-tutor";
import type { TutorAgeBand } from "@/lib/ai/tutor-persona";

/**
 * Local-only storage for the offline tutor.
 *
 * Lessons are read back from the service worker's sanitized lesson cache; the
 * tiny preference record holds only an age band, the last opened lesson id and
 * whether the parent enabled the tutor. No child name, PIN, conversation or
 * parent/developer field is ever stored here.
 */

const PREFS_KEY = "makenna:offline-tutor:v1";
const AGE_BANDS: TutorAgeBand[] = ["5-7", "8-11", "12-15"];

export type OfflineTutorPrefs = {
  ageBand: TutorAgeBand;
  enabled: boolean;
  lastLessonId: string | null;
  updatedAt: string;
};

export const DEFAULT_OFFLINE_TUTOR_PREFS: OfflineTutorPrefs = {
  ageBand: "8-11",
  enabled: true,
  lastLessonId: null,
  updatedAt: new Date(0).toISOString(),
};

function isAgeBand(value: unknown): value is TutorAgeBand {
  return typeof value === "string" && (AGE_BANDS as string[]).includes(value);
}

export function loadOfflineTutorPrefs(): OfflineTutorPrefs | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineTutorPrefs>;
    if (!isAgeBand(parsed.ageBand)) return null;
    return {
      ageBand: parsed.ageBand,
      enabled: parsed.enabled !== false,
      lastLessonId: typeof parsed.lastLessonId === "string" ? parsed.lastLessonId : null,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/** Merges a patch into the stored preferences and returns the saved record. */
export function saveOfflineTutorPrefs(
  patch: Partial<Omit<OfflineTutorPrefs, "updatedAt">>,
): OfflineTutorPrefs | null {
  if (typeof window === "undefined") return null;
  const current = loadOfflineTutorPrefs() ?? DEFAULT_OFFLINE_TUTOR_PREFS;
  const next: OfflineTutorPrefs = {
    ...current,
    ...patch,
    ageBand: isAgeBand(patch.ageBand) ? patch.ageBand : current.ageBand,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    return null;
  }
  return next;
}

export function clearOfflineTutorPrefs(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PREFS_KEY);
  } catch {
    // Storage can be unavailable in private browsing; nothing else to do.
  }
}

/**
 * Records the lesson the child is reading so a vague "give me a hint" can use
 * the current lesson. It never creates preferences by itself: only the tutor
 * page knows the parent's current permission.
 */
export function rememberOfflineTutorLesson(lessonId: string): void {
  if (!loadOfflineTutorPrefs()) return;
  saveOfflineTutorPrefs({ lastLessonId: lessonId });
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0) : [];
}

function toSection(value: unknown): OfflineTutorSection | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.title !== "string") return null;
  const exercises = Array.isArray(record.exercises)
    ? record.exercises
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item) => ({ id: String(item.id ?? ""), prompt: String(item.prompt ?? "") }))
        .filter((item) => item.id && item.prompt)
    : [];
  const resources = Array.isArray(record.resources)
    ? record.resources
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item) => ({
          title: String(item.title ?? ""),
          type: String(item.type ?? ""),
          url: String(item.url ?? ""),
        }))
        .filter((item) => item.url)
    : [];
  return {
    id: record.id,
    title: record.title,
    content: typeof record.content === "string" ? record.content : null,
    examples: stringList(record.examples),
    exercises,
    resources,
  };
}

function toLesson(value: unknown): OfflineTutorLesson | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.title !== "string") return null;
  const sections = Array.isArray(record.sections)
    ? record.sections.map(toSection).filter((section): section is OfflineTutorSection => Boolean(section))
    : [];
  return {
    id: record.id,
    title: record.title,
    subjectName: typeof record.subjectName === "string" && record.subjectName ? record.subjectName : "Lesson",
    description: typeof record.description === "string" ? record.description : null,
    objectives: stringList(record.objectives),
    sections,
  };
}

/**
 * Reads every lesson payload the service worker has saved for offline reading.
 * Cache Storage is used directly so the tutor works with no network and without
 * asking the server for an index.
 */
export async function loadCachedTutorLessons(): Promise<OfflineTutorLesson[]> {
  if (typeof caches === "undefined") return [];
  try {
    const names = (await caches.keys()).filter((name) => name.includes("-lessons"));
    const lessons = new Map<string, OfflineTutorLesson>();
    for (const name of names) {
      let cache: Cache;
      try {
        cache = await caches.open(name);
      } catch {
        continue;
      }
      let requests: readonly Request[] = [];
      try {
        requests = await cache.keys();
      } catch {
        continue;
      }
      for (const request of requests) {
        try {
          const pathname = new URL(request.url).pathname;
          if (!pathname.startsWith("/api/offline/lessons/")) continue;
          const response = await cache.match(request);
          if (!response || !response.ok) continue;
          const body = (await response.json()) as { lesson?: unknown };
          const lesson = toLesson(body?.lesson);
          if (lesson && !lessons.has(lesson.id)) lessons.set(lesson.id, lesson);
        } catch {
          // One damaged cache entry must not hide the rest of the saved lessons.
        }
      }
    }
    return [...lessons.values()].sort((a, b) => a.title.localeCompare(b.title));
  } catch {
    return [];
  }
}
