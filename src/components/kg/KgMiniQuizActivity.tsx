"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CloudUpload, RotateCcw, Sparkles, Square, Star, Volume2 } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import { StudentCelebration } from "@/components/student/StudentCelebration";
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

type AnswerMap = Record<string, string>;

function newIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}:${random}`;
}

/**
 * Server-authoritative mini quiz. The browser receives only option content and
 * IDs; correctness stays in `questionOptions.isCorrect`. Only option IDs are
 * submitted, and XP/stars/badges are awarded by the existing reward ledger.
 */
export function KgMiniQuizActivity({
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
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const submitKeyRef = useRef<string | null>(null);

  const question = attempt?.questions[index] ?? null;
  const selectedOptionId = question ? answers[question.id] : undefined;
  const speaking = speakingId === question?.id;

  async function start() {
    setBusy(true);
    setError(null);
    setResult(null);
    setCelebrate(false);
    setQueued(false);
    stop();
    try {
      const data = await post(`/api/student/quizzes/${quizId}/start`, {
        mode: "practice",
        idempotencyKey: newIdempotencyKey("kg-quiz-start"),
      });
      if (!data.ok) {
        setError(data.error?.message ?? "The mini quiz could not start.");
        return;
      }
      const started = data.attempt as QuizAttemptDto;
      if (!started.questions.length || !started.questions.every((item) => item.options.length > 0)) {
        setError("This mini quiz has no questions yet.");
        return;
      }
      setAttempt(started);
      setAnswers({});
      setIndex(0);
      submitKeyRef.current = newIdempotencyKey("kg-quiz-submit");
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
    const submitKey = submitKeyRef.current ?? newIdempotencyKey("kg-quiz-submit");
    submitKeyRef.current = submitKey;
    const url = `/api/student/quizzes/attempts/${attempt.attemptId}/submit`;
    const body = {
      answers: attempt.questionOrder.flatMap((questionId) => {
        const optionId = answers[questionId];
        return optionId ? [{ questionId, optionId }] : [];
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
          id: `kg-quiz:${attempt.attemptId}:${submitKey}`,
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
      if (graded.passed) setCelebrate(true);
      else playStudentSound("error");
      router.refresh();
    } catch {
      setError("Your answers could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function advance() {
    if (!attempt || !question || !selectedOptionId) return;
    if (index + 1 >= attempt.questions.length) {
      void submit();
      return;
    }
    setIndex((value) => value + 1);
  }

  if (queued) {
    return (
      <StudentCard title="Answers saved offline" description={title} icon={CloudUpload} tone="sky">
        <p className="mt-2 text-sm leading-relaxed text-foreground/70">
          We&apos;ll send your answers for grading when you reconnect. XP and stars are awarded only by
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
      <>
      <StudentCelebration
        open={celebrate}
        onClose={() => setCelebrate(false)}
        title="Mini-quiz complete!"
        subtitle={`You got ${result.correctAnswers} of ${result.totalQuestions} right · ${result.score}%`}
        emoji={result.passed ? "🏆" : "🌱"}
        badges={(result.badges ?? []).map((badge) => ({ code: badge.code, title: badge.title }))}
        xp={result.xpAwarded}
        stars={result.starsAwarded ?? 0}
      />
      <StudentCard title="Mini-Quiz & Rewards" description={title} icon={Sparkles} tone="emerald">
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            {result.passed ? "🏆" : "🌱"}
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground sm:text-2xl">
            {result.passed ? "Great work!" : "Good try!"}
          </h2>
          <p className="mt-2 text-sm text-foreground/70">
            You got {result.correctAnswers} of {result.totalQuestions} right · {result.score}%
          </p>
          {(result.xpAwarded > 0 || (result.starsAwarded ?? 0) > 0) && (
            <p className="mt-2 text-sm font-semibold text-emerald-100" role="status" aria-live="polite">
              +{result.xpAwarded} XP · +{result.starsAwarded ?? 0} ★
            </p>
          )}
          {result.certificate && (
            <p className="mt-2 text-sm font-semibold text-amber-100">You earned a certificate!</p>
          )}
          {result.badges && result.badges.length > 0 && (
            <p className="mt-2 text-sm font-semibold text-amber-100" role="status" aria-live="polite">
              New badge{result.badges.length > 1 ? "s" : ""}: {result.badges.map((badge) => badge.title).join(" · ")}
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-foreground/50">
            {result.duplicate
              ? "You have already earned the reward for this practice."
              : "Your result was saved by the app's reward ledger."}
          </p>
        </div>
        {result.details && result.details.length > 0 && (
          <ul className="mt-5 space-y-2 text-left" aria-label="Question feedback">
            {result.details.map((detail) => (
              <li
                key={detail.questionId}
                className={`rounded-xl border p-3 text-sm ${
                  detail.isCorrect
                    ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
                    : "border-amber-400/25 bg-amber-400/10 text-amber-100"
                }`}
              >
                <p className="font-semibold">
                  {detail.isCorrect ? "✅" : "🌱"} {detail.prompt}
                </p>
                {!detail.isCorrect && (
                  <p className="mt-1 text-xs text-foreground/70">{detail.correctAnswer}</p>
                )}
                {detail.explanation && (
                  <p className="mt-1 text-xs text-foreground/60">{detail.explanation}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            href="/student/rewards"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-4 text-xs font-semibold text-amber-100 hover:bg-amber-400/15 motion-reduce:transition-none"
          >
            <Star className="size-4" aria-hidden /> My rewards
          </Link>
          <button
            type="button"
            onClick={() => void start()}
            disabled={busy}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-5 font-semibold text-emerald-100 disabled:opacity-50 ${tone.buttonSize}`}
          >
            <RotateCcw className="size-4" aria-hidden /> Play again
          </button>
          <Link href={backHref} className={PILL}>
            <ArrowLeft className="size-4" aria-hidden /> Back to topics
          </Link>
        </div>
      </StudentCard>
      </>
    );
  }

  if (!attempt || !question) {
    return (
      <StudentCard title="Mini-Quiz & Rewards" description={title} icon={Sparkles} tone="amber">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 text-center sm:p-6">
          <p className="text-3xl sm:text-4xl" aria-hidden>
            ⭐
          </p>
          <h2 className="mt-3 text-xl font-bold text-foreground">Answer, learn and collect a reward.</h2>
          <p className="mt-2 text-sm text-foreground/65">
            Tap one answer for each question. You will see the result at the end.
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
            className={`inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/15 px-6 font-semibold text-amber-100 disabled:opacity-50 ${tone.buttonSize}`}
          >
            <Sparkles className="size-5" aria-hidden /> {busy ? "Starting…" : "Start mini quiz"}
          </button>
        </div>
      </StudentCard>
    );
  }

  return (
    <StudentCard title="Mini-Quiz & Rewards" description={title} icon={Sparkles} tone="amber">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className={PILL}>
          <ArrowLeft className="size-4" aria-hidden /> Back to topics
        </Link>
        <p className="text-xs font-semibold text-foreground/55">
          Question {index + 1} of {attempt.questions.length}
        </p>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-foreground/10"
        role="progressbar"
        aria-label="Mini quiz progress"
        aria-valuenow={index + 1}
        aria-valuemin={1}
        aria-valuemax={attempt.questions.length}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-amber-400 to-emerald-300"
          style={{ width: `${((index + 1) / attempt.questions.length) * 100}%` }}
        />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg font-bold text-foreground">{question.prompt}</p>
        {supported ? (
          <button
            type="button"
            onClick={() => speak(question.id, question.prompt)}
            aria-pressed={speaking}
            aria-label={speaking ? "Stop the sound" : "Hear the question again"}
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold motion-reduce:transition-none ${
              speaking
                ? "border-amber-400/50 bg-amber-400/15 text-amber-100"
                : "border-sky-400/35 bg-sky-400/10 text-sky-100 hover:bg-sky-400/15"
            }`}
          >
            {speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
            {speaking ? "Stop" : "Listen"}
          </button>
        ) : (
          <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-2 text-xs text-amber-100" role="status">
            Sound is not available in this browser. The question is shown above.
          </p>
        )}
      </div>

      <p className="mt-4 text-sm font-semibold text-foreground/65" role="status" aria-live="polite">
        {selectedOptionId ? "Answer saved. Tap the next button." : "Tap one answer."}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Answer choices">
        {question.options.map((option) => {
          const selected = selectedOptionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() =>
                setAnswers((current) => ({ ...current, [question.id]: option.id }))
              }
              aria-pressed={selected}
              className={`min-h-16 rounded-2xl border px-4 text-left text-sm font-semibold transition active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                selected
                  ? "border-amber-400/60 bg-amber-400/15 text-amber-100"
                  : "border-foreground/12 bg-background/60 text-foreground/80 hover:bg-foreground/10"
              }`}
            >
              {option.content}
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
          disabled={!selectedOptionId || busy}
          className={`inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/15 px-6 font-semibold text-amber-100 transition hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${tone.buttonSize}`}
        >
          {index + 1 >= attempt.questions.length
            ? busy
              ? "Saving…"
              : "Finish"
            : "Next question"}
        </button>
      </div>
    </StudentCard>
  );
}
