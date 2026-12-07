import { describe, expect, it } from "vitest";

import { generatePayload } from "@/lib/games/engines";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe("new game content packs", () => {
  const cases = [
    ["science-quiz", "science-challenge"],
    ["vocab-match", "word-matching"],
    ["shape-sort", "sorting"],
    ["place-value", "choice-quiz"],
  ] as const;

  for (const [gameType, engine] of cases) {
    it(`generates ${gameType} items`, () => {
      const payload = generatePayload(
        { engine, count: 6, band: "8-11", gameType },
        seeded(42),
      );
      expect(payload.engine).toBe(engine);
      expect(payload.items.length).toBeGreaterThan(0);
      for (const item of payload.items) {
        expect(item.prompt.length).toBeGreaterThan(0);
        expect(item.answer).toBeDefined();
        expect(item.explanation.length).toBeGreaterThan(0);
      }
    });
  }

  it("place-value gives numeric answer choices", () => {
    const payload = generatePayload(
      { engine: "choice-quiz", count: 4, band: "8-11", gameType: "place-value" },
      seeded(7),
    );
    for (const item of payload.items) {
      expect(item.choices?.length).toBeGreaterThanOrEqual(3);
      expect(item.choices).toContain(item.answer);
    }
  });
});
