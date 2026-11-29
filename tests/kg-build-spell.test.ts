import { describe, expect, it } from "vitest";

import {
  buildBuildSpellSession,
  buildSpellTopicIndexes,
  kgBuildSpellQuizCode,
  kgBuildSpellSeedQuizzes,
} from "@/lib/kg/build-spell";
import { KG_LEVELS } from "@/lib/kg/curriculum";

describe("KG Build & Spell sessions", () => {
  it("only builds KG2 sessions for ready topics", () => {
    expect(buildSpellTopicIndexes("kg1", "language-literacy")).toEqual([]);
    expect(buildBuildSpellSession("kg1", "language-literacy", 3)).toBeNull();

    const indexes = buildSpellTopicIndexes("kg2", "language-literacy");
    expect(indexes.length).toBeGreaterThan(0);
    const session = buildBuildSpellSession("kg2", "language-literacy", indexes[0]!);
    expect(session).not.toBeNull();
    expect(session).toEqual(buildBuildSpellSession("kg2", "language-literacy", indexes[0]!));
    expect(session!.title).toBe(
      `Build & Spell · ${KG_LEVELS.kg2.areas[0]!.topics[indexes[0]!]}`,
    );
  });

  it("returns null for unknown areas and invalid indexes", () => {
    expect(buildBuildSpellSession("kg2", "missing-area", 0)).toBeNull();
    expect(buildBuildSpellSession("kg2", "language-literacy", -1)).toBeNull();
    expect(buildBuildSpellSession("kg2", "language-literacy", 999)).toBeNull();
    expect(buildBuildSpellSession("kg2", "language-literacy", 1.5)).toBeNull();
  });

  it("uses unique round ids and ordered, non-empty tiles", () => {
    for (const area of KG_LEVELS.kg2.areas) {
      for (const index of buildSpellTopicIndexes("kg2", area.id)) {
        const session = buildBuildSpellSession("kg2", area.id, index)!;
        const roundIds = new Set<string>();
        for (const item of session.rounds) {
          expect(roundIds.has(item.id)).toBe(false);
          roundIds.add(item.id);
          expect(item.word.trim().length).toBeGreaterThan(0);
          expect(item.hint.trim().length).toBeGreaterThan(0);
          expect(item.tiles.length).toBeGreaterThan(1);
          expect(item.tiles.map((tile) => tile.position)).toEqual(
            item.tiles.map((_, position) => position + 1),
          );
          expect(item.tiles.map((tile) => tile.value).join("")).toBe(item.word);
          expect(new Set(item.tiles.map((tile) => tile.value)).size).toBe(item.tiles.length);
          for (const tile of item.tiles) {
            expect(tile.value.trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe("KG Build & Spell catalog seed", () => {
  it("uses stable, short quiz codes", () => {
    const code = kgBuildSpellQuizCode("kg2", "language-literacy", 2);
    expect(code).toMatch(/^kg-bs-kg2-lang-2$/);
    expect(code.length).toBeLessThanOrEqual(36);
    expect(kgBuildSpellQuizCode("kg2", "language-literacy", 2)).toBe(code);
    expect(kgBuildSpellQuizCode("kg2", "mathematics", 2)).not.toBe(code);
  });

  it("creates gradeable matching rows with DB-held answers", () => {
    const quizzes = kgBuildSpellSeedQuizzes();
    expect(quizzes.length).toBeGreaterThan(0);

    const quizIds = new Set<string>();
    const codes = new Set<string>();
    const questionIds = new Set<string>();

    for (const quiz of quizzes) {
      expect(quizIds.has(quiz.id)).toBe(false);
      quizIds.add(quiz.id);
      expect(codes.has(quiz.code)).toBe(false);
      codes.add(quiz.code);
      expect(quiz.code.length).toBeLessThanOrEqual(36);
      expect(quiz.minAge).toBe(5);
      expect(quiz.maxAge).toBe(6);
      expect(quiz.title).toBe(`Build & Spell · ${quiz.topic}`);
      expect(quiz.questions.length).toBeGreaterThan(0);

      const session = buildBuildSpellSession(quiz.levelId, quiz.areaId, quiz.topicIndex)!;
      expect(quiz.questions.length).toBe(session.rounds.length);

      quiz.questions.forEach((question, questionIndex) => {
        expect(questionIds.has(question.id)).toBe(false);
        questionIds.add(question.id);
        expect(question.questionType).toBe("matching");
        expect(question.marks).toBe(1);
        expect(question.prompt.length).toBeGreaterThan(0);
        expect(question.explanation.length).toBeGreaterThan(0);

        const round = session.rounds[questionIndex]!;
        expect(question.matches).toEqual(
          round.tiles.map((tile, index) => ({
            promptText: ["First tile", "Second tile", "Third tile", "Fourth tile", "Fifth tile"][
              index
            ]!,
            answerText: tile.value,
          })),
        );
        expect(question.matches.every((pair) => pair.answerText.length > 0)).toBe(true);
      });
    }
  });
});
