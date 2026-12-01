import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getStory, listStories } from "@/lib/stories/data";

describe("story library data", () => {
  it("loads all 25 stories with valid quiz answers and local assets", async () => {
    const stories = await listStories();

    expect(stories).toHaveLength(25);
    for (const story of stories) {
      expect(story.pages).toHaveLength(3);
      for (const page of story.pages) {
        expect(page.image).toMatch(/^\/images\/.+\.png$/);
        expect(page.audio).toMatch(/^\/stories\/audio\/.+\.mp3$/);
        expect(existsSync(path.join(process.cwd(), "public", page.image.slice(1)))).toBe(true);
        expect(existsSync(path.join(process.cwd(), "public", page.audio!.slice(1)))).toBe(true);
      }
      for (const question of story.questions) {
        expect(question.options).toContain(question.answer);
      }
    }
  });

  it("returns null for invalid or unknown story IDs", async () => {
    await expect(getStory("../package")).resolves.toBeNull();
    await expect(getStory("missing-story")).resolves.toBeNull();
  });
});
