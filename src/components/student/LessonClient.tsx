"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, Clock3, Download, Loader2, Sparkles } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";
import { ReadAloudButton } from "@/components/student/ReadAloudButton";
import { StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { cacheLessonAssets, cacheLessonForOffline } from "@/lib/pwa/lesson-cache";
import type { LessonDetailDto } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

export function LessonClient({
  lesson,
  ageGroup,
  language,
}: {
  lesson: LessonDetailDto;
  ageGroup: AgeGroup;
  language: string;
}) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [offlineState, setOfflineState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const tone = personalize(ageGroup);
  const fullLessonText = [
    lesson.title,
    lesson.description ?? "",
    ...lesson.objectives.map((objective) => objective.description),
    ...lesson.sections.map((section) =>
      [section.title, section.content ?? "", ...section.examples].filter(Boolean).join(". "),
    ),
  ]
    .filter(Boolean)
    .join(". ");

  async function saveForOffline() {
    setOfflineState("saving");
    setError(null);
    try {
      const saved = await cacheLessonForOffline(lesson.id);
      if (!saved) {
        setOfflineState("error");
        setError("This lesson could not be saved. Check your connection and try again.");
        return;
      }
      const assets = lesson.sections
        .flatMap((section) => section.resources.map((resource) => resource.url))
        .filter((url) => url.startsWith("/") && !url.startsWith("/api/"));
      await cacheLessonAssets(["/logo/Makenna Lab Learning Emblem-1.png", ...assets]);
      setOfflineState("saved");
    } catch {
      setOfflineState("error");
      setError("Offline saving is not supported by this browser.");
    }
  }

  async function finish(progressPercent: number) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const data = await post(`/api/student/lessons/${lesson.id}/complete`, { progressPercent });
      if (!data.ok) {
        setError(data.error?.message ?? "Your progress could not be saved.");
        return;
      }
      const result = data.result as { status: string; xpAwarded: number };
      setMessage(
        result.status === "completed"
          ? `Lesson complete! You earned ${result.xpAwarded} XP.`
          : "Progress saved. Come back any time to finish.",
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <StudentCard
        title={lesson.title}
        description={lesson.description ?? undefined}
        icon={BookOpen}
        tone="sky"
        action={
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-foreground/65">
              <Clock3 className="size-3.5" aria-hidden /> {lesson.estimatedMinutes} min
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-emerald-100">
              <Sparkles className="size-3.5" aria-hidden /> {lesson.xpReward} XP
            </span>
          </div>
        }
      >
        {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
        {message && <div className="mb-4"><Alert tone="success">{message}</Alert></div>}
        <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">
          {tone.instructions}
        </p>
        <div className="mt-3">
          <ReadAloudButton
            id={`lesson-${lesson.id}`}
            text={fullLessonText}
            language={language}
            label="Read the whole lesson"
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-foreground/10 pt-4">
          <ProgressMorphButton
            onClick={() => void saveForOffline()}
            label={offlineState === "error" ? "Retry offline save" : "Save for offline"}
            busyLabel="Saving lesson…"
            completeLabel="Saved on this device"
            progress={offlineState === "saved" ? 100 : 0}
            busy={offlineState === "saving"}
            indeterminate={offlineState === "saving"}
            completed={offlineState === "saved"}
            disabled={offlineState === "saving" || offlineState === "saved"}
            icon={offlineState === "saving" ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : offlineState === "saved" ? (
              <CheckCircle2 className="size-3.5" aria-hidden />
            ) : (
              <Download className="size-3.5" aria-hidden />
            )}
            className="border border-foreground/20 px-4 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-foreground/10"
          />
          {offlineState === "saved" && (
            <Link href={`/offline/lessons?id=${encodeURIComponent(lesson.id)}`} className="text-xs font-semibold text-emerald-300 hover:underline">
              Open saved copy →
            </Link>
          )}
        </div>
      </StudentCard>

      {lesson.objectives.length > 0 && (
        <StudentCard
          title="What you will learn"
          tone="violet"
          action={
            <ReadAloudButton
              id={`objectives-${lesson.id}`}
              text={lesson.objectives.map((objective) => objective.description).join(". ")}
              language={language}
              label="Read objectives"
            />
          }
        >
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/75">
            {lesson.objectives.map((objective) => (
              <li key={objective.id}>{objective.description}</li>
            ))}
          </ul>
        </StudentCard>
      )}

      {lesson.sections.length === 0 ? (
        <StudentCard title="Lesson content">
          <p className="text-sm text-foreground/55">
            This lesson does not have any sections yet. Your parent can add learning content in the admin area.
          </p>
        </StudentCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {lesson.sections.map((section) => (
            <StudentCard
              key={section.id}
              title={section.title}
              tone="default"
              action={
                <ReadAloudButton
                  id={`section-${section.id}`}
                  text={[section.title, section.content ?? "", ...section.examples].filter(Boolean).join(". ")}
                  language={language}
                  label="Read section"
                />
              }
            >
              <p className="text-sm leading-relaxed text-foreground/75">{section.content}</p>
              {section.examples.length > 0 && (
                <div className="mt-4 border-t border-foreground/10 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Examples</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/70">
                    {section.examples.map((example, index) => (
                      <li key={`${section.id}-example-${index}`}>{example}</li>
                    ))}
                  </ul>
                </div>
              )}
              {section.exercises.length > 0 && (
                <div className="mt-4 border-t border-foreground/10 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">Try it</p>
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
                  {section.resources.map((resource) => (
                    <li key={resource.id}>
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm text-emerald-300 hover:underline"
                      >
                        {resource.title ?? resource.type}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </StudentCard>
          ))}
        </div>
      )}

      <StudentCard title="Ready to finish?" description="Your progress is saved to your learning record." icon={CheckCircle2} tone="emerald">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => finish(50)}
            disabled={busy || !ready || lesson.status === "completed"}
            className="rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-40"
          >
            Save progress
          </button>
          <button
            type="button"
            onClick={() => finish(100)}
            disabled={busy || !ready || lesson.status === "completed"}
            className={`inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-6 py-3 font-semibold text-foreground shadow-lg shadow-emerald-500/20 transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40 ${tone.buttonSize}`}
          >
            <CheckCircle2 className="size-4" aria-hidden />
            {lesson.status === "completed" ? "Lesson completed" : "Finish lesson"}
          </button>
        </div>
        {lesson.status === "completed" && (
          <p className="mt-4 text-sm text-emerald-200">You have already completed this lesson. Well done!</p>
        )}
      </StudentCard>
    </div>
  );
}
