"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { numberToWords, saveNumberProgress } from "@/lib/child-numbers";

const levels = [
  { label: "0–10", numbers: Array.from({ length: 11 }, (_, index) => index) },
  { label: "11–20", numbers: Array.from({ length: 10 }, (_, index) => index + 11) },
  { label: "Tens", numbers: Array.from({ length: 10 }, (_, index) => (index + 1) * 10) },
  { label: "100+", numbers: [100, 101, 110, 125, 200, 500, 1000] },
];
const drills = [
  { key: "match", label: "Symbol ↔ Name" },
  { key: "listen", label: "Listen & Pick" },
  { key: "order", label: "Order the Names" },
  { key: "missing", label: "Missing Letter" },
] as const;
type Drill = (typeof drills)[number]["key"];

function choicesFor(number: number) {
  return number === 0 ? [0, 1, 2] : number === 1000 ? [1000, 999, 998] : [number, number - 1, number + 1];
}

export default function NumberNames() {
  const [levelIndex, setLevelIndex] = useState(0);
  const [selectedNumber, setSelectedNumber] = useState(8);
  const [drill, setDrill] = useState<Drill>("match");
  const [feedback, setFeedback] = useState("");
  const [answer, setAnswer] = useState<number | null>(null);
  const [wordAnswer, setWordAnswer] = useState("");
  const [ordered, setOrdered] = useState<number[]>([]);
  const level = levels[levelIndex]!;
  const number = level.numbers.includes(selectedNumber) ? selectedNumber : level.numbers[0]!;
  const word = numberToWords(number);
  const choiceNumbers = useMemo(() => choicesFor(number), [number]);
  const orderNumbers = level.numbers.slice(0, 3);
  const orderCards = orderNumbers.length === 3
    ? [orderNumbers[1]!, orderNumbers[2]!, orderNumbers[0]!]
    : orderNumbers;
  const compactWord = word.replaceAll("-", " ");
  const maskedIndex = Math.min(1, compactWord.length - 1);
  const maskedLetter = compactWord[maskedIndex]!;
  const maskedPrompt = `${compactWord.slice(0, maskedIndex)}_ ${compactWord.slice(maskedIndex + 1)}`.trim();

  function changeDrill(nextDrill: Drill) {
    setDrill(nextDrill);
    setFeedback("");
    setAnswer(null);
    setWordAnswer("");
    setOrdered([]);
  }

  function chooseLevel(index: number) {
    setLevelIndex(index);
    setSelectedNumber(levels[index]!.numbers[0]!);
    setFeedback("");
    setAnswer(null);
    setWordAnswer("");
    setOrdered([]);
  }

  function chooseNumber(option: number) {
    setSelectedNumber(option);
    setFeedback("");
    setAnswer(null);
    setWordAnswer("");
    setOrdered([]);
  }

  async function report(correct: boolean, correctMessage: string) {
    const message = correct ? correctMessage : "Not quite. Have another go!";
    setFeedback(message);
    speakText(message);
    if (correct) {
      try {
        await saveNumberProgress("number-names", 100);
      } catch {
        setFeedback(`${message} Your progress could not be saved right now.`);
      }
    }
  }

  function selectOrder(value: number) {
    if (ordered.includes(value)) return;
    const next = [...ordered, value];
    setOrdered(next);
    const expected = [...orderNumbers].sort((a, b) => a - b);
    if (next.length === expected.length) {
      if (next.every((item, index) => item === expected[index])) {
        void report(true, "Amazing! Those names are in the right order.");
      } else {
        setOrdered([]);
        void report(false, "Not quite. Have another go!");
      }
    }
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Numbers & Counting</p>
          <h1 className="text-3xl font-extrabold text-foreground">Number Names</h1>
        </div>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5">
          Back to Numbers World
        </Link>
      </header>

      <div className="flex flex-wrap gap-2" aria-label="Number name levels">
        {levels.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={levelIndex === index}
            onClick={() => chooseLevel(index)}
            className={`min-h-11 rounded-full px-4 font-bold ${levelIndex === index ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-foreground/70">Choose a word card:</p>
        <div className="flex flex-wrap gap-2">
          {level.numbers.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={number === option}
              onClick={() => chooseNumber(option)}
              className={`min-h-12 rounded-xl border px-3 text-left ${number === option ? "border-primary bg-primary/10" : "border-card-border bg-background"}`}
            >
              <span className="mr-2 font-extrabold text-primary">{option}</span>
              <span className="capitalize text-foreground">{numberToWords(option)}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-sky-50 p-4 dark:bg-sky-950/30">
          <span className="text-5xl font-black text-primary">{number}</span>
          <span className="text-2xl font-bold capitalize text-foreground">{word}</span>
          <button type="button" onClick={() => speakText(word)} className="min-h-11 rounded-full bg-primary px-4 font-bold text-white">
            🔊 Hear {word}
          </button>
        </div>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="Number name drills">
        {drills.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={drill === item.key}
            onClick={() => changeDrill(item.key)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${drill === item.key ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"}`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        {drill === "match" ? (
          <>
            <h2 className="text-xl font-bold text-foreground">Match the symbol to its name</h2>
            <p className="mt-2 text-foreground">Which word names the number <strong className="text-primary">{number}</strong>?</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {choiceNumbers.map((option) => (
                <button key={option} type="button" onClick={() => void report(option === number, `Correct! ${number} is ${numberToWords(number)}.`)} className="min-h-14 rounded-xl border border-card-border bg-background px-3 font-bold capitalize text-foreground hover:border-primary">
                  {numberToWords(option)}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {drill === "listen" ? (
          <>
            <h2 className="text-xl font-bold text-foreground">Listen and pick</h2>
            <p className="mt-2 text-foreground">Listen to the number name, then tap its numeral.</p>
            <button type="button" onClick={() => speakText(word)} className="mt-3 min-h-11 rounded-full bg-indigo-600 px-5 font-bold text-white">
              🔊 Play the number name
            </button>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {choiceNumbers.map((option) => (
                <button key={option} type="button" onClick={() => { setAnswer(option); void report(option === number, `That's right! ${word} is ${number}.`); }} className={`min-h-14 rounded-xl border text-xl font-extrabold ${answer === option ? "border-primary bg-primary/10 text-primary" : "border-card-border bg-background text-foreground"}`}>
                  {option}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {drill === "order" ? (
          <>
            <h2 className="text-xl font-bold text-foreground">Order the names</h2>
            <p className="mt-2 text-foreground">Tap these names from smallest to largest.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {orderCards.map((option) => (
                <button key={option} type="button" disabled={ordered.includes(option)} onClick={() => selectOrder(option)} className="min-h-14 rounded-xl border border-card-border bg-background px-4 font-bold capitalize text-foreground disabled:opacity-40">
                  {numberToWords(option)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-sm text-foreground/70" aria-live="polite">
              Your order: {ordered.map(numberToWords).join(", ")}
            </p>
          </>
        ) : null}

        {drill === "missing" ? (
          <>
            <h2 className="text-xl font-bold text-foreground">Fill in the missing letter</h2>
            <p className="mt-2 text-foreground">Complete the number name for <strong className="text-primary">{number}</strong>.</p>
            <p className="my-4 text-center text-3xl font-extrabold capitalize tracking-widest text-primary" aria-label={`${maskedPrompt}, missing one letter`}>
              {maskedPrompt}
            </p>
            <form
              className="flex flex-wrap justify-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void report(wordAnswer.trim().toLowerCase() === maskedLetter, `Well done! ${word} is spelled correctly.`);
              }}
            >
              <label className="sr-only" htmlFor="missing-letter">Missing letter</label>
              <input
                id="missing-letter"
                value={wordAnswer}
                onChange={(event) => setWordAnswer(event.target.value.slice(-1))}
                maxLength={1}
                autoComplete="off"
                className="h-12 w-14 rounded-lg border border-card-border bg-background text-center text-xl font-bold text-foreground"
              />
              <button type="submit" className="min-h-12 rounded-lg bg-primary px-5 font-bold text-white">Check letter</button>
            </form>
          </>
        ) : null}
        {feedback ? <p className="mt-4 text-center font-bold text-foreground" role="status">{feedback}</p> : null}
      </section>
    </main>
  );
}
