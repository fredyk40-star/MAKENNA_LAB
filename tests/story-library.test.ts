import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getStory, listStories } from "@/lib/stories/data";

describe("story library data", () => {
  it("loads original and imported stories with valid quiz answers and local assets", async () => {
    const stories = await listStories();

    expect(stories).toHaveLength(30);
    const importedIds = [
      "everyone-eats",
      "my-home",
      "rain",
      "the-little-goat",
      "the-lost-doll-with-audio-1",
    ];
    expect(stories.filter((story) => !importedIds.includes(story.id))).toHaveLength(25);
    for (const story of stories) {
      for (const page of story.pages) {
        expect(page.image).toMatch(/^\/(?:images\/.+\.png|stories\/.+\.(?:png|jpe?g))$/);
        expect(existsSync(path.join(process.cwd(), "public", page.image.slice(1)))).toBe(true);
        if (page.audio) {
          expect(page.audio).toMatch(/^\/stories\/audio\/.+\.mp3$/);
          expect(existsSync(path.join(process.cwd(), "public", page.audio.slice(1)))).toBe(true);
        }
      }
      for (const question of story.questions) {
        expect(question.options).toContain(question.answer);
      }
    }

    for (const id of importedIds) {
      const story = stories.find((item) => item.id === id);
      expect(story?.pages.length).toBeGreaterThanOrEqual(3);
      expect(story?.questions.length).toBeGreaterThanOrEqual(3);
      expect(story?.questions.length).toBeLessThanOrEqual(5);
      expect(story?.attribution?.license).toMatch(/^CC BY 4\.0/);
    }
    expect(stories.find((story) => story.id === "rain")?.pages[0]?.text)
      .toBe("I enjoy playing with water.");
    expect(stories.find((story) => story.id === "the-lost-doll-with-audio-1")?.pages[0]?.text)
      .toBe("This is Abi.");
  });

  it("returns null for invalid or unknown story IDs", async () => {
    await expect(getStory("../package")).resolves.toBeNull();
    await expect(getStory("missing-story")).resolves.toBeNull();
  });
});
