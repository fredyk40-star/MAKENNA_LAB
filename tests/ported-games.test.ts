import { describe, expect, it } from "vitest";

import {
  GAME_TYPES,
  engineForGameType,
  type GameEngine,
} from "@/lib/games/catalog";
import { generatePayload } from "@/lib/games/engines";
import {
  PORTED_CHILD_GAMES,
  portedGameRows,
  shouldSeedPortedGames,
} from "@/lib/games/ported";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe("ported child-hub games", () => {
  it("maps every ported game type to a known engine", () => {
    const expected: Record<string, GameEngine> = {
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
      "bubble-pop": "choice-quiz",
      "number-detective": "choice-quiz",
      "ten-frame": "choice-quiz",
    };
    for (const [gameType, engine] of Object.entries(expected)) {
      expect(GAME_TYPES).toContain(gameType);
      expect(engineForGameType(gameType)).toBe(engine);
    }
  });

  it("generates a playable round for every ported game", () => {
    for (const game of PORTED_CHILD_GAMES) {
      const engine = engineForGameType(game.gameType);
      const payload = generatePayload(
        { engine, count: 6, band: "5-7", gameType: game.gameType },
        seeded(game.code.length + game.rewardXp),
      );

      expect(payload.items.length, game.code).toBeGreaterThan(0);
      if (engine === "memory-cards") {
        // The young-band cap counts pairs, and every pair is two cards.
        expect(payload.items.length, game.code).toBeLessThanOrEqual(8);
        expect(payload.items.length % 2, game.code).toBe(0);
      } else {
        expect(payload.items.length, game.code).toBeLessThanOrEqual(4);
      }

      for (const item of payload.items) {
        expect(item.prompt.length, game.code).toBeGreaterThan(0);
        expect(item.answer, game.code).toBeDefined();
        if (engine === "ordering") {
          expect(item.ordered, game.code).toBe(true);
          expect(Array.isArray(item.answer), game.code).toBe(true);
          expect(item.choices, game.code).toEqual(expect.arrayContaining(item.answer as string[]));
        }
        if (engine === "memory-cards") {
          expect(item.pairId, game.code).toBeTruthy();
          expect(Array.isArray(item.answer), game.code).toBe(true);
          expect((item.answer as string[]).length, game.code).toBe(2);
        }
      }
    }
  });

  it("keeps memory cards in complete pairs", () => {
    const payload = generatePayload(
      { engine: "memory-cards", count: 6, band: "5-7", gameType: "alphabet-memory" },
      seeded(11),
    );
    expect(payload.items.length % 2).toBe(0);
    const pairs = new Map<string, string[]>();
    for (const item of payload.items) {
      const pair = pairs.get(item.pairId ?? "") ?? [];
      pair.push(item.itemId);
      pairs.set(item.pairId ?? "", pair);
    }
    for (const ids of pairs.values()) {
      expect(ids).toHaveLength(2);
      const card = payload.items.find((item) => item.itemId === ids[0]);
      expect([...(card?.answer as string[])].sort()).toEqual([...ids].sort());
    }
  });

  it("seeds ported games only outside production", () => {
    expect(shouldSeedPortedGames("production")).toBe(false);
    expect(shouldSeedPortedGames("development")).toBe(true);
    expect(shouldSeedPortedGames("test")).toBe(true);
  });

  it("builds unique, catalog-sized seed rows", () => {
    const rows = portedGameRows();
    expect(rows).toHaveLength(PORTED_CHILD_GAMES.length);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(new Set(rows.map((row) => row.code)).size).toBe(rows.length);
    for (const row of rows) {
      expect(row.id.length).toBeLessThanOrEqual(36);
      expect(row.code.length).toBeLessThanOrEqual(60);
      expect(row.minAge).toBeLessThanOrEqual(row.maxAge);
      expect(row.config.engine).toBe(engineForGameType(row.gameType));
      expect(row.config.questionCount).toBe(6);
    }
  });
});
