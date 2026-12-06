/**
 * Numeric metadata fields for the developer quiz builder.
 *
 * The form keeps every value as a string so authors can clear a field while
 * typing. Parsing happens once on submit, and the ranges mirror the server
 * schema so the API never receives a value the browser could have rejected.
 */

export type QuizBuilderNumberField =
  | "timeLimitSeconds"
  | "passingScore"
  | "xpReward"
  | "difficulty"
  | "minAge"
  | "maxAge"
  | "sortOrder"
  | "maxAttempts"
  | "cooldownMinutes";

export type QuizBuilderNumberConfig = {
  name: QuizBuilderNumberField;
  label: string;
  hint: string;
  min: number;
  max?: number;
  integer: boolean;
  /** Blank input becomes `null` instead of a validation error. */
  allowBlank: boolean;
  step: string;
};

export const QUIZ_BUILDER_NUMBER_FIELDS: readonly QuizBuilderNumberConfig[] = [
  {
    name: "timeLimitSeconds",
    label: "Time limit (seconds)",
    hint: "30–7200 seconds. Leave blank for no time limit.",
    min: 30,
    max: 7200,
    integer: true,
    allowBlank: true,
    step: "1",
  },
  {
    name: "passingScore",
    label: "Passing score (%)",
    hint: "0–100%. Decimals are allowed (for example 62.5).",
    min: 0,
    max: 100,
    integer: false,
    allowBlank: false,
    step: "any",
  },
  {
    name: "xpReward",
    label: "XP reward",
    hint: "0–500 XP.",
    min: 0,
    max: 500,
    integer: true,
    allowBlank: false,
    step: "1",
  },
  {
    name: "difficulty",
    label: "Difficulty",
    hint: "1–5.",
    min: 1,
    max: 5,
    integer: true,
    allowBlank: false,
    step: "1",
  },
  {
    name: "minAge",
    label: "Minimum age",
    hint: "3–18 years.",
    min: 3,
    max: 18,
    integer: true,
    allowBlank: false,
    step: "1",
  },
  {
    name: "maxAge",
    label: "Maximum age",
    hint: "3–18 years, and not lower than the minimum age.",
    min: 3,
    max: 18,
    integer: true,
    allowBlank: false,
    step: "1",
  },
  {
    name: "sortOrder",
    label: "Sort order",
    hint: "0 or more. Lower values appear first.",
    min: 0,
    integer: true,
    allowBlank: false,
    step: "1",
  },
  {
    name: "maxAttempts",
    label: "Maximum attempts",
    hint: "0–50. 0 means unlimited.",
    min: 0,
    max: 50,
    integer: true,
    allowBlank: false,
    step: "1",
  },
  {
    name: "cooldownMinutes",
    label: "Cooldown (minutes)",
    hint: "0–1440 minutes. 0 disables the cooldown.",
    min: 0,
    max: 1440,
    integer: true,
    allowBlank: false,
    step: "1",
  },
];

export type QuizBuilderNumberValues = Record<QuizBuilderNumberField, number | null>;

export type QuizBuilderNumbersResult =
  | { ok: true; values: QuizBuilderNumberValues }
  | { ok: false; errors: Record<string, string> };

function rangeMessage(field: QuizBuilderNumberConfig): string {
  return field.max === undefined
    ? `Enter ${field.min} or more.`
    : `Enter a value between ${field.min} and ${field.max}.`;
}

/** Validates every numeric builder field and converts it to the API shape. */
export function parseQuizBuilderNumbers(
  raw: Partial<Record<QuizBuilderNumberField, string>>,
): QuizBuilderNumbersResult {
  const values = {} as QuizBuilderNumberValues;
  const errors: Record<string, string> = {};

  for (const field of QUIZ_BUILDER_NUMBER_FIELDS) {
    const text = (raw[field.name] ?? "").trim();
    if (!text) {
      if (field.allowBlank) {
        values[field.name] = null;
      } else {
        errors[field.name] = `Enter ${field.label.toLowerCase()}.`;
      }
      continue;
    }

    const value = Number(text);
    if (!Number.isFinite(value) || (field.integer && !Number.isInteger(value))) {
      errors[field.name] = field.integer ? "Enter a whole number." : "Enter a valid number.";
      continue;
    }
    if (value < field.min || (field.max !== undefined && value > field.max)) {
      errors[field.name] = rangeMessage(field);
      continue;
    }
    values[field.name] = value;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  if (
    values.minAge !== null &&
    values.maxAge !== null &&
    values.minAge > values.maxAge
  ) {
    return {
      ok: false,
      errors: { maxAge: "The maximum age cannot be lower than the minimum age." },
    };
  }

  return { ok: true, values };
}
