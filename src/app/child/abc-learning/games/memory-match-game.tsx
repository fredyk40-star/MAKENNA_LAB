"use client";

import { useEffect, useRef, useState } from "react";

import { speakText } from "@/components/child/SpeakButton";
import { saveAbcGameProgress, uniqueGameWords } from "./game-progress";
import { type GameWord } from "./picture-word-game";

type Props = { words: GameWord[] };
type MemoryCard = {
  uid: string;
  pairId: string;
  kind: "picture" | "word";
  word: GameWord;
};

const PAIRS_COUNT = 6;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function buildDeck(words: GameWord[]): MemoryCard[] {
  const chosen = shuffle(uniqueGameWords(words)).slice(0, PAIRS_COUNT);
  return shuffle(chosen.flatMap((word) => [
    { uid: `${word.id}-picture`, pairId: word.id, kind: "picture" as const, word },
    { uid: `${word.id}-word`, pairId: word.id, kind: "word" as const, word },
  ]));
}

export function MemoryMatchGame({ words }: Props) {
  const playableWords = uniqueGameWords(words);
  const [deck, setDeck] = useState(() => buildDeck(playableWords));
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const locked = useRef(false);
  const submitted = useRef(false);
  const mismatchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (mismatchTimer.current) clearTimeout(mismatchTimer.current);
  }, []);

  function resetGame() {
    if (mismatchTimer.current) clearTimeout(mismatchTimer.current);
    locked.current = false;
    setIsLocked(false);
    submitted.current = false;
    setDeck(buildDeck(playableWords));
    setFlipped([]);
    setMatchedPairs(new Set());
    setMoves(0);
    setMessage("");
    setSaving(false);
    setSaveError(false);
  }

  async function saveCompletion(moveCount: number) {
    setSaving(true);
    setSaveError(false);
    try {
      await saveAbcGameProgress(deck[0]?.word.letterId, "memory_match_master");
      setMessage(`Amazing memory! You matched every card in ${moveCount} moves. Your progress is saved!`);
    } catch {
      setSaveError(true);
      setMessage(`Amazing memory! You matched every card in ${moveCount} moves, but progress could not be saved.`);
    } finally {
      setSaving(false);
    }
  }

  async function handleCardClick(card: MemoryCard) {
    if (locked.current || flipped.includes(card.uid) || matchedPairs.has(card.pairId)) return;
    speakText(card.word.word);
    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);
    if (nextFlipped.length < 2) return;

    locked.current = true;
    setIsLocked(true);
    setMoves((count) => count + 1);
    const first = deck.find((item) => item.uid === nextFlipped[0]);
    if (!first) {
      locked.current = false;
      setIsLocked(false);
      setFlipped([]);
      setMessage("That turn did not load. Please choose again.");
      return;
    }

    if (first.pairId === card.pairId) {
      const nextMatched = new Set(matchedPairs).add(card.pairId);
      setMatchedPairs(nextMatched);
      setFlipped([]);
      locked.current = false;
      setIsLocked(false);

      if (nextMatched.size === deck.length / 2 && !submitted.current) {
        submitted.current = true;
        speakText("You matched every card! Great memory!");
        await saveCompletion(moves + 1);
      } else {
        setMessage("A match! Great work.");
      }
      return;
    }

    mismatchTimer.current = setTimeout(() => {
      setFlipped([]);
      locked.current = false;
      setIsLocked(false);
      mismatchTimer.current = null;
    }, 900);
    setMessage("Those cards do not match yet. Try another pair.");
  }

  if (playableWords.length < PAIRS_COUNT) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-card-border bg-card p-5 text-foreground/75">
        Memory Match needs at least six different picture words. Add more picture words to your alphabet lessons to play.
      </div>
    );
  }

  const allWon = matchedPairs.size === deck.length / 2;

  return (
    <section className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold text-foreground/75">Flip two cards and match each picture to its word. Moves: <strong>{moves}</strong></p>
        <button type="button" onClick={resetGame} className="min-h-11 rounded-xl border border-card-border bg-card px-4 font-semibold text-foreground hover:bg-foreground/5">
          New deck
        </button>
      </div>
      {allWon && <p className="mb-3 rounded-xl bg-emerald-500/10 p-3 text-center font-bold text-emerald-700 dark:text-emerald-300">You matched every card! You are a Memory Match Star!</p>}
      <p role="status" aria-live="polite" className="mb-3 min-h-6 text-center text-sm font-semibold text-primary">{message}</p>
      {saveError && <div className="mb-3 text-center"><button type="button" onClick={() => void saveCompletion(moves)} disabled={saving} className="min-h-11 rounded-xl border border-card-border bg-card px-4 font-semibold text-foreground disabled:opacity-50">{saving ? "Saving..." : "Try saving progress again"}</button></div>}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {deck.map((card) => {
          const faceUp = flipped.includes(card.uid) || matchedPairs.has(card.pairId);
          const matched = matchedPairs.has(card.pairId);
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => void handleCardClick(card)}
              disabled={matched || isLocked}
              aria-label={faceUp ? `${card.kind === "picture" ? "Picture" : "Word"} ${card.word.word}${matched ? ", matched" : ""}` : "Face-down card"}
              className={`flex min-h-28 flex-col items-center justify-center rounded-2xl border p-2 text-center shadow transition disabled:cursor-default ${matched ? "border-emerald-500/50 bg-emerald-500/10" : faceUp ? "border-primary bg-card ring-2 ring-primary" : "border-primary/30 bg-primary text-primary-foreground hover:scale-[1.02]"}`}
            >
              {!faceUp ? (
                <span aria-hidden="true" className="text-3xl font-extrabold">?</span>
              ) : card.kind === "picture" && card.word.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- word images are supplied by the existing alphabet data.
                <img src={card.word.imageUrl} alt={card.word.word} className="h-16 w-16 object-contain" />
              ) : (
                <span className="text-lg font-extrabold capitalize text-foreground">{card.word.word}</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
