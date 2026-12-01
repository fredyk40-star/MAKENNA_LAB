"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import {
  calculateNumberAnswer,
  saveNumberProgress,
  type NumberOperation,
} from "@/lib/child-numbers";

const levels = [
  { label: "Within 5", max: 5, kind: "small" },
  { label: "Within 10", max: 10, kind: "small" },
  { label: "Within 20 · bridge ten", max: 20, kind: "bridge" },
  { label: "Two-digit · no regrouping", max: 99, kind: "two-digit" },
] as const;

const objects = [
  { image: "/images/apple.png", name: "apples" },
  { image: "/images/ball.png", name: "balls" },
  { image: "/images/mango.png", name: "mangoes" },
] as const;

type Level = (typeof levels)[number];
type Activity = NumberOperation | "bonds";
type ArithmeticQuestion = {
  kind: "arithmetic";
  first: number;
  second: number;
  operation: NumberOperation;
  answer: number;
  object: (typeof objects)[number];
};
type BondQuestion = {
  kind: "bond";
  whole: number;
  part: number;
  answer: number;
};
type Question = ArithmeticQuestion | BondQuestion;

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

function createArithmeticQuestion(level: Level, operation: NumberOperation): ArithmeticQuestion {
  let first: number;
  let second: number;

  if (level.kind === "two-digit") {
    if (operation === "addition") {
      const firstTens = randomInt(1, 8);
      const secondTens = randomInt(1, 9 - firstTens);
      const firstOnes = randomInt(0, 9);
      const secondOnes = randomInt(0, 9 - firstOnes);
      first = firstTens * 10 + firstOnes;
      second = secondTens * 10 + secondOnes;
    } else {
      const firstTens = randomInt(2, 9);
      let secondTens = randomInt(1, firstTens);
      const firstOnes = randomInt(0, 9);
      let secondOnes = randomInt(0, firstOnes);
      if (firstTens === secondTens && firstOnes === secondOnes) {
        if (secondOnes > 0) secondOnes -= 1;
        else secondTens -= 1;
      }
      first = firstTens * 10 + firstOnes;
      second = secondTens * 10 + secondOnes;
    }
  } else if (level.kind === "bridge") {
    if (operation === "addition") {
      first = randomInt(1, 9);
      second = randomInt(10 - first, 9);
    } else {
      const ones = randomInt(0, 8);
      first = 10 + ones;
      second = randomInt(ones + 1, 9);
    }
  } else if (operation === "addition") {
    first = randomInt(0, level.max - 1);
    second = randomInt(0, level.max - first);
  } else {
    first = randomInt(0, level.max);
    second = randomInt(0, first);
  }

  return {
    kind: "arithmetic",
    first,
    second,
    operation,
    answer: calculateNumberAnswer(first, second, operation),
    object: objects[randomInt(0, objects.length - 1)]!,
  };
}

function createBondQuestion(level: Level): BondQuestion {
  const whole =
    level.kind === "two-digit" ? randomInt(20, 99) : randomInt(2, level.max);
  const part =
    level.kind === "two-digit" ? randomInt(10, whole - 10) : randomInt(1, whole - 1);
  return { kind: "bond", whole, part, answer: whole - part };
}

function answerFor(question: Question) {
  return question.answer;
}

function createChoices(answer: number, max: number) {
  const choices = new Set([answer]);
  for (let distance = 1; choices.size < 4; distance += 1) {
    if (answer - distance >= 0) choices.add(answer - distance);
    if (answer + distance <= max) choices.add(answer + distance);
  }
  return shuffle([...choices]);
}

function explainQuestion(question: Question): string {
  if (question.kind === "bond") {
    return `The whole is ${question.whole}. Take away the known part, ${question.part}: ${question.whole} - ${question.part} = ${question.answer}. The missing part is ${question.answer}.`;
  }

  const symbol = question.operation === "addition" ? "+" : "-";
  if (question.operation === "addition" && question.first < 10 && question.second < 10) {
    const countOn = Array.from(
      { length: question.second },
      (_, index) => question.first + index + 1,
    );
    return `Start at ${question.first} and count on ${question.second}: ${countOn.join(", ") || question.first}. So ${question.first} + ${question.second} = ${question.answer}.`;
  }

  if (question.operation === "subtraction" && question.first < 20 && question.second > question.first % 10) {
    const onesAfterTrading = 10 + (question.first % 10);
    return `Break ${question.first} into one ten and ${question.first % 10} ones. Trade the ten for ten ones, making ${onesAfterTrading} ones. Then ${onesAfterTrading} - ${question.second} = ${question.answer}.`;
  }

  if (question.first >= 10 || question.second >= 10) {
    const firstTens = Math.floor(question.first / 10) * 10;
    const secondTens = Math.floor(question.second / 10) * 10;
    const firstOnes = question.first % 10;
    const secondOnes = question.second % 10;
    if (question.operation === "addition") {
      const tensTotal = firstTens + secondTens;
      const onesTotal = firstOnes + secondOnes;
      return `Add the tens: ${firstTens} + ${secondTens} = ${tensTotal}. Add the ones: ${firstOnes} + ${secondOnes} = ${onesTotal}. Put them together: ${tensTotal} + ${onesTotal} = ${question.answer}.`;
    }
    const tensDifference = firstTens - secondTens;
    const onesDifference = firstOnes - secondOnes;
    return `Take away the tens: ${firstTens} - ${secondTens} = ${tensDifference}. Take away the ones: ${firstOnes} - ${secondOnes} = ${onesDifference}. Put them together: ${tensDifference} + ${onesDifference} = ${question.answer}.`;
  }

  const steps =
    question.operation === "subtraction"
      ? Array.from({ length: question.second }, (_, index) => question.first - index - 1)
      : [];
  return `Count back ${question.second} from ${question.first}: ${steps.join(", ") || question.first}. So ${question.first} ${symbol} ${question.second} = ${question.answer}.`;
}

function ObjectGroup({
  count,
  image,
  name,
  crossedOut = 0,
}: {
  count: number;
  image: string;
  name: string;
  crossedOut?: number;
}) {
  return (
    <div className="flex max-w-56 flex-wrap justify-center gap-1" role="img" aria-label={`${count} ${name}${crossedOut ? `, ${crossedOut} crossed out` : ""}`}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="relative flex h-8 w-8 items-center justify-center">
          <Image src={image} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
          {index >= count - crossedOut ? (
            <span className="absolute inset-0 flex items-center justify-center text-xl font-black text-rose-600" aria-hidden="true">
              ×
            </span>
          ) : null}
        </span>
      ))}
    </div>
  );
}

function PlaceValueGroup({
  value,
  crossedTens = 0,
  crossedOnes = 0,
}: {
  value: number;
  crossedTens?: number;
  crossedOnes?: number;
}) {
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return (
    <div className="rounded-xl bg-foreground/5 p-3" role="img" aria-label={`${value}: ${tens} tens and ${ones} ones`}>
      <p className="mb-2 text-xs font-semibold text-foreground/60">{tens} tens and {ones} ones</p>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: tens }, (_, index) => (
          <span key={`ten-${index}`} className="relative flex h-8 min-w-8 items-center justify-center rounded bg-sky-600 px-1 text-xs font-bold text-white">
            10
            {index >= tens - crossedTens ? <span className="absolute text-xl text-rose-200" aria-hidden="true">×</span> : null}
          </span>
        ))}
        {Array.from({ length: ones }, (_, index) => (
          <span key={`one-${index}`} className="relative flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
            1
            {index >= ones - crossedOnes ? <span className="absolute text-xl text-rose-200" aria-hidden="true">×</span> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function NumberOperations() {
  const [activity, setActivity] = useState<Activity>("addition");
  const [levelIndex, setLevelIndex] = useState(0);
  const [question, setQuestion] = useState<Question>(() =>
    createArithmeticQuestion(levels[0], "addition"),
  );
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const saveStarted = useRef(false);

  const level = levels[levelIndex]!;
  const choices = useMemo(() => createChoices(answerFor(question), level.max), [level.max, question]);

  function startQuestion(nextActivity: Activity = activity, nextLevel: Level = level) {
    const nextLevelIndex = levels.findIndex((item) => item.label === nextLevel.label);
    setActivity(nextActivity);
    setLevelIndex(nextLevelIndex);
    setQuestion(
      nextActivity === "bonds"
        ? createBondQuestion(nextLevel)
        : createArithmeticQuestion(nextLevel, nextActivity),
    );
    setSelectedAnswer(null);
    setMistakes(0);
    setComplete(false);
    setFeedback("");
    setSaveMessage("");
    saveStarted.current = false;
  }

  function chooseAnswer(value: number) {
    if (complete) return;
    setSelectedAnswer(value);
    const answer = answerFor(question);
    if (value !== answer) {
      setMistakes((current) => current + 1);
      const explanation = explainQuestion(question);
      setFeedback(`Let's work it out: ${explanation}`);
      speakText(`Let's work it out. ${explanation}`);
      return;
    }

    const message = question.kind === "bond"
      ? `Correct! ${question.part} and ${question.answer} make ${question.whole}.`
      : `Correct! ${question.first} ${question.operation === "addition" ? "plus" : "minus"} ${question.second} is ${answer}.`;
    setComplete(true);
    setFeedback(message);
    speakText(message);
    if (!saveStarted.current) {
      saveStarted.current = true;
      const score = Math.max(0, 100 - mistakes * 10);
      void saveNumberProgress("number-operations", score)
        .then(() => setSaveMessage("Your practice progress has been saved."))
        .catch(() => setSaveMessage("Great answer. Progress could not be saved right now."));
    }
  }

  const questionText = question.kind === "bond"
    ? `One part is ${question.part}. What is the missing part?`
    : `${question.first} ${question.operation === "addition" ? "+" : "−"} ${question.second} = ?`;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Comparing & Operations</p>
          <h1 className="text-3xl font-extrabold text-foreground">Addition & Subtraction</h1>
        </div>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5">
          Back to Numbers World
        </Link>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Arithmetic level">
        {levels.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={levelIndex === index}
            onClick={() => startQuestion(activity, item)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${
              levelIndex === index ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <nav className="flex flex-wrap gap-2" aria-label="Choose an arithmetic activity">
        {([
          ["addition", "Addition"],
          ["subtraction", "Subtraction"],
          ["bonds", "Number bonds"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={activity === key}
            onClick={() => startQuestion(key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${
              activity === key ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div className="text-center">
          <h2 className="text-xl font-bold text-foreground">{questionText}</h2>
          {question.kind === "bond" ? (
            <p className="mt-1 text-sm text-foreground/65">The two parts join to make the whole.</p>
          ) : (
            <p className="mt-1 text-sm text-foreground/65">
              {level.label === "Within 20 · bridge ten"
                ? "Use the ten-frame to help bridge across ten."
                : level.kind === "two-digit"
                  ? "Use tens and ones. These questions do not need regrouping."
                  : "Count the objects, then choose the answer."}
            </p>
          )}
        </div>

        <div className="my-5 rounded-2xl bg-sky-50 p-4 dark:bg-sky-950/20">
          {question.kind === "bond" ? (
            <div className="flex flex-col items-center gap-3" aria-label={`Number bond: ${question.whole} is the whole, ${question.part} is one part`}>
              <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-indigo-500 bg-white text-3xl font-black text-indigo-700 dark:bg-slate-900 dark:text-indigo-300">
                {question.whole}
              </span>
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-emerald-500 bg-white text-2xl font-black text-emerald-700 dark:bg-slate-900 dark:text-emerald-300">
                  {question.part}
                </span>
                <span className="text-2xl font-bold text-foreground">+</span>
                <span className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-dashed border-amber-500 bg-white text-2xl font-black text-amber-700 dark:bg-slate-900 dark:text-amber-300">
                  ?
                </span>
              </div>
            </div>
          ) : level.kind === "two-digit" ? (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
              <div className="text-center">
                <p className="mb-2 font-bold text-foreground">{question.first}</p>
                <PlaceValueGroup
                  value={question.first}
                  crossedTens={question.operation === "subtraction" ? Math.floor(question.second / 10) : 0}
                  crossedOnes={question.operation === "subtraction" ? question.second % 10 : 0}
                />
              </div>
              <span className="text-center text-3xl font-black text-primary">
                {question.operation === "addition" ? "+" : "−"}
              </span>
              <div className="text-center">
                <p className="mb-2 font-bold text-foreground">{question.second}</p>
                <PlaceValueGroup value={question.second} />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
              <div className="flex flex-col items-center gap-2">
                <p className="font-bold text-foreground">{question.first}</p>
                <ObjectGroup
                  count={question.first}
                  image={question.object.image}
                  name={question.object.name}
                  crossedOut={question.operation === "subtraction" ? question.second : 0}
                />
              </div>
              <span className="text-center text-3xl font-black text-primary">
                {question.operation === "addition" ? "+" : "−"}
              </span>
              <div className="flex flex-col items-center gap-2">
                <p className="font-bold text-foreground">{question.second}</p>
                <ObjectGroup count={question.second} image={question.object.image} name={question.object.name} />
              </div>
            </div>
          )}
          {question.kind === "arithmetic" ? (
            <p className="mt-4 text-center text-2xl font-black text-primary">
              {question.first} {question.operation === "addition" ? "+" : "−"} {question.second} = ?
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={selectedAnswer === choice}
              disabled={complete}
              onClick={() => chooseAnswer(choice)}
              className={`min-h-14 rounded-xl border-2 text-xl font-extrabold disabled:cursor-default ${
                selectedAnswer === choice
                  ? choice === answerFor(question)
                    ? "border-emerald-600 bg-emerald-100 text-emerald-900"
                    : "border-rose-500 bg-rose-100 text-rose-900"
                  : "border-card-border bg-background text-foreground hover:border-primary"
              }`}
            >
              {choice}
            </button>
          ))}
        </div>

        {feedback ? <p className="mt-4 text-center font-bold text-foreground" role="status" aria-live="polite">{feedback}</p> : null}
        {saveMessage ? <p className="mt-2 text-center text-sm font-semibold text-foreground/70" role="status">{saveMessage}</p> : null}
        <div className="mt-4 flex justify-center">
          <button type="button" onClick={() => startQuestion()} className="min-h-12 rounded-xl bg-primary px-6 font-bold text-white hover:opacity-90">
            New question
          </button>
        </div>
      </section>
    </main>
  );
}
