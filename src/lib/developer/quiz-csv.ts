/**
 * Client-safe CSV → quiz-question conversion.
 *
 * The quiz builder still submits a JSON array. This module only turns a
 * developer-friendly CSV into that same shape so the existing server-side
 * validation remains the single source of truth.
 */

export const QUIZ_CSV_TYPES = [
  "mcq",
  "true_false",
  "fill_blank",
  "matching",
  "short_answer",
] as const;

export type QuizCsvQuestionType = (typeof QUIZ_CSV_TYPES)[number];

export type QuizCsvOption = {
  content: string;
  isCorrect: boolean;
};

export type QuizCsvMatch = {
  promptText: string;
  answerText: string;
};

export type QuizCsvQuestion = {
  position: number;
  prompt: string;
  explanation?: string;
  questionType: QuizCsvQuestionType;
  marks: number;
  options: QuizCsvOption[];
  matches: QuizCsvMatch[];
};

export type QuizCsvIssue = {
  row: number;
  message: string;
};

export type QuizCsvResult = {
  questions: QuizCsvQuestion[];
  errors: QuizCsvIssue[];
  warnings: QuizCsvIssue[];
};

export const QUIZ_CSV_COLUMNS = [
  "type",
  "position",
  "prompt",
  "explanation",
  "marks",
  "options",
  "correct",
  "matches",
] as const;

export const QUIZ_AI_PROMPT = `Create 10 questions for learners aged 8–9, based only on the outline below. Use a mix of multiple choice, true/false, fill-in-the-blank, and short answer. Keep the language age-appropriate. Include the correct answer and a brief explanation. Return valid CSV only, using exactly this header: \`type,position,prompt,explanation,marks,options,correct,matches\`.
Outline: [paste your outline]`;

export function quizAiPromptForContext({
  subject,
  topic,
  minAge,
  maxAge,
}: {
  subject: string;
  topic: string;
  minAge: string;
  maxAge: string;
}): string {
  return QUIZ_AI_PROMPT
    .replace("learners aged 8–9", `learners aged ${minAge}–${maxAge}`)
    .replace(
      "based only on the outline below.",
      `for ${subject}, based only on the selected curriculum topic and outline below.`,
    )
    .replace("Outline: [paste your outline]", `Selected curriculum topic: ${topic}\nOutline: [paste your outline]`);
}

export const QUIZ_CSV_TEMPLATE = [
  QUIZ_CSV_COLUMNS.join(","),
  "mcq,1,What is 6 + 3?,6 plus 3 equals 9.,1,9|8,1,",
  "true_false,2,A triangle has three sides.,,1,True|False,1,",
  "fill_blank,3,Water freezes at ___ degrees Celsius.,,1,0,1,",
  "matching,4,Match the animal to its home.,,1,,,Bird=Nest;Fish=Water",
  "short_answer,5,Why do plants need sunlight?,,1,to make food through photosynthesis,1,",
].join("\n");

const HEADER_ALIASES: Record<string, string> = {
  type: "type",
  question_type: "type",
  questiontype: "type",
  position: "position",
  order: "position",
  prompt: "prompt",
  question: "prompt",
  explanation: "explanation",
  marks: "marks",
  mark: "marks",
  options: "options",
  choices: "options",
  correct: "correct",
  correct_option: "correct",
  correctoption: "correct",
  matches: "matches",
  pairs: "matches",
};

function normaliseHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

/**
 * Minimal RFC-4180-style parser. It handles quoted commas, escaped quotes,
 * CRLF and a leading UTF-8 BOM, which covers spreadsheet exports.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index] ?? "";

    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

/**
 * Converts CSV rows into quiz-builder questions.
 *
 * Invalid rows are omitted from `questions` and described in `errors`; the UI
 * should not replace the JSON textarea when `errors` is non-empty. Warnings
 * point out ignored columns but do not block conversion.
 */
export function parseQuizCsv(text: string): QuizCsvResult {
  const questions: QuizCsvQuestion[] = [];
  const errors: QuizCsvIssue[] = [];
  const warnings: QuizCsvIssue[] = [];

  const rows = parseCsvRows(text);
  if (rows.length === 0) {
    return { questions, errors: [{ row: 1, message: "The CSV is empty." }], warnings };
  }

  const [header, ...body] = rows;
  const headerIndex = new Map<string, number>();

  (header ?? []).forEach((name, index) => {
    const canonical = HEADER_ALIASES[normaliseHeader(name)];
    if (canonical && !headerIndex.has(canonical)) {
      headerIndex.set(canonical, index);
    }
  });

  const missing = ["type", "position", "prompt"].filter((key) => !headerIndex.has(key));
  if (missing.length > 0) {
    return {
      questions,
      errors: [{ row: 1, message: `Missing required column(s): ${missing.join(", ")}.` }],
      warnings,
    };
  }

  if (body.length === 0) {
    return {
      questions,
      errors: [{ row: 1, message: "Add at least one data row below the header." }],
      warnings,
    };
  }

  if (body.length > 100) {
    errors.push({ row: 1, message: "A quiz can contain at most 100 questions." });
  }

  const usedPositions = new Set<number>();
  const usedPrompts = new Set<string>();

  body.forEach((cells, bodyIndex) => {
    const row = bodyIndex + 2;
    const read = (key: string): string => {
      const index = headerIndex.get(key);
      return index === undefined ? "" : (cells[index] ?? "").trim();
    };
    const rowErrors: string[] = [];

    const rawType = read("type").toLowerCase();
    if (!(QUIZ_CSV_TYPES as readonly string[]).includes(rawType)) {
      rowErrors.push(
        `Unknown type "${rawType || "(blank)"}". Use one of: ${QUIZ_CSV_TYPES.join(", ")}.`,
      );
    }
    const questionType = rawType as QuizCsvQuestionType;

    const rawPosition = read("position");
    const position = Number(rawPosition);
    if (!Number.isInteger(position) || position < 1) {
      rowErrors.push(`position must be a whole number of 1 or more (received "${rawPosition}").`);
    } else if (usedPositions.has(position)) {
      rowErrors.push(`position ${position} is already used.`);
    } else {
      usedPositions.add(position);
    }

    const prompt = read("prompt");
    if (!prompt) {
      rowErrors.push("prompt is required.");
    } else {
      const promptKey = prompt.toLowerCase().replace(/\s+/g, " ");
      if (usedPrompts.has(promptKey)) {
        rowErrors.push("prompt is duplicated.");
      } else {
        usedPrompts.add(promptKey);
      }
    }

    const rawMarks = read("marks");
    const marks = rawMarks ? Number(rawMarks) : 1;
    if (!Number.isInteger(marks) || marks < 1 || marks > 10) {
      rowErrors.push(`marks must be a whole number from 1 to 10 (received "${rawMarks}").`);
    }

    const options = read("options")
      ? read("options")
          .split("|")
          .map((value) => value.trim())
          .filter(Boolean)
      : [];

    const correct = new Set<number>();
    for (const token of read("correct")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)) {
      const index = Number(token);
      if (!Number.isInteger(index) || index < 1 || index > options.length) {
        rowErrors.push(`correct value "${token}" does not match an option number.`);
      } else {
        correct.add(index);
      }
    }

    const matches = read("matches")
      ? read("matches")
          .split(";")
          .map((pair) => {
            const separator = pair.indexOf("=");
            if (separator < 0) return { promptText: pair.trim(), answerText: "" };
            return {
              promptText: pair.slice(0, separator).trim(),
              answerText: pair.slice(separator + 1).trim(),
            };
          })
          .filter((pair) => pair.promptText !== "" || pair.answerText !== "")
      : [];

    if (questionType === "mcq" || questionType === "true_false") {
      if (options.length < 2) rowErrors.push("Choice questions need at least two options.");
      if (correct.size !== 1) rowErrors.push("Choice questions need exactly one correct option.");
      if (matches.length > 0) {
        warnings.push({ row, message: "matches is ignored for choice questions." });
      }
    } else if (questionType === "fill_blank" || questionType === "short_answer") {
      if (options.length < 1) {
        rowErrors.push("Text questions need at least one accepted answer in options.");
      }
      if (correct.size < 1) rowErrors.push("Text questions need at least one correct option.");
      if (matches.length > 0) {
        warnings.push({ row, message: "matches is ignored for text questions." });
      }
    } else if (questionType === "matching") {
      if (matches.length < 2) {
        rowErrors.push("Matching questions need at least two prompt=answer pairs.");
      }
      if (matches.some((pair) => !pair.promptText || !pair.answerText)) {
        rowErrors.push("Every match must use prompt=answer.");
      }
      const matchPrompts = new Set(matches.map((pair) => pair.promptText.toLowerCase()));
      if (matchPrompts.size !== matches.length) {
        rowErrors.push("Matching prompts must be unique.");
      }
      if (options.length > 0) {
        warnings.push({ row, message: "options is ignored for matching questions." });
      }
      if (correct.size > 0) {
        warnings.push({ row, message: "correct is ignored for matching questions." });
      }
    }

    if (rowErrors.length > 0) {
      for (const message of rowErrors) errors.push({ row, message });
      return;
    }

    const explanation = read("explanation");
    questions.push({
      position,
      prompt,
      ...(explanation ? { explanation } : {}),
      questionType,
      marks,
      options: options.map((content, index) => ({
        content,
        isCorrect: correct.has(index + 1),
      })),
      matches: questionType === "matching" ? matches : [],
    });
  });

  return { questions, errors, warnings };
}
