"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { numberToWords, saveNumberProgress } from "@/lib/child-numbers";

const quantityItems = [
  { image: "/images/apple.png", name: "apples" },
  { image: "/images/ball.png", name: "balls" },
  { image: "/images/star.png", name: "stars" },
  { image: "/images/mango.png", name: "mangoes" },
  { image: "/images/banana.png", name: "bananas" },
  { image: "/images/orange.png", name: "oranges" },
  { image: "/images/fish.png", name: "fish" },
  { image: "/images/car.png", name: "cars" },
  { image: "/images/pencil.png", name: "pencils" },
  { image: "/images/tree.png", name: "trees" },
] as const;

type Pair = {
  value: number;
  image: string;
  name: string;
};

type Round = {
  pairs: Pair[];
  numberCards: Pair[];
  quantityCards: Pair[];
};

function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function createRound(): Round {
  const values = shuffle(Array.from({ length: 10 }, (_, index) => index + 1)).slice(0, 6);
  const items = shuffle(quantityItems);
  const pairs = values.map((value, index) => ({
    value,
    image: items[index]!.image,
    name: items[index]!.name,
  }));
  return {
    pairs,
    numberCards: shuffle(pairs),
    quantityCards: shuffle(pairs),
  };
}

export default function MatchingGame() {
  const [round, setRound] = useState<Round>(createRound);
  const [matchedValues, setMatchedValues] = useState<Set<number>>(() => new Set());
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState("Choose a number, then tap its matching group.");
  const [saveMessage, setSaveMessage] = useState("");
  const saveStarted = useRef(false);

  function startRound() {
    setRound(createRound());
    setMatchedValues(new Set());
    setSelectedNumber(null);
    setMistakes(0);
    setComplete(false);
    setFeedback("Choose a number, then tap its matching group.");
    setSaveMessage("");
    saveStarted.current = false;
  }

  function selectNumber(value: number) {
    if (complete || matchedValues.has(value)) return;
    setSelectedNumber(value);
    setFeedback(`Find the group with ${numberToWords(value)} objects.`);
    speakText(numberToWords(value));
  }

  function selectQuantity(value: number) {
    if (complete || matchedValues.has(value)) return;
    if (selectedNumber === null) {
      setFeedback("Choose a number card first.");
      speakText("Choose a number card first.");
      return;
    }

    if (selectedNumber !== value) {
      setMistakes((current) => current + 1);
      setFeedback("That group does not match yet. Try another group.");
      speakText("Not a match. Try another group.");
      return;
    }

    const pair = round.pairs.find((item) => item.value === value);
    if (!pair) return;

    const nextMatched = new Set(matchedValues);
    nextMatched.add(value);
    setMatchedValues(nextMatched);
    setSelectedNumber(null);

    if (nextMatched.size === round.pairs.length) {
      const message = "Brilliant! You matched all six numbers and groups.";
      setComplete(true);
      setFeedback(message);
      speakText(message);
      if (!saveStarted.current) {
        saveStarted.current = true;
        const score = Math.max(0, 100 - mistakes * 10);
        void saveNumberProgress("number-matching", score)
          .then(() => setSaveMessage("Your matching round has been saved."))
          .catch(() => setSaveMessage("Round complete. Progress could not be saved right now."));
      }
      return;
    }

    const message = `Correct! ${numberToWords(value)} matches ${pair.name}.`;
    setFeedback(message);
    speakText(message);
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Comparing & Operations</p>
          <h1 className="text-3xl font-extrabold text-foreground">Number & Quantity Matching</h1>
        </div>
        <Link
          href="/child/123-numbers"
          className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5"
        >
          Back to Numbers World
        </Link>
      </header>

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-foreground">Tap to make six pairs</h2>
            <p className="mt-1 text-sm text-foreground/65">
              Choose a number card, then choose the ten-frame with the same amount.
            </p>
          </div>
          <p className="rounded-full bg-primary/10 px-4 py-2 text-sm font-bold text-primary" aria-live="polite">
            Matched {matchedValues.size} / {round.pairs.length}
          </p>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <section aria-labelledby="matching-numbers-title">
            <h3 id="matching-numbers-title" className="mb-3 font-bold text-foreground">Number cards</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {round.numberCards.map((pair) => {
                const matched = matchedValues.has(pair.value);
                return (
                  <button
                    key={pair.value}
                    type="button"
                    aria-label={`Number ${pair.value}${matched ? ", matched" : ""}`}
                    aria-pressed={selectedNumber === pair.value || matched}
                    disabled={complete || matched}
                    onClick={() => selectNumber(pair.value)}
                    className={`min-h-24 rounded-2xl border-2 text-4xl font-black transition ${
                      matched
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : selectedNumber === pair.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-card-border bg-background text-foreground hover:border-primary"
                    } disabled:cursor-default`}
                  >
                    {pair.value}
                    {matched ? <span className="ml-2 text-xl" aria-hidden="true">✓</span> : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="matching-quantities-title">
            <h3 id="matching-quantities-title" className="mb-3 font-bold text-foreground">Ten-frames and groups</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {round.quantityCards.map((pair) => {
                const matched = matchedValues.has(pair.value);
                return (
                  <button
                    key={pair.value}
                    type="button"
                    aria-label={`${pair.value} ${pair.name}${matched ? ", matched" : ""}`}
                    aria-pressed={matched}
                    disabled={complete || matched}
                    onClick={() => selectQuantity(pair.value)}
                    className={`rounded-2xl border-2 p-2 transition ${
                      matched
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-card-border bg-background hover:border-primary"
                    } disabled:cursor-default`}
                  >
                    <span className="mb-1 block text-xs font-semibold capitalize text-foreground/70">
                      {pair.name}
                    </span>
                    <span className="mx-auto grid max-w-32 grid-cols-5 gap-1" aria-hidden="true">
                      {Array.from({ length: 10 }, (_, index) => (
                        <span
                          key={index}
                          className="flex aspect-square items-center justify-center rounded border border-card-border bg-card"
                        >
                          {index < pair.value ? (
                            <Image src={pair.image} alt="" width={24} height={24} className="h-5 w-5 object-contain" />
                          ) : null}
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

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
            onClick={startRound}
            className="min-h-12 rounded-xl bg-primary px-6 font-bold text-white hover:opacity-90"
          >
            New round
          </button>
        </div>
      </section>
    </main>
  );
}
