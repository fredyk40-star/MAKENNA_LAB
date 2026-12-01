"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { numberToWords, saveNumberProgress } from "@/lib/child-numbers";

const ranges = [
  { label: "0–10", numbers: Array.from({ length: 11 }, (_, index) => index) },
  { label: "11–20", numbers: Array.from({ length: 10 }, (_, index) => index + 11) },
  { label: "21–50", numbers: Array.from({ length: 30 }, (_, index) => index + 21) },
  { label: "51–100", numbers: Array.from({ length: 50 }, (_, index) => index + 51) },
  { label: "100+", numbers: [100, 101, 110, 125, 200, 250, 500, 999, 1000] },
];

export default function NumberLearning() {
  const [rangeIndex, setRangeIndex] = useState(0);
  const [numberIndex, setNumberIndex] = useState(5);
  const [count, setCount] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [saveMessage, setSaveMessage] = useState("");
  const currentRange = ranges[rangeIndex]!;
  const number = currentRange.numbers[numberIndex]!;
  const name = numberToWords(number);
  const choices = useMemo(
    () => [number, ...(number === 0 ? [1, 2] : number === 1000 ? [999, 998] : [number - 1, number + 1])],
    [number],
  );

  function selectRange(index: number) {
    setRangeIndex(index);
    setNumberIndex(0);
    setCount(0);
    setAnswer(null);
    setSaveMessage("");
  }

  function selectNumber(index: number) {
    setNumberIndex(index);
    setCount(0);
    setAnswer(null);
    setSaveMessage("");
  }

  function countNext() {
    if (count >= number) return;
    const next = count + 1;
    setCount(next);
    speakText(String(next));
  }

  async function checkAnswer(selected: number) {
    setAnswer(selected);
    if (selected !== number) {
      speakText("Try again. You can do it!");
      setSaveMessage("");
      return;
    }

    speakText(`Correct! ${name}`);
    try {
      await saveNumberProgress(`learn-number-${number}`, 100);
      setSaveMessage("Great work! Your learning progress has been saved.");
    } catch {
      setSaveMessage("Great answer! Your progress could not be saved right now.");
    }
  }

  function moveNumber(direction: -1 | 1) {
    const nextIndex = Math.min(Math.max(numberIndex + direction, 0), currentRange.numbers.length - 1);
    selectNumber(nextIndex);
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Numbers & Counting</p>
          <h1 className="text-3xl font-extrabold text-foreground">Learn Numbers</h1>
        </div>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5">
          Back to Numbers World
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Number ranges">
        {ranges.map((range, index) => (
          <button
            key={range.label}
            type="button"
            role="tab"
            aria-selected={rangeIndex === index}
            onClick={() => selectRange(index)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold transition ${
              rangeIndex === index ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"
            }`}
          >
            {range.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
        <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap gap-2" aria-label="Choose a number">
            {currentRange.numbers.map((option, index) => (
              <button
                key={option}
                type="button"
                aria-pressed={numberIndex === index}
                onClick={() => selectNumber(index)}
                className={`min-h-11 min-w-11 rounded-xl border px-3 text-sm font-bold ${
                  numberIndex === index ? "border-primary bg-primary text-white" : "border-card-border bg-background text-foreground"
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-sky-50 p-5 text-center dark:bg-sky-950/30">
            <p className="text-7xl font-black leading-none text-primary sm:text-8xl">{number}</p>
            <p className="mt-2 text-2xl font-bold capitalize text-foreground">{name}</p>
            <button
              type="button"
              onClick={() => speakText(name)}
              className="mt-4 min-h-11 rounded-full bg-primary px-5 py-2 font-bold text-white hover:opacity-90"
            >
              🔊 Hear the number
            </button>
          </div>

          <div className="mt-5">
            <h2 className="mb-3 text-lg font-bold text-foreground">
              {number <= 20 ? "Ten-frame" : "Tens and ones"}
            </h2>
            {number <= 20 ? (
              <div className="mx-auto grid max-w-sm grid-cols-5 gap-2" aria-label={`${number} apples in a ten-frame`}>
                {Array.from({ length: Math.max(10, Math.ceil(number / 10) * 10) }, (_, index) => (
                  <div key={index} className="flex aspect-square items-center justify-center rounded-lg border border-card-border bg-background">
                    {index < number ? (
                      <Image src="/images/apple.png" alt="" width={38} height={38} className="h-9 w-9 object-contain" />
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-3 rounded-2xl bg-amber-50 p-4 dark:bg-amber-950/20">
                <div className="min-w-24">
                  <p className="text-sm font-semibold text-foreground/70">Hundreds</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {Array.from({ length: Math.floor(number / 100) }, (_, index) => (
                      <span key={index} className="rounded bg-indigo-600 px-2 py-1 text-xs font-bold text-white">100</span>
                    ))}
                  </div>
                </div>
                <div className="min-w-24">
                  <p className="text-sm font-semibold text-foreground/70">Tens</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {Array.from({ length: Math.floor((number % 100) / 10) }, (_, index) => (
                      <span key={index} className="rounded bg-sky-600 px-2 py-1 text-xs font-bold text-white">10</span>
                    ))}
                  </div>
                </div>
                <div className="min-w-24">
                  <p className="text-sm font-semibold text-foreground/70">Ones</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {Array.from({ length: number % 10 }, (_, index) => (
                      <span key={index} className="rounded bg-emerald-600 px-2 py-1 text-xs font-bold text-white">1</span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-5">
          <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm">
            <h2 className="text-xl font-bold text-foreground">Count together</h2>
            <p className="mt-1 text-sm text-foreground/65">Tap once for each number as you count to {number}.</p>
            <div className="my-4 flex items-center justify-center gap-2 text-3xl font-extrabold text-primary" aria-live="polite">
              <span>{count}</span><span className="text-foreground/40">/</span><span>{number}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-foreground/10">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${number === 0 ? 100 : (count / number) * 100}%` }} />
            </div>
            <button
              type="button"
              onClick={countNext}
              disabled={count >= number}
              className="mt-4 min-h-12 w-full rounded-xl bg-emerald-600 px-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {number === 0 ? "Zero objects to count" : count >= number ? "You counted them all!" : "Count the next one"}
            </button>
          </section>

          <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm">
            <h2 className="text-xl font-bold text-foreground">Quick recognition check</h2>
            <p className="mt-2 text-foreground">Tap the number <strong className="capitalize">{name}</strong>.</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={answer === choice}
                  onClick={() => void checkAnswer(choice)}
                  className={`min-h-14 rounded-xl border text-xl font-extrabold ${
                    answer === choice
                      ? choice === number ? "border-emerald-600 bg-emerald-100 text-emerald-900" : "border-rose-500 bg-rose-100 text-rose-900"
                      : "border-card-border bg-background text-foreground hover:bg-foreground/5"
                  }`}
                >
                  {choice}
                </button>
              ))}
            </div>
            {saveMessage ? <p className="mt-3 text-sm font-semibold text-foreground/75" role="status">{saveMessage}</p> : null}
            <button
              type="button"
              onClick={() => { setCount(0); setAnswer(null); setSaveMessage(""); }}
              className="mt-3 min-h-10 rounded-lg px-3 text-sm font-bold text-primary hover:bg-foreground/5"
            >
              Repeat lesson
            </button>
          </section>
        </aside>
      </div>

      <div className="flex justify-between gap-3">
        <button type="button" onClick={() => moveNumber(-1)} disabled={numberIndex === 0} className="min-h-12 rounded-xl border border-card-border bg-card px-5 font-bold text-foreground disabled:opacity-40">
          ← Previous number
        </button>
        <button type="button" onClick={() => moveNumber(1)} disabled={numberIndex === currentRange.numbers.length - 1} className="min-h-12 rounded-xl bg-primary px-5 font-bold text-white disabled:opacity-40">
          Next number →
        </button>
      </div>
    </main>
  );
}
