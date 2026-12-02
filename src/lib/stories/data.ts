import "server-only";

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import type { StoryData } from "./types";

const storyIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const pageSchema = z.object({
  pageNumber: z.number().int().positive(),
  image: z.string().regex(
    /^\/(?:images\/[a-z0-9-]+\.png|stories\/[a-z0-9-]+\/(?:source\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpe?g)|images\/page-\d{2}\.png))$/,
  ),
  text: z.string().trim().min(1).max(1000),
  audio: z.string().regex(/^\/stories\/audio\/[a-z0-9-]+-page-\d{2}\.mp3$/).optional(),
});
const questionSchema = z.object({
  question: z.string().trim().min(1).max(300),
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(5),
  answer: z.string().trim().min(1).max(200),
}).superRefine((question, context) => {
  if (!question.options.includes(question.answer)) {
    context.addIssue({
      code: "custom",
      message: "The correct answer must be one of the listed options.",
      path: ["answer"],
    });
  }
});
const storySchema = z.object({
  id: z.string().regex(storyIdPattern),
  title: z.string().trim().min(1).max(160),
  level: z.string().trim().min(1).max(80),
  pages: z.array(pageSchema).min(1).max(30),
  questions: z.array(questionSchema).min(1).max(20),
  attribution: z.object({
    credit: z.string().trim().min(1).max(2_000),
    license: z.enum(["CC BY 4.0", "CC BY 4.0 IGO"]),
    url: z.string().url(),
  }).optional(),
});

const storiesDirectory = path.join(process.cwd(), "public", "stories");

function parseStory(value: unknown, fileName: string): StoryData {
  const parsed = storySchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid story data in ${fileName}: ${parsed.error.message}`);
  }
  return parsed.data;
}

async function readStoryFile(fileName: string): Promise<StoryData> {
  const content = await readFile(path.join(storiesDirectory, fileName), "utf8");
  return parseStory(JSON.parse(content), fileName);
}

export async function listStories(): Promise<StoryData[]> {
  const entries = await readdir(storiesDirectory, { withFileTypes: true });
  const storyFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
  const stories = await Promise.all(storyFiles.map(readStoryFile));
  return stories.sort((first, second) => first.title.localeCompare(second.title));
}

export async function getStory(id: string): Promise<StoryData | null> {
  if (!storyIdPattern.test(id)) return null;

  try {
    const story = await readStoryFile(`${id}.json`);
    return story.id === id ? story : null;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
