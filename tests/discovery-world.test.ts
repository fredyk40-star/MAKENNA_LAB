import { describe, expect, it } from "vitest";

import { DISCOVERY_WORLD_TOPICS } from "@/constants/discovery-world";
import { isCorrectDiscoveryAnswer } from "@/lib/discovery-world";

describe("Discovery World content", () => {
  it("covers the child portal's four Our World learning themes", () => {
    expect(DISCOVERY_WORLD_TOPICS.map((topic) => topic.id)).toEqual([
      "animals-plants",
      "weather-watch",
      "healthy-habits",
      "transport-community",
    ]);
  });

  it("provides facts and a valid check-your-learning question for every topic", () => {
    for (const topic of DISCOVERY_WORLD_TOPICS) {
      expect(topic.facts.length).toBeGreaterThanOrEqual(3);
      expect(topic.question.choices.length).toBeGreaterThanOrEqual(3);
      expect(topic.question.choices).toContain(topic.question.answer);
      expect(topic.question.explanation.length).toBeGreaterThan(0);
    }
  });

  it("accepts only the correct answer for a known discovery topic", () => {
    expect(isCorrectDiscoveryAnswer("animals-plants", "A mango tree")).toBe(true);
    expect(isCorrectDiscoveryAnswer("animals-plants", "A goat")).toBe(false);
    expect(isCorrectDiscoveryAnswer("unknown", "A mango tree")).toBe(false);
  });
});
