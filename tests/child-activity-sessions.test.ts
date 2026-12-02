import { describe, expect, it } from "vitest";

import { childActivitySessionSchemas } from "@/lib/child-activity-sessions";

describe("child activity session validation", () => {
  it("accepts a saved number lesson and rejects invalid range indexes", () => {
    const schema = childActivitySessionSchemas["number-learning"];
    expect(schema.safeParse({ rangeIndex: 4, numberIndex: 8, count: 10, answer: null }).success).toBe(true);
    expect(schema.safeParse({ rangeIndex: 5, numberIndex: 8, count: 10, answer: null }).success).toBe(false);
  });

  it("accepts valid counting questions while constraining saved object assets", () => {
    const schema = childActivitySessionSchemas["count-objects"];
    const state = {
      mode: "compare",
      question: {
        kind: "compare",
        item: { name: "apples", image: "/images/apple.png" },
        left: 7,
        right: 10,
      },
      tapped: [],
      choice: null,
      feedback: "",
    };

    expect(schema.safeParse(state).success).toBe(true);
    expect(schema.safeParse({
      ...state,
      question: { ...state.question, item: { name: "remote", image: "https://example.invalid/image.png" } },
    }).success).toBe(false);
  });

  it("requires resumable quiz questions and validates the answer history", () => {
    const schema = childActivitySessionSchemas["number-practice"];
    const state = {
      topic: "counting",
      length: 5,
      questions: Array.from({ length: 5 }, () => ({
        prompt: "How many mangoes can you see?",
        answer: "3",
        choices: ["3", "2", "4", "5"],
        visual: "🥭 🥭 🥭 ",
      })),
      index: 0,
      answers: [],
      selected: null,
      answered: false,
      finished: false,
      feedback: "",
    };

    expect(schema.safeParse(state).success).toBe(true);
    expect(schema.safeParse({ ...state, questions: [] }).success).toBe(false);
  });

  it("validates story reader positions and answer state", () => {
    const schema = childActivitySessionSchemas["story-reader"];
    const state = {
      storyId: "ama-and-the-rain",
      pageIndex: 2,
      quizMode: true,
      answers: ["A cloud", null],
    };

    expect(schema.safeParse(state).success).toBe(true);
    expect(schema.safeParse({ ...state, storyId: "../other-story" }).success).toBe(false);
    expect(schema.safeParse({ ...state, pageIndex: 1000 }).success).toBe(false);
  });

  it("validates Discovery World filters and completed answers", () => {
    const schema = childActivitySessionSchemas["discovery-world"];
    const state = {
      featuredTopicId: "weather-watch",
      featuredAnswer: "An umbrella",
      featuredSaved: true,
      domain: "Weather & Seasons",
      search: "rainbow",
      page: 2,
      expeditionNumber: 42,
      expeditionAnswer: null,
      expeditionSaved: false,
    };

    expect(schema.safeParse(state).success).toBe(true);
    expect(schema.safeParse({ ...state, featuredSaved: true, featuredAnswer: null }).success).toBe(false);
    expect(schema.safeParse({ ...state, domain: "Made-up domain" }).success).toBe(false);
  });
});
