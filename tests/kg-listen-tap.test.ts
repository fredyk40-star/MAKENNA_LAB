import { describe, expect, it } from "vitest";

import { KG_LEVELS } from "@/lib/kg/curriculum";
import {
  buildListenTapSession,
  kgListenTapQuizCode,
  kgListenTapSeedQuizzes,
  listenTapTopicIndexes,
} from "@/lib/kg/listen-tap";

describe("KG Listen & Tap sessions", () => {
  it("builds a deterministic session for a ready topic", () => {
    const first = buildListenTapSession("kg1", "language-literacy", 0);
    const second = buildListenTapSession("kg1", "language-literacy", 0);
    expect(first).not.toBeNull();
    expect(first).toEqual(second);
    expect(first!.title).toBe(`Listen & Tap · ${KG_LEVELS.kg1.areas[0]!.topics[0]}`);
    expect(first!.rounds.length).toBeGreaterThan(0);
  });

  it("returns null for unknown areas, topics and negative indexes", () => {
    expect(buildListenTapSession("kg1", "missing-area", 0)).toBeNull();
    expect(buildListenTapSession("kg1", "language-literacy", -1)).toBeNull();
    expect(buildListenTapSession("kg1", "language-literacy", 999)).toBeNull();
  });

  it("builds a phonics sound group session from the new blueprint topic", () => {
    const session = buildListenTapSession("kg2", "language-literacy", 9);
    expect(session).not.toBeNull();
    expect(session!.rounds).toHaveLength(3);
    expect(session!.rounds.map((item) => item.prompt)).toEqual([
      "Tap the word cake.",
      "The sounds S, H, E make which word?",
      "The sounds F, L, A make which word?",
    ]);
    expect(kgListenTapQuizCode("kg2", "language-literacy", 9)).toBe("kg-lt-kg2-lang-9");
  });

  it("builds long vowel and cluster phonics sessions from the new blueprint topics", () => {
    const longVowels = buildListenTapSession("kg2", "language-literacy", 10);
    expect(longVowels).not.toBeNull();
    expect(longVowels!.rounds).toHaveLength(3);
    expect(longVowels!.rounds.map((item) => item.prompt)).toEqual([
      "Tap the word rain.",
      "Tap the word moon.",
      "Tap the word tree.",
    ]);
    expect(kgListenTapQuizCode("kg2", "language-literacy", 10)).toBe("kg-lt-kg2-lang-10");

    const clusters = buildListenTapSession("kg2", "language-literacy", 11);
    expect(clusters).not.toBeNull();
    expect(clusters!.rounds).toHaveLength(2);
    expect(clusters!.rounds.map((item) => item.prompt)).toEqual([
      "The sounds S, T, R make which word?",
      "The sounds C, L, A make which word?",
    ]);
    expect(kgListenTapQuizCode("kg2", "language-literacy", 11)).toBe("kg-lt-kg2-lang-11");

    const kg1Phonics = buildListenTapSession("kg1", "language-literacy", 8);
    expect(kg1Phonics).not.toBeNull();
    expect(kg1Phonics!.rounds).toHaveLength(2);
    expect(kg1Phonics!.rounds.map((item) => item.prompt)).toEqual([
      "The sounds S, H make which word?",
      "The sounds C, A, T make which word?",
    ]);
    expect(kgListenTapQuizCode("kg1", "language-literacy", 8)).toBe("kg-lt-kg1-lang-8");
  });

  it("only exposes indexes that have an activity", () => {
    for (const level of Object.values(KG_LEVELS)) {
      for (const area of level.areas) {
        const indexes = listenTapTopicIndexes(level.id, area.id);
        expect(new Set(indexes).size).toBe(indexes.length);
        for (const index of indexes) {
          expect(buildListenTapSession(level.id, area.id, index)).not.toBeNull();
        }
      }
    }
  });
});

describe("KG Listen & Tap catalog seed", () => {
  const quizzes = kgListenTapSeedQuizzes();

  it("creates unique codes and ids linked to real blueprint topics", () => {
    expect(quizzes.length).toBeGreaterThan(0);
    expect(new Set(quizzes.map((quiz) => quiz.code)).size).toBe(quizzes.length);
    expect(new Set(quizzes.map((quiz) => quiz.id)).size).toBe(quizzes.length);
    for (const quiz of quizzes) {
      const area = KG_LEVELS[quiz.levelId].areas.find((item) => item.id === quiz.areaId);
      expect(area?.topics[quiz.topicIndex]).toBe(quiz.topic);
      expect(quiz.code).toBe(kgListenTapQuizCode(quiz.levelId, quiz.areaId, quiz.topicIndex));
      expect(quiz.id.length).toBeLessThanOrEqual(36);
      expect(quiz.code.length).toBeLessThanOrEqual(60);
      for (const question of quiz.questions) {
        expect(question.id.length).toBeLessThanOrEqual(36);
        for (const option of question.options) {
          expect(option.id.length).toBeLessThanOrEqual(36);
        }
      }
    }
  });

  it("keeps age bounds inside the KG bands", () => {
    for (const quiz of quizzes) {
      if (quiz.levelId === "kg1") expect([quiz.minAge, quiz.maxAge]).toEqual([4, 5]);
      else expect([quiz.minAge, quiz.maxAge]).toEqual([5, 6]);
    }
  });

  it("gives every question exactly one correct option and no duplicates", () => {
    for (const quiz of quizzes) {
      expect(quiz.questions.length).toBeGreaterThan(0);
      for (const question of quiz.questions) {
        expect(question.prompt.trim()).not.toBe("");
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.options.filter((option) => option.isCorrect)).toHaveLength(1);
        expect(new Set(question.options.map((option) => option.content)).size).toBe(question.options.length);
        expect(new Set(question.options.map((option) => option.id)).size).toBe(question.options.length);
      }
    }
  });
});
