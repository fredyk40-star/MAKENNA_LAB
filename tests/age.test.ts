import { describe, expect, it } from "vitest";

import { ageGroupForAge, calculateAgeYears, yearsAgoIso } from "@/lib/parent/age";

describe("calculateAgeYears", () => {
  const today = new Date("2026-11-29T12:00:00Z");

  it("counts a birthday that has already happened this year", () => {
    expect(calculateAgeYears("2016-05-01", today)).toBe(10);
  });

  it("does not count a birthday later this year", () => {
    expect(calculateAgeYears("2016-12-01", today)).toBe(9);
  });

  it("treats the birthday itself as the completed year", () => {
    expect(calculateAgeYears("2016-11-29", today)).toBe(10);
  });
});

describe("ageGroupForAge", () => {
  it("maps the policy boundaries to the expected bands", () => {
    expect(ageGroupForAge(4).code).toBe("kg1");
    expect(ageGroupForAge(5).code).toBe("little_explorers");
    expect(ageGroupForAge(7).code).toBe("little_explorers");
    expect(ageGroupForAge(8).code).toBe("young_discoverers");
    expect(ageGroupForAge(11).code).toBe("young_discoverers");
    expect(ageGroupForAge(12).code).toBe("future_innovators");
    expect(ageGroupForAge(15).code).toBe("future_innovators");
  });

  it("flags ages outside the supported range for administrator policy", () => {
    expect(ageGroupForAge(3).code).toBe("custom_learner");
    expect(ageGroupForAge(20).code).toBe("custom_learner");
  });
});

describe("yearsAgoIso", () => {
  it("formats the date as a YYYY-MM-DD string", () => {
    expect(yearsAgoIso(10, new Date("2026-11-29T00:00:00Z"))).toBe("2016-11-29");
  });
});
