"use client";

import { useState } from "react";

export type GameLetter = {
  id: string;
  uppercase: string;
  lowercase: string;
};

type Props = {
  letters: GameLetter[];
  upperDeck: GameLetter[];
  lowerDeck: GameLetter[];
};

async function submitProgress(letters: GameLetter[]): Promise<void> {
  await Promise.all(
    letters.map((letter, index) =>
      fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          letterId: letter.id,
          completedFlags: 4,
          pointsEarned: 2,
          ...(index === 0 ? { rewardKey: "match_game_completed" } : {}),
        }),
      }),
    ),
  );
}

export function MatchGame({ letters, upperDeck, lowerDeck }: Props) {
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [selectedUpper, setSelectedUpper] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  function handleUpperClick(id: string) {
    if (matched.has(id)) return;
    setSelectedUpper(id);
    setMessage("");
  }

  async function handleLowerClick(id: string) {
    if (!selectedUpper || matched.has(id)) return;
    if (selectedUpper !== id) {
      setMessage("Oops, try again.");
      setSelectedUpper(null);
      return;
    }

    const next = new Set(matched);
    next.add(id);
    setMatched(next);
    setSelectedUpper(null);

    if (next.size === letters.length) {
      setMessage("All matched! Great job!");
      try {
        await submitProgress(letters);
      } catch {
        setMessage("All matched! Your progress could not be saved.");
      }
    } else {
      setMessage("Correct! 🎉");
    }
  }

  if (letters.length === 0) {
    return (
      <section className="p-4">
        <h1 className="mb-4 text-2xl font-bold text-indigo-800">Match Uppercase ↔ Lowercase</h1>
        <p className="text-gray-700">No letters are available yet.</p>
      </section>
    );
  }

  return (
    <section className="p-4">
      <h1 className="mb-4 text-2xl font-bold text-indigo-800">Match Uppercase ↔ Lowercase</h1>
      <p className="mb-2 text-gray-700">Tap an uppercase letter, then tap its matching lowercase letter.</p>
      {message && <p className="mb-2 text-center font-medium text-indigo-600">{message}</p>}
      <div className="grid grid-cols-2 gap-6">
        <div className="flex flex-col items-center">
          <h2 className="mb-2 text-lg font-semibold">Uppercase</h2>
          {upperDeck.map((letter) => (
            <button
              key={letter.id}
              type="button"
              onClick={() => handleUpperClick(letter.id)}
              disabled={matched.has(letter.id)}
              aria-pressed={selectedUpper === letter.id}
              className={`mb-2 rounded bg-white bg-opacity-80 px-3 py-2 shadow disabled:opacity-40 ${selectedUpper === letter.id ? "ring-2 ring-indigo-500" : ""}`}
            >
              {letter.uppercase}
            </button>
          ))}
        </div>
        <div className="flex flex-col items-center">
          <h2 className="mb-2 text-lg font-semibold">Lowercase</h2>
          {lowerDeck.map((letter) => (
            <button
              key={letter.id}
              type="button"
              onClick={() => void handleLowerClick(letter.id)}
              disabled={matched.has(letter.id)}
              className={`mb-2 rounded bg-white bg-opacity-80 px-3 py-2 shadow disabled:opacity-40 ${selectedUpper && selectedUpper !== letter.id ? "opacity-50" : ""}`}
            >
              {letter.lowercase}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
