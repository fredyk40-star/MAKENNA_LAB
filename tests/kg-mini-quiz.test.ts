import { describe, expect, it } from "vitest";

import { KG_LEVELS } from "@/lib/kg/curriculum";
import {
  buildMiniQuizSession,
  kgMiniQuizQuizCode,
  kgMiniQuizSeedQuizzes,
  miniQuizTopicIndexes,
} from "@/lib/kg/mini-quiz";

describe("KG Mini-Quiz sessions", () => {
  it("builds deterministic sessions for ready KG1 and KG2 topics", () => {
    for (const levelId of ["kg1", "kg2"] as const) {
      for (const area of KG_LEVELS[levelId].areas) {
        const indexes = miniQuizTopicIndexes(levelId, area.id);
        if (!indexes.length) continue;
        const session = buildMiniQuizSession(levelId, area.id, indexes[0]!);
        expect(session).not.toBeNull();
        expect(session).toEqual(buildMiniQuizSession(levelId, area.id, indexes[0]!));
        expect(session!.title).toBe(`Mini-Quiz & Rewards · ${area.topics[indexes[0]!]}`);
      }
    }
    expect(miniQuizTopicIndexes("kg1", "language-literacy").length).toBeGreaterThan(0);
    expect(miniQuizTopicIndexes("kg2", "language-literacy").length).toBeGreaterThan(0);
  });

  it("returns null for unknown areas and invalid indexes", () => {
    expect(buildMiniQuizSession("kg1", "missing-area", 0)).toBeNull();
    expect(buildMiniQuizSession("kg2", "language-literacy", -1)).toBeNull();
    expect(buildMiniQuizSession("kg2", "language-literacy", 999)).toBeNull();
    expect(buildMiniQuizSession("kg2", "language-literacy", 1.5)).toBeNull();
  });

  it("uses unique ids and exactly one correct option per question", () => {
    for (const levelId of ["kg1", "kg2"] as const) {
      for (const area of KG_LEVELS[levelId].areas) {
        for (const index of miniQuizTopicIndexes(levelId, area.id)) {
          const session = buildMiniQuizSession(levelId, area.id, index)!;
          const questionIds = new Set<string>();
          for (const question of session.questions) {
            expect(questionIds.has(question.id)).toBe(false);
            questionIds.add(question.id);
            expect(question.prompt.trim().length).toBeGreaterThan(0);
            expect(question.explanation.trim().length).toBeGreaterThan(0);
            expect(question.questionType).toBe("mcq");
            expect(question.marks).toBe(1);
            expect(question.options.length).toBeGreaterThanOrEqual(2);
            expect(question.options.filter((option) => option.isCorrect)).toHaveLength(1);
            const optionIds = new Set<string>();
            for (const option of question.options) {
              expect(optionIds.has(option.id)).toBe(false);
              optionIds.add(option.id);
              expect(option.content.trim().length).toBeGreaterThan(0);
            }
          }
        }
      }
    }
  });
});

describe("KG Mini-Quiz catalog seed", () => {
  it("uses stable, short quiz codes", () => {
    const code = kgMiniQuizQuizCode("kg2", "language-literacy", 3);
    expect(code).toMatch(/^kg-mq-kg2-lang-3$/);
    expect(code.length).toBeLessThanOrEqual(36);
    expect(kgMiniQuizQuizCode("kg2", "language-literacy", 3)).toBe(code);
    expect(kgMiniQuizQuizCode("kg2", "mathematics", 3)).not.toBe(code);
  });

  it("creates gradeable MCQ rows with DB-held answers", () => {
    const quizzes = kgMiniQuizSeedQuizzes();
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
      expect(quiz.minAge).toBe(quiz.levelId === "kg1" ? 4 : 5);
      expect(quiz.maxAge).toBe(quiz.levelId === "kg1" ? 5 : 6);
      expect(quiz.title).toBe(`Mini-Quiz & Rewards · ${quiz.topic}`);
      expect(quiz.questions.length).toBeGreaterThan(0);

      const session = buildMiniQuizSession(quiz.levelId, quiz.areaId, quiz.topicIndex)!;
      expect(quiz.questions).toEqual(session.questions);

      for (const question of quiz.questions) {
        expect(questionIds.has(question.id)).toBe(false);
        questionIds.add(question.id);
        expect(question.questionType).toBe("mcq");
        expect(question.marks).toBe(1);
        expect(question.options.filter((option) => option.isCorrect)).toHaveLength(1);
      }
    }
  });
});
