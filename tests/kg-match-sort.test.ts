import { describe, expect, it } from "vitest";

import { KG_LEVELS } from "@/lib/kg/curriculum";
import {
  buildMatchSortSession,
  kgMatchSortQuizCode,
  kgMatchSortSeedQuizzes,
  matchSortTopicIndexes,
} from "@/lib/kg/match-sort";

describe("KG Match & Sort sessions", () => {
  it("builds a deterministic session for a ready topic", () => {
    const topicIndex = matchSortTopicIndexes("kg1", "language-literacy")[0]!;
    const first = buildMatchSortSession("kg1", "language-literacy", topicIndex);
    const second = buildMatchSortSession("kg1", "language-literacy", topicIndex);
    expect(first).not.toBeNull();
    expect(first).toEqual(second);
    expect(first!.title).toBe(`Match & Sort · ${KG_LEVELS.kg1.areas[0]!.topics[topicIndex]}`);
    expect(first!.rounds.length).toBeGreaterThan(0);
    expect(first!.rounds.every((item) => item.pairs.length >= 2)).toBe(true);
  });

  it("returns null for unknown areas, topics and invalid indexes", () => {
    expect(buildMatchSortSession("kg1", "missing-area", 0)).toBeNull();
    expect(buildMatchSortSession("kg1", "language-literacy", -1)).toBeNull();
    expect(buildMatchSortSession("kg1", "language-literacy", 999)).toBeNull();
    expect(buildMatchSortSession("kg1", "language-literacy", 1.5)).toBeNull();
  });

  it("only exposes indexes that have reviewed pairs", () => {
    for (const levelId of ["kg1", "kg2"] as const) {
      for (const area of KG_LEVELS[levelId].areas) {
        for (const index of matchSortTopicIndexes(levelId, area.id)) {
          expect(buildMatchSortSession(levelId, area.id, index)).not.toBeNull();
        }
      }
    }
  });

  it("uses short stable codes and IDs within schema limits", () => {
    const quizzes = kgMatchSortSeedQuizzes();
    expect(quizzes.length).toBeGreaterThan(0);
    const ids = new Set<string>();
    for (const quiz of quizzes) {
      expect(quiz.code).toBe(kgMatchSortQuizCode(quiz.levelId, quiz.areaId, quiz.topicIndex));
      expect(quiz.code).toMatch(/^[a-z0-9-]+$/);
      expect(quiz.code.length).toBeLessThanOrEqual(60);
      expect(quiz.id.length).toBeLessThanOrEqual(36);
      expect(ids.has(quiz.id)).toBe(false);
      ids.add(quiz.id);

      const questionIds = new Set<string>();
      for (const question of quiz.questions) {
        expect(question.id.length).toBeLessThanOrEqual(36);
        expect(questionIds.has(question.id)).toBe(false);
        questionIds.add(question.id);

        const prompts = new Set(question.matches.map((pair) => pair.promptText.trim().toLowerCase().replace(/\s+/g, " ")));
        expect(prompts.size).toBe(question.matches.length);
        expect(question.matches.length).toBeGreaterThanOrEqual(2);
        expect(question.matches.length).toBeLessThanOrEqual(10);
        for (const pair of question.matches) {
          expect(pair.promptText.trim().length).toBeGreaterThan(0);
          expect(pair.answerText.trim().length).toBeGreaterThan(0);
          expect(pair.promptText.length).toBeLessThanOrEqual(500);
          expect(pair.answerText.length).toBeLessThanOrEqual(500);
          expect(`${question.id}-m${question.matches.indexOf(pair) + 1}`.length).toBeLessThanOrEqual(36);
        }
      }
    }
  });

  it("uses matching questions and correct KG age bands", () => {
    for (const quiz of kgMatchSortSeedQuizzes()) {
      expect(quiz.questions.every((item) => item.questionType === "matching")).toBe(true);
      if (quiz.levelId === "kg1") {
        expect([quiz.minAge, quiz.maxAge]).toEqual([4, 5]);
      } else {
        expect([quiz.minAge, quiz.maxAge]).toEqual([5, 6]);
      }
    }
  });
});
