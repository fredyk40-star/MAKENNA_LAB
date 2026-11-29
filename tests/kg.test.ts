import { describe, expect, it } from "vitest";

import { kgModesForLevel } from "@/lib/kg/activity-modes";
import {
  KG_LEVELS,
  getKgLevel,
  isKgPlacement,
  kgAgeGroupForClassId,
  kgLevelForClassId,
  kgLevelFromLabel,
} from "@/lib/kg/curriculum";

describe("KG curriculum registry", () => {
  it("keeps KG1 and KG2 as distinct levels with different topics", () => {
    expect(getKgLevel("kg1").classId).toBe("class-kg1");
    expect(getKgLevel("kg2").classId).toBe("class-kg2");
    expect(KG_LEVELS.kg1.areas.length).toBeGreaterThan(0);
    expect(KG_LEVELS.kg2.areas.length).toBeGreaterThan(0);
    expect(KG_LEVELS.kg1.areas[0].topics).not.toEqual(KG_LEVELS.kg2.areas[0].topics);
  });

  it("keeps area ids and topic labels unique within each level", () => {
    for (const level of Object.values(KG_LEVELS)) {
      const areaIds = level.areas.map((area) => area.id);
      expect(new Set(areaIds).size).toBe(areaIds.length);
      for (const area of level.areas) {
        expect(area.topics.length).toBeGreaterThan(0);
        expect(new Set(area.topics).size).toBe(area.topics.length);
      }
    }
  });
});

describe("KG activity modes", () => {
  it("gives KG2 speaking and spelling modes while KG1 stays concrete", () => {
    const kg1 = kgModesForLevel("kg1").map((mode) => mode.id);
    const kg2 = kgModesForLevel("kg2").map((mode) => mode.id);
    expect(kg1).not.toContain("pronounce_speak");
    expect(kg1).not.toContain("build_spell");
    expect(kg2).toContain("pronounce_speak");
    expect(kg2).toContain("build_spell");
    expect(kg2.length).toBe(6);
  });
});

describe("KG placement helpers", () => {
  it("maps seeded class ids", () => {
    expect(kgLevelForClassId("class-kg1")).toBe("kg1");
    expect(kgLevelForClassId("class-kg2")).toBe("kg2");
    expect(kgLevelForClassId("class-basic1")).toBeNull();
    expect(kgLevelForClassId(null)).toBeNull();
  });

  it("maps parent-entered class labels", () => {
    expect(kgLevelFromLabel("KG1")).toBe("kg1");
    expect(kgLevelFromLabel("kg 2")).toBe("kg2");
    expect(kgLevelFromLabel("Kindergarten 1")).toBe("kg1");
    expect(kgLevelFromLabel("Basic 4")).toBeNull();
  });

  it("resolves the age-group presentation for a KG class", () => {
    expect(kgAgeGroupForClassId("class-kg1")?.code).toBe("kg1");
    expect(kgAgeGroupForClassId("class-kg2")?.code).toBe("kg2");
  });

  it("recognises only explicit KG placements", () => {
    expect(isKgPlacement("class-kg1", "Basic 4")).toBe(true);
    expect(isKgPlacement(null, "KG2")).toBe(true);
    expect(isKgPlacement("class-basic1", "Basic 1")).toBe(false);
    expect(isKgPlacement(undefined, undefined)).toBe(false);
  });
});
