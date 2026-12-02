import { describe, expect, it } from "vitest";

import { quizBuilderRequestSchema, quizQuestionsUpdateSchema } from "@/lib/validation/assessment";
import {
  changeQuestionType,
  draftFingerprint,
  emptyQuestion,
  fromDeveloperQuestions,
  hasAuthoredContent,
  moveQuestion,
  renumberPositions,
  toUpdatePayload,
  totalMarks,
  type QuestionDraft,
} from "@/lib/developer/quiz-editor";

const storedQuestions = [
  {
    id: "q1",
    position: 1,
    prompt: "What is 2 + 2?",
    explanation: "Two plus two is four.",
    questionType: "mcq",
    marks: 2,
    options: [
      { id: "o1", content: "4", isCorrect: true },
      { id: "o2", content: "5", isCorrect: false },
    ],
    matches: [],
  },
  {
    id: "q2",
    position: 2,
    prompt: "Match the animal to its home.",
    explanation: null,
    questionType: "matching",
    marks: 1,
    options: [],
    matches: [
      { id: "m1", promptText: "Bird", answerText: "Nest" },
      { id: "m2", promptText: "Fish", answerText: "Water" },
    ],
  },
];

describe("quiz editor helpers", () => {
  it("requires a database curriculum topic for quiz-builder requests", () => {
    const baseRequest = {
      curriculumSubjectId: "curriculum-subject-id",
      code: "science-living-things-quiz",
      title: "Living Things — Science",
      questions: [{
        position: 1,
        prompt: "Name a living thing.",
        questionType: "short_answer",
        options: [{ content: "plant", isCorrect: true }],
        matches: [],
      }],
    };

    expect(quizBuilderRequestSchema.safeParse(baseRequest).success).toBe(false);
    expect(quizBuilderRequestSchema.safeParse({
      ...baseRequest,
      curriculumTopicId: "strand-id",
      curriculumTopicType: "strand",
    }).success).toBe(true);
  });

  it("maps stored questions into editable drafts and back into valid input", () => {
    const drafts = fromDeveloperQuestions(storedQuestions);

    expect(drafts).toHaveLength(2);
    expect(drafts[1]).toMatchObject({
      questionType: "matching",
      explanation: "",
      matches: [
        { promptText: "Bird", answerText: "Nest" },
        { promptText: "Fish", answerText: "Water" },
      ],
    });

    const payload = toUpdatePayload(drafts);
    const parsed = quizQuestionsUpdateSchema.safeParse(payload);

    expect(parsed.success).toBe(true);
  });

  it("trims text and removes blank options and matches", () => {
    const drafts: QuestionDraft[] = [
      {
        ...emptyQuestion(1),
        prompt: "  Pick one  ",
        explanation: "  Because  ",
        options: [
          { content: "  yes  ", isCorrect: true },
          { content: "   ", isCorrect: false },
        ],
      },
      {
        ...emptyQuestion(2),
        questionType: "matching",
        prompt: "Match",
        options: [],
        matches: [
          { promptText: " One ", answerText: " 1 " },
          { promptText: "Two", answerText: "2" },
          { promptText: " ", answerText: "3" },
        ],
      },
    ];

    const payload = toUpdatePayload(drafts);

    expect(payload.questions[0]).toMatchObject({
      prompt: "Pick one",
      explanation: "Because",
      options: [{ content: "yes", isCorrect: true }],
      matches: [],
    });
    expect(payload.questions[1]?.matches).toEqual([
      { promptText: "One", answerText: "1" },
      { promptText: "Two", answerText: "2" },
    ]);
    expect(payload.questions[1]?.options).toEqual([]);
  });

  it("creates a usable shape when switching question types", () => {
    const choice = changeQuestionType(emptyQuestion(1), "true_false");
    expect(choice.questionType).toBe("true_false");
    expect(choice.options.map((option) => option.content)).toEqual(["True", "False"]);
    expect(choice.options.filter((option) => option.isCorrect)).toHaveLength(1);

    const matching = changeQuestionType(choice, "matching");
    expect(matching.options).toEqual([]);
    expect(matching.matches).toHaveLength(2);

    const text = changeQuestionType(matching, "fill_blank");
    expect(text.matches).toEqual([]);
    expect(text.options).toHaveLength(1);
    expect(text.options[0]?.isCorrect).toBe(true);

    const multiple = changeQuestionType(
      {
        ...text,
        options: [
          { content: "a", isCorrect: true },
          { content: "b", isCorrect: true },
        ],
      },
      "mcq",
    );
    expect(multiple.options.filter((option) => option.isCorrect)).toHaveLength(1);
  });

  it("moves questions and renumbers positions", () => {
    const drafts = fromDeveloperQuestions(storedQuestions);
    const moved = moveQuestion(drafts, 1, -1);

    expect(moved.map((question) => question.prompt)).toEqual([
      "Match the animal to its home.",
      "What is 2 + 2?",
    ]);
    expect(moved.map((question) => question.position)).toEqual([1, 2]);
  });

  it("totals marks without counting invalid values", () => {
    expect(totalMarks(fromDeveloperQuestions(storedQuestions))).toBe(3);
  });

  it("renumbers positions when questions are removed or loaded", () => {
    const drafts = fromDeveloperQuestions([
      { ...storedQuestions[0]!, position: 4 },
      { ...storedQuestions[1]!, position: 9 },
    ]);

    expect(drafts.map((question) => question.position)).toEqual([1, 2]);
    expect(renumberPositions(drafts.slice(1)).map((question) => question.position)).toEqual([1]);
  });

  it("detects unsaved changes by comparing the whole draft", () => {
    const drafts = fromDeveloperQuestions(storedQuestions);
    const fingerprint = draftFingerprint(drafts);

    expect(draftFingerprint([...drafts])).toBe(fingerprint);
    expect(draftFingerprint([{ ...drafts[0]!, prompt: "Changed" }, drafts[1]!])).not.toBe(fingerprint);
  });

  it("only reports authored content when there is something to lose", () => {
    expect(hasAuthoredContent(emptyQuestion(1))).toBe(false);
    expect(
      hasAuthoredContent({
        ...emptyQuestion(1),
        options: [
          { content: "yes", isCorrect: true },
          { content: "", isCorrect: false },
        ],
      }),
    ).toBe(true);
    expect(
      hasAuthoredContent({
        ...emptyQuestion(1),
        questionType: "matching",
        options: [],
        matches: [{ promptText: "Bird", answerText: "Nest" }],
      }),
    ).toBe(true);
  });
});
