"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import {
  buildNumberSequence,
  numberToWords,
  saveNumberProgress,
} from "@/lib/child-numbers";

const patternObjects = [
  { key: "apple", image: "/images/apple.png", name: "apple" },
  { key: "banana", image: "/images/banana.png", name: "banana" },
  { key: "mango", image: "/images/mango.png", name: "mango" },
  { key: "star", image: "/images/star.png", name: "star" },
  { key: "ball", image: "/images/ball.png", name: "ball" },
] as const;

type PatternObject = (typeof patternObjects)[number];
type Mode = "skip" | "forward" | "backward" | "objects";
type NumberQuestion = {
  kind: "numbers";
  sequence: Array<number | null>;
  answer: number;
  choices: number[];
  step: number;
};
type ObjectQuestion = {
  kind: "objects";
  sequence: Array<PatternObject | null>;
  answer: PatternObject;
  choices: PatternObject[];
};
type Question = NumberQuestion | ObjectQuestion;
type SkipStep = 2 | 5 | 10;

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(values: readonly T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function numberChoices(answer: number, step: number) {
  const candidates = [
    answer,
    answer - step,
    answer + step,
    answer - step * 2,
    answer + step * 2,
    answer + 1,
  ].filter((value) => value >= 0);
  return shuffle([...new Set(candidates)]).slice(0, 4);
}

function createQuestion(mode: Mode, skipStep: SkipStep): Question {
  if (mode === "objects") {
    const pair = shuffle(patternObjects).slice(0, 2);
    const sequence: Array<PatternObject | null> = Array.from(
      { length: 5 },
      (_, index) => pair[index % 2]!,
    );
    const answer = sequence[4]!;
    sequence[4] = null;
    const choices = shuffle([
      answer,
      ...shuffle(patternObjects.filter((item) => item.key !== answer.key)).slice(0, 3),
    ]);
    return { kind: "objects", sequence, answer, choices };
  }

  const step = mode === "skip" ? skipStep : mode === "forward" ? 1 : -1;
  const start = mode === "skip"
    ? randomInt(1, 6) * skipStep
    : mode === "forward"
      ? randomInt(8, 24)
      : randomInt(12, 30);
  const values = buildNumberSequence(start, step, 5);
  const missingIndex = mode === "skip" ? 3 : 2;
  const answer = values[missingIndex]!;
  const sequence: Array<number | null> = [...values];
  sequence[missingIndex] = null;
  return {
    kind: "numbers",
    sequence,
    answer,
    choices: numberChoices(answer, Math.abs(step)),
    step,
  };
}

export default function NumberPatterns() {
  const [mode, setMode] = useState<Mode>("skip");
  const [skipStep, setSkipStep] = useState<SkipStep>(2);
  const [question, setQuestion] = useState<Question>(() => createQuestion("skip", 2));
  const [selectedAnswer, setSelectedAnswer] = useState<string | number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const saveStarted = useRef(false);

  function startChallenge(nextMode: Mode = mode, nextStep: SkipStep = skipStep) {
    setMode(nextMode);
    setSkipStep(nextStep);
    setQuestion(createQuestion(nextMode, nextStep));
    setSelectedAnswer(null);
    setMistakes(0);
    setComplete(false);
    setFeedback("");
    setSaveMessage("");
    saveStarted.current = false;
  }

  function chooseNumber(value: number) {
    if (complete || question.kind !== "numbers") return;
    setSelectedAnswer(value);
    if (value !== question.answer) {
      setMistakes((current) => current + 1);
      setFeedback(`Look at the number jumps. Each step changes by ${Math.abs(question.step)}.`);
      speakText("Look at the number jumps and try again.");
      return;
    }

    const message = `Correct! The missing number is ${numberToWords(value)}.`;
    setComplete(true);
    setFeedback(message);
    speakText(message);
    void saveProgress();
  }

  function chooseObject(item: PatternObject) {
    if (complete || question.kind !== "objects") return;
    setSelectedAnswer(item.key);
    if (item.key !== question.answer.key) {
      setMistakes((current) => current + 1);
      setFeedback("Not quite. Look at which two objects repeat.");
      speakText("Look at the pattern and try again.");
      return;
    }

    const message = `Correct! The pattern repeats with a ${item.name}.`;
    setComplete(true);
    setFeedback(message);
    speakText(message);
    void saveProgress();
  }

  async function saveProgress() {
    if (saveStarted.current) return;
    saveStarted.current = true;
    const score = Math.max(0, 100 - mistakes * 10);
    try {
      await saveNumberProgress("number-patterns", score);
      setSaveMessage("Your pattern practice has been saved.");
    } catch {
      setSaveMessage("Great answer. Progress could not be saved right now.");
    }
  }

  const prompt = mode === "skip"
    ? `Skip count by ${skipStep}s. What number is missing?`
    : mode === "forward"
      ? "Count forwards. What number is missing?"
      : mode === "backward"
        ? "Count backwards. What number is missing?"
        : "Which object completes the repeating pattern?";
  const sequenceDisplay = question.kind === "numbers"
    ? question.sequence.map((value, index) => (
        <span key={index} className="flex items-center gap-2">
          <span className="flex h-14 min-w-14 items-center justify-center rounded-xl border-2 border-card-border bg-background px-2 text-xl font-black text-primary">
            {value ?? "?"}
          </span>
          {index < question.sequence.length - 1 ? (
            <span className="text-xl font-bold text-foreground/50" aria-hidden="true">→</span>
          ) : null}
        </span>
      ))
    : question.sequence.map((item, index) => (
        <span key={index} className="flex items-center gap-2">
          <span className="flex h-14 min-w-14 items-center justify-center rounded-xl border-2 border-card-border bg-background px-2 text-xl font-black text-primary">
            {item ? (
              <Image src={item.image} alt={item.name} width={36} height={36} className="h-9 w-9 object-contain" />
            ) : "?"}
          </span>
          {index < question.sequence.length - 1 ? (
            <span className="text-xl font-bold text-foreground/50" aria-hidden="true">→</span>
          ) : null}
        </span>
      ));

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Comparing & Operations</p>
          <h1 className="text-3xl font-extrabold text-foreground">Number Patterns</h1>
        </div>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5">
          Back to Numbers World
        </Link>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Choose a pattern activity">
        {([
          ["skip", "Skip counting"],
          ["forward", "Forward"],
          ["backward", "Backward"],
          ["objects", "Object patterns"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => startChallenge(key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${
              mode === key ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {mode === "skip" ? (
        <nav className="flex flex-wrap gap-2" aria-label="Skip-counting step">
          {([2, 5, 10] as const).map((step) => (
            <button
              key={step}
              type="button"
              aria-pressed={skipStep === step}
              onClick={() => startChallenge("skip", step)}
              className={`min-h-10 rounded-full px-4 text-sm font-bold ${
                skipStep === step ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"
              }`}
            >
              Count by {step}s
            </button>
          ))}
        </nav>
      ) : null}

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <h2 className="text-center text-xl font-bold text-foreground">{prompt}</h2>
        <div className="mt-5 flex min-h-28 flex-wrap items-center justify-center gap-2 rounded-2xl bg-sky-50 p-4 dark:bg-sky-950/20" aria-label="Pattern sequence">
          {sequenceDisplay}
        </div>

        {question.kind === "numbers" ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {question.choices.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={selectedAnswer === value}
                disabled={complete}
                onClick={() => chooseNumber(value)}
                className={`min-h-14 rounded-xl border-2 text-xl font-extrabold disabled:cursor-default ${
                  selectedAnswer === value
                    ? value === question.answer
                      ? "border-emerald-600 bg-emerald-100 text-emerald-900"
                      : "border-rose-500 bg-rose-100 text-rose-900"
                    : "border-card-border bg-background text-foreground hover:border-primary"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {question.choices.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-label={item.name}
                aria-pressed={selectedAnswer === item.key}
                disabled={complete}
                onClick={() => chooseObject(item)}
                className={`flex min-h-20 items-center justify-center rounded-xl border-2 bg-background p-3 disabled:cursor-default ${
                  selectedAnswer === item.key
                    ? item.key === question.answer.key
                      ? "border-emerald-600 bg-emerald-100"
                      : "border-rose-500 bg-rose-100"
                    : "border-card-border hover:border-primary"
                }`}
              >
                <Image src={item.image} alt="" width={48} height={48} className="h-12 w-12 object-contain" />
              </button>
            ))}
          </div>
        )}

        {feedback ? <p className="mt-4 text-center font-bold text-foreground" role="status" aria-live="polite">{feedback}</p> : null}
        {saveMessage ? <p className="mt-2 text-center text-sm font-semibold text-foreground/70" role="status">{saveMessage}</p> : null}
        <div className="mt-4 flex justify-center">
          <button type="button" onClick={() => startChallenge()} className="min-h-12 rounded-xl bg-primary px-6 font-bold text-white hover:opacity-90">
            New pattern
          </button>
        </div>
      </section>
    </main>
  );
}
