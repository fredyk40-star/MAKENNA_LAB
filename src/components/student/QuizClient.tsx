"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  CloudUpload,
  FileBadge,
  Lightbulb,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { ReadAloudButton } from "@/components/student/ReadAloudButton";
import { StudentCard } from "@/components/student/StudentCard";
import { StudentCelebration } from "@/components/student/StudentCelebration";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import { enqueueSubmission } from "@/lib/pwa/offline-queue";
import { playStudentSound } from "@/lib/student/sound";
import { quizQuestionReadAloudText } from "@/lib/assessment/read-aloud";
import type {
  QuizAttemptDto,
  QuizAttemptQuestionDto,
  QuizDetailDto,
  QuizResult,
} from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

type Answer = {
  optionId?: string;
  responseText?: string;
  responseData?: Record<string, string>;
};
type AnswerMap = Record<string, Answer>;

const DRAFT_PREFIX = "makenna.quiz-draft:";

function readDraft(attemptId: string): AnswerMap {
  try {
    const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${attemptId}`);
    return raw ? (JSON.parse(raw) as AnswerMap) : {};
  } catch {
    return {};
  }
}

function writeDraft(attemptId: string, answers: AnswerMap): void {
  try {
    window.localStorage.setItem(`${DRAFT_PREFIX}${attemptId}`, JSON.stringify(answers));
  } catch {
    // Storage can be full or blocked; the answer still lives in memory.
  }
}

function clearDraft(attemptId: string): void {
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${attemptId}`);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}

function elapsedSeconds(startedAt: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
}

function newIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}:${random}`;
}

function isAnswered(question: QuizAttemptQuestionDto, answer: Answer | undefined): boolean {
  if (!answer) return false;
  if (question.questionType === "mcq" || question.questionType === "true_false") {
    return Boolean(answer.optionId);
  }
  if (question.questionType === "matching") {
    const matches = question.matches ?? [];
    return Boolean(
      matches.length && matches.every((match) => Boolean(answer.responseData?.[match.promptText])),
    );
  }
  return Boolean(answer.responseText?.trim());
}

export function QuizClient({
  quiz,
  ageGroup,
  language,
}: {
  quiz: QuizDetailDto;
  ageGroup: AgeGroup;
  language: string;
}) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();
  const tone = personalize(ageGroup);
  const [attempt, setAttempt] = useState<QuizAttemptDto | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [queued, setQueued] = useState(false);
  const submittingRef = useRef(false);
  const finishRef = useRef<() => Promise<void>>(async () => {});
  const submitKeyRef = useRef<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const startKey = newIdempotencyKey("quiz-start");
    try {
      const data = await post(`/api/student/quizzes/${quiz.id}/start`, {
        mode: quiz.assessmentMode ?? "quiz",
        idempotencyKey: startKey,
      });
      if (!data.ok) {
        setError(data.error?.message ?? "Your assessment could not start.");
        return;
      }
      const started = data.attempt as QuizAttemptDto;
      setAttempt(started);
      setAnswers(readDraft(started.attemptId));
      setIndex(0);
      setResult(null);
      setCelebrate(false);
      setQueued(false);
      submittingRef.current = false;
      submitKeyRef.current = newIdempotencyKey("quiz-submit");
      setSecondsLeft(
        started.expiresAt ? Math.max(0, Math.ceil((new Date(started.expiresAt).getTime() - Date.now()) / 1000)) : null,
      );
    } catch {
      setError("Your assessment could not start. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const finish = useCallback(async () => {
    if (!attempt || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setError(null);

    const submitKey = submitKeyRef.current ?? newIdempotencyKey("quiz-submit");
    submitKeyRef.current = submitKey;
    const url = `/api/student/quizzes/attempts/${attempt.attemptId}/submit`;
    const body = {
      answers: Object.entries(answers).map(([questionId, answer]) => ({ questionId, ...answer })),
      durationSeconds: attempt.startedAt ? elapsedSeconds(attempt.startedAt) : undefined,
      idempotencyKey: submitKey,
    };

    try {
      let data;
      try {
        data = await post(url, body);
      } catch {
        await enqueueSubmission({
          id: `quiz:${attempt.attemptId}:${submitKey}`,
          kind: "quiz",
          url,
          method: "POST",
          body,
          idempotencyKey: submitKey,
        });
        setQueued(true);
        clearDraft(attempt.attemptId);
        setSecondsLeft(null);
        return;
      }

      if (!data.ok) {
        setError(data.error?.message ?? "Your answers could not be graded.");
        submittingRef.current = false;
        return;
      }
      const graded = data.result as QuizResult;
      setResult(graded);
      if (graded.passed) setCelebrate(true);
      else playStudentSound("error");
      clearDraft(attempt.attemptId);
      setSecondsLeft(null);
      router.refresh();
    } catch {
      setError("Your answers could not be saved. Please try again.");
      submittingRef.current = false;
    } finally {
      setBusy(false);
    }
  }, [attempt, answers, post, router]);

  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  useEffect(() => {
    if (!attempt || result || queued) return;
    writeDraft(attempt.attemptId, answers);
  }, [attempt, answers, result, queued]);

  useEffect(() => {
    if (!attempt?.expiresAt) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((new Date(attempt.expiresAt!).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        window.clearInterval(timer);
        void finishRef.current();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [attempt]);

  const questions = attempt?.questions ?? [];
  const question = questions[index];
  const answer = question ? answers[question.id] : undefined;

  function setForQuestion(patch: Answer) {
    if (!question) return;
    setAnswers((current) => ({ ...current, [question.id]: { ...current[question.id], ...patch } }));
  }

  if (result) {
    return (
      <>
      <StudentCelebration
        open={celebrate}
        onClose={() => setCelebrate(false)}
        title={result.passed ? "Fantastic work!" : "Keep practising"}
        subtitle={`You scored ${result.score}% — ${result.correctAnswers} of ${result.totalQuestions} correct.`}
        emoji={result.passed ? "🎉" : "🌱"}
        badges={(result.badges ?? []).map((badge) => ({ code: badge.code, title: badge.title }))}
        xp={result.xpAwarded}
        stars={result.starsAwarded ?? 0}
      />
      <StudentCard
        title={result.passed ? "Great work!" : "Keep practising"}
        description="Your result has been saved to your learning record."
        icon={result.passed ? Trophy : Target}
        tone={result.passed ? "emerald" : "amber"}
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-3xl font-bold text-foreground sm:text-4xl">{result.score}%</span>
          <span className="text-sm text-foreground/60">
            {result.correctAnswers} of {result.totalQuestions} correct
          </span>
          {result.xpAwarded > 0 && (
            <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-600">
              +{result.xpAwarded} XP
            </span>
          )}
          {Boolean(result.starsAwarded) && (
            <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-600">
              +{result.starsAwarded} ★
            </span>
          )}
          {result.timedOut && (
            <span className="rounded-full border border-rose-400/25 bg-rose-400/10 px-3 py-1.5 text-xs font-semibold text-rose-600">
              Time expired
            </span>
          )}
        </div>
        {result.certificate && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-600 sm:mt-5">
            <FileBadge className="size-4" aria-hidden /> Certificate earned: {result.certificate.code}
          </div>
        )}
        {Boolean(result.badges?.length) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {result.badges?.map((badge) => (
              <span key={badge.code} className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-600">
                <Sparkles className="mr-1 inline size-3" aria-hidden /> {badge.title}
              </span>
            ))}
          </div>
        )}
        {Boolean(result.details?.length) && (
          <div className="mt-4 space-y-2.5 sm:mt-6 sm:space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Lightbulb className="size-4 text-amber-600" aria-hidden /> Question-by-question feedback
            </h3>
            {result.details?.map((detail) => (
              <div key={detail.questionId} className="rounded-2xl border border-foreground/10 bg-surface p-3 sm:p-4">
                <p className="flex items-start gap-2 text-sm font-semibold text-foreground">
                  {detail.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                  ) : (
                    <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden />
                  )}
                  {detail.prompt}
                </p>
                <p className="mt-2 text-xs text-foreground/60">
                  {detail.marksAwarded}/{detail.marksAvailable} marks · Correct answer: {detail.correctAnswer}
                </p>
                {detail.explanation && <p className="mt-1 text-xs text-foreground/55">{detail.explanation}</p>}
              </div>
            ))}
          </div>
        )}
        {Boolean(result.recommendations?.length) && (
          <div className="mt-4 rounded-2xl border border-sky-400/20 bg-sky-400/10 p-3 sm:mt-5 sm:p-4">
            <p className="text-sm font-semibold text-sky-600">What to revise next</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-sky-600/80">
              {result.recommendations?.map((recommendation) => (
                <li key={recommendation}>{recommendation}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-3 sm:mt-6">
          <button
            type="button"
            onClick={() => void start()}
            disabled={busy || !ready}
            className="rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10 disabled:opacity-40"
          >
            Try another attempt
          </button>
        </div>
      </StudentCard>
      </>
    );
  }

  if (queued) {
    return (
      <StudentCard
        title="Answer saved offline"
        description="Your answers are safe on this device."
        icon={CloudUpload}
        tone="sky"
      >
        <p className="text-sm leading-relaxed text-foreground/70">
          We&apos;ll send them to Makenna for grading as soon as you reconnect. Your result, XP and
          badges are awarded only by the server, so this answer cannot be counted twice.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 sm:mt-5">
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-foreground/10"
          >
            Start another attempt
          </button>
          <Link href="/student/dashboard" className="rounded-full bg-foreground/10 px-5 py-2.5 text-sm font-semibold text-foreground/80">
            Back to dashboard
          </Link>
        </div>
      </StudentCard>
    );
  }

  if (!attempt) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <StudentCard
          title={quiz.title}
          description={quiz.description ?? undefined}
          icon={Target}
          tone="violet"
          action={
            <span className="rounded-full border border-foreground/15 bg-foreground/5 px-3 py-1.5 text-xs text-foreground/65">
              {quiz.questionCount} questions · pass at {quiz.passingScore}%
            </span>
          }
        >
          <p className="text-xs text-foreground/45">{tone.instructions}</p>
          {quiz.timeLimitSeconds && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-600/80">
              <Clock3 className="size-3.5" aria-hidden /> You will have {Math.round(quiz.timeLimitSeconds / 60)} minutes.
            </p>
          )}
          {quiz.hasActiveAttempt && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-sky-600/80">
              <Clock3 className="size-3.5" aria-hidden /> Your earlier attempt is still running — resume where you left off.
            </p>
          )}
        </StudentCard>
        {error && <Alert tone="error">{error}</Alert>}
        <button
          type="button"
          onClick={() => void start()}
          disabled={busy || !ready}
          className={`inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40 ${tone.buttonSize}`}
        >
          <Trophy className="size-4" aria-hidden />{" "}
          {busy ? "Preparing…" : quiz.hasActiveAttempt ? "Resume assessment" : "Start assessment"}
        </button>
      </div>
    );
  }

  if (!question) {
    return (
      <StudentCard title="Assessment unavailable">
        <p className="text-sm text-foreground/55">This assessment has no questions yet. Please check back later.</p>
      </StudentCard>
    );
  }

  const unanswered = questions.find((item) => !isAnswered(item, answers[item.id]))?.position;

  return (
    <div className="space-y-4 sm:space-y-6">
      <StudentCard
        title={quiz.title}
        description={attempt.topic ?? quiz.description ?? undefined}
        icon={Target}
        tone="violet"
        action={
          secondsLeft !== null ? (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${secondsLeft < 30 ? "border-rose-400/30 bg-rose-400/10 text-rose-600" : "border-foreground/15 bg-foreground/5 text-foreground/65"}`}>
              <Clock3 className="size-3.5" aria-hidden /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
            </span>
          ) : undefined
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {questions.map((item, position) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Go to question ${position + 1}`}
              className={`size-7 rounded-full border text-xs font-semibold transition ${
                position === index
                  ? "border-emerald-300 bg-emerald-400/25 text-foreground"
                  : isAnswered(item, answers[item.id])
                    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-600"
                    : "border-foreground/15 bg-foreground/5 text-foreground/45"
              }`}
            >
              {position + 1}
            </button>
          ))}
        </div>
      </StudentCard>

      <StudentCard title={`Question ${index + 1} of ${questions.length}`} icon={CheckCircle2}>
        {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
        <p className="text-base font-semibold text-foreground sm:text-lg">{question.prompt}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-wide text-foreground/40">{question.questionType.replaceAll("_", " ")}</p>
          <ReadAloudButton
            id={`question-${question.id}`}
            text={quizQuestionReadAloudText(question)}
            language={language}
            label="Read question"
          />
        </div>

        {(question.questionType === "mcq" || question.questionType === "true_false") && (
          <div className="mt-3 grid gap-2.5 sm:mt-5 sm:gap-3">
            {question.options.map((option, position) => {
              const selected = answer?.optionId === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setForQuestion({ optionId: option.id })}
                  aria-pressed={selected}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${tone.buttonSize} ${
                    selected
                      ? "border-emerald-400/50 bg-emerald-400/15 text-foreground"
                      : "border-foreground/12 bg-foreground/5 text-foreground/70 hover:border-foreground/30 hover:text-foreground"
                  }`}
                >
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs ${selected ? "border-emerald-300 bg-emerald-400/20 text-emerald-600" : "border-foreground/25 text-foreground/45"}`}>
                    {String.fromCharCode(65 + (position % 26))}
                  </span>
                  {option.content}
                </button>
              );
            })}
          </div>
        )}

        {(question.questionType === "fill_blank" || question.questionType === "short_answer") && (
          <input
            type="text"
            value={answer?.responseText ?? ""}
            onChange={(event) => setForQuestion({ responseText: event.target.value })}
            placeholder="Type your answer"
            maxLength={2000}
            className="mt-3 w-full rounded-xl border border-foreground/15 bg-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-emerald-400/50 sm:mt-5"
          />
        )}

        {question.questionType === "matching" && (
          <div className="mt-3 grid gap-2.5 sm:mt-5 sm:gap-3">
            {(question.matches ?? []).map((match) => (
              <label key={match.promptText} className="block text-sm text-foreground/75">
                {match.promptText}
                <select
                  value={answer?.responseData?.[match.promptText] ?? ""}
                  onChange={(event) =>
                    setForQuestion({
                      responseData: { ...answer?.responseData, [match.promptText]: event.target.value },
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border border-foreground/15 bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-emerald-400/50"
                >
                  <option value="">Choose an answer…</option>
                  {match.choices.map((choice) => (
                    <option key={choice} value={choice}>{choice}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 sm:mt-6">
          <button
            type="button"
            onClick={() => setIndex((current) => Math.max(0, current - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-4 py-2 text-sm text-foreground/70 transition hover:bg-foreground/10 disabled:opacity-30"
          >
            <ArrowLeft className="size-4" aria-hidden /> Previous
          </button>
          <div className="flex gap-2">
            {index < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setIndex((current) => Math.min(questions.length - 1, current + 1))}
                className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 px-4 py-2 text-sm font-semibold text-foreground/85 transition hover:bg-foreground/10"
              >
                Next <ArrowRight className="size-4" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (unanswered) {
                    setError(`Answer question ${unanswered} before you finish, or let the timer submit your answers.`);
                    return;
                  }
                  void finish();
                }}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-foreground transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
              >
                <Trophy className="size-4" aria-hidden /> {busy ? "Checking…" : "Finish assessment"}
              </button>
            )}
          </div>
        </div>
      </StudentCard>
    </div>
  );
}
