import { describe, expect, it } from "vitest";

import {
  QUIZ_CSV_TEMPLATE,
  parseCsvRows,
  parseQuizCsv,
  quizAiPromptForContext,
} from "@/lib/developer/quiz-csv";

describe("parseCsvRows", () => {
  it("handles a BOM, CRLF, quoted commas and escaped quotes", () => {
    const rows = parseCsvRows('\uFEFFa,b\r\n"one, two","say ""hi"""\r\n');

    expect(rows).toEqual([
      ["a", "b"],
      ["one, two", 'say "hi"'],
    ]);
  });

  it("drops blank rows and keeps a trailing field", () => {
    expect(parseCsvRows("a,b,\n\n1,2,\n")).toEqual([
      ["a", "b", ""],
      ["1", "2", ""],
    ]);
  });
});

describe("parseQuizCsv", () => {
  it("builds the AI prompt from the selected assessment context", () => {
    const prompt = quizAiPromptForContext({
      subject: "Science · Primary Curriculum",
      topic: "Living things",
      minAge: "8",
      maxAge: "9",
    });

    expect(prompt).toContain("learners aged 8–9");
    expect(prompt).toContain("for Science · Primary Curriculum");
    expect(prompt).toContain("Selected curriculum topic: Living things");
    expect(prompt).toContain("type,position,prompt,explanation,marks,options,correct,matches");
  });

  it("converts the built-in template into all five question types", () => {
    const result = parseQuizCsv(QUIZ_CSV_TEMPLATE);

    expect(result.errors).toEqual([]);
    expect(result.questions.map((question) => question.questionType)).toEqual([
      "mcq",
      "true_false",
      "fill_blank",
      "matching",
      "short_answer",
    ]);
    expect(result.questions[0]).toMatchObject({
      position: 1,
      marks: 1,
      explanation: "6 plus 3 equals 9.",
      options: [
        { content: "9", isCorrect: true },
        { content: "8", isCorrect: false },
      ],
    });
    expect(result.questions[3]?.matches).toEqual([
      { promptText: "Bird", answerText: "Nest" },
      { promptText: "Fish", answerText: "Water" },
    ]);
    expect(result.questions[3]?.options).toEqual([]);
  });

  it("accepts header aliases and multiple accepted text answers", () => {
    const csv = [
      "question_type,order,question,mark,choices,correct_option",
      'fill_blank,1,Name a primary colour,2,red|blue|green,"1,2"',
    ].join("\n");

    const result = parseQuizCsv(csv);

    expect(result.errors).toEqual([]);
    expect(result.questions[0]).toMatchObject({
      position: 1,
      prompt: "Name a primary colour",
      marks: 2,
      questionType: "fill_blank",
      options: [
        { content: "red", isCorrect: true },
        { content: "blue", isCorrect: true },
        { content: "green", isCorrect: false },
      ],
    });
  });

  it("reports missing required columns", () => {
    const result = parseQuizCsv("position,prompt\n1,Hello");

    expect(result.questions).toEqual([]);
    expect(result.errors[0]?.message).toContain("Missing required column(s): type");
  });

  it("rejects duplicate positions and prompts", () => {
    const csv = [
      "type,position,prompt,options,correct",
      "short_answer,1,Name a fruit,apple,1",
      "short_answer,1,Name a colour,red,1",
      "short_answer,2,Name a fruit,apple,1",
    ].join("\n");

    const result = parseQuizCsv(csv);
    const messages = result.errors.map((issue) => issue.message);

    expect(messages).toContain("position 1 is already used.");
    expect(messages).toContain("prompt is duplicated.");
  });

  it("requires exactly one correct option for choice questions", () => {
    const csv = [
      "type,position,prompt,options,correct",
      'mcq,1,Pick one,a|b,"1,2"',
    ].join("\n");

    const result = parseQuizCsv(csv);

    expect(result.questions).toEqual([]);
    expect(result.errors.map((issue) => issue.message)).toContain(
      "Choice questions need exactly one correct option.",
    );
  });

  it("requires at least two matching pairs with unique prompts", () => {
    const onePair = parseQuizCsv(["type,position,prompt,matches", "matching,1,Match,Bird=Nest"].join("\n"));
    expect(onePair.errors.map((issue) => issue.message)).toContain(
      "Matching questions need at least two prompt=answer pairs.",
    );

    const duplicate = parseQuizCsv([
      "type,position,prompt,matches",
      "matching,1,Match,Bird=Nest;Bird=Tree",
    ].join("\n"));
    expect(duplicate.errors.map((issue) => issue.message)).toContain("Matching prompts must be unique.");
  });

  it("warns about columns that do not apply to the question type", () => {
    const csv = [
      "type,position,prompt,options,correct,matches",
      "mcq,1,Pick one,a|b,1,Bird=Nest",
    ].join("\n");

    const result = parseQuizCsv(csv);

    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.matches).toEqual([]);
    expect(result.warnings.map((issue) => issue.message)).toContain(
      "matches is ignored for choice questions.",
    );
  });

  it("rejects more than 100 questions", () => {
    const rows = [
      "type,position,prompt,options,correct",
      ...Array.from({ length: 101 }, (_, index) => `short_answer,${index + 1},Prompt ${index + 1},answer,1`),
    ].join("\n");

    const result = parseQuizCsv(rows);

    expect(result.errors.map((issue) => issue.message)).toContain(
      "A quiz can contain at most 100 questions.",
    );
  });
});
