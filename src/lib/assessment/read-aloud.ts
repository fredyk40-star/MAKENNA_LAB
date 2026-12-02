import type { QuizAttemptQuestionDto } from "@/lib/student/dto";

function labelledOptions(options: string[]): string {
  return options
    .map((option, index) => `${String.fromCharCode(65 + (index % 26))}. ${option}`)
    .join(". ");
}

/** Builds speech text from student-visible question content without grading answers. */
export function quizQuestionReadAloudText(question: QuizAttemptQuestionDto): string {
  const sections = [`Question: ${question.prompt}`];

  if (question.questionType === "mcq" || question.questionType === "true_false") {
    if (question.options.length) {
      sections.push(`Options: ${labelledOptions(question.options.map((option) => option.content))}`);
    }
  } else if (question.questionType === "matching" && question.matches?.length) {
    const prompts = question.matches.map((match, index) => `${index + 1}. ${match.promptText}`).join(". ");
    const choices = [...new Set(question.matches.flatMap((match) => match.choices))];
    sections.push(`Items: ${prompts}`);
    if (choices.length) sections.push(`Answer options: ${labelledOptions(choices)}`);
  }

  return sections.join(". ");
}
