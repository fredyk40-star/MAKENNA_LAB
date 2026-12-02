import { describe, expect, it } from "vitest";

import {
  STORY_PAGE_DWELL_MS,
  estimateNarrationMs,
  nextStoryPageIndex,
  previousStoryPageIndex,
  storyWords,
  wordIndexForCharIndex,
  wordIndexForProgress,
} from "@/lib/stories/narration";

describe("story narration helpers", () => {
  it("splits page text into words", () => {
    expect(storyWords("  Abena saw one bright star. ")).toEqual(["Abena", "saw", "one", "bright", "star."]);
    expect(storyWords("   ")).toEqual([]);
  });

  it("estimates a calm reading pace with a minimum page time", () => {
    expect(estimateNarrationMs("Hi")).toBeGreaterThanOrEqual(2_200);
    expect(estimateNarrationMs("word ".repeat(60))).toBeGreaterThan(
      estimateNarrationMs("word ".repeat(10)),
    );
  });

  it("maps playback progress to the word being spoken", () => {
    const words = ["one", "two", "three", "four"];
    expect(wordIndexForProgress(words, 0)).toBe(0);
    expect(wordIndexForProgress(words, 0.5)).toBe(2);
    expect(wordIndexForProgress(words, 1)).toBe(3);
    expect(wordIndexForProgress(words, 2)).toBe(3);
    expect(wordIndexForProgress(words, -1)).toBe(0);
    expect(wordIndexForProgress([], 0.5)).toBeNull();
  });

  it("maps speech boundary offsets to word indexes", () => {
    const text = "Abena saw one bright star.";
    expect(wordIndexForCharIndex(text, 0)).toBe(0);
    expect(wordIndexForCharIndex(text, text.indexOf("saw"))).toBe(1);
    expect(wordIndexForCharIndex(text, text.indexOf("bright") + 2)).toBe(3);
    expect(wordIndexForCharIndex(text, text.indexOf("star"))).toBe(4);
    expect(wordIndexForCharIndex(text, text.length + 50)).toBe(4);
    expect(wordIndexForCharIndex("   ", 0)).toBeNull();
  });

  it("clamps page navigation at both ends", () => {
    expect(nextStoryPageIndex(0, 3)).toBe(1);
    expect(nextStoryPageIndex(2, 3)).toBe(2);
    expect(previousStoryPageIndex(2, 3)).toBe(1);
    expect(previousStoryPageIndex(0, 3)).toBe(0);
    expect(nextStoryPageIndex(0, 0)).toBe(0);
  });

  it("keeps a quiet dwell after each page", () => {
    expect(STORY_PAGE_DWELL_MS).toBeGreaterThan(0);
  });
});
