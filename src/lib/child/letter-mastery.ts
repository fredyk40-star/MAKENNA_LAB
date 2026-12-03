export const LETTER_MASTERY_STAGES = [
  "recognition",
  "trace_uppercase",
  "trace_lowercase",
  "write_uppercase",
  "write_lowercase",
  "pronounce",
  "quiz",
] as const;

export type LetterMasteryStage = (typeof LETTER_MASTERY_STAGES)[number];

export const LETTER_MASTERY_FLAGS: Record<LetterMasteryStage, number> = {
  recognition: 1 << 3,
  trace_uppercase: 1 << 4,
  trace_lowercase: 1 << 5,
  write_uppercase: 1 << 6,
  write_lowercase: 1 << 7,
  pronounce: 1 << 8,
  quiz: 1 << 9,
};

export const LETTER_MASTERY_REQUIRED_FLAGS = LETTER_MASTERY_STAGES.reduce(
  (flags, stage) => flags | LETTER_MASTERY_FLAGS[stage],
  0,
);

export const MASTERY_TRACE_PASSING_SCORE = 65;

export function isLetterMastered(completedFlags: number): boolean {
  return (completedFlags & LETTER_MASTERY_REQUIRED_FLAGS) === LETTER_MASTERY_REQUIRED_FLAGS;
}

export function getLetterClassification(uppercase: string): "vowel" | "consonant" | "sometimes-vowel" {
  if ("AEIOU".includes(uppercase)) return "vowel";
  return uppercase === "Y" ? "sometimes-vowel" : "consonant";
}

export function normalizeMasteryAnswer(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en-GB").replace(/\s+/g, " ");
}
