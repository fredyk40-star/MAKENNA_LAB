"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, FileBadge, Target, Trophy } from "lucide-react";

import { Alert } from "@/components/auth/AuthFields";
import { StudentCard } from "@/components/student/StudentCard";
import { useAuthFetch } from "@/hooks/use-auth-fetch";
import type { QuizDetailDto, QuizResult } from "@/lib/student/dto";
import { personalize } from "@/lib/student/personalization";
import type { AgeGroup } from "@/lib/parent/age";

export function QuizClient({
  quiz,
  ageGroup,
}: {
  quiz: QuizDetailDto;
  ageGroup: AgeGroup;
}) {
  const router = useRouter();
  const { post, ready } = useAuthFetch();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const tone = personalize(ageGroup);
  const question = quiz.questions[index];

  async function submit() {
    const missing = quiz.questions.filter((item) => !answers[item.id]);
    if (missing.length > 0) {
      setError(`Answer question ${missing[0]!.position} before you finish.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await post(`/api/student/quizzes/${quiz.id}/attempt`, {
        answers: quiz.questions.map((item) => ({
          questionId: item.id,
          optionId: answers[item.id]!,
        })),
      });
      if (!data.ok) {
        setError(data.error?.message ?? "Your quiz could not be submitted.");
        return;
      }
      setResult(data.result as QuizResult);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <StudentCard
        title={result.passed ? "Great work!" : "Keep practising"}
        description="Your result has been saved to your learning record."
        icon={result.passed ? Trophy : Target}
        tone={result.passed ? "emerald" : "amber"}
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-4xl font-bold text-white">{result.score}%</span>
          <span className="text-sm text-white/60">
            {result.correctAnswers} of {result.totalQuestions} correct
          </span>
          {result.xpAwarded > 0 && (
            <span className="rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1.5 text-xs font-semibold text-violet-100">
              +{result.xpAwarded} XP
            </span>
          )}
        </div>
        {result.certificate && (
          <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100">
            <FileBadge className="size-4" aria-hidden /> Certificate earned: {result.certificate.code}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setAnswers({});
              setIndex(0);
            }}
            className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/10"
          >
            Try again
          </button>
        </div>
      </StudentCard>
    );
  }

  if (!question) {
    return (
      <StudentCard title="Quiz unavailable">
        <p className="text-sm text-white/55">This quiz has no questions yet. Please check back later.</p>
      </StudentCard>
    );
  }

  return (
    <div className="space-y-6">
      <StudentCard
        title={quiz.title}
        description={quiz.description ?? undefined}
        icon={Target}
        tone="violet"
        action={
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/65">
            {quiz.questionCount} questions · pass at {quiz.passingScore}%
          </span>
        }
      >
        <p className="text-xs text-white/45">{tone.instructions}</p>
      </StudentCard>

      <StudentCard title={`Question ${question.position} of ${quiz.questions.length}`} icon={CheckCircle2}>
        {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
        <p className="text-base font-semibold text-white sm:text-lg">{question.prompt}</p>
        <div className="mt-5 grid gap-3">
          {question.options.map((option) => {
            const selected = answers[question.id] === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setAnswers((current) => ({ ...current, [question.id]: option.id }))}
                aria-pressed={selected}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${tone.buttonSize} ${
                  selected
                    ? "border-emerald-400/50 bg-emerald-400/15 text-white"
                    : "border-white/12 bg-white/5 text-white/70 hover:border-white/30 hover:text-white"
                }`}
              >
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs ${selected ? "border-emerald-300 bg-emerald-400/20 text-emerald-100" : "border-white/25 text-white/45"}`}>
                  {String.fromCharCode(65 + Number(option.id.slice(-1)) % 26)}
                </span>
                {option.content}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIndex((current) => Math.max(0, current - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-sm text-white/70 transition hover:bg-white/10 disabled:opacity-30"
          >
            <ArrowLeft className="size-4" aria-hidden /> Previous
          </button>
          <div className="flex gap-2">
            {index < quiz.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setIndex((current) => Math.min(quiz.questions.length - 1, current + 1))}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white/85 transition hover:bg-white/10"
              >
                Next <ArrowRight className="size-4" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={busy || !ready}
                className="inline-flex items-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:from-emerald-600 hover:to-indigo-700 disabled:opacity-40"
              >
                <Trophy className="size-4" aria-hidden /> {busy ? "Checking…" : "Finish quiz"}
              </button>
            )}
          </div>
        </div>
      </StudentCard>
    </div>
  );
}
