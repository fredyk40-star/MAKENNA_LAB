import { describe, expect, it } from "vitest";

import {
  buildNumberSequence,
  calculateNumberAnswer,
  calculateMoneyChange,
  calculateMoneyTotal,
  getEligibleNumberRewardKeys,
  getFollowingWeekday,
  getNumberComparisonSymbol,
  nextNumberInOrder,
} from "@/lib/child-numbers";

describe("number operations", () => {
  it("calculates addition and subtraction with non-negative results", () => {
    expect(calculateNumberAnswer(3, 2, "addition")).toBe(5);
    expect(calculateNumberAnswer(6, 2, "subtraction")).toBe(4);
    expect(calculateNumberAnswer(2, 2, "subtraction")).toBe(0);
  });
});

describe("everyday mathematics", () => {
  it("calculates shop totals and change using whole pesewas", () => {
    expect(calculateMoneyTotal([200, 100])).toBe(300);
    expect(calculateMoneyChange(500, 300)).toBe(200);
    expect(calculateMoneyChange(50, 50)).toBe(0);
  });

  describe("number badge eligibility", () => {
    it("unlocks the number explorer only after all numbers zero through ten are learned", () => {
      const progress = Array.from({ length: 11 }, (_, number) => ({
        activityKey: `learn-number-${number}`,
        completionCount: 1,
        totalPoints: 0,
      }));

      expect(getEligibleNumberRewardKeys(progress)).toContain("number_explorer_0_10");
      expect(getEligibleNumberRewardKeys(progress.slice(1))).not.toContain("number_explorer_0_10");
    });

    it("awards milestone badges at their activity and point thresholds", () => {
      expect(getEligibleNumberRewardKeys([
        { activityKey: "count-objects", completionCount: 5, totalPoints: 5 },
        { activityKey: "number-matching", completionCount: 3, totalPoints: 5 },
        { activityKey: "number-patterns", completionCount: 5, totalPoints: 5 },
        { activityKey: "everyday-money", completionCount: 3, totalPoints: 5 },
      ])).toEqual([
        "counting_champion",
        "ten_frame_master",
        "pattern_detective",
        "cedi_shopper",
        "maths_star",
      ]);
    });
  });

  it("moves through weekdays and wraps from Sunday to Monday", () => {
    expect(getFollowingWeekday(0)).toBe(1);
    expect(getFollowingWeekday(6)).toBe(0);
  });
});

describe("number sequences", () => {
  it("builds skip-counting, forward, and backward sequences", () => {
    expect(buildNumberSequence(2, 2, 5)).toEqual([2, 4, 6, 8, 10]);
    expect(buildNumberSequence(14, 1, 4)).toEqual([14, 15, 16, 17]);
    expect(buildNumberSequence(10, -1, 4)).toEqual([10, 9, 8, 7]);
  });
});

describe("number comparison", () => {
  it("chooses less-than, greater-than, and equals correctly, including zero", () => {
    expect(getNumberComparisonSymbol(3, 5)).toBe("<");
    expect(getNumberComparisonSymbol(8, 2)).toBe(">");
    expect(getNumberComparisonSymbol(0, 0)).toBe("=");
  });
});

describe("number ordering", () => {
  const values = [8, 2, 5, 1];

  it("returns the next smallest number", () => {
    expect(nextNumberInOrder(values, 0, "ascending")).toBe(1);
    expect(nextNumberInOrder(values, 2, "ascending")).toBe(5);
  });

  it("returns the next largest number", () => {
    expect(nextNumberInOrder(values, 0, "descending")).toBe(8);
    expect(nextNumberInOrder(values, 2, "descending")).toBe(2);
  });

  it("returns no target after all values are ordered", () => {
    expect(nextNumberInOrder(values, values.length, "ascending")).toBeUndefined();
  });
});
