import { describe, expect, it } from "vitest";

import {
  DEFAULT_GAME_ENGINE,
  GAME_ENGINES,
  GAME_TYPE_ENGINE,
  GAME_TYPES,
  engineForGameType,
  isGameEngine,
  resolveGameEngine,
  resolveQuestionCount,
  type GameEngine,
} from "@/lib/games/catalog";
import { ageBand, generatePayload, gradeItem, parsePayload, shuffled, type GeneratedItem } from "@/lib/games/engines";
import { isAnswerComplete } from "@/components/student/game-views/completion";
import type { GameSessionItem } from "@/lib/student/dto";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe("game catalog", () => {
  it("maps every developer game type to a known engine", () => {
    const cases: Array<[string, GameEngine]> = [
      ["numbers", "maths-challenge"],
      ["maths", "maths-challenge"],
      ["phonics", "word-matching"],
      ["reading", "word-matching"],
      ["pictures", "memory-cards"],
      ["science", "science-challenge"],
      ["critical-thinking", "pattern-recognition"],
      ["programming", "coding-logic"],
      ["rhyme", "choice-quiz"],
      ["spelling", "choice-quiz"],
      ["opposites", "choice-quiz"],
      ["comprehension", "choice-quiz"],
      ["counting", "choice-quiz"],
      ["compare", "choice-quiz"],
      ["fractions", "choice-quiz"],
      ["money", "choice-quiz"],
      ["number-line", "choice-quiz"],
      ["habitats", "sorting"],
      ["living-nonliving", "sorting"],
      ["science-true-false", "choice-quiz"],
      ["odd-one-out", "choice-quiz"],
      ["analogy", "choice-quiz"],
      ["story-order", "ordering"],
      ["boolean-logic", "choice-quiz"],
      ["bug-hunt", "choice-quiz"],
      ["command-sequence", "ordering"],
    ];
    for (const [gameType, engine] of cases) {
      expect(engineForGameType(gameType)).toBe(engine);
    }
    for (const engine of Object.values(GAME_TYPE_ENGINE)) {
      expect(GAME_ENGINES).toContain(engine);
    }
  });

  it("falls back to the default engine for unknown game types", () => {
    expect(engineForGameType("not-a-game")).toBe(DEFAULT_GAME_ENGINE);
  });

  it("recognises only known engines", () => {
    expect(isGameEngine("memory-cards")).toBe(true);
    expect(isGameEngine("ordering")).toBe(true);
    expect(isGameEngine("sorting")).toBe(true);
    expect(isGameEngine("not-real")).toBe(false);
    expect(isGameEngine(undefined)).toBe(false);
  });

  it("honours a valid config engine and ignores an invalid one", () => {
    expect(resolveGameEngine({ gameType: "numbers", config: { engine: "science-challenge" } })).toBe(
      "science-challenge",
    );
    expect(resolveGameEngine({ gameType: "numbers", config: { engine: "not-real" } })).toBe(
      "maths-challenge",
    );
    expect(resolveGameEngine({ gameType: "numbers", config: null })).toBe("maths-challenge");
  });

  it("parses a config stored as JSON text", () => {
    expect(
      resolveGameEngine({ gameType: "numbers", config: JSON.stringify({ engine: "coding-logic" }) }),
    ).toBe("coding-logic");
    expect(resolveGameEngine({ gameType: "numbers", config: "{ broken" })).toBe("maths-challenge");
  });

  it("clamps the configured question count", () => {
    expect(resolveQuestionCount({ config: null })).toBe(6);
    expect(resolveQuestionCount({ config: {} })).toBe(6);
    expect(resolveQuestionCount({ config: { questionCount: 10 } })).toBe(10);
    expect(resolveQuestionCount({ config: { questionCount: "12" } })).toBe(12);
    expect(resolveQuestionCount({ config: { questionCount: 1 } })).toBe(3);
    expect(resolveQuestionCount({ config: { questionCount: 99 } })).toBe(20);
    expect(resolveQuestionCount({ config: { questionCount: 6.9 } })).toBe(6);
    expect(resolveQuestionCount({ config: { questionCount: "many" } })).toBe(6);
    expect(resolveQuestionCount({ config: { questionCount: 8 } }, 5)).toBe(8);
  });
});

describe("game age bands", () => {
  it("splits learners into the three supported bands", () => {
    expect(ageBand(5)).toBe("5-7");
    expect(ageBand(7)).toBe("5-7");
    expect(ageBand(8)).toBe("8-11");
    expect(ageBand(11)).toBe("8-11");
    expect(ageBand(12)).toBe("12-15");
    expect(ageBand(15)).toBe("12-15");
  });
});

describe("game payload generation", () => {
  it("is deterministic for a seeded random source", () => {
    const first = generatePayload({ engine: "maths-challenge", count: 6, band: "12-15" }, seeded(42));
    const second = generatePayload({ engine: "maths-challenge", count: 6, band: "12-15" }, seeded(42));
    expect(second).toEqual(first);
  });

  it("caps rounds for younger learners", () => {
    expect(generatePayload({ engine: "maths-challenge", count: 20, band: "5-7" }, seeded(1)).items).toHaveLength(4);
    expect(generatePayload({ engine: "maths-challenge", count: 20, band: "8-11" }, seeded(2)).items).toHaveLength(8);
    expect(generatePayload({ engine: "maths-challenge", count: 20, band: "12-15" }, seeded(3)).items).toHaveLength(8);
  });

  it("produces playable items for every engine", () => {
    for (const engine of GAME_ENGINES) {
      const payload = generatePayload({ engine, count: 6, band: "8-11" }, seeded(7));
      expect(payload.engine).toBe(engine);
      expect(payload.items.length).toBeGreaterThan(0);
      for (const item of payload.items) {
        expect(item.itemId).toBeTruthy();
        expect(item.prompt).toBeTruthy();
        expect(item.explanation).toBeTruthy();
        expect(item.answer).toBeDefined();
      }
    }
  });

  it("builds memory cards as matched pairs", () => {
    const { items } = generatePayload({ engine: "memory-cards", count: 20, band: "8-11" }, seeded(9));
    expect(items).toHaveLength(12);
    const counts = new Map<string, number>();
    for (const item of items) {
      expect(item.pairId).toBeTruthy();
      expect(item.image).toBeTruthy();
      expect(item.answer).toHaveLength(2);
      counts.set(item.pairId!, (counts.get(item.pairId!) ?? 0) + 1);
    }
    for (const count of counts.values()) expect(count).toBe(2);
  });

  it("offers the correct answer among word-matching choices", () => {
    const { items } = generatePayload({ engine: "word-matching", count: 6, band: "12-15" }, seeded(11));
    for (const item of items) {
      expect(item.choices?.length).toBeGreaterThan(1);
      expect(item.choices).toContain(item.answer);
    }
  });

  it("keeps the youngest coding round short", () => {
    expect(generatePayload({ engine: "coding-logic", count: 8, band: "5-7" }, seeded(13)).items.length).toBeLessThanOrEqual(3);
  });

  it("uses the content pack that matches the game type", () => {
    const rhymes = generatePayload(
      { engine: "choice-quiz", count: 6, band: "5-7", gameType: "rhyme" },
      seeded(17),
    );
    expect(rhymes.engine).toBe("choice-quiz");
    expect(rhymes.items[0]!.prompt).toMatch(/rhymes with/i);
    for (const item of rhymes.items) expect(item.choices).toContain(item.answer);

    const counting = generatePayload(
      { engine: "choice-quiz", count: 6, band: "5-7", gameType: "counting" },
      seeded(19),
    );
    for (const item of counting.items) expect(item.choices).toContain(item.answer);
  });

  it("builds ordering packs with shuffled tokens and an ordered answer", () => {
    const { items } = generatePayload(
      { engine: "ordering", count: 4, band: "8-11", gameType: "story-order" },
      seeded(23),
    );
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.ordered).toBe(true);
      expect(Array.isArray(item.answer)).toBe(true);
      expect([...item.choices!].sort()).toEqual([...(item.answer as string[])].sort());
    }
  });

  it("builds sorting packs with bucket choices", () => {
    const { items } = generatePayload(
      { engine: "sorting", count: 6, band: "8-11", gameType: "habitats" },
      seeded(29),
    );
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.buckets?.length).toBeGreaterThan(1);
      expect(item.buckets).toContain(item.answer);
    }
  });

  it("falls back to the engine's own content when the game type is overridden", () => {
    const { items } = generatePayload(
      { engine: "maths-challenge", count: 4, band: "8-11", gameType: "rhyme" },
      seeded(31),
    );
    for (const item of items) expect(item.answer).toMatch(/^\d+$/);
  });

  it("has content for every registered game type in every age band", () => {
    for (const gameType of GAME_TYPES) {
      const engine = engineForGameType(gameType);
      for (const band of ["5-7", "8-11", "12-15"] as const) {
        const { items } = generatePayload({ engine, count: 6, band, gameType }, seeded(37));
        expect(items.length, `${gameType}/${band}`).toBeGreaterThan(0);
        for (const item of items) {
          expect(item.answer, `${gameType}/${band}`).toBeDefined();
          if (engine === "choice-quiz") expect(item.choices?.length).toBeGreaterThan(1);
          if (engine === "ordering") expect(item.ordered).toBe(true);
          if (engine === "sorting") expect(item.buckets?.length).toBeGreaterThan(1);
        }
      }
    }
  });
});

describe("game grading", () => {
  const item = (overrides: Partial<GeneratedItem> = {}): GeneratedItem => ({
    itemId: "i1",
    prompt: "Prompt",
    answer: "Gravity",
    explanation: "Gravity pulls things down.",
    ...overrides,
  });

  it("normalises case, spacing and punctuation for text answers", () => {
    expect(gradeItem(item(), "  gravity. ").isCorrect).toBe(true);
    expect(gradeItem(item(), "GRAVITY!").isCorrect).toBe(true);
    expect(gradeItem(item(), "friction").isCorrect).toBe(false);
  });

  it("treats array answers as an unordered set (memory cards)", () => {
    const pair = item({ answer: ["c1", "c2"] });
    expect(gradeItem(pair, ["c2", "c1"]).isCorrect).toBe(true);
    expect(gradeItem(pair, ["c1"]).isCorrect).toBe(false);
    expect(gradeItem(pair, ["c1", "c3"]).isCorrect).toBe(false);
  });

  it("compares ordered answers position by position", () => {
    const sequence = item({ answer: ["first", "second", "third"], ordered: true });
    expect(gradeItem(sequence, ["first", "second", "third"]).isCorrect).toBe(true);
    expect(gradeItem(sequence, [" First ", "SECOND", "third."]).isCorrect).toBe(true);
    expect(gradeItem(sequence, ["second", "first", "third"]).isCorrect).toBe(false);
    expect(gradeItem(sequence, ["first", "second"]).isCorrect).toBe(false);
  });
});

describe("payload parsing", () => {
  it("accepts stored objects and JSON text", () => {
    const payload = { engine: "maths-challenge" as const, items: [] };
    expect(parsePayload(payload)).toEqual(payload);
    expect(parsePayload(JSON.stringify(payload))).toEqual(payload);
  });

  it("rejects malformed payloads", () => {
    expect(parsePayload(null)).toBeNull();
    expect(parsePayload("{ broken")).toBeNull();
    expect(parsePayload({ engine: "maths-challenge" })).toBeNull();
  });
});

describe("answer completion", () => {
  const sessionItem = (overrides: Partial<GameSessionItem> = {}): GameSessionItem => ({
    itemId: "i1",
    prompt: "Prompt",
    ...overrides,
  });

  it("requires every ordering token to be placed", () => {
    const ordering = sessionItem({ choices: ["a", "b"] });
    expect(isAnswerComplete(ordering, "ordering", undefined)).toBe(false);
    expect(isAnswerComplete(ordering, "ordering", [])).toBe(false);
    expect(isAnswerComplete(ordering, "ordering", ["a"])).toBe(false);
    expect(isAnswerComplete(ordering, "ordering", ["a", "b"])).toBe(true);
    expect(isAnswerComplete(sessionItem(), "ordering", [])).toBe(false);
  });

  it("requires a sorting bucket", () => {
    expect(isAnswerComplete(sessionItem({ buckets: ["plants", "animals"] }), "sorting", undefined)).toBe(false);
    expect(isAnswerComplete(sessionItem({ buckets: ["plants", "animals"] }), "sorting", "")).toBe(false);
    expect(isAnswerComplete(sessionItem({ buckets: ["plants", "animals"] }), "sorting", "plants")).toBe(true);
  });

  it("accepts choices, arrays and typed text for other engines", () => {
    expect(isAnswerComplete(sessionItem(), "choice-quiz", "gravity")).toBe(true);
    expect(isAnswerComplete(sessionItem(), "choice-quiz", "   ")).toBe(false);
    expect(isAnswerComplete(sessionItem(), "memory-cards", ["c1", "c2"])).toBe(true);
    expect(isAnswerComplete(sessionItem(), "memory-cards", [])).toBe(false);
  });
});

describe("shuffle helper", () => {
  it("keeps every member without mutating the input", () => {
    const source = [1, 2, 3, 4, 5];
    const result = shuffled(source, seeded(5));
    expect(result).toHaveLength(source.length);
    expect([...result].sort()).toEqual([...source].sort());
    expect(source).toEqual([1, 2, 3, 4, 5]);
  });
});
