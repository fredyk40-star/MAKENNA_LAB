import { describe, expect, it } from "vitest";

import {
  getCurrentStreakForToday,
  isDailyMissionComplete,
} from "../src/lib/daily-learning";

describe("daily learning status", () => {
  it("keeps a streak active today or when the last activity was yesterday", () => {
    expect(getCurrentStreakForToday({ currentStreak: 4, lastActivityDate: "2026-06-17" }, "2026-06-18")).toBe(4);
    expect(getCurrentStreakForToday({ currentStreak: 4, lastActivityDate: "2026-06-18" }, "2026-06-18")).toBe(4);
  });

  it("clears the displayed streak after a full missed day", () => {
    expect(getCurrentStreakForToday({ currentStreak: 4, lastActivityDate: "2026-06-16" }, "2026-06-18")).toBe(0);
    expect(getCurrentStreakForToday(undefined, "2026-06-18")).toBe(0);
  });

  it("marks the mission complete only when its quiz was saved today", () => {
    expect(isDailyMissionComplete(new Date("2026-06-18T23:59:00.000Z"), "2026-06-18")).toBe(true);
    expect(isDailyMissionComplete(new Date("2026-06-17T23:59:00.000Z"), "2026-06-18")).toBe(false);
    expect(isDailyMissionComplete(undefined, "2026-06-18")).toBe(false);
  });
});
