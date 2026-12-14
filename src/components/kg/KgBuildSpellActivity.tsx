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

type AnswerMap = Record<string, Record<string, string>>;

function newIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}:${random}`;
}

function slotLabel(promptText: string): string {
  return promptText.replace(/\s+tile$/i, "");
}

/**
 * Server-authoritative spelling round. The browser receives only slot prompts
 * and shuffled tile choices; the existing quiz service grades the submitted
 * tile order from `question_matches` and awards XP/stars through the reward
 * ledger. No answer key is exposed before submission.
 */
export function KgBuildSpellActivity({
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
  const tone = personalize(AGE_GROUPS[levelId] ?? AGE_GROUPS.kg2!);

  const [attempt, setAttempt] = useState<QuizAttemptDto | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const submitKeyRef = useRef<string | null>(null);

  const question = attempt?.questions[index] ?? null;
  const pairs = question?.matches ?? [];
  const questionAnswers = question ? answers[question.id] ?? {} : {};
  const placedCount = pairs.filter((pair) => Boolean(questionAnswers[pair.promptText])).length;
  const choices = Array.from(new Set(pairs.flatMap((pair) => pair.choices)));
  const speaking = speakingId === question?.id;
  const activeValue = activeSlot ? questionAnswers[activeSlot] : undefined;

  async function start() {
    setBusy(true);
    setError(null);
    setResult(null);
    setQueued(false);
    stop();
    try {
      const data = await post(`/api/student/quizzes/${quizId}/start`, {
        mode: "practice",
        idempotencyKey: newIdempotencyKey("kg-build-start"),
      });
      if (!data.ok) {
        setError(data.error?.message ?? "The spelling activity could not start.");
        return;
      }
      const started = data.attempt as QuizAttemptDto;
      if (
        !started.questions.length ||
        !started.questions.every((item) => (item.matches ?? []).length > 0)
      ) {
        setError("This activity has no spelling rounds yet.");
        return;
      }
      setAttempt(started);
      setAnswers({});
      setActiveSlot(started.questions[0]?.matches?.[0]?.promptText ?? null);
      setIndex(0);
      submitKeyRef.current = newIdempotencyKey("kg-build-submit");
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function placeTile(value: string) {
    if (!question || !activeSlot) return;
    const nextAnswers = { ...questionAnswers };
    for (const pair of pairs) {
      if (pair.promptText !== activeSlot && nextAnswers[pair.promptText] === value) {
        delete nextAnswers[pair.promptText];
      }
    }
    nextAnswers[activeSlot] = value;
    setAnswers((current) => ({ ...current, [question.id]: nextAnswers }));
    setActiveSlot(
      pairs.find((pair) => !nextAnswers[pair.promptText])?.promptText ?? activeSlot,
    );
  }

  function clearSlot() {
    if (!question || !activeSlot) return;
    const nextAnswers = { ...questionAnswers };
    delete nextAnswers[activeSlot];
    setAnswers((current) => ({ ...current, [question.id]: nextAnswers }));
  }

  async function submit() {
    if (!attempt || busy) return;
    setBusy(true);
    setError(null);
    const submitKey = submitKeyRef.current ?? newIdempotencyKey("kg-build-submit");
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
          id: `kg-build:${attempt.attemptId}:${submitKey}`,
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
        setError(data.error?.message ?? "Your spelling could not be saved.");
        return;
      }
      const graded = data.result as QuizResult;
      setResult(graded);
      playStudentSound(graded.passed ? "success" : "error");
      router.refresh();
    } catch {
      setError("Your spelling could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function advance() {
    if (!attempt || !question || placedCount !== pairs.length) return;
    if (index + 1 >= attempt.questions.length) {
      void submit();
      return;
    }
    const nextQuestion = attempt.questions[index + 1];
    setIndex((value) => value + 1);
    setActiveSlot(nextQuestion?.matches?.[0]?.promptText ?? null);
  }

  if (queued) {
    return (
      <StudentCard title="Answers saved offline" description={title} icon={CloudUpload} tone="sky">
        <p className="mt-2 text-sm leading-relaxed text-foreground/70">
          We&apos;ll send your spelling for grading when you reconnect. XP and stars are awarded only by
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
      <StudentCard title="Spelling practice" description={title} icon={Puzzle} tone="emerald">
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
      <StudentCard title="Spelling practice" description={title} icon={Puzzle} tone="emerald">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            🔤
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground">Put the tiles in order.</h2>
          <p className="mt-2 text-sm text-foreground/65">
            Tap a slot, then tap a letter tile. The app will save your result when you finish.
          </p>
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
            <Puzzle className="size-5" aria-hidden /> {busy ? "Starting…" : "Start building"}
          </button>
        </div>
      </StudentCard>
    );
  }

  return (
    <StudentCard title="Spelling practice" description={title} icon={Puzzle} tone="emerald">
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
        aria-label="Spelling practice progress"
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
        {placedCount} of {pairs.length} tiles placed
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5" role="group" aria-label="Word slots">
        {pairs.map((pair) => {
          const value = questionAnswers[pair.promptText];
          const selected = activeSlot === pair.promptText;
          return (
            <button
              key={pair.promptText}
              type="button"
              onClick={() => setActiveSlot(pair.promptText)}
              aria-pressed={selected}
              aria-label={`${pair.promptText}: ${value ? value : "empty"}. Tap to select this slot.`}
              className={`min-h-20 rounded-2xl border px-2 py-3 text-center transition active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                selected
                  ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-100"
                  : "border-foreground/12 bg-foreground/5 text-foreground/80 hover:bg-foreground/10"
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-foreground/50">
                {slotLabel(pair.promptText)}
              </span>
              <span className="mt-1 block text-2xl font-bold">{value || "–"}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-center text-xl font-bold tracking-[0.2em] text-foreground sm:text-2xl sm:tracking-[0.3em]" aria-live="polite">
        {pairs.map((pair) => questionAnswers[pair.promptText] ?? "_").join(" ")}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-foreground/55">Letter tiles</p>
        {activeValue && (
          <button type="button" onClick={clearSlot} className={PILL}>
            Clear this tile
          </button>
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5" role="group" aria-label="Letter tiles">
        {choices.map((choice) => {
          const used = Object.values(questionAnswers).includes(choice);
          const inActiveSlot = activeValue === choice;
          return (
            <button
              key={choice}
              type="button"
              onClick={() => placeTile(choice)}
              aria-label={`${used ? "Move" : "Place"} ${choice} in ${activeSlot ?? "a slot"}`}
              aria-pressed={inActiveSlot}
              className={`min-h-14 rounded-xl border px-3 text-center text-sm font-semibold transition active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                inActiveSlot
                  ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-100"
                  : used
                    ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-100"
                    : "border-foreground/12 bg-background/60 text-foreground/80 hover:bg-foreground/10"
              }`}
            >
              {choice}
            </button>
          );
        })}
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100" role="alert">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={advance}
          disabled={placedCount !== pairs.length || busy}
          className={`inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-6 font-semibold text-emerald-100 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {index + 1 >= attempt.questions.length
            ? busy
              ? "Saving…"
              : "Finish"
            : "Next word"}
        </button>
      </div>
    </StudentCard>
  );
}
