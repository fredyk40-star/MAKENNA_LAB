"use client";

import { useEffect, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { saveAbcGameProgress, type AbcGameRewardKey } from "./game-progress";
import { type GameLetter } from "./match-game";

type Props = { letters: GameLetter[] };
type PuzzleItem = { label: string; emoji: string };
type OddPuzzle = {
  categoryHint: string;
  items: Array<PuzzleItem & { isOdd: boolean }>;
};

const ODD_ONE_OUT_PUZZLES: OddPuzzle[] = [
  { categoryHint: "Three are fruits!", items: [
    { label: "Apple", emoji: "🍎", isOdd: false }, { label: "Banana", emoji: "🍌", isOdd: false },
    { label: "Mango", emoji: "🥭", isOdd: false }, { label: "Car", emoji: "🚗", isOdd: true },
  ] },
  { categoryHint: "Three are animals!", items: [
    { label: "Lion", emoji: "🦁", isOdd: false }, { label: "Pencil", emoji: "✏️", isOdd: true },
    { label: "Elephant", emoji: "🐘", isOdd: false }, { label: "Zebra", emoji: "🦓", isOdd: false },
  ] },
  { categoryHint: "Three are in the sky!", items: [
    { label: "Sun", emoji: "☀️", isOdd: false }, { label: "Moon", emoji: "🌙", isOdd: false },
    { label: "Star", emoji: "⭐", isOdd: false }, { label: "Fish", emoji: "🐟", isOdd: true },
  ] },
  { categoryHint: "Three are musical instruments!", items: [
    { label: "Drum", emoji: "🥁", isOdd: false }, { label: "Violin", emoji: "🎻", isOdd: false },
    { label: "Xylophone", emoji: "🎶", isOdd: false }, { label: "Umbrella", emoji: "☂️", isOdd: true },
  ] },
];

const MEMORY_TRAY_SETS: PuzzleItem[][] = [
  [{ label: "Apple", emoji: "🍎" }, { label: "Dog", emoji: "🐶" }, { label: "Kite", emoji: "🪁" }, { label: "Drum", emoji: "🥁" }],
  [{ label: "Elephant", emoji: "🐘" }, { label: "Banana", emoji: "🍌" }, { label: "Sun", emoji: "☀️" }, { label: "Key", emoji: "🔑" }],
  [{ label: "Zebra", emoji: "🦓" }, { label: "Rainbow", emoji: "🌈" }, { label: "Fish", emoji: "🐟" }, { label: "Hat", emoji: "🎩" }],
];

const ANSWERS_TO_COMPLETE = 5;

export function BrainPuzzlesGame({ letters }: Props) {
  const [mode, setMode] = useState<"odd" | "missing">("odd");
  const [oddIdx, setOddIdx] = useState(0);
  const [trayIdx, setTrayIdx] = useState(0);
  const [phase, setPhase] = useState<"memorize" | "guess">("memorize");
  const [hiddenIndex, setHiddenIndex] = useState(0);
  const [memoryAnswer, setMemoryAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [timer, setTimer] = useState(4);
  const currentOdd = ODD_ONE_OUT_PUZZLES[oddIdx]!;
  const currentTray = MEMORY_TRAY_SETS[trayIdx]!;
  const complete = score >= ANSWERS_TO_COMPLETE;

  useEffect(() => {
    if (mode !== "missing" || phase !== "memorize") return;
    const deadline = Date.now() + 4000;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimer(remaining);
      if (remaining === 0) {
        clearInterval(interval);
        setPhase("guess");
        speakText("One picture vanished! Which one is missing?");
      }
    }, 200);
    return () => clearInterval(interval);
  }, [mode, phase, trayIdx]);

  async function recordCorrectAnswer(activity: string, nextScore: number) {
    setScore(nextScore);
    setFeedback("Correct! Great thinking.");
    speakText("Correct! Great thinking.");
    if (nextScore === ANSWERS_TO_COMPLETE && !saved) {
      setSaving(true);
      setSaveError(false);
      try {
        const rewardKey: AbcGameRewardKey = "brain_puzzle_star";
        await saveAbcGameProgress(letters[0]?.id, rewardKey);
        setSaved(true);
        setFeedback(`Puzzle star! You completed five ${activity} challenges. Progress saved!`);
      } catch {
        setSaveError(true);
        setFeedback(`Puzzle star! You completed five challenges, but progress could not be saved.`);
      } finally {
        setSaving(false);
      }
    }
  }

  function answerOdd(item: OddPuzzle["items"][number]) {
    if (complete) return;
    if (item.isOdd) {
      const next = score + 1;
      void recordCorrectAnswer("brain", next);
      setOddIdx((index) => (index + 1) % ODD_ONE_OUT_PUZZLES.length);
    } else {
      setFeedback(`${item.label} belongs with the group. Try another picture.`);
      speakText("That one belongs. Try another picture.");
    }
  }

  function nextMissingRound() {
    const nextTray = (trayIdx + 1) % MEMORY_TRAY_SETS.length;
    setTrayIdx(nextTray);
    setHiddenIndex(Math.floor(Math.random() * MEMORY_TRAY_SETS[nextTray]!.length));
    setTimer(4);
    setMemoryAnswer(null);
    setFeedback("");
    setPhase("memorize");
  }

  function answerMissing(item: PuzzleItem) {
    if (memoryAnswer || complete) return;
    if (currentTray[hiddenIndex]?.label === item.label) {
      setMemoryAnswer(item.label);
      const next = score + 1;
      void recordCorrectAnswer("memory", next);
    } else {
      setFeedback(`${item.label} is still on the tray. Look for the empty spot.`);
      speakText("Not that one. Look for the empty spot.");
    }
  }

  function startOver() {
    setScore(0);
    setSaved(false);
    setSaving(false);
    setSaveError(false);
    setFeedback("");
    setMemoryAnswer(null);
    setPhase("memorize");
    setTrayIdx(0);
    setHiddenIndex(Math.floor(Math.random() * MEMORY_TRAY_SETS[0]!.length));
    setTimer(4);
  }

  async function retrySave() {
    if (saving || saved || !letters[0]?.id) return;
    setSaving(true);
    setSaveError(false);
    try {
      await saveAbcGameProgress(letters[0].id, "brain_puzzle_star");
      setSaved(true);
      setFeedback("Puzzle star! Your progress is saved.");
    } catch {
      setSaveError(true);
      setFeedback("Progress could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl text-center">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setMode("odd"); setFeedback(""); }} aria-pressed={mode === "odd"} className={`min-h-11 rounded-full px-4 font-bold ${mode === "odd" ? "bg-primary text-primary-foreground" : "border border-card-border bg-card text-foreground"}`}>Odd One Out</button>
          <button type="button" onClick={() => { setMode("missing"); setPhase("memorize"); setTimer(4); setHiddenIndex(Math.floor(Math.random() * currentTray.length)); setFeedback(""); setMemoryAnswer(null); }} aria-pressed={mode === "missing"} className={`min-h-11 rounded-full px-4 font-bold ${mode === "missing" ? "bg-primary text-primary-foreground" : "border border-card-border bg-card text-foreground"}`}>What&apos;s Missing?</button>
        </div>
        <p className="text-sm font-bold text-foreground/65">Stars: {score}/{ANSWERS_TO_COMPLETE}</p>
      </div>

      <p role="status" aria-live="polite" className="mb-3 min-h-6 text-sm font-bold text-primary">{saving ? "Saving progress..." : feedback}</p>
      {complete ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6">
          <h2 className="text-2xl font-extrabold text-foreground">Brilliant puzzle solving!</h2>
          <p className="mt-2 text-foreground/70">{saved ? "Your brain puzzle progress is saved." : "You finished five challenges."}</p>
          {saveError && <button type="button" onClick={() => void retrySave()} className="mt-3 min-h-11 rounded-xl border border-card-border px-4 font-bold text-foreground">Try saving again</button>}
          <button type="button" onClick={startOver} disabled={saving} className="mt-4 min-h-11 rounded-xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-50">Play again</button>
        </div>
      ) : mode === "odd" ? (
        <div className="rounded-2xl border border-card-border bg-card p-5 shadow">
          <h2 className="text-xl font-bold text-foreground">Which one does not belong?</h2>
          <p className="my-2 text-sm text-foreground/60">{currentOdd.categoryHint}</p>
          <div className="grid grid-cols-2 gap-3">
            {currentOdd.items.map((item) => (
              <button key={item.label} type="button" onClick={() => answerOdd(item)} className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-card-border bg-background p-3 transition hover:ring-2 hover:ring-primary">
                <span className="text-4xl" aria-hidden="true">{item.emoji}</span>
                <span className="mt-2 font-bold text-foreground">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-card-border bg-card p-5 shadow">
          <h2 className="text-xl font-bold text-foreground">{phase === "memorize" ? `Look at the four pictures! ${timer}` : "Which picture disappeared?"}</h2>
          <div className="my-4 grid grid-cols-4 gap-2">
            {currentTray.map((item, index) => {
              const hidden = phase === "guess" && index === hiddenIndex;
              return (
                <div key={item.label} className="flex min-h-24 flex-col items-center justify-center rounded-xl border border-card-border bg-background p-2">
                  <span className="text-3xl" aria-hidden="true">{hidden ? "?" : item.emoji}</span>
                  <span className="mt-1 text-xs font-semibold text-foreground">{hidden ? "Missing" : item.label}</span>
                </div>
              );
            })}
          </div>
          {phase === "guess" && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {currentTray.map((item) => (
                  <button key={item.label} type="button" onClick={() => answerMissing(item)} disabled={Boolean(memoryAnswer)} className="flex min-h-20 flex-col items-center justify-center rounded-xl border border-card-border bg-background p-2 disabled:opacity-70">
                    <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                    <span className="text-xs font-bold text-foreground">{item.label}</span>
                  </button>
                ))}
              </div>
              {memoryAnswer && <button type="button" onClick={nextMissingRound} className="mt-4 min-h-11 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Next tray</button>}
            </>
          )}
        </div>
      )}
    </section>
  );
}
