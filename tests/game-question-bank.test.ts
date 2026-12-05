import { describe, expect, it } from "vitest";

import { resourceConfigs } from "@/lib/developer/ui-config";
import { generatePayload } from "@/lib/games/engines";
import {
  bankAnswer,
  bankStringArray,
  generateBankPayload,
  type BankQuestion,
} from "@/lib/games/question-bank";
import { gameQuestionSchema } from "@/lib/validation/developer-resources";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function question(overrides: Partial<BankQuestion> & Pick<BankQuestion, "id" | "prompt">): BankQuestion {
  return { answer: JSON.stringify("answer"), ...overrides };
}

describe("game question bank helpers", () => {
  it("reads JSON strings, arrays and already-parsed values", () => {
    expect(bankAnswer(JSON.stringify("cat"))).toBe("cat");
    expect(bankAnswer(JSON.stringify(["first", "second"]))).toEqual(["first", "second"]);
    expect(bankAnswer(["first", "second"])).toEqual(["first", "second"]);
    expect(bankAnswer("plain text")).toBe("plain text");
    expect(bankAnswer(JSON.stringify([]))).toBeNull();
    expect(bankAnswer(null)).toBeNull();
  });

  it("reads string arrays and drops blanks and duplicates", () => {
    expect(bankStringArray(JSON.stringify(["one", "two"]))).toEqual(["one", "two"]);
    expect(bankStringArray(["one", "one", " ", "two"])).toEqual(["one", "two"]);
    expect(bankStringArray("not json")).toEqual([]);
  });

  it("builds choice questions and always offers the correct answer", () => {
    const items = generateBankPayload(
      "choice-quiz",
      [
        question({
          id: "q1",
          prompt: "Which word rhymes with cat?",
          answer: JSON.stringify("hat"),
          choices: JSON.stringify(["dog", "sun"]),
        }),
      ],
      6,
      seeded(1),
    );

    expect(items).toHaveLength(1);
    expect(items?.[0]).toMatchObject({
      itemId: "q1",
      prompt: "Which word rhymes with cat?",
      answer: "hat",
    });
    expect(items?.[0]?.choices).toEqual(expect.arrayContaining(["hat", "dog", "sun"]));
    expect(new Set(items?.[0]?.choices)).toHaveLength(new Set(items?.[0]?.choices ?? []).size);
  });

  it("keeps free-text questions when no choices are given", () => {
    const items = generateBankPayload(
      "maths-challenge",
      [question({ id: "q1", prompt: "2 + 2", answer: JSON.stringify("4") })],
      6,
      seeded(2),
    );
    expect(items?.[0]?.choices).toBeUndefined();
    expect(items?.[0]?.answer).toBe("4");
  });

  it("plays ordering questions from their answer sequence", () => {
    const items = generateBankPayload(
      "ordering",
      [
        question({
          id: "q1",
          prompt: "Put the routine in order.",
          answer: JSON.stringify(["Wake up", "Brush teeth", "Eat breakfast"]),
          choices: JSON.stringify(["Eat breakfast", "Wake up"]),
        }),
      ],
      6,
      seeded(3),
    );

    expect(items?.[0]).toMatchObject({
      itemId: "q1",
      answer: ["Wake up", "Brush teeth", "Eat breakfast"],
      ordered: true,
    });
    expect([...(items?.[0]?.choices ?? [])].sort()).toEqual(
      ["Brush teeth", "Eat breakfast", "Wake up"].sort(),
    );
  });

  it("rejects ordering questions without a sequence", () => {
    expect(
      generateBankPayload(
        "ordering",
        [question({ id: "q1", prompt: "Put in order", answer: JSON.stringify("one") })],
        6,
        seeded(4),
      ),
    ).toBeNull();
  });

  it("builds sorting questions with the answer as a bucket", () => {
    const items = generateBankPayload(
      "sorting",
      [
        question({
          id: "q1",
          prompt: "Where does a fish live?",
          answer: JSON.stringify("Water"),
          buckets: JSON.stringify(["Land", "Air"]),
        }),
      ],
      6,
      seeded(5),
    );

    expect(items?.[0]?.buckets).toEqual(expect.arrayContaining(["Land", "Air", "Water"]));
    expect(items?.[0]?.answer).toBe("Water");
  });

  it("rejects sorting questions without at least two buckets", () => {
    expect(
      generateBankPayload(
        "sorting",
        [question({ id: "q1", prompt: "Where?", answer: JSON.stringify("Water"), buckets: JSON.stringify(["Water"]) })],
        6,
        seeded(6),
      ),
    ).toBeNull();
  });

  it("derives memory pairs and skips incomplete pairs", () => {
    const items = generateBankPayload(
      "memory-cards",
      [
        question({ id: "m1", prompt: "Find the pair", image: "🍎", pairId: "apple" }),
        question({ id: "m2", prompt: "Find the pair", image: "🍎", pairId: "apple" }),
        question({ id: "m3", prompt: "Find the pair", image: "🍌", pairId: "banana" }),
      ],
      6,
      seeded(7),
    );

    expect(items).toHaveLength(2);
    expect(items?.[0]?.pairId).toBe("apple");
    expect(items?.[1]?.pairId).toBe("apple");
    expect(items?.[0]?.answer).toEqual(expect.arrayContaining(["m1", "m2"]));
    expect(items?.[1]?.answer).toEqual(items?.[0]?.answer);
    expect(items?.[0]?.image).toBe("🍎");
  });

  it("uses custom questions before packed content and caps younger bands", () => {
    const bank = Array.from({ length: 9 }, (_, index) =>
      question({
        id: `q${index + 1}`,
        prompt: `Question ${index + 1}`,
        answer: JSON.stringify(`answer ${index + 1}`),
      }),
    );

    const young = generatePayload(
      { engine: "choice-quiz", count: 9, band: "5-7", gameType: "rhyme", bank },
      seeded(8),
    );
    expect(young.items).toHaveLength(4);
    expect(young.items.every((item) => item.itemId.startsWith("q"))).toBe(true);

    const older = generatePayload(
      { engine: "choice-quiz", count: 9, band: "8-11", gameType: "rhyme", bank },
      seeded(9),
    );
    expect(older.items).toHaveLength(8);
  });

  it("falls back to generated content when every bank row is unusable", () => {
    const payload = generatePayload(
      {
        engine: "choice-quiz",
        count: 6,
        band: "8-11",
        gameType: "rhyme",
        bank: [question({ id: "bad", prompt: "Bad row", answer: JSON.stringify(["not", "a", "string"]) })],
      },
      seeded(10),
    );
    expect(payload.items.length).toBeGreaterThan(0);
    expect(payload.items.every((item) => item.itemId.startsWith("r"))).toBe(true);
  });
});

describe("developer game question form", () => {
  const base = {
    gameId: "game-rhyme-time",
    prompt: "Which word rhymes with cat?",
    answer: JSON.stringify("hat"),
  };

  it("accepts a plain choice question", () => {
    const result = gameQuestionSchema.safeParse({
      ...base,
      choices: JSON.stringify(["hat", "dog"]),
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.position).toBe(0);
      expect(result.data.isActive).toBe(true);
    }
  });

  it("accepts an ordered question with a sequence answer", () => {
    expect(
      gameQuestionSchema.safeParse({
        ...base,
        ordered: true,
        answer: JSON.stringify(["Wake up", "Eat breakfast"]),
      }).success,
    ).toBe(true);
  });

  it("rejects malformed JSON, bad arrays and ordered scalar answers", () => {
    expect(gameQuestionSchema.safeParse({ ...base, answer: "{ broken" }).success).toBe(false);
    expect(gameQuestionSchema.safeParse({ ...base, answer: JSON.stringify(6) }).success).toBe(false);
    expect(gameQuestionSchema.safeParse({ ...base, answer: JSON.stringify(["only one"]) }).success).toBe(false);
    expect(gameQuestionSchema.safeParse({ ...base, choices: JSON.stringify("hat") }).success).toBe(false);
    expect(gameQuestionSchema.safeParse({ ...base, choices: JSON.stringify(["hat"]) }).success).toBe(false);
    expect(gameQuestionSchema.safeParse({ ...base, ordered: true }).success).toBe(false);
  });

  it("documents the bank fields in the developer Games admin", () => {
    const config = resourceConfigs.gameQuestions;
    expect(config.api).toBe("/api/developer/gameQuestions");
    const gameField = config.fields.find((field) => field.name === "gameId");
    expect(gameField).toMatchObject({
      type: "select",
      required: true,
      optionsEndpoint: "/api/developer/games",
      optionsLabelKey: "title",
    });
    const answerField = config.fields.find((field) => field.name === "answer");
    expect(answerField?.help).toContain("never sent to the browser");
  });
});
