import { describe, expect, it } from "vitest";

import { resourceConfigs } from "@/lib/developer/ui-config";

function fieldOf(key: string, name: string) {
  const config = resourceConfigs[key];
  const field = config.fields.find((item) => item.name === name);
  expect(field, `Expected ${key} to define a field named ${name}`).toBeDefined();
  return field as NonNullable<(typeof config.fields)[number]>;
}

describe("developer curriculum taxonomy management", () => {
  it("requires an education level dropdown for school classes instead of free-text IDs", () => {
    const field = fieldOf("classes", "educationLevelId");
    expect(field.type).toBe("select");
    expect(field.required).toBe(true);
    expect(field.optionsEndpoint).toBe("/api/developer/educationLevels");
  });

  it("requires a curriculum version dropdown for subjects", () => {
    const field = fieldOf("subjects", "curriculumId");
    expect(field.type).toBe("select");
    expect(field.required).toBe(true);
    expect(field.optionsEndpoint).toBe("/api/developer/curriculum");
  });

  it("requires parent selects up the curriculum chain", () => {
    expect(fieldOf("curriculumSubjects", "curriculumId").required).toBe(true);
    expect(fieldOf("curriculumSubjects", "subjectId").required).toBe(true);
    expect(fieldOf("strands", "curriculumSubjectId").required).toBe(true);
    expect(fieldOf("subStrands", "strandId").required).toBe(true);
    expect(fieldOf("contentStandards", "subStrandId").required).toBe(true);
    expect(fieldOf("curriculumIndicators", "contentStandardId").required).toBe(true);
    expect(fieldOf("learningObjectives", "curriculumIndicatorId").required).toBe(true);
  });

  it("keeps identifiers server-generated UUIDs with required code and name fields", () => {
    expect(fieldOf("educationLevels", "code").required).toBe(true);
    expect(fieldOf("educationLevels", "name").required).toBe(true);
    expect(fieldOf("classes", "code").required).toBe(true);
    expect(fieldOf("classes", "name").required).toBe(true);
  });
});
