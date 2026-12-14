"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CloudUpload, Puzzle, RotateCcw, Square, Volume2 } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { KgLevelId } from "@/lib/kg/curriculum";
import { enqueueSubmission } from "@/lib/pwa/offline-queue";
import { playStudentSound } from "@/lib/student/sound";
import { useReadAloud } from "@/lib/pwa/speech";
import { AGE_GROUPS } from "@/lib/parent/age";
import type { LanguageCode } from "@/lib/learning/language";
import type { QuizAttemptDto, QuizResult } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 px-4 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10 motion-reduce:transition-none";

function newIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}:${random}`;
}

/**
 * Server-authoritative Match & Sort round. The browser receives only prompts
 * and shuffled answer choices; the existing quiz service grades the submitted
 * pairs from `question_matches` and awards XP/stars through the reward ledger.
 */
export function KgMatchSortActivity({
  levelId,
  quizId,
  title,
  language,
  backHref,
}: {
  levelId: KgLevelId;
  quizId: string;
  title: string;
  language: LanguageCode;
  backHref: string;
}) {
  const router = useRouter();
  const { post } = useAuthFetch();
  const { supported, speakingId, speak, stop } = useReadAloud(language);
  const tone = personalize(AGE_GROUPS[levelId] ?? AGE_GROUPS.kg1!);

  const [attempt, setAttempt] = useState<QuizAttemptDto | null>(null);
  const [answers, setAnswers] = useState<Record<string, Record<string, string>>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const submitKeyRef = useRef<string | null>(null);

  const question = attempt?.questions[index] ?? null;
  const pairs = question?.matches ?? [];
  const questionAnswers = question ? answers[question.id] ?? {} : {};
  const answeredCount = pairs.filter((pair) => Boolean(questionAnswers[pair.promptText])).length;
  const choices = Array.from(new Set(pairs.flatMap((pair) => pair.choices)));
  const speaking = speakingId === question?.id;

  async function start() {
    setBusy(true);
    setError(null);
    setResult(null);
    setQueued(false);
    stop();
    try {
      const data = await post(`/api/student/quizzes/${quizId}/start`, {
        mode: "practice",
        idempotencyKey: newIdempotencyKey("kg-match-start"),
      });
      if (!data.ok) {
        setError(data.error?.message ?? "The matching activity could not start.");
        return;
      }
      const started = data.attempt as QuizAttemptDto;
      if (!started.questions.length) {
        setError("This activity has no matching rounds yet.");
        return;
      }
      setAttempt(started);
      setAnswers({});
      setIndex(0);
      submitKeyRef.current = newIdempotencyKey("kg-match-submit");
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!attempt || busy) return;
    setBusy(true);
    setError(null);
    const submitKey = submitKeyRef.current ?? newIdempotencyKey("kg-match-submit");
    submitKeyRef.current = submitKey;
    const url = `/api/student/quizzes/attempts/${attempt.attemptId}/submit`;
    const body = {
      answers: attempt.questionOrder.flatMap((questionId) => {
        const issued = attempt.questions.find((item) => item.id === questionId);
        const answer = answers[questionId] ?? {};
        const responseData = Object.fromEntries(
          (issued?.matches ?? []).flatMap((pair) => {
            const value = answer[pair.promptText];
            return value ? [[pair.promptText, value] as const] : [];
          }),
        );
        return Object.keys(responseData).length ? [{ questionId, responseData }] : [];
      }),
      durationSeconds: Math.max(0, Math.floor((Date.now() - new Date(attempt.startedAt).getTime()) / 1000)),
      idempotencyKey: submitKey,
    };

    try {
      let data;
      try {
        data = await post(url, body);
      } catch {
        await enqueueSubmission({
          id: `kg-match:${attempt.attemptId}:${submitKey}`,
          kind: "quiz",
          url,
          method: "POST",
          body,
          idempotencyKey: submitKey,
        });
        setQueued(true);
        return;
      }
      if (!data.ok) {
        setError(data.error?.message ?? "Your answers could not be saved.");
        return;
      }
      const graded = data.result as QuizResult;
      setResult(graded);
      playStudentSound(graded.passed ? "success" : "error");
      router.refresh();
    } catch {
      setError("Your answers could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function advance() {
    if (!question || answeredCount !== pairs.length) return;
    if (index + 1 >= attempt!.questions.length) {
      void submit();
      return;
    }
    setIndex((value) => value + 1);
  }

  if (queued) {
    return (
      <StudentCard title="Answers saved offline" description={title} icon={CloudUpload} tone="sky">
        <p className="mt-2 text-sm leading-relaxed text-foreground/70">
          We&apos;ll send your matches for grading when you reconnect. XP and stars are awarded only by
          the server, so this answer cannot be counted twice.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => void start()} className={`${PILL} border-sky-400/30 text-sky-100`}>
            <RotateCcw className="size-4" aria-hidden /> Try again online
          </button>
          <Link href={backHref} className={PILL}>
            <ArrowLeft className="size-4" aria-hidden /> Back to topics
          </Link>
        </div>
      </StudentCard>
    );
  }

  if (result) {
    return (
      <StudentCard title="Matching practice" description={title} icon={Puzzle} tone="emerald">
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            {result.passed ? "🎉" : "🌱"}
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground sm:text-2xl">
            {result.passed ? "Well done!" : "Good try!"}
          </h2>
          <p className="mt-2 text-sm text-foreground/70">
            You got {result.correctAnswers} of {result.totalQuestions} right · {result.score}%
          </p>
          {(result.xpAwarded > 0 || (result.starsAwarded ?? 0) > 0) && (
            <p className="mt-2 text-sm font-semibold text-emerald-100">
              +{result.xpAwarded} XP · +{result.starsAwarded ?? 0} ★
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-foreground/50">
            {result.duplicate
              ? "You have already earned the reward for this practice."
              : "Your result was saved by the app's reward ledger."}
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void start()}
            disabled={busy}
            className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-5 font-semibold text-emerald-100 disabled:opacity-50 ${tone.buttonSize}`}
          >
            <RotateCcw className="size-4" aria-hidden /> Play again
          </button>
          <Link href={backHref} className={PILL}>
            <ArrowLeft className="size-4" aria-hidden /> Back to topics
          </Link>
        </div>
      </StudentCard>
    );
  }

  if (!attempt || !question) {
    return (
      <StudentCard title="Matching practice" description={title} icon={Puzzle} tone="violet">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            🧩
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground">Match the pairs or sort the items.</h2>
          <p className="mt-2 text-sm text-foreground/65">Tap one answer for each item, then send your work.</p>
        </div>
        {error && (
          <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => void start()}
            disabled={busy}
            className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-6 font-semibold text-emerald-100 disabled:opacity-50 ${tone.buttonSize}`}
          >
            <Puzzle className="size-5" aria-hidden /> {busy ? "Starting…" : "Start matching"}
          </button>
        </div>
      </StudentCard>
    );
  }

  return (
    <StudentCard title="Matching practice" description={title} icon={Puzzle} tone="violet">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <p className="text-xs font-semibold text-foreground/55">
          Round {index + 1} of {attempt.questions.length}
        </p>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-foreground/10"
        role="progressbar"
        aria-label="Matching practice progress"
        aria-valuenow={index + 1}
        aria-valuemin={1}
        aria-valuemax={attempt.questions.length}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-emerald-400 to-emerald-300"
          style={{ width: `${((index + 1) / attempt.questions.length) * 100}%` }}
        />
      </div>

      <p className="sr-only">{question.prompt}</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg font-bold text-foreground">{question.prompt}</p>
        {supported ? (
          <button
            type="button"
            onClick={() => speak(question.id, question.prompt)}
            aria-pressed={speaking}
            aria-label={speaking ? "Stop the sound" : "Hear the instruction again"}
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold motion-reduce:transition-none ${
              speaking
                ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                : "border-sky-400/35 bg-sky-400/10 text-sky-100 hover:bg-sky-400/15"
            }`}
          >
            {speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
            {speaking ? "Stop" : "Listen"}
          </button>
        ) : (
          <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-2 text-xs text-amber-100" role="status">
            Sound is not available in this browser. The instruction is shown above.
          </p>
        )}
      </div>

      <p className="mt-4 text-sm font-semibold text-foreground/65" role="status" aria-live="polite">
        {answeredCount} of {pairs.length} matched
      </p>

      <ul className="mt-3 space-y-3">
        {pairs.map((pair) => (
          <li key={pair.promptText} className="rounded-2xl border border-foreground/12 bg-foreground/5 p-4">
            <p className="text-base font-bold text-foreground">{pair.promptText}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {choices.map((choice) => {
                const selected = questionAnswers[pair.promptText] === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: { ...(current[question.id] ?? {}), [pair.promptText]: choice },
                      }))
                    }
                    aria-label={`${choice} for ${pair.promptText}`}
                    aria-pressed={selected}
                    className={`min-h-14 rounded-xl border px-3 text-center text-sm font-semibold transition active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                      selected
                        ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-100"
                        : "border-foreground/12 bg-background/60 text-foreground/80 hover:bg-foreground/10"
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>

      {error && (
        <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100" role="alert">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={advance}
          disabled={answeredCount !== pairs.length || busy}
          className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-6 font-semibold text-emerald-100 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {index + 1 >= attempt.questions.length
            ? busy
              ? "Saving…"
              : "Finish"
            : "Next round"}
        </button>
      </div>
    </StudentCard>
  );
}
