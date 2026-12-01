import type { Metadata } from "next";
import { isNotNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { letterExamples, letters } from "@/lib/db/schema/alphabet";

import { GamesHub } from "./games-hub";
import { type GameLetter } from "./match-game";
import { type GameWord } from "./picture-word-game";

export const metadata: Metadata = {
  title: "Alphabet Games – ABC Learning World",
  description: "Play phonics, picture-word, and letter-matching games to practise sounds and earn points",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export default async function GamesPage() {
  const [letterRows, wordRows]: [GameLetter[], GameWord[]] = await Promise.all([
    db
      .select({
        id: letters.id,
        uppercase: letters.uppercase,
        lowercase: letters.lowercase,
      })
      .from(letters)
      .orderBy(letters.sortOrder),
    db
      .select({
        id: letterExamples.id,
        letterId: letterExamples.letterId,
        word: letterExamples.word,
        imageUrl: letterExamples.imageUrl,
        audioUrl: letterExamples.audioUrl,
      })
      .from(letterExamples)
      .where(isNotNull(letterExamples.imageUrl)),
  ]);

  return (
    <GamesHub
      letters={letterRows}
      upperDeck={shuffle(letterRows)}
      lowerDeck={shuffle(letterRows)}
      words={wordRows}
    />
  );
}