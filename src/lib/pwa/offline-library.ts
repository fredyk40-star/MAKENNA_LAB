"use client";

export type CachedLessonSummary = {
  id: string;
  title: string;
  subjectName: string;
  estimatedMinutes: number;
  cachedAt?: string;
};

type LessonPayload = {
  lesson?: {
    id?: string;
    title?: string;
    subjectName?: string;
    estimatedMinutes?: number;
  };
};

function lessonIdFromRequest(request: Request): string | null {
  try {
    const pathname = new URL(request.url).pathname;
    const match = pathname.match(/\/api\/offline\/lessons\/([^/]+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export async function listCachedLessons(): Promise<CachedLessonSummary[]> {
  if (typeof caches === "undefined") return [];
  const names = (await caches.keys()).filter((name) => name.includes("-lessons"));
  const lessons = new Map<string, CachedLessonSummary>();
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
      const id = lessonIdFromRequest(request);
      if (!id || lessons.has(id)) continue;
      try {
        const response = await cache.match(request);
        if (!response || !response.ok) continue;
        const body = (await response.clone().json()) as LessonPayload;
        const lesson = body.lesson;
        lessons.set(id, {
          id,
          title: typeof lesson?.title === "string" && lesson.title ? lesson.title : "Saved lesson",
          subjectName:
            typeof lesson?.subjectName === "string" && lesson.subjectName ? lesson.subjectName : "Lesson",
          estimatedMinutes: typeof lesson?.estimatedMinutes === "number" ? lesson.estimatedMinutes : 0,
          cachedAt: response.headers.get("date") ?? undefined,
        });
      } catch {
        // Ignore damaged entries.
      }
    }
  }
  return [...lessons.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export async function removeCachedLesson(lessonId: string): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  const names = (await caches.keys()).filter((name) => name.includes("-lessons"));
  let removed = false;
  for (const name of names) {
    try {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      for (const request of keys) {
        if (lessonIdFromRequest(request) === lessonId) {
          removed = (await cache.delete(request)) || removed;
        }
      }
    } catch {
      // continue
    }
  }
  return removed;
}

export async function clearCachedLessons(): Promise<void> {
  if (typeof caches === "undefined") return;
  const names = (await caches.keys()).filter((name) => name.includes("-lessons"));
  await Promise.all(names.map((name) => caches.delete(name).catch(() => false)));
}
