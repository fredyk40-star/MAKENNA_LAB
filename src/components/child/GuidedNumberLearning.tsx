"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { SpeakButton, speakText } from "@/components/child/SpeakButton";
import { TracingCanvas } from "@/components/child/tracing/TracingCanvas";
import type { TracingCanvasHandle } from "@/components/child/tracing/types";
import { VoicePracticeStep } from "@/components/child/VoicePracticeStep";
import { numberToWords } from "@/lib/child-numbers";
import {
  CORE_NUMBER_SEQUENCE,
  getNextCoreNumber,
  isNumberMasteryStageComplete,
  MASTERY_TRACE_PASSING_SCORE,
  NUMBER_MASTERY_STAGES,
  numberMasteryActivityKey,
  type NumberMasteryStage,
} from "@/lib/child/number-mastery";

type ProgressRow = { activityKey: string; completionCount: number };

const STAGE_TITLES: Record<NumberMasteryStage, string> = {
  recognition: "Spot the number",
  trace: "Trace the number",
  write: "Write the number",
  speak: "Say the number name",
  quiz: "Show what you know",
};

function choicesFor(number: number): number[] {
  const choices = [number, Math.max(0, number - 1), Math.min(20, number + 1)];
  if (new Set(choices).size < 3) choices.push(number < 10 ? number + 2 : number - 2);
  return Array.from(new Set(choices)).slice(0, 3).sort((left, right) => left - right);
}

export function GuidedNumberLearning({ initialProgress }: { initialProgress: ProgressRow[] }) {
  const [progress, setProgress] = useState(initialProgress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [traceScore, setTraceScore] = useState<number | null>(null);
  const [recognitionAnswer, setRecognitionAnswer] = useState<number | null>(null);
  const [quizAnswers, setQuizAnswers] = useState({ count: -1, word: "" });
  const canvasRef = useRef<TracingCanvasHandle | null>(null);

  const nextNumber = getNextCoreNumber(progress);
  const activeNumber = nextNumber;
  const currentStage = activeNumber === undefined
    ? undefined
    : NUMBER_MASTERY_STAGES.find(
        (stage) => !isNumberMasteryStageComplete(progress, activeNumber, stage),
      );
  const completedSteps = progress.filter((item) =>
    item.activityKey.startsWith("guided-number-") && item.completionCount > 0,
  ).length;
  const totalSteps = CORE_NUMBER_SEQUENCE.length * NUMBER_MASTERY_STAGES.length;
  const progressPercent = Math.round((completedSteps / totalSteps) * 100);
  const choices = activeNumber === undefined ? [] : choicesFor(activeNumber);
  const wordChoices = activeNumber === undefined ? [] : Array.from(new Set([
      numberToWords(activeNumber),
      numberToWords(Math.max(0, activeNumber - 1)),
      numberToWords(Math.min(20, activeNumber + 1)),
    ]));

  async function completeStage(stage: NumberMasteryStage, details: Record<string, unknown> = {}) {
    if (activeNumber === undefined) return false;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/child/numbers/mastery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ number: activeNumber, stage, ...details }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !payload.ok) {
        setError(payload.error?.message ?? "We could not save this step. Please try again.");
        return false;
      }

      const nextProgress = [
        ...progress,
        { activityKey: numberMasteryActivityKey(activeNumber, stage), completionCount: 1 },
      ];
      if (stage === "quiz") {
        nextProgress.push({ activityKey: `learn-number-${activeNumber}`, completionCount: 1 });
      }
      setProgress(nextProgress);
      setFeedback("Great work! This step is saved.");
      setRecognitionAnswer(null);
      setQuizAnswers({ count: -1, word: "" });
      setTraceScore(null);
      canvasRef.current?.clear();
      return true;
    } catch {
      setError("You need a connection to save this step. Please try again when you are online.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function checkTrace(stage: "trace" | "write") {
    setError(null);
    try {
      const score = await canvasRef.current?.scoreGuide();
      if (score === undefined) {
        setError("Draw on the number first, then check your work.");
        return;
      }
      setTraceScore(score);
      if (score < MASTERY_TRACE_PASSING_SCORE) {
        setFeedback("Keep going! Follow more of the number shape, then try again.");
        return;
      }
      await completeStage(stage, { score });
    } catch {
      setError("We could not check your number. Please draw it again.");
    }
  }

  if (activeNumber === undefined || currentStage === undefined) {
    return (
      <main className="mx-auto max-w-4xl space-y-5 p-4 pb-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-primary">123 Numbers World</p>
            <h1 className="text-3xl font-extrabold text-foreground">Number Mastery Path</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/child/123-numbers/explore" className="min-h-11 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary">
              Explore more numbers
            </Link>
            <Link href="/child/123-numbers" className="min-h-11 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary">
              Numbers home
            </Link>
          </div>
        </header>
        <section className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-7 text-center">
          <p className="text-5xl" aria-hidden="true">🏆</p>
          <h2 className="mt-3 text-2xl font-extrabold text-foreground">You mastered numbers 0 to 20!</h2>
          <p className="mt-2 text-sm text-foreground/65">You learned, traced, wrote, said and checked every core number.</p>
          <Link href="/child/123-numbers/explore" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-primary px-6 font-bold text-white">
            Explore more numbers
          </Link>
        </section>
      </main>
    );
  }

  const numberWord = numberToWords(activeNumber);
  const stageIndex = NUMBER_MASTERY_STAGES.indexOf(currentStage);
  const isDrawing = currentStage === "trace" || currentStage === "write";
  const completedCount = CORE_NUMBER_SEQUENCE.filter((number) =>
    NUMBER_MASTERY_STAGES.every((stage) => isNumberMasteryStageComplete(progress, number, stage)),
  ).length;
  let stepContent;

  if (currentStage === "recognition") {
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">Step 1 · Spot it</p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">Tap the number {activeNumber}.</h2>
        <div className="mt-5 flex flex-wrap gap-3">
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={recognitionAnswer === choice}
              onClick={() => setRecognitionAnswer(choice)}
              className={`min-h-16 min-w-16 rounded-2xl border-2 text-3xl font-black ${recognitionAnswer === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
            >
              {choice}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={recognitionAnswer === null || busy}
          onClick={() => void completeStage("recognition", { answer: recognitionAnswer })}
          className="mt-5 min-h-12 rounded-full bg-primary px-6 font-bold text-white disabled:opacity-40"
        >
          Check my answer
        </button>
      </section>
    );
  } else if (isDrawing) {
    const writing = currentStage === "write";
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          Step {stageIndex + 1} of {NUMBER_MASTERY_STAGES.length}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">{STAGE_TITLES[currentStage]}</h2>
        <p className="mt-2 text-sm text-foreground/65">
          {writing
            ? "Write the number in the space. The dotted guide is hidden; check your shape when you are ready."
            : "Follow the dotted number with your finger or mouse, then check your tracing."}
        </p>
        <p className="mt-1 text-xs text-foreground/55">
          This is practice feedback about following the guide, not a handwriting-quality grade.
        </p>
        <div className="mt-5">
          <TracingCanvas
            ref={canvasRef}
            key={`number-${activeNumber}-${currentStage}`}
            guideText={String(activeNumber)}
            showGuide={!writing}
            ariaLabel={`${writing ? "Write" : "Trace"} the number ${activeNumber}`}
            className="mx-auto max-w-xl"
          />
        </div>
        {traceScore !== null && (
          <p className={`mt-3 text-center text-sm font-bold ${traceScore >= MASTERY_TRACE_PASSING_SCORE ? "text-emerald-700" : "text-amber-700"}`} role="status">
            {traceScore >= MASTERY_TRACE_PASSING_SCORE
              ? `Good job! Your marks followed ${traceScore}% of the guide.`
              : `Your marks followed ${traceScore}% of the guide. Follow more of the shape and try again.`}
          </p>
        )}
        {error && <p className="mt-3 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={() => canvasRef.current?.clear()} className="min-h-11 rounded-full border border-card-border px-5 font-semibold text-foreground">
            Try again
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void checkTrace(currentStage)}
            className="min-h-11 rounded-full bg-primary px-5 font-bold text-white disabled:opacity-40"
          >
            Check my {writing ? "writing" : "tracing"}
          </button>
        </div>
      </section>
    );
  } else if (currentStage === "speak") {
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          Step {stageIndex + 1} of {NUMBER_MASTERY_STAGES.length}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">{STAGE_TITLES[currentStage]}</h2>
        <p className="my-3 text-sm text-foreground/65">Listen to the number name, then say it aloud.</p>
        <div className="mb-4 text-center">
          <p className="text-5xl font-black text-primary">{numberWord}</p>
          <SpeakButton text={numberWord} label="Hear the number name" className="min-h-11 rounded-full px-4" />
        </div>
        <VoicePracticeStep
          prompts={[{ label: "Say the number name", expected: numberWord }]}
          onVerified={async (verification) => completeStage("speak", {
            transcript: verification.transcripts[0] ?? "",
            adultConfirmed: verification.adultConfirmed,
          })}
        />
        {error && <p className="mt-3 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
      </section>
    );
  } else {
    stepContent = (
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          Step {stageIndex + 1} of {NUMBER_MASTERY_STAGES.length}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-foreground">Two quick questions</h2>
        <fieldset className="mt-5">
          <legend className="font-semibold text-foreground">1. How many stickers are shown?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {choices.map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={quizAnswers.count === choice}
                onClick={() => setQuizAnswers((current) => ({ ...current, count: choice }))}
                className={`min-h-12 min-w-12 rounded-xl border px-3 text-lg font-bold ${quizAnswers.count === choice ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
              >
                {choice}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 min-h-14 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-3" aria-label={`${activeNumber} apple stickers`}>
          {activeNumber === 0 ? (
            <p className="text-sm font-semibold text-foreground/65">Zero stickers: there are none.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: activeNumber }, (_, index) => (
                <span key={index} aria-hidden="true" className="text-2xl">{index % 2 === 0 ? "🍎" : "⭐"}</span>
              ))}
            </div>
          )}
        </div>
        <fieldset className="mt-5">
          <legend className="font-semibold text-foreground">2. Which word is number {activeNumber}?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {wordChoices.map((word) => (
              <button
                key={word}
                type="button"
                aria-pressed={quizAnswers.word === word}
                onClick={() => setQuizAnswers((current) => ({ ...current, word }))}
                className={`min-h-11 rounded-full border px-4 font-semibold capitalize ${quizAnswers.word === word ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}
              >
                {word}
              </button>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          disabled={busy || quizAnswers.count < 0 || !quizAnswers.word}
          onClick={() => void completeStage("quiz", { answers: quizAnswers })}
          className="mt-6 min-h-12 rounded-full bg-primary px-6 font-bold text-white disabled:opacity-40"
        >
          Check my answers
        </button>
      </section>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-4 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">123 Numbers World</p>
          <h1 className="text-3xl font-extrabold text-foreground">Number Mastery Path</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/child/123-numbers/explore" className="min-h-11 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary">
            Explore more numbers
          </Link>
          <Link href="/child/123-numbers" className="min-h-11 rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary">
            Numbers home
          </Link>
        </div>
      </header>
      <section className="rounded-3xl border border-card-border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground/60">Current number · {completedCount} of {CORE_NUMBER_SEQUENCE.length} mastered</p>
            <h2 className="mt-1 text-5xl font-black text-primary">{activeNumber}</h2>
            <p className="mt-1 text-xl font-bold capitalize text-foreground">{numberWord}</p>
          </div>
          <div className="flex max-w-sm flex-wrap justify-center gap-1" aria-label={`${activeNumber} apple stickers`}>
            {activeNumber === 0 ? (
              <span className="text-sm text-foreground/60">No stickers means zero.</span>
            ) : (
              Array.from({ length: activeNumber }, (_, index) => (
                <span key={index} aria-hidden="true" className="text-2xl">{index % 2 === 0 ? "🍎" : "⭐"}</span>
              ))
            )}
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-foreground/10" role="progressbar" aria-label="Numbers mastery progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Number progress">
          {CORE_NUMBER_SEQUENCE.map((number) => {
            const mastered = NUMBER_MASTERY_STAGES.every((stage) =>
              isNumberMasteryStageComplete(progress, number, stage),
            );
            const current = number === activeNumber;
            return (
              <span
                key={number}
                aria-label={`Number ${number}${mastered ? ", mastered" : current ? ", current" : ", locked"}`}
                className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${
                  mastered ? "bg-emerald-500/15 text-emerald-700" : current ? "bg-primary text-white" : "bg-foreground/5 text-foreground/40"
                }`}
              >
                {number}
              </span>
            );
          })}
        </div>
      </section>

      {error && !isDrawing && currentStage !== "speak" && (
        <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm font-semibold text-rose-800" role="alert">{error}</p>
      )}
      {feedback && !error && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm font-semibold text-emerald-800" role="status">{feedback}</p>
      )}
      {stepContent}
      {busy && <p className="text-center text-sm text-foreground/60" role="status">Saving your progress…</p>}
      {currentStage === "recognition" && (
        <div className="rounded-2xl border border-sky-400/20 bg-sky-400/5 p-4">
          <p className="text-sm text-foreground/65">Count the stickers, say the number name, then move through each practice step. The next number stays locked until this one is mastered.</p>
          <button type="button" onClick={() => speakText(numberWord)} className="mt-3 min-h-10 rounded-full border border-card-border px-4 text-sm font-semibold text-primary">
            Hear “{numberWord}”
          </button>
        </div>
      )}
      {progressPercent === 100 && <p className="text-center text-xs text-emerald-700">Core number path complete.</p>}
    </main>
  );
}
