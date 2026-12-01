"use client";

import { useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { saveAbcGameProgress } from "./game-progress";
import { type GameLetter } from "./match-game";

type Props = { letters: GameLetter[] };
type WordFamily = {
  ending: string;
  onsets: Array<{ letter: string; word: string; emoji: string }>;
};
type RhymeOption = { word: string; emoji: string };
type RhymeQuestion = {
  promptWord: string;
  promptEmoji: string;
  answer: string;
  options: RhymeOption[];
};

const WORD_FAMILIES: WordFamily[] = [
  { ending: "AT", onsets: [
    { letter: "C", word: "Cat", emoji: "🐱" },
    { letter: "H", word: "Hat", emoji: "🎩" },
    { letter: "B", word: "Bat", emoji: "🦇" },
    { letter: "M", word: "Mat", emoji: "🧶" },
    { letter: "R", word: "Rat", emoji: "🐀" },
  ] },
  { ending: "IG", onsets: [
    { letter: "P", word: "Pig", emoji: "🐷" },
    { letter: "D", word: "Dig", emoji: "🪏" },
    { letter: "W", word: "Wig", emoji: "💇" },
    { letter: "F", word: "Fig", emoji: "🍈" },
  ] },
  { ending: "UN", onsets: [
    { letter: "S", word: "Sun", emoji: "☀️" },
    { letter: "R", word: "Run", emoji: "🏃" },
    { letter: "B", word: "Bun", emoji: "🍞" },
    { letter: "F", word: "Fun", emoji: "🎉" },
  ] },
  { ending: "OG", onsets: [
    { letter: "D", word: "Dog", emoji: "🐶" },
    { letter: "L", word: "Log", emoji: "🪵" },
    { letter: "F", word: "Fog", emoji: "🌫️" },
    { letter: "H", word: "Hog", emoji: "🐗" },
  ] },
  { ending: "EN", onsets: [
    { letter: "H", word: "Hen", emoji: "🐔" },
    { letter: "P", word: "Pen", emoji: "🖊️" },
    { letter: "T", word: "Ten", emoji: "🔟" },
    { letter: "M", word: "Men", emoji: "👨‍👨" },
  ] },
];

const RHYME_QUESTIONS: RhymeQuestion[] = [
  { promptWord: "Cat", promptEmoji: "🐱", answer: "Hat", options: [{ word: "Hat", emoji: "🎩" }, { word: "Fish", emoji: "🐟" }, { word: "Sun", emoji: "☀️" }] },
  { promptWord: "Dog", promptEmoji: "🐶", answer: "Log", options: [{ word: "Car", emoji: "🚗" }, { word: "Log", emoji: "🪵" }, { word: "Leaf", emoji: "🍃" }] },
  { promptWord: "Star", promptEmoji: "⭐", answer: "Car", options: [{ word: "Pig", emoji: "🐷" }, { word: "Moon", emoji: "🌙" }, { word: "Car", emoji: "🚗" }] },
  { promptWord: "Tree", promptEmoji: "🌳", answer: "Key", options: [{ word: "Key", emoji: "🔑" }, { word: "Ball", emoji: "⚽" }, { word: "Drum", emoji: "🥁" }] },
  { promptWord: "House", promptEmoji: "🏠", answer: "Mouse", options: [{ word: "Lion", emoji: "🦁" }, { word: "Mouse", emoji: "🐭" }, { word: "Kite", emoji: "🪁" }] },
];

export function RhymeBlenderGame({ letters }: Props) {
  const [subMode, setSubMode] = useState<"blender" | "rhyme">("blender");
  const [familyIdx, setFamilyIdx] = useState(0);
  const [onsetIdx, setOnsetIdx] = useState(0);
  const [rhymeIdx, setRhymeIdx] = useState(0);
  const [rhymeScore, setRhymeScore] = useState(0);
  const [rhymeFeedback, setRhymeFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const family = WORD_FAMILIES[familyIdx]!;
  const currentOnset = family.onsets[onsetIdx]!;
  const currentRhyme = RHYME_QUESTIONS[rhymeIdx];
  const complete = currentRhyme === undefined;

  async function saveCompletion() {
    setSaving(true);
    setSaveError(false);
    try {
      await saveAbcGameProgress(letters[0]?.id, "rhyme_blender_completed");
      setSaved(true);
      setRhymeFeedback("Your progress is saved!");
    } catch {
      setSaveError(true);
      setRhymeFeedback("You finished the rhyme quiz, but your progress could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function chooseFamily(index: number) {
    setFamilyIdx(index);
    setOnsetIdx(0);
  }

  function spinNextLetter() {
    const nextIdx = (onsetIdx + 1) % family.onsets.length;
    setOnsetIdx(nextIdx);
    const nextItem = family.onsets[nextIdx]!;
    speakText(`${nextItem.letter.toLowerCase()}... ${family.ending.toLowerCase()}... ${nextItem.word}`);
  }

  function handleRhymePick(choiceWord: string) {
    if (!currentRhyme || rhymeFeedback.startsWith("Yes!")) return;
    if (choiceWord === currentRhyme.answer) {
      setRhymeScore((score) => score + 1);
      setRhymeFeedback(`Yes! ${currentRhyme.promptWord} and ${choiceWord} rhyme!`);
      speakText(`Yes! ${currentRhyme.promptWord} and ${choiceWord} rhyme!`);
    } else {
      setRhymeFeedback(`${choiceWord} does not rhyme with ${currentRhyme.promptWord}. Try again.`);
      speakText("Try again. Listen to the ending sounds.");
    }
  }

  function nextRhyme() {
    if (!currentRhyme || !rhymeFeedback.startsWith("Yes!")) return;
    if (rhymeIdx === RHYME_QUESTIONS.length - 1) {
      setRhymeIdx(RHYME_QUESTIONS.length);
      void saveCompletion();
    } else {
      setRhymeIdx((index) => index + 1);
      setRhymeFeedback("");
    }
  }

  function restartRhymeQuiz() {
    setRhymeIdx(0);
    setRhymeScore(0);
    setRhymeFeedback("");
    setSaved(false);
    setSaveError(false);
  }

  return (
    <section className="mx-auto max-w-xl text-center">
      <div className="mb-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => setSubMode("blender")} aria-pressed={subMode === "blender"} className={`min-h-11 rounded-full px-4 py-2 text-sm font-bold ${subMode === "blender" ? "bg-primary text-primary-foreground" : "border border-card-border bg-card text-foreground/75"}`}>CVC Word Blender</button>
        <button type="button" onClick={() => setSubMode("rhyme")} aria-pressed={subMode === "rhyme"} className={`min-h-11 rounded-full px-4 py-2 text-sm font-bold ${subMode === "rhyme" ? "bg-primary text-primary-foreground" : "border border-card-border bg-card text-foreground/75"}`}>Rhyme Time Quiz</button>
      </div>

      {subMode === "blender" ? (
        <div className="rounded-2xl border border-card-border bg-card p-5 shadow">
          <p className="mb-3 text-sm text-foreground/65">Choose a word family, then spin the first sound.</p>
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            {WORD_FAMILIES.map((item, index) => (
              <button key={item.ending} type="button" onClick={() => chooseFamily(index)} aria-pressed={familyIdx === index} className={`min-h-10 rounded-lg px-3 font-bold ${familyIdx === index ? "bg-primary text-primary-foreground" : "border border-card-border bg-background text-foreground"}`}>-{item.ending}</button>
            ))}
          </div>
          <p className="text-6xl" aria-hidden="true">{currentOnset.emoji}</p>
          <div className="my-5 flex items-center justify-center gap-3" aria-live="polite">
            <span className="flex size-24 items-center justify-center rounded-2xl border-2 border-primary bg-primary/15 text-5xl font-extrabold text-primary">{currentOnset.letter}</span>
            <span className="flex h-24 w-32 items-center justify-center rounded-2xl border border-card-border bg-background text-5xl font-extrabold text-foreground">{family.ending}</span>
          </div>
          <p className="mb-4 text-sm text-foreground/70">Blend the sounds to read <strong>{currentOnset.word}</strong>.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={spinNextLetter} className="min-h-12 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Spin first sound</button>
            <button type="button" onClick={() => speakText(`${currentOnset.letter.toLowerCase()}... ${family.ending.toLowerCase()}... ${currentOnset.word}`)} className="min-h-12 rounded-xl border border-card-border bg-background px-5 font-bold text-foreground">Blend &amp; read aloud</button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-card-border bg-card p-5 shadow">
          {complete ? (
            <div>
              <h2 className="text-2xl font-extrabold text-foreground">Rhyme quiz complete!</h2>
              <p className="mt-2 text-foreground/70">You found {rhymeScore} rhyming pairs.</p>
              <p role="status" className="mt-2 text-sm text-primary">{saving ? "Saving progress..." : saved ? "Your progress is saved!" : rhymeFeedback}</p>
              {saveError && <button type="button" onClick={() => void saveCompletion()} disabled={saving} className="mt-4 min-h-11 rounded-xl border border-card-border px-4 font-bold text-foreground disabled:opacity-50">{saving ? "Saving..." : "Try saving progress again"}</button>}
              <button type="button" onClick={restartRhymeQuiz} disabled={saving} className="mt-5 min-h-12 rounded-xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-50">Play again</button>
            </div>
          ) : currentRhyme ? (
            <>
              <p className="text-sm font-medium text-foreground/65">Which word rhymes with:</p>
              <span className="my-3 block text-5xl" aria-hidden="true">{currentRhyme.promptEmoji}</span>
              <p className="mb-3 text-2xl font-extrabold text-primary">{currentRhyme.promptWord}</p>
              <button type="button" onClick={() => speakText(`Which word rhymes with ${currentRhyme.promptWord}?`)} className="mb-4 min-h-10 rounded-full border border-card-border bg-background px-4 text-sm font-semibold text-foreground">Hear the question</button>
              <p className="mb-3 min-h-6 text-sm font-bold text-primary" role="status" aria-live="polite">{rhymeFeedback}</p>
              <div className="grid grid-cols-3 gap-3">
                {currentRhyme.options.map((option) => (
                  <button key={option.word} type="button" onClick={() => handleRhymePick(option.word)} disabled={rhymeFeedback.startsWith("Yes!")} className="flex min-h-24 flex-col items-center justify-center rounded-xl border border-card-border bg-background p-3 transition hover:ring-2 hover:ring-primary disabled:opacity-70">
                    <span className="text-3xl" aria-hidden="true">{option.emoji}</span>
                    <span className="mt-2 font-bold text-foreground">{option.word}</span>
                  </button>
                ))}
              </div>
              {rhymeFeedback.startsWith("Yes!") && <button type="button" onClick={nextRhyme} className="mt-4 min-h-11 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Next rhyme</button>}
              <p className="mt-3 text-xs text-foreground/55">Question {rhymeIdx + 1} of {RHYME_QUESTIONS.length} · Correct: {rhymeScore}</p>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
