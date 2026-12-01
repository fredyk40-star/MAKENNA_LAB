"use client";

import { useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { saveAbcGameProgress } from "./game-progress";
import { type GameWord } from "./picture-word-game";

const ROUND_COUNT = 5;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

function scramble(word: string) {
  const letters = [...word.toLocaleLowerCase("en-GB")];
  const shuffled = shuffle(letters);
  if (shuffled.join("") === letters.join("") && shuffled.length > 1) {
    [shuffled[0], shuffled[1]] = [shuffled[1]!, shuffled[0]!];
  }
  return shuffled.map((letter, index) => ({ id: `${index}-${letter}`, letter }));
}

export function WordBuilderGame({ words }: { words: GameWord[] }) {
  const playable = words.filter((item) => /^[a-z]{3,6}$/i.test(item.word.trim()));
  const [roundIndex, setRoundIndex] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]);
  const [tiles, setTiles] = useState(() => playable[0] ? scramble(playable[0].word) : []);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [saved, setSaved] = useState(false);
  const roundTarget = playable[roundIndex];
  const totalRounds = Math.min(ROUND_COUNT, playable.length);

  function chooseTile(id: string) {
    if (!roundTarget || completed || chosen.includes(id) || message.startsWith("Correct!")) return;
    const next = [...chosen, id];
    setChosen(next);
    const answer = next.map((tileId) => tiles.find((tile) => tile.id === tileId)?.letter ?? "").join("");
    const target = roundTarget.word.trim().toLocaleLowerCase("en-GB");
    if (answer.length < target.length) return;

    if (answer === target) {
      speakText(`Well done! ${roundTarget.word}`);
      if (roundIndex + 1 >= totalRounds) {
        setCompleted(true);
        setMessage("You built every word! Brilliant spelling!");
        setSaving(true);
        void saveAbcGameProgress(roundTarget.letterId, "word_builder_completed")
          .then(() => setSaved(true))
          .catch(() => setMessage("You built every word, but your progress could not be saved."))
          .finally(() => setSaving(false));
      } else {
        setMessage(`Correct! ${roundTarget.word}!`);
      }
    } else {
      setMessage("Those letters do not spell the word yet. Try again.");
      speakText("Try again. Look at the picture clue.");
      window.setTimeout(() => setChosen([]), 600);
    }
  }

  function nextWord() {
    if (!message.startsWith("Correct!")) return;
    const nextIndex = roundIndex + 1;
    setRoundIndex(nextIndex);
    setTiles(scramble(playable[nextIndex]!.word));
    setChosen([]);
    setMessage("");
  }

  function retrySave() {
    if (!completed || saved || saving || !roundTarget) return;
    setSaving(true);
    void saveAbcGameProgress(roundTarget.letterId, "word_builder_completed")
      .then(() => { setSaved(true); setMessage("Your Word Builder progress is saved!"); })
      .catch(() => setMessage("Progress still could not be saved. Please try again."))
      .finally(() => setSaving(false));
  }

  function restart() {
    setRoundIndex(0);
    setTiles(playable[0] ? scramble(playable[0].word) : []);
    setChosen([]);
    setMessage("");
    setCompleted(false);
    setSaved(false);
  }

  if (playable.length < ROUND_COUNT || !roundTarget) {
    return <p className="mx-auto max-w-xl rounded-2xl border border-card-border bg-card p-5 text-foreground/70">Word Builder needs at least five picture words with short spellings (3–6 letters). Add more picture words to play.</p>;
  }

  if (completed) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <h2 className="text-2xl font-extrabold text-foreground">Word Builder complete!</h2>
        <p className="mt-2 text-foreground/70">You built {totalRounds} words from their letters.</p>
        <p role="status" className="mt-2 text-sm font-semibold text-primary">{saving ? "Saving progress..." : saved ? "Progress saved!" : message}</p>
        {!saved && !saving && <button type="button" onClick={retrySave} className="mt-3 min-h-11 rounded-xl border border-card-border px-4 font-bold text-foreground">Try saving again</button>}
        <button type="button" onClick={restart} className="mt-3 ml-2 min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground">Play again</button>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-card-border bg-card p-5 text-center shadow">
      <p className="text-sm font-semibold text-foreground/60">Word {roundIndex + 1} of {totalRounds}</p>
      <h2 className="mt-2 text-xl font-bold text-foreground">Build the word from its letters</h2>
      <button type="button" onClick={() => speakText(`What is in the picture? ${roundTarget.word}`)} className="my-4 flex w-full flex-col items-center rounded-xl border border-card-border bg-background p-4">
        {roundTarget.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- image URL is supplied by the existing alphabet examples.
          <img src={roundTarget.imageUrl} alt="Word picture clue" className="h-28 w-28 object-contain" />
        ) : <span className="text-5xl" aria-hidden="true">🖼️</span>}
        <span className="mt-2 text-sm text-foreground/60">Hear the word clue</span>
      </button>
      <div className="mb-4 flex min-h-14 flex-wrap justify-center gap-2" aria-label="Letters you have chosen">
        {chosen.map((id) => {
          const tile = tiles.find((item) => item.id === id);
          return <span key={id} className="flex size-12 items-center justify-center rounded-lg border-2 border-primary bg-primary/10 text-2xl font-extrabold text-primary">{tile?.letter}</span>;
        })}
        {chosen.length === 0 && <span className="self-center text-sm text-foreground/45">Tap the letters in order</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {tiles.map((tile) => (
          <button key={tile.id} type="button" onClick={() => chooseTile(tile.id)} disabled={chosen.includes(tile.id) || message.startsWith("Correct!")} aria-label={`Choose letter ${tile.letter}`} className="size-14 rounded-xl border border-card-border bg-background text-2xl font-extrabold uppercase text-foreground hover:border-primary disabled:opacity-40">{tile.letter}</button>
        ))}
      </div>
      <p role="status" aria-live="polite" className="mt-4 min-h-6 font-semibold text-primary">{message}</p>
      {message.startsWith("Correct!") && <button type="button" onClick={nextWord} className="min-h-11 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Next word</button>}
    </section>
  );
}
