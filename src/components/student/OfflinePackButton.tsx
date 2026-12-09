"use client";

import { useState } from "react";
import { CloudDownload, Loader2, CheckCircle2 } from "lucide-react";

import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";
import { cacheLessonAssets, cacheLessonForOffline } from "@/lib/pwa/lesson-cache";
import { uniqueLocalAssetUrls, withinPackLimit, type OfflinePackLesson } from "@/lib/pwa/offline-pack";

type PackLessonResponse = {
  ok?: boolean;
  lesson?: { sections?: Array<{ resources?: Array<{ url: string }> }> };
};

/**
 * Downloads every published lesson in a subject for offline reading.
 * Lessons are cached one at a time so a single failure does not discard the
 * rest, and only public illustrations are prefetched.
 */
export function OfflinePackButton({
  lessons,
  subjectName,
}: {
  lessons: OfflinePackLesson[];
  subjectName: string;
}) {
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);

  async function download() {
    if (!withinPackLimit(lessons.length)) {
      setState("error");
      return;
    }
    setState("working");
    setProgress(0);

    let saved = 0;
    const loaded: Array<{ sections: Array<{ resources: Array<{ url: string }> }> }> = [];
    for (const lesson of lessons) {
      try {
        const ok = await cacheLessonForOffline(lesson.id);
        if (!ok) continue;
        saved += 1;
        if (navigator.onLine) {
          const response = await fetch(`/api/offline/lessons/${encodeURIComponent(lesson.id)}`, {
            credentials: "include",
            cache: "no-store",
          });
          if (response.ok) {
            const body = (await response.json()) as PackLessonResponse;
            const sections = (body.lesson?.sections ?? []).map((section) => ({
              resources: (section.resources ?? []).map((resource) => ({ url: resource.url })),
            }));
            loaded.push({ sections });
          }
        }
      } catch {
        // Keep going; the lesson can still be saved individually later.
      }
      setProgress(Math.round((saved / lessons.length) * 100));
    }

    if (saved === 0) {
      setState("error");
      return;
    }

    try {
      await cacheLessonAssets([
        "/logo/Makenna Lab Learning Emblem-1.png",
        ...uniqueLocalAssetUrls(loaded),
      ]);
    } catch {
      // Illustrations are optional; the text is already saved.
    }

    setState("done");
  }

  if (lessons.length === 0) return null;

  return (
    <ProgressMorphButton
      onClick={() => void download()}
      label={state === "error" ? "Retry offline download" : "Download subject for offline"}
      busyLabel={`Saving ${subjectName}…`}
      completeLabel="Saved for offline"
      progress={progress}
      busy={state === "working"}
      completed={state === "done"}
      disabled={state === "working" || state === "done"}
      icon={state === "working" ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : state === "done" ? (
        <CheckCircle2 className="size-4" aria-hidden />
      ) : (
        <CloudDownload className="size-4" aria-hidden />
      )}
      className={`border px-4 py-2 text-sm font-semibold transition ${
        state === "done"
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-600"
          : "border-sky-400/30 text-sky-600 hover:bg-sky-400/10"
      }`}
    />
  );
}
