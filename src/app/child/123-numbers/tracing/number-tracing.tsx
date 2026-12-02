"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { TracingCanvas, type TracingCanvasHandle } from "@/components/child/TracingBoard";
import { numberToWords, saveNumberProgress } from "@/lib/child-numbers";

const digitValues = Array.from({ length: 21 }, (_, index) => index);
const wordValues = Array.from({ length: 20 }, (_, index) => index + 1);
type Tab = "digits" | "words";
type WordMode = "trace" | "type";

export default function NumberTracing() {
  const [tab, setTab] = useState<Tab>("digits");
  const [digit, setDigit] = useState(0);
  const [wordIndex, setWordIndex] = useState(0);
  const [wordMode, setWordMode] = useState<WordMode>("trace");
  const [typedWord, setTypedWord] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [feedback, setFeedback] = useState("");
  const savedKey = useRef("");
  const canvasRef = useRef<TracingCanvasHandle | null>(null);
  const wordNumber = wordValues[wordIndex]!;
  const word = numberToWords(wordNumber);
  const activeKey = tab === "digits" ? `digit-${digit}` : `word-${wordNumber}-${wordMode}`;

  /** Clears ink but keeps the child's chosen tool, colour and paper. */
  function clearDrawing() {
    setHasDrawn(false);
    setFeedback("");
    canvasRef.current?.clear();
  }

  /** Switches to a new guide and restarts the board from a clean state. */
  function resetPractice() {
    setHasDrawn(false);
    setFeedback("");
    setTypedWord("");
    setResetKey((current) => current + 1);
  }

  function chooseTab(nextTab: Tab) {
    setTab(nextTab);
    resetPractice();
  }

  async function saveCompletion(key: string) {
    if (savedKey.current === key) return;
    savedKey.current = key;
    try {
      await saveNumberProgress("number-tracing", 100);
    } catch {
      savedKey.current = "";
      setFeedback("Your practice is complete, but progress could not be saved right now.");
    }
  }

  function markDrawn() {
    setHasDrawn(true);
    setFeedback("Lovely tracing! You made marks on the guide. Keep practising!");
    speakText("Lovely tracing! Keep practising!");
    void saveCompletion(activeKey);
  }

  function nextPractice() {
    if (tab === "digits") {
      setDigit((current) => (current + 1) % digitValues.length);
    } else {
      setWordIndex((current) => (current + 1) % wordValues.length);
    }
    resetPractice();
  }

  function checkTypedWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correct = typedWord.trim().toLowerCase() === word;
    const message = correct ? `Well done! ${word} is spelt correctly.` : "Try again. Listen to the word and check the letters.";
    setFeedback(message);
    speakText(message);
    if (correct) void saveCompletion(activeKey);
  }

  function selectDigit(value: number) {
    setDigit(value);
    resetPractice();
  }

  function selectWord(index: number) {
    setWordIndex(index);
    resetPractice();
  }

  function changeWordMode(value: WordMode) {
    setWordMode(value);
    resetPractice();
  }

  const guideText = tab === "digits" ? String(digit) : word;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Numbers & Counting</p>
          <h1 className="text-3xl font-extrabold text-foreground">Number Tracing &amp; Writing</h1>
        </div>
        <Link href="/child/123-numbers" className="rounded-full border border-card-border px-4 py-2 text-sm font-semibold text-primary hover:bg-foreground/5">
          Back to Numbers World
        </Link>
      </header>

      <nav className="flex gap-2" aria-label="Tracing activities">
        {([
          ["digits", "Trace digits 0–20"],
          ["words", "Practise number words"],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => chooseTab(key)} className={`min-h-11 rounded-full px-4 font-bold ${tab === key ? "bg-primary text-white" : "border border-card-border bg-card text-foreground"}`}>
            {label}
          </button>
        ))}
      </nav>

      {tab === "digits" ? (
        <div className="flex flex-wrap gap-2" aria-label="Choose a digit or number">
          {digitValues.map((value) => (
            <button key={value} type="button" aria-pressed={digit === value} onClick={() => selectDigit(value)} className={`min-h-10 min-w-10 rounded-lg border px-2 font-bold ${digit === value ? "border-primary bg-primary text-white" : "border-card-border bg-card text-foreground"}`}>
              {value}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" aria-label="Choose a number word">
            {wordValues.map((value, index) => (
              <button key={value} type="button" aria-pressed={wordIndex === index} onClick={() => selectWord(index)} className={`min-h-10 min-w-10 rounded-lg border px-2 font-bold ${wordIndex === index ? "border-primary bg-primary text-white" : "border-card-border bg-card text-foreground"}`}>
                {value}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {([
              ["trace", "Trace the word"],
              ["type", "Type the word"],
            ] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={wordMode === key} onClick={() => changeWordMode(key)} className={`min-h-10 rounded-lg px-4 text-sm font-bold ${wordMode === key ? "bg-indigo-600 text-white" : "border border-card-border bg-card text-foreground"}`}>
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <section className="rounded-3xl border border-card-border bg-card p-5 shadow-sm sm:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground/60">{tab === "digits" ? "Number symbol" : "Number name"}</p>
            <h2 className="text-3xl font-extrabold capitalize text-primary">{tab === "digits" ? `${digit} · ${numberToWords(digit)}` : `${wordNumber} · ${word}`}</h2>
          </div>
          <button type="button" onClick={() => speakText(tab === "digits" ? numberToWords(digit) : word)} className="min-h-11 rounded-full bg-primary px-4 font-bold text-white">
            🔊 Hear number
          </button>
        </div>

        {tab === "words" && wordMode === "type" ? (
          <form onSubmit={checkTypedWord} className="mx-auto flex max-w-lg flex-col gap-3 rounded-2xl bg-sky-50 p-5 dark:bg-sky-950/30">
            <label htmlFor="number-word" className="font-semibold text-foreground">Type the number name you heard:</label>
            <input id="number-word" value={typedWord} onChange={(event) => setTypedWord(event.target.value)} autoComplete="off" className="min-h-12 rounded-lg border border-card-border bg-background px-3 text-lg text-foreground" />
            <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 font-bold text-white">Check spelling</button>
          </form>
        ) : (
          <TracingCanvas
            key={`${activeKey}-${resetKey}`}
            ref={canvasRef}
            guideText={guideText}
            ariaLabel={`Trace ${tab === "digits" ? `the number ${digit}` : `the word ${word}`}`}
            onDrawn={markDrawn}
            showToolbar
          />
        )}

        {hasDrawn && tab === "digits" ? (
          <p className="mt-3 text-center text-sm font-semibold text-emerald-700" role="status">
            You have drawn on the guide. This is practice feedback, not handwriting grading.
          </p>
        ) : null}
        {feedback ? <p role="status" className="mt-3 text-center font-bold text-foreground">{feedback}</p> : null}
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {tab === "words" && wordMode === "type" ? null : (
            <button type="button" onClick={clearDrawing} className="min-h-11 rounded-lg border border-card-border bg-background px-5 font-bold text-foreground">Clear</button>
          )}
          <button type="button" onClick={nextPractice} className="min-h-11 rounded-lg bg-primary px-5 font-bold text-white">
            Next {tab === "digits" ? "number" : "word"} →
          </button>
        </div>
      </section>
    </main>
  );
}
