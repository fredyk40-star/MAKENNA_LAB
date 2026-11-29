/** Shared, side-effect-free helpers for bulk offline downloads. */

export type OfflinePackLesson = {
  id: string;
  title: string;
};

type LessonLike = {
  sections: Array<{ resources: Array<{ url: string }> }>;
};

/**
 * Collects only same-origin, non-API asset URLs. Authenticated resource URLs
 * are deliberately excluded because the service worker must never cache them.
 */
export function uniqueLocalAssetUrls(lessons: LessonLike[]): string[] {
  const seen = new Set<string>();
  for (const lesson of lessons) {
    for (const section of lesson.sections) {
      for (const resource of section.resources) {
        const url = resource.url?.trim();
        if (!url || !url.startsWith("/") || url.startsWith("/api/")) continue;
        seen.add(url);
      }
    }
  }
  return [...seen];
}

/** True when a lesson list is small enough for one deliberate download action. */
export function withinPackLimit(count: number, limit = 40): boolean {
  return count > 0 && count <= limit;
}
