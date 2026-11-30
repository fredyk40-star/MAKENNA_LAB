import "server-only";

import { desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { childRewards, learningProgress, letterExamples, letters } from "@/lib/db/schema/alphabet";

export type AlphabetLetter = {
  id: string;
  uppercase: string;
  lowercase: string;
  name: string;
  ipa: string;
  sortOrder: number;
};

export type AlphabetExample = {
  id: string;
  word: string;
  description: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
};

export type AlphabetLetterWithExamples = AlphabetLetter & {
  examples: AlphabetExample[];
};

export type ChildLetterProgress = {
  id: string;
  letterId: string;
  uppercase: string;
  lowercase: string;
  name: string;
  completedFlags: number;
  pointsEarned: number;
  lastActivityAt: Date;
};

export type ChildReward = {
  id: string;
  rewardKey: string;
  earnedAt: Date;
};

export async function listLetters(): Promise<AlphabetLetter[]> {
  return db
    .select({
      id: letters.id,
      uppercase: letters.uppercase,
      lowercase: letters.lowercase,
      name: letters.name,
      ipa: letters.ipa,
      sortOrder: letters.sortOrder,
    })
    .from(letters)
    .orderBy(letters.sortOrder);
}

export async function listLettersWithExamples(): Promise<AlphabetLetterWithExamples[]> {
  const [letterRows, exampleRows] = await Promise.all([
    listLetters(),
    db
      .select({
        id: letterExamples.id,
        letterId: letterExamples.letterId,
        word: letterExamples.word,
        description: letterExamples.description,
        imageUrl: letterExamples.imageUrl,
        audioUrl: letterExamples.audioUrl,
      })
      .from(letterExamples)
      .orderBy(letterExamples.createdAt),
  ]);

  const examplesByLetter = new Map<string, AlphabetExample[]>();
  for (const example of exampleRows) {
    const bucket = examplesByLetter.get(example.letterId) ?? [];
    bucket.push({
      id: example.id,
      word: example.word,
      description: example.description,
      imageUrl: example.imageUrl,
      audioUrl: example.audioUrl,
    });
    examplesByLetter.set(example.letterId, bucket);
  }

  return letterRows.map((letter) => ({
    ...letter,
    examples: examplesByLetter.get(letter.id) ?? [],
  }));
}

export async function getLetterWithExamples(id: string): Promise<AlphabetLetterWithExamples | null> {
  const [letter] = await db
    .select({
      id: letters.id,
      uppercase: letters.uppercase,
      lowercase: letters.lowercase,
      name: letters.name,
      ipa: letters.ipa,
      sortOrder: letters.sortOrder,
    })
    .from(letters)
    .where(eq(letters.id, id))
    .limit(1);

  if (!letter) return null;

  const examples = await db
    .select({
      id: letterExamples.id,
      word: letterExamples.word,
      description: letterExamples.description,
      imageUrl: letterExamples.imageUrl,
      audioUrl: letterExamples.audioUrl,
    })
    .from(letterExamples)
    .where(eq(letterExamples.letterId, id))
    .orderBy(letterExamples.createdAt);

  return { ...letter, examples };
}

/** Letters that have at least one recorded example sound. */
export async function listPhonicsLetters(): Promise<AlphabetLetterWithExamples[]> {
  const rows = await listLettersWithExamples();
  return rows
    .map((letter) => ({
      ...letter,
      examples: letter.examples.filter((example) => example.audioUrl),
    }))
    .filter((letter) => letter.examples.length > 0);
}

export async function listChildProgress(childId: string): Promise<ChildLetterProgress[]> {
  return db
    .select({
      id: learningProgress.id,
      letterId: learningProgress.letterId,
      uppercase: letters.uppercase,
      lowercase: letters.lowercase,
      name: letters.name,
      completedFlags: learningProgress.completedFlags,
      pointsEarned: learningProgress.pointsEarned,
      lastActivityAt: learningProgress.lastActivityAt,
    })
    .from(learningProgress)
    .innerJoin(letters, eq(learningProgress.letterId, letters.id))
    .where(eq(learningProgress.childId, childId))
    .orderBy(desc(learningProgress.lastActivityAt));
}

export async function listChildRewards(childId: string): Promise<ChildReward[]> {
  return db
    .select({
      id: childRewards.id,
      rewardKey: childRewards.rewardKey,
      earnedAt: childRewards.earnedAt,
    })
    .from(childRewards)
    .where(eq(childRewards.childId, childId))
    .orderBy(desc(childRewards.earnedAt));
}
