import type { Metadata } from "next";

import { db } from "@/lib/db";
import { letters } from "@/lib/db/schema/alphabet";

import { MatchGame, type GameLetter } from "./match-game";

export const metadata: Metadata = {
  title: "Alphabet Games – ABC Learning World",
  description: "Match uppercase letters to lowercase letters and earn points",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default async function GamesPage() {
  const rows: GameLetter[] = await db
    .select({
      id: letters.id,
      uppercase: letters.uppercase,
      lowercase: letters.lowercase,
    })
    .from(letters)
    .orderBy(letters.sortOrder);

  return <MatchGame letters={rows} upperDeck={shuffle(rows)} lowerDeck={shuffle(rows)} />;
}
