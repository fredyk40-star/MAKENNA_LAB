import type { GameWord } from "./picture-word-game";

export type AbcGameRewardKey =
  | "memory_match_master"
  | "word_builder_completed"
  | "letter_pop_champion"
  | "rhyme_blender_completed"
  | "brain_puzzle_star";

export async function saveAbcGameProgress(
  letterId: string | undefined,
  rewardKey?: AbcGameRewardKey,
): Promise<void> {
  if (!letterId) throw new Error("No lesson letter is available for this game.");

  const response = await fetch("/api/learning/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      letterId,
      completedFlags: 4,
      pointsEarned: 2,
      ...(rewardKey ? { rewardKey } : {}),
    }),
  });
  if (!response.ok) {
    throw new Error("Your game progress could not be saved.");
  }
}

export function uniqueGameWords(words: GameWord[]): GameWord[] {
  const seen = new Set<string>();
  return words.filter((word) => {
    const key = word.word.trim().toLocaleLowerCase("en-GB");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
