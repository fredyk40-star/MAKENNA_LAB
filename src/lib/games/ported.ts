import { engineForGameType } from "./catalog";

/**
 * Games ported from the standalone ABC and 123 child hubs.
 *
 * They live outside the production catalogue seed on purpose: the child hub
 * pages redirect to the unified student games experience, so these entries are
 * seeded only in development and test environments while the port is proven.
 */
export type PortedChildGame = {
  code: string;
  title: string;
  description: string;
  rewardXp: number;
  gameType: string;
  minAge: number;
  maxAge: number;
};

export const PORTED_CHILD_GAMES: readonly PortedChildGame[] = [
  {
    code: "abc-beginning-sound",
    title: "Beginning Sounds",
    description: "Match pictures and words to their first letter sound.",
    rewardXp: 12,
    gameType: "beginning-sound",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-listen-pick",
    title: "Listen & Pick",
    description: "Read a clue and choose the word that matches it.",
    rewardXp: 12,
    gameType: "listen-pick",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-picture-word",
    title: "Picture ↔ Word",
    description: "Match each picture to the correct word.",
    rewardXp: 12,
    gameType: "picture-word",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-upper-lower",
    title: "Upper ↔ Lowercase",
    description: "Match uppercase letters to their lowercase partners.",
    rewardXp: 12,
    gameType: "upper-lower",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-letter-pop",
    title: "Letter Pop",
    description: "Pop the lowercase letter that matches each uppercase letter.",
    rewardXp: 12,
    gameType: "letter-pop",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-phoneme-pop",
    title: "Phoneme Pop",
    description: "Find the word that ends with the target letter sound.",
    rewardXp: 14,
    gameType: "phoneme-pop",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-memory-match",
    title: "Alphabet Memory",
    description: "Turn over cards and find every matching picture pair.",
    rewardXp: 14,
    gameType: "alphabet-memory",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-rhyme-blender",
    title: "Rhyme Blender",
    description: "Choose the word that rhymes with each prompt.",
    rewardXp: 14,
    gameType: "rhyme-blender",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-brain-puzzles",
    title: "Brain Puzzles",
    description: "Spot the odd one out in each group of pictures and words.",
    rewardXp: 15,
    gameType: "brain-puzzles",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "abc-word-builder",
    title: "Word Builder",
    description: "Put the letters in order to build each word.",
    rewardXp: 15,
    gameType: "word-builder",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "numbers-bubble-pop",
    title: "Bubble Pop Counting",
    description: "Count in steps of 1, 2 or 5 and choose the next number.",
    rewardXp: 12,
    gameType: "bubble-pop",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "numbers-detective",
    title: "Number Detective",
    description: "Solve one more and one less number clues.",
    rewardXp: 12,
    gameType: "number-detective",
    minAge: 5,
    maxAge: 7,
  },
  {
    code: "numbers-ten-frame",
    title: "Ten-Frame Match",
    description: "Count the filled dots in each ten-frame.",
    rewardXp: 12,
    gameType: "ten-frame",
    minAge: 5,
    maxAge: 7,
  },
] as const;

/** Ported games are seeded for local development and tests only. */
export function shouldSeedPortedGames(environment = process.env.NODE_ENV): boolean {
  return environment !== "production";
}

/** Database rows for the ported games, ready for an idempotent insert. */
export function portedGameRows() {
  return PORTED_CHILD_GAMES.map((game, index) => ({
    id: `game-${game.code}`,
    code: game.code,
    title: game.title,
    description: game.description,
    rewardXp: game.rewardXp,
    gameType: game.gameType,
    minAge: game.minAge,
    maxAge: game.maxAge,
    displayOrder: 100 + index,
    isActive: true,
    instructions: `Play ${game.title}: the questions are created for you and graded on the server.`,
    config: { engine: engineForGameType(game.gameType), questionCount: 6 },
  }));
}
