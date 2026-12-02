import { describe, expect, it } from "vitest";

import { developerNotes } from "@/lib/developer/notes";
import { developerNav } from "@/lib/developer/ui-config";

describe("developer notes", () => {
  it("covers every page in the developer sidebar", () => {
    const covered = new Set(developerNotes.map((note) => note.href));
    const missing = developerNav.filter((item) => !covered.has(item.href)).map((item) => item.href);

    expect(missing).toEqual([]);
  });

  it("keeps note ids and hrefs unique", () => {
    const ids = developerNotes.map((note) => note.id);
    const hrefs = developerNotes.map((note) => note.href);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("fills every note with usable content", () => {
    for (const note of developerNotes) {
      expect(note.label.trim()).not.toBe("");
      expect(note.summary.trim()).not.toBe("");
      expect(note.steps.length).toBeGreaterThan(0);
      expect(note.notes.length).toBeGreaterThan(0);
      for (const example of note.examples ?? []) {
        expect(example.title.trim()).not.toBe("");
        expect(example.body.trim()).not.toBe("");
      }
    }
  });

  it("documents the alphabet workflow with concrete examples", () => {
    const note = developerNotes.find((item) => item.href === "/developer/alphabet");

    expect(note).toBeDefined();
    expect(note?.examples?.length).toBeGreaterThanOrEqual(2);
    expect(note?.notes.join(" ")).toContain("db:seed:alphabet");
  });

  it("documents the quiz CSV workflow and all question types", () => {
    const note = developerNotes.find((item) => item.href === "/developer/quizzes/builder");
    const examples = note?.examples?.map((example) => example.body).join("\n") ?? "";

    expect(note?.notes.join(" ")).toContain("CSV");
    for (const type of ["mcq", "true_false", "fill_blank", "matching", "short_answer"]) {
      expect(examples).toContain(type);
    }
    expect(examples).toContain("type,position,prompt");
  });

  it("documents the question editor and its attempt lock", () => {
    const note = developerNotes.find((item) => item.href === "/developer/quizzes");
    const content = [...(note?.steps ?? []), ...(note?.notes ?? [])].join(" ");

    expect(content).toContain("Questions");
    expect(content).toContain("attempt");
    expect(content).toContain("Duplicate as a new quiz");
    expect(content).toContain("Discard");
  });
});
