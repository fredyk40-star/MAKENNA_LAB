import { describe, expect, it } from "vitest";

import {
  buildGamificationCatalog,
  SUPPORTED_REWARD_ACTION_KEYS,
} from "@/lib/gamification/catalog";
import {
  parseRewardCriteria,
  rewardCriteriaMet,
  type RewardActivitySnapshot,
} from "@/lib/gamification/criteria";

const subjects = [
  { id: "subject-mathematics", code: "mathematics", name: "Mathematics" },
  { id: "subject-science-stem", code: "science-stem", name: "Science & STEM" },
  { id: "subject-language-literacy", code: "language-literacy", name: "Language & Literacy" },
  { id: "subject-creative-arts", code: "creative-arts", name: "Creative Arts" },
  { id: "subject-music-rhythm", code: "music-rhythm", name: "Music & Rhythm" },
  { id: "subject-social-studies", code: "social-studies", name: "Social Studies" },
];

const ageGroups = [
  { code: "little_explorers", name: "Little Explorers", minAge: 5, maxAge: 7 },
  { code: "young_discoverers", name: "Young Discoverers", minAge: 8, maxAge: 11 },
  { code: "future_innovators", name: "Future Innovators", minAge: 12, maxAge: 15 },
];

const activity: RewardActivitySnapshot = {
  lessonCount: 6,
  lessonCountBySubject: new Map([["subject-mathematics", 4], ["subject-science-stem", 2]]),
  quizCount: 3,
  quizCountBySubject: new Map([["subject-mathematics", 1], ["subject-science-stem", 2]]),
  perfectScoreCount: 1,
  perfectScoreCountBySubject: new Map([["subject-mathematics", 1]]),
  gameCount: 2,
  streak: 3,
  xpTotal: 120,
};

describe("gamification catalog", () => {
  it("generates more than 500 unique achievement and badge records", () => {
    const catalog = buildGamificationCatalog(subjects, ageGroups);
    const records = [...catalog.achievements, ...catalog.badges];

    expect(catalog.achievements).toHaveLength(270);
    expect(catalog.badges).toHaveLength(270);
    expect(new Set(records.map((record) => record.code)).size).toBe(540);
  });

  it("only seeds reward actions used by the app", () => {
    expect(SUPPORTED_REWARD_ACTION_KEYS).toEqual([
      "lesson_complete",
      "quiz_pass",
      "game_session",
      "game_perfect",
      "daily_challenge",
      "badge",
      "achievement",
    ]);
  });
});

describe("reward criteria", () => {
  it("requires the threshold in the specified subject, not just overall activity", () => {
    const criteria = parseRewardCriteria({
      type: "lesson_count",
      threshold: 3,
      subjectId: "subject-mathematics",
      subjectName: "Mathematics",
    });

    expect(rewardCriteriaMet(criteria, activity)).toBe(true);
    expect(rewardCriteriaMet({ ...criteria, subjectId: "subject-science-stem" }, activity)).toBe(false);
  });

  it("supports subject-specific quiz and perfect-score milestones", () => {
    expect(rewardCriteriaMet({
      type: "quiz_count",
      threshold: 2,
      subjectId: "subject-science-stem",
    }, activity)).toBe(true);
    expect(rewardCriteriaMet({
      type: "perfect_score",
      threshold: 1,
      subjectId: "subject-mathematics",
    }, activity)).toBe(true);
    expect(rewardCriteriaMet({ type: "perfect_score", threshold: 1, subjectId: "subject-science-stem" }, activity))
      .toBe(false);
  });

  it("keeps global criteria and rejects unknown criteria", () => {
    expect(rewardCriteriaMet({ type: "game_count", threshold: 2 }, activity)).toBe(true);
    expect(rewardCriteriaMet({ type: "unknown", threshold: 1 }, activity)).toBe(false);
    expect(rewardCriteriaMet(parseRewardCriteria(null), activity)).toBe(false);
  });
});
