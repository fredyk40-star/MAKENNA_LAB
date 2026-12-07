/**
 * Game catalog: the single source of truth for the engines and game types the
 * student runtime understands.
 *
 * This module is intentionally dependency-free so the developer UI, server
 * validation and the game service can all import the same list without pulling
 * server-only code into a client bundle.
 */

export const GAME_ENGINES = [
  "maths-challenge",
  "word-matching",
  "memory-cards",
  "science-challenge",
  "pattern-recognition",
  "coding-logic",
  "choice-quiz",
  "ordering",
  "sorting",
] as const;

export type GameEngine = (typeof GAME_ENGINES)[number];

/** Maps a developer-facing game type to the engine that plays it. */
export const GAME_TYPE_ENGINE: Record<string, GameEngine> = {
  numbers: "maths-challenge",
  maths: "maths-challenge",
  phonics: "word-matching",
  reading: "word-matching",
  pictures: "memory-cards",
  science: "science-challenge",
  "critical-thinking": "pattern-recognition",
  programming: "coding-logic",

  // Literacy pack
  rhyme: "choice-quiz",
  spelling: "choice-quiz",
  opposites: "choice-quiz",
  comprehension: "choice-quiz",

  // Numeracy pack
  counting: "choice-quiz",
  compare: "choice-quiz",
  fractions: "choice-quiz",
  money: "choice-quiz",
  "number-line": "choice-quiz",

  // Science and critical-thinking pack
  habitats: "sorting",
  "living-nonliving": "sorting",
  "science-true-false": "choice-quiz",
  "odd-one-out": "choice-quiz",
  analogy: "choice-quiz",
  "story-order": "ordering",

  // Programming pack
  "boolean-logic": "choice-quiz",
  "bug-hunt": "choice-quiz",
  "command-sequence": "ordering",

  // Ported ABC Learning World games
  "beginning-sound": "choice-quiz",
  "listen-pick": "choice-quiz",
  "picture-word": "choice-quiz",
  "upper-lower": "word-matching",
  "letter-pop": "choice-quiz",
  "phoneme-pop": "choice-quiz",
  "alphabet-memory": "memory-cards",
  "rhyme-blender": "choice-quiz",
  "brain-puzzles": "choice-quiz",
  "word-builder": "ordering",

  // Ported 123 Numbers World games
  "bubble-pop": "choice-quiz",
  "number-detective": "choice-quiz",
  "ten-frame": "choice-quiz",

  // Developer-added games
  "science-quiz": "science-challenge",
  "vocab-match": "word-matching",
  "shape-sort": "sorting",
  "place-value": "choice-quiz",
};

export const DEFAULT_GAME_ENGINE: GameEngine = "maths-challenge";
export const GAME_TYPES = Object.keys(GAME_TYPE_ENGINE);
export const DEFAULT_QUESTION_COUNT = 6;
export const MIN_QUESTION_COUNT = 3;
export const MAX_QUESTION_COUNT = 20;

export function isGameEngine(value: unknown): value is GameEngine {
  return typeof value === "string" && (GAME_ENGINES as readonly string[]).includes(value);
}

/** Engine used when a game record does not override it through config. */
export function engineForGameType(gameType: string): GameEngine {
  return GAME_TYPE_ENGINE[gameType] ?? DEFAULT_GAME_ENGINE;
}

type GameRecordLike = {
  gameType: string;
  config?: unknown;
};

type GameConfigLike = {
  engine?: unknown;
  questionCount?: unknown;
};

function readConfig(config: unknown): GameConfigLike | null {
  if (typeof config === "string") {
    try {
      return JSON.parse(config) as GameConfigLike;
    } catch {
      return null;
    }
  }
  if (config && typeof config === "object") return config as GameConfigLike;
  return null;
}

/**
 * Resolves the playable engine for a game. An explicit `config.engine` wins
 * when it is a known engine; otherwise the record falls back to its game type.
 */
export function resolveGameEngine(game: GameRecordLike): GameEngine {
  const config = readConfig(game.config);
  return isGameEngine(config?.engine) ? config.engine : engineForGameType(game.gameType);
}

/**
 * Resolves the number of items for a round, clamped to the range accepted by
 * gameConfigSchema so a malformed config can never produce a huge session.
 */
export function resolveQuestionCount(
  game: Pick<GameRecordLike, "config">,
  fallback = DEFAULT_QUESTION_COUNT,
): number {
  const config = readConfig(game.config);
  const raw = config?.questionCount;
  const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(value)) return fallback;
  return Math.min(MAX_QUESTION_COUNT, Math.max(MIN_QUESTION_COUNT, Math.trunc(value)));
}
