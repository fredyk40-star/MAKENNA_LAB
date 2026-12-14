"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Headphones, RotateCcw, Square, Volume2 } from "lucide-react";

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

type Answer = { optionId: string };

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
 * Server-authoritative Listen & Tap round. The browser only receives prompts,
 * options and an attempt id; answers are graded by the existing quiz service.
 */
export function KgListenTapActivity({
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
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const submitKeyRef = useRef<string | null>(null);

  const question = attempt?.questions[index] ?? null;
  const speaking = speakingId === question?.id;
  const selected = question ? answers[question.id]?.optionId ?? null : null;

  async function start() {
    setBusy(true);
    setError(null);
    setResult(null);
    setQueued(false);
    stop();
    try {
      const data = await post(`/api/student/quizzes/${quizId}/start`, {
        mode: "practice",
        idempotencyKey: newIdempotencyKey("kg-listen-start"),
      });
      if (!data.ok) {
        setError(data.error?.message ?? "The listening activity could not start.");
        return;
      }
      const started = data.attempt as QuizAttemptDto;
      if (!started.questions.length) {
        setError("This activity has no listening rounds yet.");
        return;
      }
      setAttempt(started);
      setAnswers({});
      setIndex(0);
      submitKeyRef.current = newIdempotencyKey("kg-listen-submit");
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
    const submitKey = submitKeyRef.current ?? newIdempotencyKey("kg-listen-submit");
    submitKeyRef.current = submitKey;
    const url = `/api/student/quizzes/attempts/${attempt.attemptId}/submit`;
    const body = {
      answers: attempt.questionOrder.flatMap((questionId) => {
        const answer = answers[questionId];
        return answer ? [{ questionId, optionId: answer.optionId }] : [];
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
          id: `kg-listen:${attempt.attemptId}:${submitKey}`,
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
    if (!question || !selected) return;
    if (index + 1 >= attempt!.questions.length) {
      void submit();
      return;
    }
    setIndex((value) => value + 1);
  }

  if (result) {
    return (
      <StudentCard title="Listening practice" description={title} icon={Headphones} tone="emerald">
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
        {queued && (
          <p className="mt-4 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-xs text-sky-100" role="status">
            Your answers are saved on this device and will sync when you are online.
          </p>
        )}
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
      <StudentCard title="Listening practice" description={title} icon={Headphones} tone="sky">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <div className="mt-5 rounded-2xl border border-sky-400/25 bg-sky-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            🎧
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground">Listen, then tap what you heard.</h2>
          <p className="mt-2 text-sm text-foreground/65">Use the big Listen button on each round. You can hear it again.</p>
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
            className={`inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/15 px-6 font-semibold text-sky-100 disabled:opacity-50 ${tone.buttonSize}`}
          >
            <Volume2 className="size-5" aria-hidden /> {busy ? "Starting…" : "Start listening"}
          </button>
        </div>
      </StudentCard>
    );
  }

  return (
    <StudentCard title="Listening practice" description={title} icon={Headphones} tone="sky">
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
        aria-label="Listening practice progress"
        aria-valuenow={index + 1}
        aria-valuemin={1}
        aria-valuemax={attempt.questions.length}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-emerald-400 to-cyan-300"
          style={{ width: `${((index + 1) / attempt.questions.length) * 100}%` }}
        />
      </div>

      <p className="sr-only">{question.prompt}</p>
      <div className="mt-5 text-center">
        {supported ? (
          <button
            type="button"
            onClick={() => speak(question.id, question.prompt)}
            aria-pressed={speaking}
            aria-label={speaking ? "Stop the sound" : "Hear the sound again"}
            className={`inline-flex w-full items-center justify-center gap-3 rounded-2xl border px-5 text-lg font-bold transition active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 ${tone.buttonSize} ${
              speaking
                ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                : "border-sky-400/35 bg-sky-400/10 text-sky-100 hover:bg-sky-400/15"
            }`}
          >
            {speaking ? <Square className="size-6" aria-hidden /> : <Volume2 className="size-7" aria-hidden />}
            {speaking ? "Stop sound" : "Listen"}
          </button>
        ) : (
          <p className="rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-100" role="status">
            Sound is not available in this browser. The prompt is: {question.prompt}
          </p>
        )}
      </div>

      <p className="mt-4 text-center text-sm font-semibold text-foreground/65" role="status" aria-live="polite">
        {selected ? "Card saved. Tap next." : "Listen, then tap a card."}
      </p>

      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {question.options.map((option) => {
          const isSelected = selected === option.id;
          return (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => setAnswers((current) => ({ ...current, [question.id]: { optionId: option.id } }))}
                aria-label={option.content}
                aria-pressed={isSelected}
                className={`flex min-h-28 w-full items-center justify-center rounded-2xl border p-3 text-center text-base font-semibold transition active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                  isSelected
                    ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-100"
                    : "border-foreground/12 bg-foreground/5 text-foreground/80 hover:bg-foreground/10"
                }`}
              >
                {option.content}
              </button>
            </li>
          );
        })}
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
          disabled={!selected || busy}
          className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-6 font-semibold text-emerald-100 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {index + 1 >= attempt.questions.length ? (busy ? "Saving…" : "Finish") : "Next round"}
        </button>
      </div>
    </StudentCard>
  );
}
