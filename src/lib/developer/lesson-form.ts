/**
 * Pure helpers for the lesson builder. They mirror the server schema so the
 * form can show the same ranges and reject bad drafts before a POST.
 */

export type LessonBuilderNumberKey =
  | "minAge"
  | "maxAge"
  | "difficulty"
  | "estimatedMinutes"
  | "xpReward"
  | "sortOrder";

type NumberField = {
  label: string;
  min: number;
  max: number;
  hint: string;
};

export const LESSON_BUILDER_NUMBER_FIELDS: Record<LessonBuilderNumberKey, NumberField> = {
  minAge: { label: "Minimum age", min: 3, max: 18, hint: "3–18" },
  maxAge: { label: "Maximum age", min: 3, max: 18, hint: "3–18" },
  difficulty: { label: "Difficulty", min: 1, max: 5, hint: "1–5" },
  estimatedMinutes: { label: "Minutes", min: 1, max: 240, hint: "1–240" },
  xpReward: { label: "XP reward", min: 0, max: 500, hint: "0–500" },
  sortOrder: { label: "Sort order", min: 0, max: 10000, hint: "0–10000" },
};

export type LessonBuilderNumbers = Record<LessonBuilderNumberKey, number>;

export type LessonBuilderNumbersResult =
  | { ok: true; values: LessonBuilderNumbers }
  | { ok: false; errors: Partial<Record<LessonBuilderNumberKey | "maxAge", string>> };

export function parseLessonBuilderNumbers(
  raw: Record<LessonBuilderNumberKey, string>,
): LessonBuilderNumbersResult {
  const errors: Partial<Record<LessonBuilderNumberKey, string>> = {};
  const values = {} as LessonBuilderNumbers;

  for (const key of Object.keys(LESSON_BUILDER_NUMBER_FIELDS) as LessonBuilderNumberKey[]) {
    const field = LESSON_BUILDER_NUMBER_FIELDS[key];
    const text = (raw[key] ?? "").trim();
    if (!text) {
      errors[key] = `Enter a ${field.label.toLocaleLowerCase()}.`;
      continue;
    }
    const value = Number(text);
    if (!Number.isFinite(value)) {
      errors[key] = `${field.label} must be a number.`;
      continue;
    }
    if (!Number.isInteger(value)) {
      errors[key] = `${field.label} must be a whole number.`;
      continue;
    }
    if (value < field.min || value > field.max) {
      errors[key] = `${field.label} must be between ${field.min} and ${field.max}.`;
      continue;
    }
    values[key] = value;
  }

  if (values.minAge !== undefined && values.maxAge !== undefined && values.maxAge < values.minAge) {
    errors.maxAge = "Maximum age cannot be lower than minimum age.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, values };
}

export type LessonDraftResource = {
  type: "image" | "audio" | "video" | "pdf" | "text";
  url: string;
  title?: string;
};

export type LessonDraftSection = {
  position: number;
  title: string;
  content?: string;
  examples: string[];
  resources: LessonDraftResource[];
  exercises: Array<{ prompt: string; expectedAnswer?: string; options?: string[]; exerciseType?: string }>;
};

export type LessonDraft = {
  code?: string;
  title: string;
  description?: string;
  minAge?: number;
  maxAge?: number;
  difficulty?: number;
  estimatedMinutes?: number;
  xpReward?: number;
  sortOrder?: number;
  sections: LessonDraftSection[];
};

export type LessonDraftResult =
  | { ok: true; draft: LessonDraft }
  | { ok: false; error: string };

const RESOURCE_TYPES = new Set(["image", "audio", "video", "pdf", "text"]);

function validResourceUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function stringList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item))
    .filter(Boolean)
    .slice(0, limit);
}

function optionalNumber(
  value: unknown,
  field: LessonBuilderNumberKey,
): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  const config = LESSON_BUILDER_NUMBER_FIELDS[field];
  if (!Number.isInteger(parsed) || parsed < config.min || parsed > config.max) return undefined;
  return parsed;
}

function normalizeResources(value: unknown): LessonDraftResource[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): LessonDraftResource | null => {
      if (typeof item === "string") {
        const [type = "", url = "", ...title] = item.split("|").map((part) => part.trim());
        if (!RESOURCE_TYPES.has(type) || !validResourceUrl(url)) return null;
        return { type: type as LessonDraftResource["type"], url, ...(title.join("|") ? { title: title.join("|") } : {}) };
      }
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const type = text(record.type);
      const url = text(record.url);
      if (!RESOURCE_TYPES.has(type) || !validResourceUrl(url)) return null;
      const title = text(record.title);
      return { type: type as LessonDraftResource["type"], url, ...(title ? { title } : {}) };
    })
    .filter((item): item is LessonDraftResource => item !== null)
    .slice(0, 20);
}

function normalizeExercises(value: unknown): Array<{ prompt: string; expectedAnswer?: string; options?: string[] }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") {
        const [prompt = "", ...answer] = item.split("|").map((part) => part.trim());
        return { prompt, ...(answer.join("|") ? { expectedAnswer: answer.join("|") } : {}) };
      }
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const prompt = text(record.prompt);
      const expectedAnswer = text(record.expectedAnswer);
      const options = stringList(record.options, 10);
      const exerciseType = text(record.exerciseType);
      return prompt
        ? {
            prompt,
            ...(expectedAnswer ? { expectedAnswer } : {}),
            ...(options.length ? { options } : {}),
            ...(exerciseType ? { exerciseType } : {}),
          }
        : null;
    })
    .filter((item): item is { prompt: string; expectedAnswer?: string; options?: string[]; exerciseType?: string } => item !== null)
    .slice(0, 20);
}

function stripCodeFences(source: string): string {
  const trimmed = source.trim().replace(/^\uFEFF/, "");
  const fence = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fence ? fence[1].trim() : trimmed;
}

function extractJsonObject(source: string): string {
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start >= 0 && end > start) return source.slice(start, end + 1);
  return source;
}

function normalizeJsonText(source: string): string {
  return source
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
    .replace(/,\s*([}\]])/g, "$1");
}

function parseJsonLoose(source: string): unknown {
  const base = stripCodeFences(source);
  const attempts = [base, extractJsonObject(base), normalizeJsonText(base), normalizeJsonText(extractJsonObject(base))];
  let lastError: unknown;
  for (const attempt of attempts) {
    if (!attempt.trim()) continue;
    try {
      return JSON.parse(attempt);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("Invalid JSON");
}

/** Parses an AI-generated or hand-written lesson draft into form values. */
export function parseLessonDraftJson(source: string): LessonDraftResult {
  let parsed: unknown;
  try {
    parsed = parseJsonLoose(source);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Invalid JSON";
    return {
      ok: false,
      error: `That is not valid JSON (${detail}). Remove any text/markdown fences around it and check brackets, quotes, and commas.`,
    };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "The draft must be a JSON object with a title and a sections array." };
  }

  const record = parsed as Record<string, unknown>;
  const title = text(record.title);
  if (!title) return { ok: false, error: "Add a title to the draft." };
  if (title.length > 200) return { ok: false, error: "Keep the title under 200 characters." };

  const code = text(record.code);
  if (code && !/^[a-z0-9-_]{1,60}$/.test(code)) {
    return { ok: false, error: "A draft code may only use lowercase letters, numbers, hyphens and underscores." };
  }

  if (!Array.isArray(record.sections) || record.sections.length === 0) {
    return { ok: false, error: "Add at least one section to the draft." };
  }
  if (record.sections.length > 30) {
    return { ok: false, error: "A lesson can have at most 30 sections." };
  }

  const sections: LessonDraftSection[] = [];
  for (const [index, item] of record.sections.entries()) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: `Section ${index + 1} must be an object.` };
    }
    const section = item as Record<string, unknown>;
    const sectionTitle = text(section.title);
    if (!sectionTitle) return { ok: false, error: `Add a title to section ${index + 1}.` };
    if (sectionTitle.length > 200) {
      return { ok: false, error: `Keep the title of section ${index + 1} under 200 characters.` };
    }
    const content = text(section.content);
    if (content.length > 20_000) {
      return { ok: false, error: `Section ${index + 1} content is too long (20,000 characters maximum).` };
    }
    sections.push({
      position: index + 1,
      title: sectionTitle,
      ...(content ? { content } : {}),
      examples: stringList(section.examples, 20),
      resources: normalizeResources(section.resources),
      exercises: normalizeExercises(section.exercises),
    });
  }

  const minAge = optionalNumber(record.minAge, "minAge");
  const maxAge = optionalNumber(record.maxAge, "maxAge");
  if (minAge !== undefined && maxAge !== undefined && maxAge < minAge) {
    return { ok: false, error: "Maximum age cannot be lower than minimum age." };
  }

  const description = text(record.description);
  if (description.length > 4000) {
    return { ok: false, error: "Keep the description under 4,000 characters." };
  }

  return {
    ok: true,
    draft: {
      ...(code ? { code } : {}),
      title,
      ...(description ? { description } : {}),
      ...(minAge !== undefined ? { minAge } : {}),
      ...(maxAge !== undefined ? { maxAge } : {}),
      ...(optionalNumber(record.difficulty, "difficulty") !== undefined
        ? { difficulty: optionalNumber(record.difficulty, "difficulty") }
        : {}),
      ...(optionalNumber(record.estimatedMinutes, "estimatedMinutes") !== undefined
        ? { estimatedMinutes: optionalNumber(record.estimatedMinutes, "estimatedMinutes") }
        : {}),
      ...(optionalNumber(record.xpReward, "xpReward") !== undefined
        ? { xpReward: optionalNumber(record.xpReward, "xpReward") }
        : {}),
      ...(optionalNumber(record.sortOrder, "sortOrder") !== undefined
        ? { sortOrder: optionalNumber(record.sortOrder, "sortOrder") }
        : {}),
      sections,
    },
  };
}

/** Returns the next free section position so new sections never collide. */
export function nextSectionPosition(sections: Array<{ position: number }>): number {
  return (
    sections.reduce((max, section) => {
      const value = Number(section.position);
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }, 0) + 1
  );
}

/** Splits a textarea into trimmed, non-empty lines. */
export function lines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

export const LESSON_DRAFT_PROMPT_EXAMPLE = `{
  "title": "Understanding fractions",
  "description": "A short lesson for lower primary learners.",
  "minAge": 6,
  "maxAge": 9,
  "difficulty": 1,
  "estimatedMinutes": 20,
  "xpReward": 20,
  "sections": [
    {
      "title": "What is a fraction?",
      "content": "A fraction shows equal parts of a whole.",
      "examples": ["One half of a pizza", "Three quarters of a bottle"],
      "resources": [{ "type": "text", "url": "https://example.com/lesson", "title": "Lesson notes" }],
      "exercises": [{ "prompt": "What is 1/2 of 8?", "expectedAnswer": "4" }]
    }
  ]
}`;
