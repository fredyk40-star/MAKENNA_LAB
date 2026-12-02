import { describe, expect, it } from "vitest";

import {
  DAILY_LEARNING_CSV_TEMPLATE,
  parseDailyLearningCatalogCsv,
} from "@/lib/daily-learning-catalog";

describe("daily learning catalog CSV", () => {
  it("parses a starter CSV with valid child routes and age ranges", () => {
    const result = parseDailyLearningCatalogCsv(DAILY_LEARNING_CSV_TEMPLATE);

    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toMatchObject({
      code: "abc-letter-sound-001",
      world: "abc_world",
      minAge: 5,
      maxAge: 8,
    });
  });

  it("rejects duplicate codes and routes outside the child portal", () => {
    const result = parseDailyLearningCatalogCsv([
      "code,world,title,description,href,min_age,max_age",
      "same-code,abc_world,First,Practice a letter.,/child/abc-learning,5,8",
      "same-code,number_world,Second,Count some things.,https://example.com,5,8",
    ].join("\n"));

    expect(result.rows).toHaveLength(1);
    expect(result.errors).toEqual([
      { row: 3, message: "Check code uniqueness, world, title, description, child route and age range." },
    ]);
  });

  it("requires the exact import header", () => {
    const result = parseDailyLearningCatalogCsv("title,description\nTask,Do something");
    expect(result.rows).toEqual([]);
    expect(result.errors[0]?.row).toBe(1);
  });

  it("parses a catalog larger than 100,000 activities", () => {
    const rows = Array.from({ length: 100_001 }, (_, index) =>
      `science-task-${index},our_world_science,Observe something,Explore the world.,/child/discovery,6,12`,
    );
    const result = parseDailyLearningCatalogCsv([
      "code,world,title,description,href,min_age,max_age",
      ...rows,
    ].join("\n"));

    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(100_001);
  });
});
