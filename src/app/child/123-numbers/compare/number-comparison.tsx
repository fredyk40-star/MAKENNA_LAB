"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import {
  getNumberComparisonSymbol,
  nextNumberInOrder,
  numberToWords,
  saveNumberProgress,
  type NumberComparisonSymbol,
  type NumberOrderDirection,
} from "@/lib/child-numbers";

const tiers = [
  { label: "0–10", min: 0, max: 10 },
  { label: "11–50", min: 11, max: 50 },
  { label: "51–100", min: 51, max: 100 },
] as const;

type Tier = (typeof tiers)[number];
type Mode = "compare" | "order";

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function createComparison(tier: Tier) {
  const left = randomInt(tier.min, tier.max);
  if (Math.random() < 0.2) return { left, right: left };
  let right = left;
  while (right === left) right = randomInt(tier.min, tier.max);
  return { left, right };
}

function createOrderNumbers(tier: Tier) {
  const numbers = new Set<number>();
  while (numbers.size < 4) numbers.add(randomInt(tier.min, tier.max));
  return shuffle([...numbers]);
}

function QuantityVisual({ value }: { value: number }) {
  if (value <= 10) {
    return (
      <div className="mx-auto mt-3 max-w-40">
        <p className="mb-1 text-xs font-semibold text-foreground/60">Ten-frame</p>
        <div
          className="grid grid-cols-5 gap-1"
          role="img"
          aria-label={`${value} ${value === 1 ? "apple" : "apples"} in a ten-frame`}
        >
          {Array.from({ length: 10 }, (_, index) => (
            <span
              key={index}
              className="flex aspect-square items-center justify-center rounded border border-card-border bg-background"
            >
              {index < value ? (
                <Image src="/images/apple.png" alt="" width={24} height={24} className="h-5 w-5 object-contain" />
              ) : null}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return (
    <div className="mt-3 rounded-xl bg-foreground/5 p-3" role="img" aria-label={`${value}: ${tens} tens and ${ones} ones`}>
      <p className="mb-2 text-xs font-semibold text-foreground/60">Tens and ones</p>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: tens }, (_, index) => (
          <span key={`ten-${index}`} className="flex h-8 min-w-8 items-center justify-center rounded bg-sky-600 px-1 text-xs font-bold text-white">
            10
          </span>
        ))}
        {Array.from({ length: ones }, (_, index) => (
          <span key={`one-${index}`} className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
            1
          </span>
        ))}
      </div>
    </div>
  );
}

function ComparisonCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-card-border bg-background p-4 text-center">
      <p className="font-bold text-foreground">{label}</p>
      <p className="mt-1 text-3xl font-black text-primary">{value}</p>
      <p className="text-sm font-semibold capitalize text-foreground/70">{numberToWords(value)}</p>
      <QuantityVisual value={value} />
    </div>
  );
}

export default function NumberComparison() {
  const [mode, setMode] = useState<Mode>("compare");
  const [tierIndex, setTierIndex] = useState(0);
  const [comparison, setComparison] = useState(() => createComparison(tiers[0]));
  const [selectedSymbol, setSelectedSymbol] = useState<NumberComparisonSymbol | null>(null);
  const [orderNumbers, setOrderNumbers] = useState(() => createOrderNumbers(tiers[0]));
  const [orderDirection, setOrderDirection] = useState<NumberOrderDirection>("ascending");
  const [orderedNumbers, setOrderedNumbers] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const saveStarted = useRef(false);

  const tier = tiers[tierIndex]!;
  const expectedNext = nextNumberInOrder(orderNumbers, orderedNumbers.length, orderDirection);

  function resetAttempt() {
    setSelectedSymbol(null);
    setOrderedNumbers([]);
    setMistakes(0);
    setComplete(false);
    setFeedback("");
    setSaveMessage("");
    saveStarted.current = false;
  }

  function startChallenge(nextMode: Mode = mode, nextTier: Tier = tier) {
    const nextTierIndex = tiers.findIndex((item) => item.label === nextTier.label);
    setMode(nextMode);
    setTierIndex(nextTierIndex);
    setComparison(createComparison(nextTier));
    setOrderNumbers(createOrderNumbers(nextTier));
    setOrderDirection("ascending");
    resetAttempt();
  }

  async function saveChallenge(activity: "compare-numbers" | "number-ordering") {
    if (saveStarted.current) return;
    saveStarted.current = true;
    const score = Math.max(0, 100 - mistakes * 10);
    try {
      await saveNumberProgress(activity, score);
      setSaveMessage("Your challenge has been saved.");
    } catch {
      setSaveMessage("Challenge complete. Progress could not be saved right now.");
    }
  }

  function chooseSymbol(symbol: NumberComparisonSymbol) {
    if (complete) return;
    setSelectedSymbol(symbol);
    if (symbol !== getNumberComparisonSymbol(comparison.left, comparison.right)) {
      setMistakes((current) => current + 1);
      setFeedback("Not quite. Look at both groups and try another sign.");
      speakText("Not quite. Look at both groups and try another sign.");
      return;
    }

    const explanation =
      symbol === "="
        ? `${numberToWords(comparison.left)} and ${numberToWords(comparison.right)} are equal.`
        : `${numberToWords(comparison.left)} is ${symbol === ">" ? "greater than" : "less than"} ${numberToWords(comparison.right)}. The alligator opens its mouth towards the bigger number.`;
    setComplete(true);
    setFeedback(`Correct! ${explanation}`);
    speakText(`Correct! ${explanation}`);
    void saveChallenge("compare-numbers");
  }

  function chooseOrderNumber(value: number) {
    if (complete || orderedNumbers.includes(value)) return;
    if (value !== expectedNext) {
      setMistakes((current) => current + 1);
      setFeedback("Not that one yet. Find the next number in the order.");
      speakText("Not that one yet. Try again.");
      return;
    }

    const nextOrder = [...orderedNumbers, value];
    setOrderedNumbers(nextOrder);
    speakText(numberToWords(value));
    if (nextOrder.length === orderNumbers.length) {
      setComplete(true);
      setFeedback(
        `Wonderful! You put the numbers in ${orderDirection === "ascending" ? "smallest-to-largest" : "largest-to-smallest"} order.`,
      );
      void saveChallenge("number-ordering");
    } else {
      setFeedback(`Good choice! Now find the next number ${orderDirection === "ascending" ? "up" : "down"}.`);
    }
  }

  function changeOrderDirection(direction: NumberOrderDirection) {
    if (orderedNumbers.length > 0 || complete) return;
    setOrderDirection(direction);
    setMistakes(0);
    setFeedback("");
    setSaveMessage("");
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Comparing & Operations</p>
          <h1 className="text-3xl font-extrabold text-foreground">Compare Numbers</h1>
        </div>
        <Link
          href="/child/123-numbers"
          className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5"
        >
          Back to Numbers World
        </Link>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Comparison difficulty">
        {tiers.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={tierIndex === index}
            onClick={() => startChallenge(mode, item)}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${
              tierIndex === index ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <nav className="flex flex-wrap gap-2" aria-label="Number activities">
        <button
          type="button"
          aria-pressed={mode === "compare"}
          onClick={() => startChallenge("compare")}
          className={`min-h-11 rounded-full px-4 text-sm font-bold ${
            mode === "compare" ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"
          }`}
        >
          Compare groups
        </button>
        <button
          type="button"
          aria-pressed={mode === "order"}
          onClick={() => startChallenge("order")}
          className={`min-h-11 rounded-full px-4 text-sm font-bold ${
            mode === "order" ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"
          }`}
        >
          Order numbers
        </button>
      </nav>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        {mode === "compare" ? (
          <>
            <h2 className="text-xl font-bold text-foreground">Which sign makes the statement true?</h2>
            <p className="mt-1 text-sm text-foreground/65">
              Compare the quantities. The alligator opens its mouth towards the bigger number.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
              <ComparisonCard label="Left group" value={comparison.left} />
              <span className="hidden self-center text-3xl font-black text-primary sm:inline" aria-hidden="true">?</span>
              <ComparisonCard label="Right group" value={comparison.right} />
            </div>
            <div className="mt-5 flex justify-center gap-3" aria-label="Choose a comparison sign">
              {(["<", "=", ">"] as const).map((symbol) => {
                const correct = symbol === getNumberComparisonSymbol(comparison.left, comparison.right);
                const selected = selectedSymbol === symbol;
                return (
                  <button
                    key={symbol}
                    type="button"
                    aria-label={symbol === "<" ? "Less than" : symbol === ">" ? "Greater than" : "Equal to"}
                    aria-pressed={selected}
                    disabled={complete}
                    onClick={() => chooseSymbol(symbol)}
                    className={`min-h-16 min-w-16 rounded-2xl border-2 text-3xl font-black disabled:cursor-default ${
                      selected
                        ? correct
                          ? "border-emerald-600 bg-emerald-100 text-emerald-900"
                          : "border-rose-500 bg-rose-100 text-rose-900"
                        : "border-card-border bg-background text-foreground hover:border-primary"
                    }`}
                  >
                    {symbol}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold text-foreground">Put four numbers in order</h2>
            <p className="mt-1 text-sm text-foreground/65">
              Tap the numbers one at a time, starting with the {orderDirection === "ascending" ? "smallest" : "largest"}.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Choose the order direction">
              {(["ascending", "descending"] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  aria-pressed={orderDirection === direction}
                  disabled={orderedNumbers.length > 0 || complete}
                  onClick={() => changeOrderDirection(direction)}
                  className={`min-h-10 rounded-full px-4 text-sm font-bold ${
                    orderDirection === direction ? "bg-primary text-white" : "border border-card-border bg-background text-foreground"
                  } disabled:cursor-default`}
                >
                  {direction === "ascending" ? "Smallest to largest" : "Largest to smallest"}
                </button>
              ))}
            </div>
            <div className="mt-4 flex min-h-16 flex-wrap items-center justify-center gap-2 rounded-xl bg-foreground/5 p-3" aria-live="polite">
              {orderNumbers.length > 0
                ? Array.from({ length: orderNumbers.length }, (_, index) => (
                    <span key={index} className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-card-border bg-background px-2 font-bold text-primary">
                      {orderedNumbers[index] ?? "?"}
                    </span>
                  ))
                : null}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {orderNumbers.map((value) => {
                const selected = orderedNumbers.includes(value);
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    disabled={selected || complete}
                    onClick={() => chooseOrderNumber(value)}
                    className="min-h-16 rounded-xl border-2 border-card-border bg-background text-2xl font-extrabold text-foreground hover:border-primary disabled:border-emerald-500 disabled:bg-emerald-500/10 disabled:opacity-100"
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <p className="mt-5 min-h-7 text-center font-bold text-foreground" role="status" aria-live="polite">
          {feedback}
        </p>
        {saveMessage ? (
          <p className="text-center text-sm font-semibold text-foreground/70" role="status">
            {saveMessage}
          </p>
        ) : null}
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => startChallenge()}
            className="min-h-12 rounded-xl bg-primary px-6 font-bold text-white hover:opacity-90"
          >
            New challenge
          </button>
        </div>
      </section>
    </main>
  );
}
