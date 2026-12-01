"use client";

import { useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { saveAbcGameProgress } from "./game-progress";
import { type GameLetter } from "./match-game";

const ROUND_COUNT = 10;

export function LetterPopGame({ letters }: { letters: GameLetter[] }) {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const uniqueLetters = [...new Map(letters.map((letter) => [letter.id, letter])).values()];
  const targetIndex = (round * 7) % uniqueLetters.length;
  const target = uniqueLetters.length >= 3 ? uniqueLetters[targetIndex] : undefined;
  const choices = target
    ? [target, uniqueLetters[(targetIndex + 1) % uniqueLetters.length]!, uniqueLetters[(targetIndex + 2) % uniqueLetters.length]!]
        .sort((a, b) => a.uppercase.localeCompare(b.uppercase))
    : [];
  const complete = round >= ROUND_COUNT;

  async function saveProgress() {
    const progressRound = complete ? round - 1 : round;
    const progressLetter = uniqueLetters[(progressRound * 7) % uniqueLetters.length] ?? uniqueLetters[0];
    if (!progressLetter || saving || saved) return;
    setSaving(true);
    setSaveError(false);
    try {
      await saveAbcGameProgress(progressLetter.id, "letter_pop_champion");
      setSaved(true);
      setMessage("Your ABC Pop progress is saved!");
    } catch {
      setSaveError(true);
      setMessage("You finished the game, but your progress could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function pick(choice: GameLetter) {
    if (!target || answered || complete) return;
    if (choice.id !== target.id) {
      setMessage("Not that letter. Listen and try again!");
      speakText("Not that letter. Listen and try again.");
      return;
    }

    const nextScore = score + 1;
    const nextRound = round + 1;
    setScore(nextScore);
    setAnswered(true);
    setMessage(`Pop! ${target.uppercase} says ${target.uppercase}!`);
    speakText(`${target.uppercase}.`);
    if (nextRound === ROUND_COUNT) {
      setRound(nextRound);
      void saveProgress();
    }
  }

  function nextLetter() {
    if (!answered || complete) return;
    setRound((index) => index + 1);
    setAnswered(false);
    setMessage("");
  }

  function restart() {
    setRound(0);
    setScore(0);
    setAnswered(false);
    setMessage("");
    setSaved(false);
    setSaveError(false);
  }

  if (uniqueLetters.length < 3 || !target && !complete) {
    return <p className="mx-auto max-w-xl rounded-2xl border border-card-border bg-card p-5 text-foreground/70">ABC Pop needs at least three letters. Add or load your alphabet lessons to play.</p>;
  }

  if (complete) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <h2 className="text-2xl font-extrabold text-foreground">ABC Pop champion!</h2>
        <p className="mt-2 text-foreground/70">You found {score} out of {ROUND_COUNT} letters.</p>
        <p role="status" className="mt-2 text-sm font-semibold text-primary">{saving ? "Saving progress..." : message}</p>
        {saveError && <button type="button" onClick={() => void saveProgress()} className="mt-3 min-h-11 rounded-xl border border-card-border px-4 font-bold text-foreground">Try saving again</button>}
        <button type="button" onClick={restart} className="mt-3 ml-2 min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground">Play again</button>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-card-border bg-card p-5 text-center shadow">
      <p className="text-sm font-semibold text-foreground/60">Letter {round + 1} of {ROUND_COUNT} · Popped {score}</p>
      <h2 className="mt-2 text-xl font-bold text-foreground">Listen, then pop the letter</h2>
      <button type="button" onClick={() => speakText(target!.uppercase)} className="my-4 min-h-12 rounded-full border border-card-border bg-background px-5 font-bold text-foreground">🔊 Hear the letter</button>
      <div className="grid grid-cols-3 gap-3">
        {choices.map((choice) => (
          <button key={choice.id} type="button" onClick={() => pick(choice)} disabled={answered} className={`flex min-h-24 items-center justify-center rounded-2xl border-2 text-4xl font-black transition ${answered && choice.id === target?.id ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200" : "border-card-border bg-background text-primary hover:scale-105 hover:border-primary"}`}>
            {choice.uppercase}
          </button>
        ))}
      </div>
      <p role="status" aria-live="polite" className="mt-4 min-h-6 font-semibold text-primary">{message}</p>
      {answered && <button type="button" onClick={nextLetter} className="min-h-11 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Next letter</button>}
    </section>
  );
}
