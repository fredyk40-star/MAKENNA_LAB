import type { DeveloperQuizQuestion } from "@/lib/developer/dto";
import type { QuizQuestionBuilderInput } from "@/lib/validation/assessment";

export const QUESTION_TYPES = [
  "mcq",
  "true_false",
  "fill_blank",
  "matching",
  "short_answer",
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  true_false: "True / False",
  fill_blank: "Fill in the blank",
  matching: "Matching pairs",
  short_answer: "Short answer",
};

export type QuestionOptionDraft = {
  content: string;
  isCorrect: boolean;
};

export type QuestionMatchDraft = {
  promptText: string;
  answerText: string;
};

export type QuestionDraft = {
  position: number;
  prompt: string;
  explanation: string;
  questionType: QuestionType;
  marks: number;
  options: QuestionOptionDraft[];
  matches: QuestionMatchDraft[];
};

export function emptyQuestion(position: number): QuestionDraft {
  return {
    position,
    prompt: "",
    explanation: "",
    questionType: "mcq",
    marks: 1,
    options: [
      { content: "", isCorrect: true },
      { content: "", isCorrect: false },
    ],
    matches: [],
  };
}

/** Rewrites positions as 1..n so the saved order is explicit and contiguous. */
export function renumberPositions(questions: QuestionDraft[]): QuestionDraft[] {
  return questions.map((question, index) => ({ ...question, position: index + 1 }));
}

export function fromDeveloperQuestions(records: DeveloperQuizQuestion[]): QuestionDraft[] {
  return renumberPositions(
    records.map((question) => ({
      position: question.position,
      prompt: question.prompt,
      explanation: question.explanation ?? "",
      questionType: (QUESTION_TYPES as readonly string[]).includes(question.questionType)
        ? (question.questionType as QuestionType)
        : "mcq",
      marks: question.marks,
      options: question.options.map((option) => ({
        content: option.content,
        isCorrect: option.isCorrect,
      })),
      matches: question.matches.map((match) => ({
        promptText: match.promptText,
        answerText: match.answerText,
      })),
    })),
  );
}

/** Stable comparison used to warn about unsaved editor changes. */
export function draftFingerprint(questions: QuestionDraft[]): string {
  return JSON.stringify(questions);
}

/** True when switching question type would discard answers the developer typed. */
export function hasAuthoredContent(question: QuestionDraft): boolean {
  return (
    question.options.some((option) => option.content.trim().length > 0) ||
    question.matches.some(
      (match) => match.promptText.trim().length > 0 || match.answerText.trim().length > 0,
    )
  );
}

/** Keeps a valid default shape when switching between question types. */
export function changeQuestionType(question: QuestionDraft, type: QuestionType): QuestionDraft {
  if (type === question.questionType) return question;

  if (type === "matching") {
    return {
      ...question,
      questionType: type,
      options: [],
      matches:
        question.matches.length >= 2
          ? question.matches
          : [
              { promptText: "", answerText: "" },
              { promptText: "", answerText: "" },
            ],
    };
  }

  if (type === "true_false") {
    return {
      ...question,
      questionType: type,
      options: [
        { content: "True", isCorrect: true },
        { content: "False", isCorrect: false },
      ],
      matches: [],
    };
  }

  if (type === "mcq") {
    const options =
      question.options.length >= 2
        ? question.options
        : [
            { content: "", isCorrect: true },
            { content: "", isCorrect: false },
          ];
    const hasCorrect = options.some((option) => option.isCorrect);
    return {
      ...question,
      questionType: type,
      options: hasCorrect
        ? options.map((option, index) => ({
            ...option,
            isCorrect: option.isCorrect && options.findIndex((entry) => entry.isCorrect) === index,
          }))
        : options.map((option, index) => ({ ...option, isCorrect: index === 0 })),
      matches: [],
    };
  }

  const options =
    question.options.length > 0
      ? question.options
      : [{ content: "", isCorrect: true }];
  return {
    ...question,
    questionType: type,
    options: options.some((option) => option.isCorrect)
      ? options
      : options.map((option, index) => ({ ...option, isCorrect: index === 0 })),
    matches: [],
  };
}

/** Trims the editor state into the shape the server validates. */
export function toUpdatePayload(questions: QuestionDraft[]): {
  questions: QuizQuestionBuilderInput[];
} {
  return {
    questions: questions.map((question) => ({
      position: question.position,
      prompt: question.prompt.trim(),
      explanation: question.explanation.trim() || undefined,
      questionType: question.questionType,
      marks: question.marks,
      options:
        question.questionType === "matching"
          ? []
          : question.options
              .map((option) => ({
                content: option.content.trim(),
                isCorrect: option.isCorrect,
              }))
              .filter((option) => option.content.length > 0),
      matches:
        question.questionType === "matching"
          ? question.matches
              .map((match) => ({
                promptText: match.promptText.trim(),
                answerText: match.answerText.trim(),
              }))
              .filter((match) => match.promptText.length > 0 && match.answerText.length > 0)
          : [],
    })),
  };
}

export function totalMarks(questions: QuestionDraft[]): number {
  return questions.reduce((sum, question) => sum + (Number.isFinite(question.marks) ? question.marks : 0), 0);
}

/** Swaps two questions and renumbers positions so the saved order is explicit. */
export function moveQuestion(questions: QuestionDraft[], index: number, direction: -1 | 1): QuestionDraft[] {
  const target = index + direction;
  if (target < 0 || target >= questions.length) return questions;
  const next = [...questions];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return renumberPositions(next);
}
