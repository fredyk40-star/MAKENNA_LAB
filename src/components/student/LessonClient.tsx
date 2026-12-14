"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, Clock3, Download, Lightbulb, Loader2, PencilLine, Sparkles, Target } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ProgressMorphButton } from "@/components/shared/ProgressMorphButton";
import { ReadAloudButton } from "@/components/student/ReadAloudButton";
import { StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { cacheLessonAssets, cacheLessonForOffline } from "@/lib/pwa/lesson-cache";
import { enqueueSubmission, listPendingSubmissions, type SyncResult } from "@/lib/pwa/offline-queue";
import { rememberOfflineTutorLesson } from "@/lib/pwa/offline-tutor-pack";
import type { LessonCompletionResult, LessonDetailDto } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

type Exercise = { id: string; position: number; prompt: string; options?: string[]; exerciseType?: string };
type ExerciseFeedback = LessonCompletionResult["exerciseFeedback"][number]["state"];

function newLessonIdempotencyKey(lessonId: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `lesson:${lessonId}:${random}`;
}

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
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<string, string>>({});
  const [exerciseFeedback, setExerciseFeedback] = useState<Record<string, ExerciseFeedback>>({});
  const [queuedSubmissionId, setQueuedSubmissionId] = useState<string | null>(null);
  const [checkingExerciseId, setCheckingExerciseId] = useState<string | null>(null);
  const [exerciseCorrectAnswers, setExerciseCorrectAnswers] = useState<Record<string, string | null>>({});
  const queuedSubmissionIdRef = useRef<string | null>(null);
  const tone = personalize(ageGroup);
  const unassignedExercises = lesson.unassignedExercises ?? [];
  const allExercises = [
    ...lesson.sections.flatMap((section) => section.exercises),
    ...unassignedExercises,
  ];
  const answeredExerciseCount = allExercises.filter(
    (exercise) => (exerciseAnswers[exercise.id] ?? "").trim().length > 0,
  ).length;
  const progressLabel =
    lesson.status === "completed"
      ? "Lesson completed — well done!"
      : allExercises.length > 0
        ? `${answeredExerciseCount} of ${allExercises.length} answers ready`
        : "No practice questions in this lesson";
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
  const completionUrl = `/api/student/lessons/${lesson.id}/complete`;

  const applyCompletionResult = useCallback((result: LessonCompletionResult, progressPercent: number) => {
    if (progressPercent === 100 && !result.completed) {
      setExerciseFeedback(Object.fromEntries(
        result.exerciseFeedback.map((item) => [item.exerciseId, item.state]),
      ));
      setError("Answer each practice question correctly before finishing the lesson.");
      setMessage(null);
      router.refresh();
      return;
    }

    setExerciseFeedback({});
    setMessage(
      result.completed
        ? result.xpEligible
          ? result.xpAwarded > 0
            ? `Lesson complete! You earned ${result.xpAwarded} XP.`
            : "Lesson complete. No additional XP was awarded."
          : result.exerciseFeedback.some((item) => item.state === "ungraded")
            ? "Lesson complete. Some practice questions could not be checked, so no completion XP was awarded."
            : "Lesson complete. This lesson has no gradable exercises, so no completion XP was awarded."
        : "Progress saved. Come back any time to finish.",
    );
    setError(null);
    router.refresh();
  }, [router]);

  useEffect(() => {
    let active = true;

    function onSync(event: Event) {
      const synced = (event as CustomEvent<SyncResult>).detail.syncedLessons.find((item) =>
        item.url === completionUrl
        && (!queuedSubmissionIdRef.current || item.id === queuedSubmissionIdRef.current),
      );
      if (!synced) return;

      queuedSubmissionIdRef.current = null;
      setQueuedSubmissionId(null);
      const payload = synced.response as {
        ok?: boolean;
        result?: LessonCompletionResult;
        error?: { message?: string };
      };
      if (!payload.ok || !payload.result) {
        setError(payload.error?.message ?? "Your saved answers synced, but their result could not be read.");
        setMessage(null);
        router.refresh();
        return;
      }

      applyCompletionResult(payload.result, synced.progressPercent);
    }

    window.addEventListener("makenna:pwa-sync", onSync);
    if (window.indexedDB) {
      void listPendingSubmissions()
        .then((records) => {
          if (!active) return;
          const pending = records.find((record) =>
            record.kind === "lesson" && record.url === completionUrl,
          );
          if (!pending) return;

          setExerciseAnswers(Object.fromEntries(
            (Array.isArray(pending.body.exerciseAnswers) ? pending.body.exerciseAnswers : [])
              .flatMap((answer) => {
                if (!answer || typeof answer !== "object") return [];
                const item = answer as Record<string, unknown>;
                return typeof item.exerciseId === "string" && typeof item.response === "string"
                  ? [[item.exerciseId, item.response]]
                  : [];
              }),
          ));
          if (pending.blocked) {
            setError(pending.lastError ?? "Sign in again to sync this saved lesson response.");
            return;
          }
          queuedSubmissionIdRef.current = pending.id;
          setQueuedSubmissionId(pending.id);
          setMessage(
            pending.body.progressPercent === 100
              ? "Your answers are saved on this device. Completion and XP are pending server verification."
              : "Your progress is saved on this device and will sync when you reconnect.",
          );
        })
        .catch(() => {
          if (active) setError("Could not check saved lesson responses on this device.");
        });
    }

    return () => {
      active = false;
      window.removeEventListener("makenna:pwa-sync", onSync);
    };
  }, [applyCompletionResult, completionUrl, router]);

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
      rememberOfflineTutorLesson(lesson.id);
      setOfflineState("saved");
    } catch {
      setOfflineState("error");
      setError("Offline saving is not supported by this browser.");
    }
  }

  async function finish(progressPercent: number) {
    if (queuedSubmissionIdRef.current) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const body = {
      progressPercent,
      exerciseAnswers: progressPercent === 100
        ? allExercises.map((exercise) => ({
            exerciseId: exercise.id,
            response: exerciseAnswers[exercise.id] ?? "",
          }))
        : [],
    };
    try {
      let data;
      try {
        data = await post(completionUrl, body);
      } catch {
        const idempotencyKey = newLessonIdempotencyKey(lesson.id);
        const id = await enqueueSubmission({
          id: idempotencyKey,
          kind: "lesson",
          url: completionUrl,
          method: "POST",
          body,
          idempotencyKey,
        });
        queuedSubmissionIdRef.current = id;
        setQueuedSubmissionId(id);
        setMessage(
          progressPercent === 100
            ? "Your answers are saved on this device. Completion and XP are pending server verification."
            : "Your progress is saved on this device and will sync when you reconnect.",
        );
        return;
      }
      if (!data.ok) {
        setError(data.error?.message ?? "Your progress could not be saved.");
        return;
      }
      const result = data.result as LessonCompletionResult;
      applyCompletionResult(result, progressPercent);
    } catch {
      setError("Your progress could not be saved or queued. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function checkExercise(exerciseId: string) {
    const response = exerciseAnswers[exerciseId] ?? "";
    setCheckingExerciseId(exerciseId);
    setError(null);
    try {
      const data = await post(`/api/student/lessons/${lesson.id}/check`, { exerciseId, response });
      if (!data.ok) {
        setError(data.error?.message ?? "Could not check this answer.");
        return;
      }
      const result = data.result as { state: ExerciseFeedback; correctAnswer: string | null };
      setExerciseFeedback((current) => ({ ...current, [exerciseId]: result.state }));
      setExerciseCorrectAnswers((current) => ({ ...current, [exerciseId]: result.correctAnswer }));
    } catch {
      setError("Could not check this answer.");
    } finally {
      setCheckingExerciseId(null);
    }
  }

  function renderExercise(exercise: Exercise, index: number) {
    const feedback = exerciseFeedback[exercise.id];
    const options = exercise.options ?? [];
    const hasOptions = options.length > 0;
    const exerciseType = exercise.exerciseType ?? "single";
    return (
      <li key={exercise.id}>
        <p className="font-semibold text-foreground/90">{index + 1}. {exercise.prompt}</p>
        {exerciseType === "multi" ? (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose all correct answers">
            {options.map((option) => {
              const selected = (exerciseAnswers[exercise.id] ?? "").split("|").includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    const current = (exerciseAnswers[exercise.id] ?? "").split("|").filter(Boolean);
                    const next = selected ? current.filter((item) => item !== option) : [...current, option];
                    setExerciseAnswers((state) => ({ ...state, [exercise.id]: next.join("|") }));
                    setExerciseFeedback((state) => {
                      const nextFeedback = { ...state };
                      delete nextFeedback[exercise.id];
                      return nextFeedback;
                    });
                  }}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                    selected
                      ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-600"
                      : "border-foreground/15 bg-surface text-foreground/75 hover:bg-foreground/10"
                  }`}
                  aria-pressed={selected}
                >
                  {option}
                </button>
              );
            })}
          </div>
        ) : exerciseType === "order" ? (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-foreground/55">Tap items to build the correct order.</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Available items">
              {options.map((option) => {
                const used = (exerciseAnswers[exercise.id] ?? "").split("|").includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      const current = (exerciseAnswers[exercise.id] ?? "").split("|").filter(Boolean);
                      if (current.includes(option)) return;
                      setExerciseAnswers((state) => ({ ...state, [exercise.id]: [...current, option].join("|") }));
                      setExerciseFeedback((state) => {
                        const next = { ...state };
                        delete next[exercise.id];
                        return next;
                      });
                    }}
                    className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                      used
                        ? "border-foreground/10 bg-foreground/5 text-foreground/30"
                        : "border-foreground/15 bg-surface text-foreground/75 hover:bg-foreground/10"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {(exerciseAnswers[exercise.id] ?? "").trim() && (
              <ol className="space-y-1 rounded-xl border border-foreground/10 bg-foreground/5 p-2 text-sm text-foreground/80">
                {(exerciseAnswers[exercise.id] ?? "").split("|").filter(Boolean).map((item, itemIndex) => (
                  <li key={`${item}-${itemIndex}`} className="flex items-center justify-between gap-2">
                    <span>{itemIndex + 1}. {item}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const current = (exerciseAnswers[exercise.id] ?? "").split("|").filter(Boolean);
                        const next = current.filter((_, index) => index !== itemIndex);
                        setExerciseAnswers((state) => ({ ...state, [exercise.id]: next.join("|") }));
                        setExerciseFeedback((state) => {
                          const nextFeedback = { ...state };
                          delete nextFeedback[exercise.id];
                          return nextFeedback;
                        });
                      }}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      remove
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : hasOptions ? (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose an answer">
            {options.map((option) => {
              const selected = (exerciseAnswers[exercise.id] ?? "") === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setExerciseAnswers((current) => ({ ...current, [exercise.id]: option }));
                    setExerciseFeedback((current) => {
                      const next = { ...current };
                      delete next[exercise.id];
                      return next;
                    });
                  }}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                    selected
                      ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-600"
                      : "border-foreground/15 bg-surface text-foreground/75 hover:bg-foreground/10"
                  }`}
                  aria-pressed={selected}
                >
                  {option}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <label htmlFor={`exercise-answer-${exercise.id}`} className="mt-2 block text-xs text-foreground/55">
              Your answer
            </label>
            <input
              id={`exercise-answer-${exercise.id}`}
              type="text"
              value={exerciseAnswers[exercise.id] ?? ""}
              maxLength={2000}
              aria-invalid={feedback === "missing" || feedback === "incorrect"}
              aria-describedby={feedback ? `exercise-feedback-${exercise.id}` : undefined}
              onChange={(event) => {
                setExerciseAnswers((current) => ({ ...current, [exercise.id]: event.target.value }));
                setExerciseFeedback((current) => {
                  const next = { ...current };
                  delete next[exercise.id];
                  return next;
                });
              }}
              className="mt-1 w-full rounded-xl border border-foreground/15 bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
            />
          </>
        )}
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void checkExercise(exercise.id)}
            disabled={checkingExerciseId === exercise.id || !(exerciseAnswers[exercise.id] ?? "").trim()}
            className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 px-3 py-1.5 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 disabled:opacity-40"
          >
            {checkingExerciseId === exercise.id ? "Checking…" : "Check answer"}
          </button>
          {feedback && (
            <span
              id={`exercise-feedback-${exercise.id}`}
              className={`text-xs font-medium ${feedback === "incorrect" || feedback === "missing" ? "text-rose-600" : "text-emerald-600"}`}
            >
              {feedback === "correct"
                ? "Correct!"
                : feedback === "incorrect"
                  ? "Not quite."
                  : feedback === "missing"
                    ? "Add an answer."
                    : "No answer key (won't count for XP)."}
            </span>
          )}
          {feedback && feedback !== "correct" && exerciseCorrectAnswers[exercise.id] && (
            <span className="text-xs text-foreground/55">
              Answer: {exerciseCorrectAnswers[exercise.id]}
            </span>
          )}
        </div>
      </li>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="sticky top-[calc(var(--makenna-safe-top)+4.75rem)] z-30 rounded-2xl border border-foreground/15 bg-background/90 p-3 shadow-xl shadow-black/20 backdrop-blur-xl sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground/40">Lesson progress</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-foreground/80">{progressLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => finish(50)}
              disabled={busy || !ready || Boolean(queuedSubmissionId) || lesson.status === "completed"}
              className="rounded-full border border-foreground/20 px-4 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-40"
            >
              Save progress
            </button>
            <button
              type="button"
              onClick={() => finish(100)}
              disabled={busy || !ready || Boolean(queuedSubmissionId) || lesson.status === "completed"}
              className={`inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 font-semibold text-foreground shadow-lg shadow-emerald-500/20 transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40 ${tone.buttonSize}`}
            >
              <CheckCircle2 className="size-4" aria-hidden />
              {lesson.status === "completed" ? "Lesson completed" : "Finish lesson"}
            </button>
          </div>
        </div>
        {lesson.sections.length > 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Lesson steps">
            {lesson.sections.map((section, index) => (
              <button
                key={section.id}
                type="button"
                onClick={() => {
                  document.getElementById(`lesson-section-${section.id}`)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }}
                className="group inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-2.5 py-1 text-[11px] font-semibold text-foreground/60 transition hover:bg-foreground/10"
                aria-label={`Jump to step ${index + 1}: ${section.title}`}
              >
                <span className="flex size-4 items-center justify-center rounded-full bg-foreground/10 text-[10px] font-bold text-foreground/70 group-hover:bg-emerald-400/20 group-hover:text-emerald-600">
                  {index + 1}
                </span>
                <span className="hidden max-w-24 truncate sm:inline">{section.title}</span>
              </button>
            ))}
          </div>
        )}
        {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
        {message && <div className="mt-3"><Alert tone={queuedSubmissionId ? "info" : "success"}>{message}</Alert></div>}
      </div>

      <StudentCard
        title="Listen & save"
        description="Hear the whole lesson, or keep a copy for offline practice."
        icon={Sparkles}
        tone="sky"
        action={
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-foreground/65">
              <Clock3 className="size-3.5" aria-hidden /> {lesson.estimatedMinutes} min
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-emerald-600">
              <Sparkles className="size-3.5" aria-hidden /> {lesson.xpReward} XP
            </span>
          </div>
        }
      >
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
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/offline/lessons/read?id=${encodeURIComponent(lesson.id)}`} className="text-xs font-semibold text-emerald-600 hover:underline">
                Open saved copy →
              </Link>
              <Link href={`/offline/tutor?lesson=${encodeURIComponent(lesson.id)}`} className="text-xs font-semibold text-emerald-600 hover:underline">
                Ask the offline tutor →
              </Link>
            </div>
          )}
        </div>
        <p className="mt-2 text-xs text-foreground/45">
          Saved lessons can be read offline. Submitted answers are checked by the server when you reconnect;
          completion and XP stay pending until then.
        </p>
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
              compact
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
        <div className="space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-foreground/55">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1.5 text-sky-600">
              <BookOpen className="size-3.5" aria-hidden /> Learn
            </span>
            <span className="text-foreground/30" aria-hidden>→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1.5 text-violet-600">
              <Lightbulb className="size-3.5" aria-hidden /> See
            </span>
            <span className="text-foreground/30" aria-hidden>→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-amber-600">
              <PencilLine className="size-3.5" aria-hidden /> Try
            </span>
            <span className="text-foreground/30" aria-hidden>→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-emerald-600">
              <Target className="size-3.5" aria-hidden /> Check
            </span>
          </div>

          {lesson.sections.map((section, index) => {
            const hasExercises = section.exercises.length > 0;
            const isPractice = hasExercises || /practice|try|check|your turn/i.test(section.title);
            const tone = hasExercises ? "violet" : index === 0 ? "sky" : "default";
            const stepLabel = `Step ${index + 1} of ${lesson.sections.length}`;
            return (
              <StudentCard
                key={section.id}
                id={`lesson-section-${section.id}`}
                title={section.title}
                description={stepLabel}
                icon={hasExercises ? PencilLine : index === 0 ? BookOpen : Lightbulb}
                tone={tone}
                                  action={
                  <ReadAloudButton
                    id={`section-${section.id}`}
                    text={[section.title, section.content ?? "", ...section.examples].filter(Boolean).join(". ")}
                    language={language}
                    label="Read section"
                    compact
                  />
                }
              >
                {section.content?.trim() ? (
                  <p className="text-base leading-relaxed text-foreground/85">{section.content}</p>
                ) : null}

                {section.examples.length > 0 && (
                  <div className={`mt-4 rounded-2xl border p-4 ${isPractice ? "border-amber-400/20 bg-amber-400/5" : "border-foreground/10 bg-foreground/[0.03]"}`}>
                    <p className="text-xs font-semibold uppercase tracking-widest text-foreground/40">
                      {isPractice ? "Example / tip" : "Example"}
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/70">
                      {section.examples.map((example, exampleIndex) => (
                        <li key={`${section.id}-example-${exampleIndex}`}>{example}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {section.exercises.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-emerald-400/25 bg-emerald-400/5 p-4">
                    <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-600">
                      <PencilLine className="size-3.5" aria-hidden />
                      {section.exercises.length > 1 ? "Try these questions" : "Try it now"}
                    </p>
                    <p className="mt-1 text-xs text-foreground/55">Type your answer, then finish the lesson to check it.</p>
                    <ol className="mt-3 space-y-3 text-sm text-foreground/75">
                      {section.exercises.map(renderExercise)}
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
                          className="text-sm text-emerald-600 hover:underline"
                        >
                          {resource.title ?? resource.type}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </StudentCard>
            );
          })}
        </div>
      )}

      {unassignedExercises.length > 0 && (
        <StudentCard title="Practice questions" description="Answer these questions to complete the lesson." icon={CheckCircle2} tone="violet">
          <ol className="space-y-4 text-sm text-foreground/75">
            {unassignedExercises.map(renderExercise)}
          </ol>
        </StudentCard>
      )}

      {lesson.status === "completed" && (
        <StudentCard title="Lesson complete" icon={CheckCircle2} tone="emerald">
          <p className="text-sm text-emerald-600">You have already completed this lesson. Well done!</p>
        </StudentCard>
      )}
    </div>
  );
}

