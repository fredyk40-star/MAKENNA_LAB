import { describe, expect, it } from "vitest";

import {
  DEFAULT_GAME_ENGINE,
  GAME_ENGINES,
  GAME_TYPE_ENGINE,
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
    expect(isGameEngine("ordering")).toBe(false);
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
    const first = generatePayload("maths-challenge", 6, "12-15", seeded(42));
    const second = generatePayload("maths-challenge", 6, "12-15", seeded(42));
    expect(second).toEqual(first);
  });

  it("caps rounds for younger learners", () => {
    expect(generatePayload("maths-challenge", 20, "5-7", seeded(1)).items).toHaveLength(4);
    expect(generatePayload("maths-challenge", 20, "8-11", seeded(2)).items).toHaveLength(8);
    expect(generatePayload("maths-challenge", 20, "12-15", seeded(3)).items).toHaveLength(8);
  });

  it("produces playable items for every engine", () => {
    for (const engine of GAME_ENGINES) {
      const payload = generatePayload(engine, 6, "8-11", seeded(7));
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
    const { items } = generatePayload("memory-cards", 20, "8-11", seeded(9));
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
    const { items } = generatePayload("word-matching", 6, "12-15", seeded(11));
    for (const item of items) {
      expect(item.choices?.length).toBeGreaterThan(1);
      expect(item.choices).toContain(item.answer);
    }
  });

  it("keeps the youngest coding round short", () => {
    expect(generatePayload("coding-logic", 8, "5-7", seeded(13)).items.length).toBeLessThanOrEqual(3);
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
