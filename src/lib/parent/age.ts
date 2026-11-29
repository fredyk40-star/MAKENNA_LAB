/**
 * Pure age and age-group helpers shared by server services and client forms.
 * No database or server-only imports live here.
 */

export const DEFAULT_MIN_AGE = 5;
export const DEFAULT_MAX_AGE = 15;

export type AgeGroup = {
  code: string;
  name: string;
  description: string;
  emoji: string;
};

export const AGE_GROUPS: Record<string, AgeGroup> = {
  kg1: {
    code: "kg1",
    name: "KG1 Little Explorers",
    description: "Ages 4–5 · kindergarten lab",
    emoji: "🌱",
  },
  kg2: {
    code: "kg2",
    name: "KG2 Young Discoverers",
    description: "Ages 5–6 · kindergarten lab",
    emoji: "🔍",
  },
  little_explorers: {
    code: "little_explorers",
    name: "Little Explorers",
    description: "Ages 5–7 · playful first steps",
    emoji: "🌱",
  },
  young_discoverers: {
    code: "young_discoverers",
    name: "Young Discoverers",
    description: "Ages 8–11 · curious builders",
    emoji: "🔎",
  },
  future_innovators: {
    code: "future_innovators",
    name: "Future Innovators",
    description: "Ages 12–15 · confident creators",
    emoji: "🚀",
  },
  custom_learner: {
    code: "custom_learner",
    name: "Custom Learner",
    description: "Administrator-configured eligibility",
    emoji: "✨",
  },
};

/** Calculates whole years elapsed from an ISO yyyy-mm-dd date. */
export function calculateAgeYears(dateOfBirth: string, today = new Date()): number {
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  if (!year || !month || !day) {
    throw new Error("Invalid date of birth.");
  }

  let age = today.getUTCFullYear() - year;
  const beforeBirthday =
    today.getUTCMonth() + 1 < month ||
    (today.getUTCMonth() + 1 === month && today.getUTCDate() < day);
  if (beforeBirthday) {
    age -= 1;
  }
  return age;
}

export function ageGroupForAge(age: number): AgeGroup {
  if (age === 4) return AGE_GROUPS.kg1;
  if (age >= 5 && age <= 7) return AGE_GROUPS.little_explorers;
  if (age >= 8 && age <= 11) return AGE_GROUPS.young_discoverers;
  if (age >= 12 && age <= 15) return AGE_GROUPS.future_innovators;
  return AGE_GROUPS.custom_learner;
}

/** Date string helper used by the form to show an accurate live age. */
export function yearsAgoIso(years: number, today = new Date()): string {
  const date = new Date(
    Date.UTC(
      today.getUTCFullYear() - years,
      today.getUTCMonth(),
      today.getUTCDate(),
    ),
  );
  return date.toISOString().slice(0, 10);
}
